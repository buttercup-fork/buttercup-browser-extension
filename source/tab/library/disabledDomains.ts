/**
 * Whether save prompts are off for a domain: it is a disabled domain itself
 * or a subdomain of one, on a label boundary. B-601: the old indexOf suffix
 * test also matched "evil-example.com" for "example.com", and any host one
 * character shorter than a disabled entry (indexOf's -1 equalled the length
 * difference)
 * @param disabledDomains The domains save prompts are off for
 * @param currentDomain The page's domain
 */
export function domainIsDisabled(disabledDomains: Array<string>, currentDomain: string): boolean {
    const current = `${currentDomain}`.toLowerCase();
    return disabledDomains.some((disabledDomain) => {
        // Entries stored before B-781 can carry a port ("host:8443"); the page's domain never
        // does (extractDomain drops it the same way), so compare without it
        const [disabled] = `${disabledDomain}`.toLowerCase().split(":");
        return disabled.length > 0 && (current === disabled || current.endsWith(`.${disabled}`));
    });
}
