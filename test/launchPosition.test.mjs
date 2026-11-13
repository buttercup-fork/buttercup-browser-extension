import test from "node:test";
import assert from "node:assert/strict";
import { launchButtonGeometry, launchButtonLeft } from "../source/tab/library/launchPosition.ts";

// A field measured on a live sign-in page (content-box): before its stylesheet arrived, and after
const unstyled = {
    boxSizing: "content-box",
    height: 21,
    offsetLeft: 195,
    offsetTop: 337,
    paddingLeft: 2,
    paddingRight: 2,
    width: 164
};
const styled = {
    boxSizing: "content-box",
    height: 34,
    offsetLeft: 195,
    offsetTop: 337,
    paddingLeft: 15,
    paddingRight: 15,
    width: 250
};

test("geometry: a field restyled after attaching gets a full-height button at its edge (B-783)", () => {
    const g = launchButtonGeometry(styled);
    assert.equal(g.buttonHeight, 34);
    assert.equal(g.buttonWidth, 0.8 * 34);
    assert.equal(g.left, 195 + 250);
    assert.equal(g.top, 337);
    assert.equal(g.iconSize, Math.ceil((0.8 * 34) / 2));
});

test("geometry: our padding is the page's padding plus the button, not the attach-time padding (B-783)", () => {
    assert.equal(launchButtonGeometry(styled).inputPaddingRight, 15 + 0.8 * 34);
    assert.equal(launchButtonGeometry(unstyled).inputPaddingRight, 2 + 0.8 * 21);
});

test("geometry: follows every measurement, nothing is kept from an earlier one (B-783)", () => {
    const before = launchButtonGeometry(unstyled);
    const after = launchButtonGeometry(styled);
    assert.notEqual(before.buttonHeight, after.buttonHeight);
    assert.deepEqual(launchButtonGeometry(styled), after);
});

test("geometry: border-box puts the button inside the right edge", () => {
    const g = launchButtonGeometry({ ...styled, boxSizing: "border-box" });
    assert.equal(g.left, 195 + 250 - 0.8 * 34);
});

const base = { addedPadding: 0, buttonWidth: 32, offsetLeft: 10, paddingLeft: 8, paddingRight: 8 };

test("border-box: the button sits at the input's right edge", () => {
    assert.equal(launchButtonLeft({ ...base, boxSizing: "border-box", width: 282 }), 10 + 282 - 32);
});

test("border-box: an input that widens after attaching moves the button with it (B-721)", () => {
    // wordpress.com: the password field attached at 78 px, then opened at 282 px
    const narrow = launchButtonLeft({ ...base, boxSizing: "border-box", width: 78 });
    const wide = launchButtonLeft({ ...base, boxSizing: "border-box", width: 282 });
    assert.equal(narrow, 10 + 78 - 32);
    assert.equal(wide, 10 + 282 - 32);
});

test("border-box: our added padding does not change the position", () => {
    assert.equal(
        launchButtonLeft({ ...base, boxSizing: "border-box", width: 282, addedPadding: 32 }),
        launchButtonLeft({ ...base, boxSizing: "border-box", width: 282, addedPadding: 0 })
    );
});

test("content-box: same position before and after our padding widens the input", () => {
    // Before: 200 px wide. After adding 32 px of right padding it renders 232 px wide.
    const before = launchButtonLeft({ ...base, boxSizing: "content-box", width: 200, addedPadding: 0 });
    const after = launchButtonLeft({ ...base, boxSizing: "content-box", width: 232, addedPadding: 32 });
    assert.equal(before, 10 + 200 + 8 - 8);
    assert.equal(after, before);
});

test("content-box: an input that widens after attaching moves the button with it (B-721)", () => {
    const narrow = launchButtonLeft({ ...base, boxSizing: "content-box", width: 78 + 32, addedPadding: 32 });
    const wide = launchButtonLeft({ ...base, boxSizing: "content-box", width: 282 + 32, addedPadding: 32 });
    assert.equal(wide - narrow, 282 - 78);
});
