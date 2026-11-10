import test from "node:test";
import assert from "node:assert/strict";
import { EncryptionAlgorithm, createAdapter } from "iocane";
import { assertGCMPayload } from "../source/background/library/channelCipher.ts";

// Stand-in for the ECDH-derived secret: the mode check runs before any key is used
const SECRET = "a".repeat(64);

const encryptWith = (algorithm) =>
    createAdapter().setAlgorithm(algorithm).setDerivationRounds(1000).encrypt("reply", SECRET);

test("assertGCMPayload: a GCM reply passes (positive control)", async () => {
    const payload = await encryptWith(EncryptionAlgorithm.GCM);
    assert.equal(payload.split("$")[5], "gcm");
    assert.doesNotThrow(() => assertGCMPayload(payload));
});

test("assertGCMPayload: a CBC reply is refused (B-760)", async () => {
    const payload = await encryptWith(EncryptionAlgorithm.CBC);
    assert.equal(payload.split("$")[5], "cbc");
    // iocane itself would decrypt it: the check is what refuses it
    assert.equal(await createAdapter().decrypt(payload, SECRET), "reply");
    assert.throws(() => assertGCMPayload(payload), /not AES-GCM/);
});

test("assertGCMPayload: a reply without a method field, which iocane reads as CBC, is refused (B-760)", async () => {
    const payload = (await encryptWith(EncryptionAlgorithm.CBC)).split("$").slice(0, 5).join("$");
    assert.equal(await createAdapter().decrypt(payload, SECRET), "reply");
    assert.throws(() => assertGCMPayload(payload), /not AES-GCM/);
});
