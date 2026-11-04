import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
    FRAMED_EXTENSION_PAGE_MESSAGES,
    isAllowedForFramedExtensionPage,
    mayReadSavedLogin
} from "../source/background/library/framedPages.ts";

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
