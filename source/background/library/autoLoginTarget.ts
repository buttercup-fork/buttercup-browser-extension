import { ParseResultType, parseDomain } from "parse-domain";
import type { ParseResultListed } from "parse-domain";

export interface AutoLoginRegistration<T> {
    entry: T;
    openedURL: string;
    tabID: number;
}

export interface AutoLoginRegister<T> {
    get(key: string): AutoLoginRegistration<T> | undefined;
    delete(key: string): boolean;
}

export function autoLoginKey(tabID: number): string {
    return `tab-${tabID}`;
}

/**
 * Hand out the auto-login entry registered for a tab, once, and only to a
 * frame on the same site as the page that was opened for it (B-599). A frame
 * on another site gets null and the entry stays for the right page until it
 * expires.
 * @param register The registrations, keyed by autoLoginKey(tabID)
 * @param tabID The requesting frame's tab
 * @param frameURL The requesting frame's URL as reported by the browser
 */
export function takeAutoLogin<T>(
    register: AutoLoginRegister<T>,
    tabID: number,
    frameURL: string | null | undefined
): T | null {
    const key = autoLoginKey(tabID);
    const item = register.get(key);
    if (!item) return null;
    if (!autoLoginURLAllowed(item.openedURL, frameURL)) return null;
    register.delete(key);
    return item.entry;
}

/**
 * The site a host belongs to: its registrable domain under the full public
 * suffix list, private suffixes included, so "alice.github.io" and
 * "mallory.github.io" are different sites. Hosts the list does not cover
 * (IP addresses, localhost, intranet names) have no site: null.
 */
function siteOf(hostname: string): string | null {
    const result = parseDomain(hostname);
    if (result.type !== ParseResultType.Listed) return null;
    const { domain, topLevelDomains } = result as ParseResultListed;
    if (!domain) return null;
    return [domain, ...topLevelDomains].join(".").toLowerCase();
}

function parseWebURL(value: string | null | undefined): URL | null {
    if (!value) return null;
    try {
        const url = new URL(value);
        return url.protocol === "https:" || url.protocol === "http:" ? url : null;
    } catch (err) {
        return null;
    }
}

/**
 * Whether a frame may receive the auto-login entry registered for the page
 * opened at `openedURL` (B-599). The frame's URL must be on the same site as
 * the opened page (a subdomain of the same registrable domain is fine, for
 * sign-in pages like login.example.com); a host the public suffix list does
 * not cover must match exactly, port included. A page opened over https only
 * hands out to https frames.
 * @param openedURL The URL the extension opened for the entry
 * @param frameURL The requesting frame's URL as reported by the browser
 */
export function autoLoginURLAllowed(openedURL: string, frameURL: string | null | undefined): boolean {
    const opened = parseWebURL(openedURL);
    const frame = parseWebURL(frameURL);
    if (!opened || !frame) return false;
    if (opened.protocol === "https:" && frame.protocol !== "https:") return false;
    const openedSite = siteOf(opened.hostname);
    if (openedSite === null) {
        return opened.host === frame.host;
    }
    return siteOf(frame.hostname) === openedSite;
}
