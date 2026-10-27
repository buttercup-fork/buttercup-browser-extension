/**
 * Pure rules for B-597 (DOM clickjacking): whether the in-page dialog is really
 * visible to the user. The DOM side (sampling styles and geometry) is in
 * visibilityGuard.ts; these parts are kept free of the DOM so they can be tested.
 */

/** The computed style values that can hide an element while it stays clickable */
export interface StyleSample {
    clipPath: string;
    contentVisibility?: string;
    filter: string;
    maskImage: string;
    mixBlendMode: string;
    opacity: string;
    visibility: string;
}

/**
 * Why a computed style makes an element (or everything inside it) invisible or
 * altered, or null when it does not. Opacity below 1, a filter, a clip path, a
 * mask or a blend mode on the dialog or any ancestor is enough to refuse: the
 * dialog never sets them itself, and a page that wants to hide it would.
 */
export function styleProblem(style: StyleSample): string | null {
    const opacity = parseFloat(style.opacity);
    if (!(opacity >= 1)) return "opacity";
    if (style.visibility !== "visible") return "visibility";
    if (style.filter && style.filter !== "none") return "filter";
    if (style.clipPath && style.clipPath !== "none") return "clip-path";
    if (style.maskImage && style.maskImage !== "none") return "mask";
    if (style.mixBlendMode && style.mixBlendMode !== "normal") return "blend-mode";
    if (style.contentVisibility === "hidden") return "content-visibility";
    return null;
}

export interface Box {
    bottom: number;
    height: number;
    left: number;
    right: number;
    top: number;
    width: number;
}

/**
 * Why the dialog's box shows it is not displayed as built (shrunk, squashed by a
 * transform, or entirely outside the viewport), or null.
 */
export function geometryProblem(
    box: Box,
    expected: { height: number; width: number },
    viewport: { height: number; width: number }
): string | null {
    if (box.width < expected.width * 0.9 || box.height < expected.height * 0.9) return "size";
    if (box.width > expected.width * 1.5 || box.height > expected.height * 1.5) return "size";
    if (box.right <= 0 || box.bottom <= 0 || box.left >= viewport.width || box.top >= viewport.height)
        return "off-screen";
    return null;
}

/**
 * Remembers the last moment the dialog was not fully visible. A fill is allowed
 * only when the dialog is visible now and has been for at least `minVisibleMs`,
 * so a page cannot hide it and show it again just for the moment of the click.
 */
export class StabilityClock {
    private readonly minVisibleMs: number;
    private lastProblemAt: number;
    private lastProblem: string | null = "opened";

    constructor(minVisibleMs: number, openedAt: number) {
        this.minVisibleMs = minVisibleMs;
        this.lastProblemAt = openedAt;
    }

    markProblem(reason: string, now: number): void {
        this.lastProblem = reason;
        this.lastProblemAt = now;
    }

    get lastReason(): string | null {
        return this.lastProblem;
    }

    isStable(now: number): boolean {
        return now - this.lastProblemAt >= this.minVisibleMs;
    }
}
