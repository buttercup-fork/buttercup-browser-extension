import test from "node:test";
import assert from "node:assert/strict";
import {
    StabilityClock,
    geometryProblem,
    occlusionProblem,
    styleProblem,
    topLayerProblem
} from "../source/tab/library/visibilityRules.ts";

// B-740: when the Popover API exists, the host must really be in the top layer.
test("topLayerProblem: a cancelled or missing top-layer raise is refused when Popover is supported", () => {
    assert.equal(topLayerProblem(true, false), "not-top-layer");
    assert.equal(topLayerProblem(true, true), null);
});

test("topLayerProblem: without the Popover API there is no top layer to require", () => {
    assert.equal(topLayerProblem(false, false), null);
    assert.equal(topLayerProblem(false, true), null);
});

// B-740: a decoy painted over the dialog is caught even when no sampled style changed.
test("occlusionProblem: a point whose topmost element is not the host means a cover", () => {
    assert.equal(occlusionProblem([true, false, true], false), "covered");
});

test("occlusionProblem: a page-added host pseudo-element is a cover", () => {
    assert.equal(occlusionProblem([true, true, true], true), "host-pseudo-cover");
});

test("occlusionProblem: the host on top at every point and no pseudo is clear (positive control)", () => {
    assert.equal(occlusionProblem([true, true, true], false), null);
    assert.equal(occlusionProblem([], false), null);
});

const PLAIN = {
    clipPath: "none",
    contentVisibility: "visible",
    filter: "none",
    maskImage: "none",
    mixBlendMode: "normal",
    opacity: "1",
    visibility: "visible"
};

test("styleProblem: a plain style hides nothing (positive control)", () => {
    assert.equal(styleProblem(PLAIN), null);
});

test("styleProblem: each way of hiding or altering the dialog is named", () => {
    assert.equal(styleProblem({ ...PLAIN, opacity: "0" }), "opacity");
    assert.equal(styleProblem({ ...PLAIN, opacity: "0.99" }), "opacity");
    assert.equal(styleProblem({ ...PLAIN, opacity: "" }), "opacity");
    assert.equal(styleProblem({ ...PLAIN, visibility: "hidden" }), "visibility");
    assert.equal(styleProblem({ ...PLAIN, visibility: "collapse" }), "visibility");
    assert.equal(styleProblem({ ...PLAIN, filter: "opacity(0)" }), "filter");
    assert.equal(styleProblem({ ...PLAIN, clipPath: "inset(50%)" }), "clip-path");
    assert.equal(styleProblem({ ...PLAIN, maskImage: "linear-gradient(transparent, transparent)" }), "mask");
    assert.equal(styleProblem({ ...PLAIN, mixBlendMode: "multiply" }), "blend-mode");
    assert.equal(styleProblem({ ...PLAIN, contentVisibility: "hidden" }), "content-visibility");
});

const EXPECTED = { height: 300, width: 320 };
const VIEWPORT = { height: 800, width: 1200 };
const box = (left, top, width, height) => ({ bottom: top + height, height, left, right: left + width, top, width });

test("geometryProblem: the dialog at its built size inside the viewport is fine (positive control)", () => {
    assert.equal(geometryProblem(box(100, 100, 324, 304), EXPECTED, VIEWPORT), null);
    // Partly below the fold is fine: the part the user clicks is on screen
    assert.equal(geometryProblem(box(100, 700, 324, 304), EXPECTED, VIEWPORT), null);
});

test("geometryProblem: shrunk, stretched or entirely off-screen is refused", () => {
    assert.equal(geometryProblem(box(100, 100, 3, 3), EXPECTED, VIEWPORT), "size");
    assert.equal(geometryProblem(box(100, 100, 324, 20), EXPECTED, VIEWPORT), "size");
    assert.equal(geometryProblem(box(100, 100, 3200, 3000), EXPECTED, VIEWPORT), "size");
    assert.equal(geometryProblem(box(-1000, 100, 324, 304), EXPECTED, VIEWPORT), "off-screen");
    assert.equal(geometryProblem(box(100, 900, 324, 304), EXPECTED, VIEWPORT), "off-screen");
});

test("StabilityClock: not stable right after opening, stable after the minimum time", () => {
    const clock = new StabilityClock(500, 1000);
    assert.equal(clock.isStable(1200), false);
    assert.equal(clock.lastReason, "opened");
    assert.equal(clock.isStable(1500), true);
});

test("StabilityClock: any problem restarts the wait, so hiding and showing it again just before a click fails", () => {
    const clock = new StabilityClock(500, 0);
    assert.equal(clock.isStable(2000), true);
    clock.markProblem("opacity", 2000);
    assert.equal(clock.lastReason, "opacity");
    assert.equal(clock.isStable(2100), false);
    assert.equal(clock.isStable(2499), false);
    assert.equal(clock.isStable(2500), true);
});
