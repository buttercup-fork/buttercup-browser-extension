import test from "node:test";
import assert from "node:assert/strict";
import { readSavedLogin, stopSavePrompt } from "../source/background/library/savedLogins.ts";
import { mayReadSavedLogin } from "../source/background/library/framedPages.ts";

const ORIGIN = "https://a.example";

// Same shape as loginMemory.ts: an entry under its ID and a copy under "last", each with the tab
// and the origin of the frame it was captured in
function memoryWith(tabID, origin = ORIGIN) {
    const credentials = {
        id: "login-1",
        username: "u",
        password: "p",
        promptSave: true,
        url: "https://a.example/",
        title: "A",
        fromEntry: false,
        timestamp: 1
    };
    const map = new Map();
    map.set("login-1", { credentials, tabID, origin });
    map.set("last", { credentials, tabID, origin });
    return map;
}
const ruleFor = (sender) => (item) => mayReadSavedLogin(item, sender);
// A web content-script frame: tab, origin, not an extension context
const webFrame = (tabID, origin) => ({ tabID, isExtensionContext: false, origin });
const FRAME_IN_TAB_5 = webFrame(5, ORIGIN);
const FRAME_IN_TAB_6 = webFrame(6, ORIGIN);
const CROSS_ORIGIN_CHILD_IN_TAB_5 = webFrame(5, "https://frame.test");
const EXTENSION_TAB = { tabID: 9, isExtensionContext: true, origin: null };
const TOOLBAR_POPUP = { tabID: null, isExtensionContext: false, origin: null };

test("readSavedLogin: the capturing frame reads it; another tab gets null (positive control and refusal)", () => {
    const memory = memoryWith(5);
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(FRAME_IN_TAB_5))?.password, "p");
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(FRAME_IN_TAB_6)), null);
    assert.equal(readSavedLogin(memory, "unknown", ruleFor(FRAME_IN_TAB_5)), null);
});

test("readSavedLogin: a cross-origin child frame in the same tab gets null (B-742)", () => {
    const memory = memoryWith(5);
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(CROSS_ORIGIN_CHILD_IN_TAB_5)), null);
});

test("readSavedLogin: an extension tab, a framed extension page and the toolbar popup read any capture", () => {
    const memory = memoryWith(5);
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(EXTENSION_TAB))?.id, "login-1");
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(TOOLBAR_POPUP))?.id, "login-1");
    // A framed copy of the dialog (extension origin, not the captured web origin) still reads it
    const framedExtension = { tabID: 5, isExtensionContext: true, origin: "chrome-extension://abc" };
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(framedExtension))?.id, "login-1");
});

test("readSavedLogin: a legacy item with no origin falls back to the tab check", () => {
    const memory = memoryWith(5, null);
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(FRAME_IN_TAB_5))?.id, "login-1");
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(FRAME_IN_TAB_6)), null);
});

test("stopSavePrompt from another tab changes nothing, under the ID or under 'last'", () => {
    const memory = memoryWith(5);
    stopSavePrompt(memory, "login-1", ruleFor(FRAME_IN_TAB_6));
    assert.equal(memory.get("login-1").credentials.promptSave, true);
    assert.equal(memory.get("last").credentials.promptSave, true);
});

test("stopSavePrompt from a cross-origin child frame changes nothing (B-742)", () => {
    const memory = memoryWith(5);
    stopSavePrompt(memory, "login-1", ruleFor(CROSS_ORIGIN_CHILD_IN_TAB_5));
    assert.equal(memory.get("login-1").credentials.promptSave, true);
    assert.equal(memory.get("last").credentials.promptSave, true);
});

test("stopSavePrompt from the capturing frame stops the prompt (positive control)", () => {
    const memory = memoryWith(5);
    stopSavePrompt(memory, "login-1", ruleFor(FRAME_IN_TAB_5));
    assert.equal(memory.get("login-1").credentials.promptSave, false);
    assert.equal(memory.get("last").credentials.promptSave, false);
});

test("stopSavePrompt leaves 'last' alone when it holds a different login", () => {
    const memory = memoryWith(5);
    const other = { ...memory.get("last").credentials, id: "login-2" };
    memory.set("last", { credentials: other, tabID: 5, origin: ORIGIN });
    stopSavePrompt(memory, "login-1", ruleFor(FRAME_IN_TAB_5));
    assert.equal(memory.get("login-1").credentials.promptSave, false);
    assert.equal(memory.get("last").credentials.promptSave, true);
});

test("stopSavePrompt from an extension tab works on any capture", () => {
    const memory = memoryWith(5);
    stopSavePrompt(memory, "login-1", ruleFor(EXTENSION_TAB));
    assert.equal(memory.get("login-1").credentials.promptSave, false);
});
