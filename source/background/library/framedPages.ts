// What a copy of `popup.html` that sits in a frame of a web page may ask the background,
// and which tab's saved logins a message may read. No runtime imports on purpose, so
// that the unit tests can run this file directly.
import type { BackgroundMessageType } from "../../shared/types.js";

/**
 * What a copy of `popup.html` that sits in a frame of a web page (so a copy the page
 * can also frame on its own) may ask the background. The in-page dialog needs the
 * session handlers, its theme, the desktop connection state and the vault list; the
 * save prompt needs the saved login it is for and its three buttons. Everything else
 * (search by term, recents, the vaults tree, lock and unlock, reset, pairing, saving
 * to a vault, ...) is for the toolbar popup and the extension's own tabs.
 */
export const FRAMED_EXTENSION_PAGE_MESSAGES: ReadonlyArray<`${BackgroundMessageType}`> = [
    "checkDesktopConnection",
    "clearSavedCredentialsPrompt",
    "disableSavePromptForCredentials",
    "fillFromPopup",
    "getConfiguration",
    "getDesktopVaultSources",
    "getPopupEntries",
    "getPopupOTPs",
    "getCredentialsForID",
    "openSaveCredentials",
    "redeemPopupToken"
];

export function isAllowedForFramedExtensionPage(type: unknown): boolean {
    return typeof type === "string" && (FRAMED_EXTENSION_PAGE_MESSAGES as ReadonlyArray<string>).includes(type);
}

/**
 * Whether a saved login (captured in `capturedInTabID`) may be read by a sender. A
 * sender that is a page or frame of a tab (a content script, or a framed copy of the
 * popup) only reads what was captured in its own tab; the toolbar popup has no tab
 * and the extension's own tabs (`full.html`) are meant to see every capture.
 */
export function mayReadSavedLogin(
    capturedInTabID: number,
    sender: { tabID: number | null; isExtensionTab: boolean }
): boolean {
    if (sender.tabID === null || sender.isExtensionTab) {
        return true;
    }
    return capturedInTabID === sender.tabID;
}
