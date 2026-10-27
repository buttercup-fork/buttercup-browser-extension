/**
 * In-page dialog only (B-597): ask the browser itself whether this frame is really
 * visible to the user. IntersectionObserver v2 (`trackVisibility`, Chromium) reports
 * `isVisible: false` when anything covers the frame or when opacity, a filter or a
 * transform alters it, in any ancestor across the page. Browsers without it
 * (Firefox) leave the decision to the content script's visibility guard.
 */

const MIN_VISIBLE_MS = 500;

let __supported = false;
let __visibleSince: number | null = null;
let __started = false;

export function startOcclusionWatch(target: Element = document.documentElement): void {
    if (__started || typeof IntersectionObserver !== "function") return;
    __started = true;
    try {
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    const isVisible = (entry as IntersectionObserverEntry & { isVisible?: boolean }).isVisible;
                    if (typeof isVisible !== "boolean") return;
                    __supported = true;
                    if (isVisible) {
                        if (__visibleSince === null) __visibleSince = performance.now();
                    } else {
                        __visibleSince = null;
                    }
                }
            },
            { delay: 100, threshold: [0], trackVisibility: true } as IntersectionObserverInit
        );
        observer.observe(target);
    } catch (err) {
        __supported = false;
    }
}

/** False only when the browser can tell and says the dialog was not visible long enough */
export function occlusionAllowsFill(): boolean {
    if (!__supported) return true;
    return __visibleSince !== null && performance.now() - __visibleSince >= MIN_VISIBLE_MS;
}
