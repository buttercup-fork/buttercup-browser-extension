import { StabilityClock, geometryProblem, occlusionProblem, styleProblem, topLayerProblem } from "./visibilityRules.js";

/** How long the dialog must have been fully visible before a fill goes ahead (B-597) */
export const MIN_VISIBLE_MS = 500;
const SAMPLE_INTERVAL_MS = 100;

export interface VisibilityGuard {
    /** Sample now; true only if the dialog is visible and has been for MIN_VISIBLE_MS */
    isStable(): boolean;
    lastReason(): string | null;
    stop(): void;
}

function supportsPopover(el: HTMLElement): boolean {
    return typeof (el as any).showPopover === "function" && typeof (el as any).hidePopover === "function";
}

/**
 * Put the dialog's host into the browser's top layer (Popover API), above every
 * ordinary element of the page, so the page cannot lay a see-through decoy over
 * it. Browsers without the Popover API keep the old placement.
 */
export function raiseToTopLayer(host: HTMLElement): boolean {
    if (!supportsPopover(host)) return false;
    try {
        if (!host.hasAttribute("popover")) host.setAttribute("popover", "manual");
        if (host.matches(":popover-open")) (host as any).hidePopover();
        (host as any).showPopover();
        // Report the real result: a page can cancel the opening `beforetoggle`, so showPopover()
        // returning without throwing does not mean the host reached the top layer (B-740).
        return host.matches(":popover-open");
    } catch (err) {
        return false;
    }
}

/**
 * Whether something is painted over the dialog box. Samples points across the box: the topmost
 * element at each must be the dialog's own host (its shadow content and the host both resolve to
 * the host from the document). Also checks the host for a page-added ::before/::after cover.
 *
 * Known residual limit on Firefox (B-740, accepted): a cover that is `pointer-events:none` AND
 * sits in a closed shadow root in the top layer is invisible to script here — `elementsFromPoint`
 * skips `pointer-events:none` elements, and `querySelectorAll(':popover-open')` does not cross
 * shadow boundaries. Only paint-occlusion detection (IntersectionObserver v2) can see such a
 * cover; Chromium has it (occlusion.ts refuses the fill there), Firefox does not, so that one
 * clickjacking variant is not stopped on Firefox. This matches upstream's posture.
 */
function overlayProblem(host: HTMLElement, content: HTMLElement): string | null {
    let hostHasCoveringPseudo = false;
    try {
        for (const pseudo of ["::before", "::after"]) {
            const value = window.getComputedStyle(host, pseudo).content;
            if (value && value !== "none" && value !== "normal") {
                hostHasCoveringPseudo = true;
                break;
            }
        }
    } catch (err) {
        // getComputedStyle on a pseudo-element can throw in older engines; treat as no pseudo
    }
    const rect = content.getBoundingClientRect();
    const xs = [rect.left + 6, rect.left + rect.width / 2, rect.right - 6];
    const ys = [rect.top + 6, rect.top + rect.height / 2, rect.bottom - 6];
    const topmostAtPoints: Array<boolean> = [];
    for (const x of xs) {
        for (const y of ys) {
            if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) continue;
            const topmost = document.elementsFromPoint(x, y)[0] ?? null;
            topmostAtPoints.push(topmost === host);
        }
    }
    return occlusionProblem(topmostAtPoints, hostHasCoveringPseudo);
}

function otherTopLayerOpen(host: HTMLElement): boolean {
    try {
        const open = document.querySelectorAll(":popover-open, dialog:modal, :fullscreen");
        return [...open].some((el) => el !== host);
    } catch (err) {
        return false;
    }
}

/**
 * Watch the in-page dialog while it is open. Anything that hides or alters it
 * (opacity, visibility, filter, clip path, mask or blend mode on it or an
 * ancestor, a shrinking transform, the tab in the background, leaving the top
 * layer, another top-layer element opening) is recorded with its time.
 * @param host The light-DOM element that carries the closed shadow root
 * @param content The dialog box inside the shadow root
 * @param expected The size the dialog is built with
 */
