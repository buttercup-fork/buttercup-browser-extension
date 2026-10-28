// No imports on purpose, so that the unit tests can run this file directly.

/**
 * The iframe of this document that a window message came from, or null (B-600).
 * Only a message the browser itself delivered (`isTrusted`) whose sender is the
 * window of one of `frames` counts: a message the page posts to itself, a synthetic
 * event made with `dispatchEvent`, or one from any other window (an opener, a
 * deeper frame, a popup) gets null. The sender's own claims (a URL in the message)
 * are not used to find the frame.
 * The sender must also have this document's origin: forms in cross-origin frames do
 * not open the dialog (they never did; whether they should is B-625). An opaque
 * origin ("null", e.g. a sandboxed frame) never matches, not even another "null".
 */
export function findSenderFrame<F extends { contentWindow: unknown }>(
    message: { isTrusted: boolean; origin: string; source: unknown },
    ownOrigin: string,
    frames: Iterable<F>
): F | null {
    if (message.isTrusted !== true || !message.source) return null;
    if (!ownOrigin || ownOrigin === "null" || message.origin !== ownOrigin) return null;
    for (const frame of frames) {
        if (frame.contentWindow === message.source) return frame;
    }
    return null;
}
