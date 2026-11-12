import type { SearchResult } from "buttercup";

/**
 * What auto-login hands a page's content script: only the values it types.
 * The content script runs in the page's renderer, so the rest of the entry
 * (other fields, notes, the OTP secret) stays in the background, as for a
 * fill from the popup (B-770).
 */
export interface AutoLoginCredentials {
    otp: string | null;
    password: string | null;
    username: string | null;
}

function text(value: unknown): string | null {
    return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * The minimum of an entry that auto-login needs
 * @param entry The entry registered for auto-login
 * @param otpDigits Makes the entry's current one-time code (digits only) or
 *  null; an entry whose OTP can't be read is still filled, without a code
 */
export function toAutoLoginCredentials(
    entry: SearchResult,
    otpDigits: (entry: SearchResult) => string | null
): AutoLoginCredentials {
    let otp: string | null = null;
    try {
        otp = text(otpDigits(entry));
    } catch (err) {
        otp = null;
    }
    const properties = entry.properties ?? {};
    return {
        otp,
        password: text(properties.password),
        username: text(properties.username)
    };
}
