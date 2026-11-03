import test from "node:test";
import assert from "node:assert/strict";
import { otpCopyButtonVisible } from "../source/popup/library/otpCopy.ts";

test("otpCopyButtonVisible: the in-page dialog never shows the OTP copy button (B-741)", () => {
    assert.equal(otpCopyButtonVisible("page", false), false);
    assert.equal(otpCopyButtonVisible("page", true), false);
});

test("otpCopyButtonVisible: the toolbar popup shows it for a valid OTP (positive control)", () => {
    assert.equal(otpCopyButtonVisible("popup", false), true);
});

test("otpCopyButtonVisible: an errored OTP never shows the button", () => {
    assert.equal(otpCopyButtonVisible("popup", true), false);
});
