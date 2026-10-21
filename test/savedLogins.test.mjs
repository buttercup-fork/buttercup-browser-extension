import test from "node:test";
import assert from "node:assert/strict";
import { readSavedLogin, stopSavePrompt } from "../source/background/library/savedLogins.ts";
import { mayReadSavedLogin } from "../source/background/library/framedPages.ts";

// Same shape as loginMemory.ts: an entry under its ID and a copy under "last", each with the tab it was captured in
function memoryWith(tabID) {
    const credentials = { id: "login-1", username: "u", password: "p", promptSave: true, url: "https://a.example/", title: "A", fromEntry: false, timestamp: 1 };
    const map = new Map();
    map.set("login-1", { credentials, tabID });
    map.set("last", { credentials, tabID });
    return map;
}
const ruleFor = (sender) => (capturedInTabID) => mayReadSavedLogin(capturedInTabID, sender);
const FRAME_IN_TAB_5 = { tabID: 5, isExtensionTab: false };
const FRAME_IN_TAB_6 = { tabID: 6, isExtensionTab: false };
const EXTENSION_TAB = { tabID: 9, isExtensionTab: true };
const TOOLBAR_POPUP = { tabID: null, isExtensionTab: false };

test("readSavedLogin: the tab it was captured in reads it; another tab gets null (positive control and refusal)", () => {
    const memory = memoryWith(5);
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(FRAME_IN_TAB_5))?.password, "p");
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(FRAME_IN_TAB_6)), null);
    assert.equal(readSavedLogin(memory, "unknown", ruleFor(FRAME_IN_TAB_5)), null);
});

test("readSavedLogin: an extension tab and the toolbar popup still read a capture from any tab", () => {
    const memory = memoryWith(5);
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(EXTENSION_TAB))?.id, "login-1");
    assert.equal(readSavedLogin(memory, "login-1", ruleFor(TOOLBAR_POPUP))?.id, "login-1");
});

test("stopSavePrompt from another tab changes nothing, under the ID or under 'last'", () => {
    const memory = memoryWith(5);
    stopSavePrompt(memory, "login-1", ruleFor(FRAME_IN_TAB_6));
    assert.equal(memory.get("login-1").credentials.promptSave, true);
    assert.equal(memory.get("last").credentials.promptSave, true);
});

test("stopSavePrompt from the capture's own tab stops the prompt (positive control)", () => {
    const memory = memoryWith(5);
    stopSavePrompt(memory, "login-1", ruleFor(FRAME_IN_TAB_5));
    assert.equal(memory.get("login-1").credentials.promptSave, false);
    assert.equal(memory.get("last").credentials.promptSave, false);
});

test("stopSavePrompt leaves 'last' alone when it holds a different login", () => {
    const memory = memoryWith(5);
    const other = { ...memory.get("last").credentials, id: "login-2" };
    memory.set("last", { credentials: other, tabID: 5 });
    stopSavePrompt(memory, "login-1", ruleFor(FRAME_IN_TAB_5));
    assert.equal(memory.get("login-1").credentials.promptSave, false);
    assert.equal(memory.get("last").credentials.promptSave, true);
});

test("stopSavePrompt from an extension tab works on any capture", () => {
    const memory = memoryWith(5);
    stopSavePrompt(memory, "login-1", ruleFor(EXTENSION_TAB));
    assert.equal(memory.get("login-1").credentials.promptSave, false);
});
