import test from "node:test";
import assert from "node:assert/strict";
import { autoLoginKey, takeAutoLogin } from "../source/background/library/autoLoginTarget.ts";
import { toAutoLoginCredentials } from "../source/background/library/autoLoginCredentials.ts";

// B-770: the content script runs in the page's renderer, so auto-login hands
// it the values it types and nothing else of the entry
const OTP_SECRET = "JBSWY3DPEHPK3PXP";
const ENTRY = {
    id: "entry-1",
    sourceID: "source-1",
    properties: {
        title: "Bank",
        username: "alice",
        password: "correct horse",
        notes: "PIN 4321, security answer: Fluffy",
        "Recovery codes": "aaaa-bbbb\ncccc-dddd",
        otp: `otpauth://totp/Bank:alice?secret=${OTP_SECRET}&issuer=Bank`
    },
    urls: ["https://bank.example/login"]
};

const digitsOf = () => "123456";

test("toAutoLoginCredentials: only username, password and the OTP digits", () => {
    const credentials = toAutoLoginCredentials(ENTRY, digitsOf);
    assert.deepEqual(credentials, { otp: "123456", password: "correct horse", username: "alice" });
});

test("toAutoLoginCredentials: nothing else of the entry reaches the content script", () => {
    const sent = JSON.stringify(toAutoLoginCredentials(ENTRY, digitsOf));
    for (const secret of [OTP_SECRET, "otpauth://", "Fluffy", "aaaa-bbbb", "entry-1", "source-1", "bank.example"]) {
        assert.equal(sent.includes(secret), false, `${secret} must not be sent`);
    }
});

test("toAutoLoginCredentials: the OTP digits come from the entry, through the given generator", () => {
    let seen = null;
    toAutoLoginCredentials(ENTRY, (entry) => {
        seen = entry;
        return "654321";
    });
    assert.equal(seen, ENTRY);
});

test("toAutoLoginCredentials: an entry without an OTP, or with one that can't be read, has otp null", () => {
    assert.equal(toAutoLoginCredentials(ENTRY, () => null).otp, null);
    const broken = () => {
        throw new Error("Failed generating OTP code for URI");
    };
    assert.deepEqual(toAutoLoginCredentials(ENTRY, broken), {
        otp: null,
        password: "correct horse",
        username: "alice"
    });
});

test("toAutoLoginCredentials: missing or non-text values are null", () => {
    assert.deepEqual(
        toAutoLoginCredentials({ properties: {} }, () => null),
        {
            otp: null,
            password: null,
            username: null
        }
    );
    assert.deepEqual(
        toAutoLoginCredentials({ properties: { username: 5, password: "" } }, () => ""),
        {
            otp: null,
            password: null,
            username: null
        }
    );
});

test("auto-login hand-out: what the tab gets from a registration is the minimum, once", () => {
    // As services/autoLogin.ts: takeAutoLogin, then toAutoLoginCredentials
    const register = new Map();
    register.set(autoLoginKey(7), { entry: ENTRY, openedURL: "https://bank.example/login", tabID: 7 });
    const entry = takeAutoLogin(register, 7, "https://bank.example/login");
    const handedOut = toAutoLoginCredentials(entry, digitsOf);
    assert.deepEqual(Object.keys(handedOut).sort(), ["otp", "password", "username"]);
    assert.equal(takeAutoLogin(register, 7, "https://bank.example/login"), null);
});
