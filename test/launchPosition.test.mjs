import test from "node:test";
import assert from "node:assert/strict";
import { launchButtonLeft } from "../source/tab/library/launchPosition.ts";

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
