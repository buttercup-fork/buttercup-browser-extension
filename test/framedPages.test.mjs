import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
    CONTENT_SCRIPT_MESSAGES,
    FRAMED_EXTENSION_PAGE_MESSAGES,
    isAllowedForContentScript,
    isAllowedForFramedExtensionPage,
    isMessageAllowedForSender,
    mayReadSavedLogin
} from "../source/background/library/framedPages.ts";

// The vault-reaching message types a page-context sender must never be allowed to use (B-626):
// the live-vault reads, the vault write, desktop auth/pairing, settings and reset.
const SENSITIVE_TYPES = [
    "getCredentials",
    "searchEntriesByTerm",
    "searchEntriesByURL",
    "getRecentEntries",
    "getOTPs",
    "getDesktopVaultsTree",
    "getDesktopVaultSources",
    "openEntryPage",
    "saveCredentialsToVault",
    "authenticateDesktopConnection",
    "clearDesktopAuthentication",
    "initiateDesktopConnection",
    "promptUnlockSource",
    "setConfigurationValue",
    "resetSettings"
];

// Every message type the background knows, read from the enum itself so that a new type
// is refused for a framed page until someone adds it to the allow-list on purpose
const typesSource = readFileSync(new URL("../source/shared/types.ts", import.meta.url), "utf8");
const enumBody = typesSource.match(/export enum BackgroundMessageType \{([^}]*)\}/)[1];
const ALL_TYPES = [...enumBody.matchAll(/=\s*"([^"]+)"/g)].map((m) => m[1]);

test("the enum was read (guard against the regex matching nothing)", () => {
    assert.ok(ALL_TYPES.length > 30, `read ${ALL_TYPES.length} message types`);
    assert.ok(ALL_TYPES.includes("getCredentials"));
    assert.ok(ALL_TYPES.includes("getCredentialsForID"));
});

test("every entry of the allow-list is a real message type", () => {
    for (const type of FRAMED_EXTENSION_PAGE_MESSAGES) {
        assert.ok(ALL_TYPES.includes(type), `${type} is not a BackgroundMessageType`);
    }
});

test("a framed extension page is refused for every message type that is not on the allow-list", () => {
    const refused = ALL_TYPES.filter((type) => !FRAMED_EXTENSION_PAGE_MESSAGES.includes(type));
    assert.ok(refused.length > 0);
    for (const type of refused) {
        assert.equal(isAllowedForFramedExtensionPage(type), false, `${type} must be refused`);
    }
    // The ones a web page would want most
    for (const type of [
        "getCredentials",
        "getLastSavedCredentials",
        "searchEntriesByTerm",
        "searchEntriesByURL",
        "getRecentEntries",
        "getDesktopVaultsTree",
        "getOTPs",
        "authenticateDesktopConnection",
        "saveCredentialsToVault",
        "setConfigurationValue",
        "resetSettings"
    ]) {
        assert.ok(refused.includes(type), `${type} is expected to be refused`);
    }
});

test("every type on the allow-list is allowed, and anything that is not a known string is refused", () => {
    for (const type of FRAMED_EXTENSION_PAGE_MESSAGES) {
        assert.equal(isAllowedForFramedExtensionPage(type), true);
    }
    for (const type of [undefined, null, 0, {}, [], "", "unknownType", "__proto__", "constructor"]) {
        assert.equal(isAllowedForFramedExtensionPage(type), false);
    }
});

test("every entry of the content-script allow-list is a real message type", () => {
    assert.ok(CONTENT_SCRIPT_MESSAGES.length > 0);
    for (const type of CONTENT_SCRIPT_MESSAGES) {
        assert.ok(ALL_TYPES.includes(type), `${type} is not a BackgroundMessageType`);
    }
});

test("the content-script allow-list never includes a sensitive, vault-reaching type", () => {
    for (const type of SENSITIVE_TYPES) {
        assert.ok(ALL_TYPES.includes(type), `${type} is not a BackgroundMessageType (test is stale)`);
        assert.equal(isAllowedForContentScript(type), false, `${type} must never be allowed for a content script`);
    }
});

test("a content script is refused for every message type that is not on its allow-list", () => {
    const refused = ALL_TYPES.filter((type) => !CONTENT_SCRIPT_MESSAGES.includes(type));
    assert.ok(refused.length > 0);
    for (const type of refused) {
        assert.equal(isAllowedForContentScript(type), false, `${type} must be refused`);
    }
});

test("every type on the content-script allow-list is allowed, and a non-string is refused", () => {
    for (const type of CONTENT_SCRIPT_MESSAGES) {
        assert.equal(isAllowedForContentScript(type), true);
    }
    for (const type of [undefined, null, 0, {}, [], "", "unknownType", "__proto__", "constructor"]) {
        assert.equal(isAllowedForContentScript(type), false);
    }
});

test("the per-sender gate: trusted senders may use everything, pages are limited to their list", () => {
    // A trusted sender (toolbar popup / the extension's own full.html tab) may use every type,
    // including the sensitive ones - that is where the real callers live.
    for (const type of [...ALL_TYPES]) {
        assert.equal(isMessageAllowedForSender("trusted", type), true, `trusted must allow ${type}`);
    }
    // A content script may NOT use any sensitive type (B-626).
    for (const type of SENSITIVE_TYPES) {
        assert.equal(isMessageAllowedForSender("contentScript", type), false, `content script must refuse ${type}`);
    }
    // A framed page may NOT use any sensitive type either, except the few the in-page dialog
    // genuinely needs and that are on its own allow-list (e.g. getDesktopVaultSources for the
    // save-target picker - source metadata, not vault contents).
    for (const type of SENSITIVE_TYPES.filter((t) => !FRAMED_EXTENSION_PAGE_MESSAGES.includes(t))) {
        assert.equal(isMessageAllowedForSender("framedExtensionPage", type), false, `framed page must refuse ${type}`);
    }
    // Each page class may still use exactly its own allow-list.
    for (const type of CONTENT_SCRIPT_MESSAGES) {
        assert.equal(isMessageAllowedForSender("contentScript", type), true);
    }
    for (const type of FRAMED_EXTENSION_PAGE_MESSAGES) {
        assert.equal(isMessageAllowedForSender("framedExtensionPage", type), true);
    }
});

test("a saved login captured in another tab, or another origin, is not readable by a frame of this tab", () => {
    const sameOriginFrame = { tabID: 5, isExtensionContext: false, origin: "https://a.example" };
    const capturedHere = { tabID: 5, origin: "https://a.example" };
    assert.equal(mayReadSavedLogin(capturedHere, sameOriginFrame), true);
    assert.equal(mayReadSavedLogin({ tabID: 6, origin: "https://a.example" }, sameOriginFrame), false);
    // A cross-origin child frame in the same tab cannot read the top frame's capture (B-742)
    const crossOriginChild = { tabID: 5, isExtensionContext: false, origin: "https://frame.test" };
    assert.equal(mayReadSavedLogin(capturedHere, crossOriginChild), false);
});

test("the toolbar popup (no tab) and the extension's own tabs/frames still read every capture", () => {
    const captured = { tabID: 5, origin: "https://a.example" };
    assert.equal(mayReadSavedLogin(captured, { tabID: null, isExtensionContext: false, origin: null }), true);
    assert.equal(mayReadSavedLogin(captured, { tabID: 9, isExtensionContext: true, origin: null }), true);
});
