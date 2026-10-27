import test from "node:test";
import assert from "node:assert/strict";
import { autoLoginKey, autoLoginURLAllowed, takeAutoLogin } from "../source/background/library/autoLoginTarget.ts";

const ENTRY = { id: "entry-1", properties: { username: "u", password: "p" } };

// Same shape as services/autoLogin.ts (an ExpiryMap there)
function registerWith(tabID, openedURL) {
    const register = new Map();
    register.set(autoLoginKey(tabID), { entry: ENTRY, openedURL, tabID });
    return register;
}

test("autoLoginURLAllowed: same host and a subdomain of the same site are allowed (positive control)", () => {
    assert.equal(autoLoginURLAllowed("https://example.com/login", "https://example.com/login?next=1"), true);
    assert.equal(autoLoginURLAllowed("https://example.com/", "https://login.example.com/signin"), true);
    assert.equal(autoLoginURLAllowed("https://www.example.co.uk/", "https://accounts.example.co.uk/"), true);
    assert.equal(autoLoginURLAllowed("https://Example.COM/", "https://example.com/"), true);
});

test("autoLoginURLAllowed: another site is refused", () => {
    assert.equal(autoLoginURLAllowed("https://example.com/", "https://evil.test/"), false);
    assert.equal(autoLoginURLAllowed("https://example.com/", "https://example.com.evil.test/"), false);
    assert.equal(autoLoginURLAllowed("https://example.co.uk/", "https://other.co.uk/"), false);
});

test("autoLoginURLAllowed: different owners under a private public suffix are different sites", () => {
    assert.equal(autoLoginURLAllowed("https://alice.github.io/", "https://mallory.github.io/"), false);
    assert.equal(autoLoginURLAllowed("https://alice.github.io/", "https://alice.github.io/app/"), true);
});

test("autoLoginURLAllowed: a page opened over https does not hand out to http", () => {
    assert.equal(autoLoginURLAllowed("https://example.com/", "http://example.com/"), false);
    assert.equal(autoLoginURLAllowed("http://example.com/", "https://example.com/"), true);
});

test("autoLoginURLAllowed: hosts outside the suffix list must match exactly, port included", () => {
    assert.equal(autoLoginURLAllowed("http://192.168.1.10:8080/", "http://192.168.1.10:8080/login"), true);
    assert.equal(autoLoginURLAllowed("http://192.168.1.10:8080/", "http://192.168.1.11:8080/"), false);
    assert.equal(autoLoginURLAllowed("http://localhost:3000/", "http://localhost:4000/"), false);
    assert.equal(autoLoginURLAllowed("http://nas/", "http://nas/"), true);
    assert.equal(autoLoginURLAllowed("http://nas/", "http://router/"), false);
});

test("autoLoginURLAllowed: missing or non-web URLs are refused", () => {
    assert.equal(autoLoginURLAllowed("https://example.com/", undefined), false);
    assert.equal(autoLoginURLAllowed("https://example.com/", ""), false);
    assert.equal(autoLoginURLAllowed("https://example.com/", "about:blank"), false);
    assert.equal(autoLoginURLAllowed("https://example.com/", "data:text/html,<form>"), false);
    assert.equal(autoLoginURLAllowed("https://example.com/", "javascript:alert(1)"), false);
    assert.equal(autoLoginURLAllowed("not a url", "https://example.com/"), false);
});

test("takeAutoLogin: a frame on another site gets nothing and the entry stays for the opened site", () => {
    const register = registerWith(101, "https://example.com/login");
    assert.equal(takeAutoLogin(register, 101, "https://evil.test/collect"), null);
    assert.equal(takeAutoLogin(register, 101, "https://login.example.com/")?.id, "entry-1");
});

test("takeAutoLogin: handed out once, and only for the tab it was registered for", () => {
    const register = registerWith(102, "https://example.com/");
    assert.equal(takeAutoLogin(register, 103, "https://example.com/"), null);
    assert.equal(takeAutoLogin(register, 102, "https://example.com/")?.id, "entry-1");
    assert.equal(takeAutoLogin(register, 102, "https://example.com/"), null);
});

test("takeAutoLogin: a frame with no URL gets nothing", () => {
    const register = registerWith(104, "https://example.com/");
    assert.equal(takeAutoLogin(register, 104, undefined), null);
    assert.equal(takeAutoLogin(register, 104, "https://example.com/")?.id, "entry-1");
});
