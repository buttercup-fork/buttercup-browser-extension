import { StabilityClock, geometryProblem, styleProblem } from "./visibilityRules.js";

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
        return true;
    } catch (err) {
        return false;
    }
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
    let usesTopLayer = false;
    try {
        usesTopLayer = host.hasAttribute("popover") && host.matches(":popover-open");
    } catch (err) {
        usesTopLayer = false;
    }
    let stopped = false;

    const findProblem = (): string | null => {
        if (document.visibilityState !== "visible") return "tab-hidden";
        if (!host.isConnected || !content.isConnected) return "removed";
        if (usesTopLayer) {
            try {
                if (!host.matches(":popover-open")) return "left-top-layer";
            } catch (err) {
                return "left-top-layer";
            }
        }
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
        return geometryProblem(content.getBoundingClientRect(), expected, {
            height: window.innerHeight,
            width: window.innerWidth
        });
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
        if (usesTopLayer && otherTopLayerOpen(host)) {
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
