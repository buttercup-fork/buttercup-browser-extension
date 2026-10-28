import test from "node:test";
import assert from "node:assert/strict";
import { findSenderFrame } from "../source/tab/library/frames.ts";

// Stand-ins: a "window" is any object, a frame is { contentWindow }
const OWN = "https://bank.example";
const childA = { name: "child A" };
const childB = { name: "child B" };
const frameA = { contentWindow: childA, id: "a" };
const frameB = { contentWindow: childB, id: "b" };
const FRAMES = [frameA, frameB];
const msg = (source, extra = {}) => ({ isTrusted: true, origin: OWN, source, ...extra });

test("findSenderFrame: a trusted same-origin message from a child frame gives that frame (positive control)", () => {
    assert.equal(findSenderFrame(msg(childA), OWN, FRAMES), frameA);
    assert.equal(findSenderFrame(msg(childB), OWN, FRAMES), frameB);
});

test("findSenderFrame: a message the page posts to its own window is refused", () => {
    const ownWindow = { name: "top" };
    assert.equal(findSenderFrame(msg(ownWindow), OWN, FRAMES), null);
});

test("findSenderFrame: a synthetic event (dispatchEvent) is refused, even when it names a child frame", () => {
    assert.equal(findSenderFrame(msg(childA, { isTrusted: false }), OWN, FRAMES), null);
});

test("findSenderFrame: isTrusted must be exactly true", () => {
    assert.equal(findSenderFrame(msg(childA, { isTrusted: "true" }), OWN, FRAMES), null);
    assert.equal(findSenderFrame(msg(childA, { isTrusted: 1 }), OWN, FRAMES), null);
});

test("findSenderFrame: a message with no source (a MessagePort or a made-up event) is refused", () => {
    assert.equal(findSenderFrame(msg(null), OWN, FRAMES), null);
    assert.equal(findSenderFrame(msg(undefined), OWN, FRAMES), null);
    // A removed iframe has no window: it must not match a missing source
    assert.equal(findSenderFrame(msg(null), OWN, [{ contentWindow: null }]), null);
});

test("findSenderFrame: a window that is not a direct child (an opener, a grandchild) is refused", () => {
    const grandchild = { name: "grandchild" };
    assert.equal(findSenderFrame(msg(grandchild), OWN, FRAMES), null);
    assert.equal(findSenderFrame(msg(childA), OWN, []), null);
});

test("findSenderFrame: a child frame on another origin is refused (cross-origin frames: B-625)", () => {
    assert.equal(findSenderFrame(msg(childA, { origin: "https://evil.example" }), OWN, FRAMES), null);
    assert.equal(findSenderFrame(msg(childA, { origin: "http://bank.example" }), OWN, FRAMES), null);
    assert.equal(findSenderFrame(msg(childA, { origin: "https://bank.example:8443" }), OWN, FRAMES), null);
});

test("findSenderFrame: an opaque origin never matches, not even another opaque one", () => {
    assert.equal(findSenderFrame(msg(childA, { origin: "null" }), "null", FRAMES), null);
    assert.equal(findSenderFrame(msg(childA, { origin: "" }), "", FRAMES), null);
});
