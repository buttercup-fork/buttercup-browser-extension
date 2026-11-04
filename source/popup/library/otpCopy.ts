// Whether the OTP clipboard button is offered. Only the toolbar popup gets it: the in-page
// dialog (source "page") is a clickjacking target and its copy path has no visibility guard,
// so a hidden-dialog decoy click could copy the OTP without the fill path's checks (B-741).
// This matches the entry rows, which also show their copy button only in the toolbar popup.
// Kept as a plain function (no React) so it can be unit-tested directly.
export function otpCopyButtonVisible(popupSource: "popup" | "page", errored: boolean): boolean {
    return popupSource === "popup" && !errored;
}
