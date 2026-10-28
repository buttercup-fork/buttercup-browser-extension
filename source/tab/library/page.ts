import { extractDomain } from "../../shared/library/domain.js";
import { domainIsDisabled } from "./disabledDomains.js";

export function currentDomainDisabled(
    disabledDomains: Array<string>,
    currentDomain: string = getCurrentDomain()
): boolean {
    return domainIsDisabled(disabledDomains, currentDomain);
}

export function getCurrentDomain(): string {
    return extractDomain(getCurrentURL());
}

export function getCurrentTitle(): string {
    return document.title;
}

export function getCurrentURL(): string {
    return window.location.href;
}
