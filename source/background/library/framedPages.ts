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
 * What the content script (`tab.js`, injected into every frame of every page) may ask the
 * background. These are exactly the messages the `source/tab` code sends: the auto-login
 * probe, the config and disabled-domain reads, the save-capture flow (tab+origin scoped in
 * the handlers) and the popup-session handshake. Everything else - the live-vault reads
 * (search, OTPs, recents), the vault WRITE, desktop auth/pairing, settings and reset - is
 * for the toolbar popup and the extension's own tabs only, and is refused for a content
 * script so that a page-context sender cannot reach the whole background API (B-626).
 */
export const CONTENT_SCRIPT_MESSAGES: ReadonlyArray<`${BackgroundMessageType}`> = [
    "getTabAutoLogin",
    "getConfiguration",
    "getDisabledDomains",
    "getLastSavedCredentials",
    "getCredentialsForID",
    "saveUsedCredentials",
    "claimPopupToken",
    "endPopupSession",
    "registerPopupForm"
];

export function isAllowedForContentScript(type: unknown): boolean {
    return typeof type === "string" && (CONTENT_SCRIPT_MESSAGES as ReadonlyArray<string>).includes(type);
}

/**
 * How much of the background API a sender may use, by trust class. `trusted` is the toolbar
 * popup (no tab) and the extension's own full-page tabs; `framedExtensionPage` is a copy of
 * `popup.html` in a frame of a web page (the in-page dialog); `contentScript` is `tab.js` in
 * a web page, and also the fail-closed default for any other tab-attached sender. The caller
 * (messaging.ts) decides the class from the browser-reported sender; this function holds the
 * decision so it can be unit-tested without a browser.
 */
export type SenderKind = "trusted" | "framedExtensionPage" | "contentScript";

export function isMessageAllowedForSender(kind: SenderKind, type: unknown): boolean {
    if (kind === "trusted") {
        return true;
    }
    if (kind === "framedExtensionPage") {
        return isAllowedForFramedExtensionPage(type);
    }
    return isAllowedForContentScript(type);
}

/**
 * Whether a saved login (captured in `capturedInTabID`) may be read by a sender. A
 * sender that is a page or frame of a tab (a content script, or a framed copy of the
 * popup) only reads what was captured in its own tab; the toolbar popup has no tab
 * and the extension's own tabs (`full.html`) are meant to see every capture.
 */
export function mayReadSavedLogin(
    captured: { tabID: number; origin: string | null },
    sender: { tabID: number | null; isExtensionContext: boolean; origin: string | null }
): boolean {
    // The toolbar popup (no tab), the extension's own tabs and its framed pages (the in-page
    // dialog, which the page cannot script across the extension origin) see every capture.
    if (sender.tabID === null || sender.isExtensionContext) {
        return true;
    }
    // A web content-script frame reads only a capture made in its own tab AND its own origin,
    // so a cross-origin child frame cannot take the top frame's capture (B-742). A legacy item
    // with no recorded origin falls back to the tab check alone.
    if (captured.tabID !== sender.tabID) {
        return false;
    }
    return captured.origin === null || captured.origin === sender.origin;
}
