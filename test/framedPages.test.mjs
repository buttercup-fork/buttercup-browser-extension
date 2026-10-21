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

test("a saved login captured in another tab is not readable by a page or frame of this tab", () => {
    const contentScriptOrFrame = { tabID: 5, isExtensionTab: false };
    assert.equal(mayReadSavedLogin(5, contentScriptOrFrame), true);
    assert.equal(mayReadSavedLogin(6, contentScriptOrFrame), false);
});

test("the toolbar popup (no tab) and the extension's own tabs still read every capture", () => {
    assert.equal(mayReadSavedLogin(6, { tabID: null, isExtensionTab: false }), true);
    assert.equal(mayReadSavedLogin(6, { tabID: 9, isExtensionTab: true }), true);
});
