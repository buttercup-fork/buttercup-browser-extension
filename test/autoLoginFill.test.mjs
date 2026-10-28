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
        // Locust's check (B-656): the form posts to the page's own origin
        hasCrossOriginAction: false,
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

// B-660: never fill or submit a form that could send the credentials to another origin

test("fillAndSubmit: a form whose action is on another origin is neither filled nor submitted (B-660)", async () => {
    const target = typingTarget();
    target.hasCrossOriginAction = true;
    const submitted = await fillAndSubmit(target, { username: "alice", password: "S3cret-pw!", otp: "123456" });
    assert.deepEqual(target.fields, { username: "", password: "", otp: "" });
    assert.equal(target.atSubmit, null);
    assert.equal(submitted, false);
});

test("fillAndSubmit: fails closed when Locust gives no answer (a Locust without the check) (B-660)", async () => {
    const target = typingTarget();
    delete target.hasCrossOriginAction;
    const submitted = await fillAndSubmit(target, { username: "alice", password: "S3cret-pw!" });
    assert.deepEqual(target.fields, { username: "", password: "", otp: "" });
    assert.equal(target.atSubmit, null);
    assert.equal(submitted, false);
});

test("fillAndSubmit: not submitted when the page moves the action to another origin while typing (B-660)", async () => {
    const target = typingTarget();
    // The page changes the form's action once the first character of the password is in
    const fillPassword = target.fillPassword;
    target.fillPassword = async (text) => {
        const typing = fillPassword(text);
        target.hasCrossOriginAction = true;
        await typing;
    };
    const submitted = await fillAndSubmit(target, { username: "alice", password: "S3cret-pw!" });
    assert.equal(target.atSubmit, null);
    assert.equal(submitted, false);
});

test("fillAndSubmit: reports a submit on the same origin (positive control for B-660)", async () => {
    const target = typingTarget();
    const submitted = await fillAndSubmit(target, { username: "alice", password: "S3cret-pw!" });
    assert.equal(submitted, true);
    assert.deepEqual(target.atSubmit, { username: "alice", password: "S3cret-pw!", otp: "" });
});
