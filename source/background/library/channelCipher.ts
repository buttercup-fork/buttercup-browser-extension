import { EncryptionAlgorithm, createAdapter } from "iocane";

/**
 * Refuse a desktop reply that is not AES-GCM encrypted. iocane decrypts with
 * whatever mode the payload names, and reads a payload without one as CBC;
 * desktop has always encrypted its replies with GCM (B-760, core C-076,
 * ASVS v5.0.0-11.3.2)
 * @param payload The encrypted payload as received
 */
export function assertGCMPayload(payload: string): void {
    if (createAdapter().unpackText(payload).method !== EncryptionAlgorithm.GCM) {
        throw new Error("Desktop reply is not AES-GCM encrypted");
    }
}
