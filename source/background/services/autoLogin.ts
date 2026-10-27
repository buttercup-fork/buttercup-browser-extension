import { SearchResult } from "buttercup";
import ExpiryMap from "expiry-map";
import { autoLoginKey, takeAutoLogin } from "../library/autoLoginTarget.js";
import type { AutoLoginRegistration } from "../library/autoLoginTarget.js";

type RegisteredItem = AutoLoginRegistration<SearchResult>;

const REGISTER_MAX_AGE = 30 * 1000; // 30 seconds

let __register: ExpiryMap<string, RegisteredItem> | null = null;

/**
 * The auto-login entry for a tab, once, and only for a frame on the opened
 * page's site (B-599; see takeAutoLogin).
 * @param tabID The requesting frame's tab
 * @param frameURL The requesting frame's URL as reported by the browser
 */
export function getAutoLoginForTab(tabID: number, frameURL: string | null | undefined): SearchResult | null {
    return takeAutoLogin(getRegister(), tabID, frameURL);
}

function getRegister(): ExpiryMap<string, RegisteredItem> {
    if (!__register) {
        __register = new ExpiryMap(REGISTER_MAX_AGE);
    }
    return __register;
}

export function registerAutoLogin(entry: SearchResult, tabID: number, openedURL: string): void {
    const register = getRegister();
    register.set(autoLoginKey(tabID), { entry, openedURL, tabID });
}
