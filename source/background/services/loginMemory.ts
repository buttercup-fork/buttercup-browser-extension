import ExpiryMap from "expiry-map";
import { searchEntriesByTerm } from "./desktop/actions.js";
import { savedLoginIsStored } from "../../shared/library/domain.js";
import { UsedCredentials } from "../types.js";
import { SavedLoginItem, CaptureRule, readSavedLogin, stopSavePrompt } from "../library/savedLogins.js";

type LoginMemoryItem = SavedLoginItem;

const LOGIN_MAX_AGE = 15 * 60 * 1000; // 15 min

let __loginMemory: ExpiryMap<string, LoginMemoryItem> | null = null;

export function clearCredentials(id: string): void {
    const memory = getLoginMemory();
    if (memory.has(id)) {
        memory.delete(id);
    }
    if (memory.has("last")) {
        const last = memory.get("last");
        if (last?.credentials.id === id) {
            memory.delete("last");
        }
    }
}

export async function credentialsAlreadyStored(credentials: UsedCredentials): Promise<boolean> {
    const results = await searchEntriesByTerm(credentials.username);
    // Match on username + parent domain only. The password is not compared here: if it were,
    // a page could plant a guess and read whether the save prompt appears, turning this into a
    // vault-password oracle (B-739). A genuinely changed password is updated from the toolbar
    // or the desktop, not the automatic in-page prompt.
    return results.some((result) => savedLoginIsStored(result, credentials));
}

export function getAllCredentials(): Array<UsedCredentials> {
    const memory = getLoginMemory();
    const credentials: Array<UsedCredentials> = [];
    for (const [key, item] of memory.entries()) {
        if (key === "last") continue;
        credentials.push(item.credentials);
    }
    return credentials;
}

export function getCredentialsForID(id: string, mayRead: CaptureRule = () => true): UsedCredentials | null {
    return readSavedLogin(getLoginMemory(), id, mayRead);
}

export function getLastCredentials(mayRead: CaptureRule = () => true): UsedCredentials | null {
    const memory = getLoginMemory();
    const last = memory.has("last") ? memory.get("last") : null;
    if (!last) return null;
    return mayRead(last) ? last.credentials : null;
}

function getLoginMemory(): ExpiryMap<string, LoginMemoryItem> {
    if (!__loginMemory) {
        __loginMemory = new ExpiryMap(LOGIN_MAX_AGE);
    }
    return __loginMemory;
}

export function stopPromptForID(id: string, mayWrite: CaptureRule = () => true): void {
    stopSavePrompt(getLoginMemory(), id, mayWrite);
}

export function updateUsedCredentials(credentials: UsedCredentials, tabID: number, origin: string | null): void {
    const memory = getLoginMemory();
    const payload: LoginMemoryItem = {
        credentials,
        tabID,
        origin
    };
    memory.set(credentials.id, payload);
    memory.set("last", payload);
}
