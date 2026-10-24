import test from "node:test";
import assert from "node:assert/strict";
import { fillAndSubmit } from "../source/tab/library/autoLoginFill.ts";

// A target that types a character at a time like Locust, and records the field values at the moment of submit
function typingTarget() {
    const fields = { username: "", password: "", otp: "" };
    const typeInto = (field) => async (text) => {
        for (const char of text) {
            fields[field] += char;
            await new Promise((resolve) => setTimeout(resolve, 2));
        }
    };
    const target = {
        fields,
        atSubmit: null,
        fillUsername: typeInto("username"),
        fillPassword: typeInto("password"),
        fillOTP: typeInto("otp"),
        async submit() {
            target.atSubmit = { ...fields };
        }
    };
    return target;
}

test("fillAndSubmit: the form is submitted with the full username, password and OTP", async () => {
    const target = typingTarget();
    await fillAndSubmit(target, { username: "alice@example.com", password: "S3cret-pw!", otp: "123456" });
    assert.deepEqual(target.atSubmit, { username: "alice@example.com", password: "S3cret-pw!", otp: "123456" });
});

test("fillAndSubmit: leaves out the parts it was not given", async () => {
    const target = typingTarget();
    await fillAndSubmit(target, { username: "alice", password: "", otp: null });
    assert.deepEqual(target.atSubmit, { username: "alice", password: "", otp: "" });
});

test("fillAndSubmit: does not submit if a fill fails", async () => {
    const target = typingTarget();
    target.fillPassword = async () => {
        throw new Error("typing failed");
    };
    await assert.rejects(fillAndSubmit(target, { username: "alice", password: "pw" }), /typing failed/);
    assert.equal(target.atSubmit, null);
});

test("positive control: the earlier call pattern (fills not awaited) submits one character of each", async () => {
    // What tab/services/autoLogin.ts did before; the checks above must be able to see this
    const target = typingTarget();
    const pending = [target.fillUsername("alice@example.com"), target.fillPassword("S3cret-pw!")];
    await target.submit();
    assert.deepEqual(target.atSubmit, { username: "a", password: "S", otp: "" });
    await Promise.all(pending);
    assert.equal(target.fields.password, "S3cret-pw!");
});