export function watchDialogVisibility(
    host: HTMLElement,
    content: HTMLElement,
    expected: { height: number; width: number }
): VisibilityGuard {
    const clock = new StabilityClock(MIN_VISIBLE_MS, performance.now());
    const popoverSupported = supportsPopover(host);
    const inTopLayer = (): boolean => {
        try {
            return host.hasAttribute("popover") && host.matches(":popover-open");
        } catch (err) {
            return false;
        }
    };
    let stopped = false;

    const findProblem = (): string | null => {
        if (document.visibilityState !== "visible") return "tab-hidden";
        if (!host.isConnected || !content.isConnected) return "removed";
        const usesTopLayer = inTopLayer();
        // When the browser has the Popover API, the host must actually be in the top layer. A
        // page that cancels the raise leaves the dialog in the page's own stacking context with
        // no protection, so refuse rather than fall back silently (B-740).
        const topLayer = topLayerProblem(popoverSupported, usesTopLayer);
        if (topLayer) return topLayer;
        if (document.fullscreenElement && document.fullscreenElement !== host) return "fullscreen";
        // In the top layer the page's ancestors no longer paint over or fade the dialog
        // (it is drawn outside their stacking contexts), so only the dialog box and its
        // host count; inherited visibility shows in their computed style. Without the
        // top layer every ancestor up to <html> counts.
        let el: Element | null = content;
        while (el) {
            const problem = styleProblem(window.getComputedStyle(el) as any);
            if (problem) return problem;
            if (usesTopLayer && el === host) break;
            // Step out of the closed shadow root to its host, then up the page's tree
            const parent: Element | null = el.parentElement;
            el = parent ?? (el.parentNode instanceof ShadowRoot ? el.parentNode.host : null);
        }
        const geometry = geometryProblem(content.getBoundingClientRect(), expected, {
            height: window.innerHeight,
            width: window.innerWidth
        });
        if (geometry) return geometry;
        // Styles can look untouched while a page-painted decoy (a shadow-root popover, a host
        // pseudo-element, or an ordinary overlay when there is no top layer) lies over the
        // dialog. Check what is actually painted on top of the box (B-740).
        return overlayProblem(host, content);
    };

    const sample = (): string | null => {
        if (stopped) return "stopped";
        const problem = findProblem();
        if (problem) clock.markProblem(problem, performance.now());
        return problem;
    };

    const onTopLayerChange = (event?: Event) => {
        if (stopped) return;
        if (event && event.target === host) {
            sample();
            return;
        }
        if (inTopLayer() && otherTopLayerOpen(host)) {
            // Something else entered the top layer and may now cover the dialog
            clock.markProblem("top-layer-competition", performance.now());
            raiseToTopLayer(host);
        }
        sample();
    };

    // Mutations are delivered before the next paint, so a style flipped just before
    // a click is seen before the click can land
    const observer = new MutationObserver((records) => {
        if (stopped) return;
        const topLayerTouched = records.some(
            (r) => r.type === "childList" || r.attributeName === "open" || r.attributeName === "popover"
        );
        if (topLayerTouched) onTopLayerChange();
        else sample();
    });
    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["style", "class", "hidden", "open", "popover"],
        childList: true,
        subtree: true
    });
    const interval = setInterval(sample, SAMPLE_INTERVAL_MS);
    const docEvents = ["toggle", "fullscreenchange", "visibilitychange"];
    docEvents.forEach((name) => document.addEventListener(name, onTopLayerChange, true));
    window.addEventListener("resize", sample, true);
    window.addEventListener("scroll", sample, true);
    sample();

    return {
        isStable: () => {
            if (sample()) return false;
            return clock.isStable(performance.now());
        },
        lastReason: () => clock.lastReason,
        stop: () => {
            stopped = true;
            observer.disconnect();
            clearInterval(interval);
            docEvents.forEach((name) => document.removeEventListener(name, onTopLayerChange, true));
            window.removeEventListener("resize", sample, true);
            window.removeEventListener("scroll", sample, true);
        }
    };
}
