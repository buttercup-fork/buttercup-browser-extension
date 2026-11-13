import { EntryURLType, getEntryURLs } from "buttercup";
import type { PropertyKeyValueObject } from "buttercup";
import { ParseResultType, parseDomain } from "parse-domain";
import type { ParseResultListed } from "parse-domain";

export function domainsReferToSameParent(domain1: string, domain2: string): boolean {
    if (domain1 === domain2) return true;
    const res1 = parseDomain(domain1);
    const res2 = parseDomain(domain2);
    if (res1.type !== res2.type) return false;
    if (res1.type !== ParseResultType.Listed) return false;
    // Use the full parse result (the private section of the public suffix included), not
    // `.icann`, so sites that only share a hosting suffix (e.g. *.github.io, *.netlify.app)
    // are NOT treated as the same parent. Subdomains of a real registrable domain still are.
    // (B-739: closes the cross-site reach of the save-prompt check.)
    const r1 = res1 as ParseResultListed;
    const r2 = res2 as ParseResultListed;
    if (r1.topLevelDomains.join(".") !== r2.topLevelDomains.join(".")) return false;
    return r1.domain === r2.domain;
}

/**
 * Whether a vault search result is the same saved login as a just-entered one: same username
 * and a URL under the same parent domain. The password is deliberately NOT compared, so the
 * save prompt's appearance cannot be used by a page to test a guessed vault password (B-739).
 */
export function savedLoginIsStored(
    result: { properties: { username?: string }; urls: Array<string> },
    credentials: { username: string; url: string }
): boolean {
    if (credentials.username !== result.properties.username) return false;
    if (result.urls.length <= 0) return false;
    const usedDomain = extractDomain(credentials.url);
    const resultDomains = result.urls.map((url) => extractDomain(url));
    return resultDomains.some((resDomain) => domainsReferToSameParent(resDomain, usedDomain));
}

export function extractDomain(str: string): string {
    const domainMatch = str.match(/^https?:\/\/([^\/]+)/i);
    if (!domainMatch) return str;
    const [, domainPortion] = domainMatch;
    const [domain] = domainPortion.split(":");
    return domain;
}

/**
 * The domain that "Disable" on the save dialog turns prompts off for: the whole site of the page
 * the login was captured on (B-781). One sign-in often runs across several hosts of a site
 * (login.example.com, then auth.example.com), and the prompt check covers a
 * stored domain and its subdomains, so storing the registrable domain (example.com) stops
 * them all. The full public suffix list is used, private section included, as in
 * `domainsReferToSameParent`, so sites that only share a hosting suffix (x.github.io) stay
 * separate. A host that is not under a listed suffix (an IP address, localhost, an intranet
 * name) is stored as it is. The port is never kept: the check compares hosts without one.
 * Null for a URL that is not http(s).
 */
export function disabledDomainForLoginURL(url: string): string | null {
    if (!/^https?:\/\/[^\/]+/i.test(url)) return null;
    const host = extractDomain(url).toLowerCase();
    if (!host) return null;
    const parsed = parseDomain(host);
    if (parsed.type !== ParseResultType.Listed) return host;
    const { domain, topLevelDomains } = parsed as ParseResultListed;
    if (!domain || topLevelDomains.length === 0) return host;
    return [domain, ...topLevelDomains].join(".");
}

export function extractEntryDomain(entryProperties: PropertyKeyValueObject): string | null {
    const [url] = [
        ...getEntryURLs(entryProperties, EntryURLType.Icon),
        ...getEntryURLs(entryProperties, EntryURLType.Any)
    ];
    return url ? extractDomain(url) : null;
}
