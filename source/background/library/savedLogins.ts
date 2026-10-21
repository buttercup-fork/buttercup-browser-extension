// Reading and changing a captured login by ID, limited to the tabs a sender may use. The
// store itself (`loginMemory.ts`) is a map with an expiry. No runtime imports on purpose,
// so that the unit tests can run this file directly.
import type { UsedCredentials } from "../../shared/types.js";

export interface SavedLoginItem {
    credentials: UsedCredentials;
    tabID: number;
}

export interface SavedLoginMap {
    get(key: string): SavedLoginItem | undefined;
    has(key: string): boolean;
    set(key: string, value: SavedLoginItem): unknown;
}

export type TabRule = (capturedInTabID: number) => boolean;

export function readSavedLogin(memory: SavedLoginMap, id: string, mayRead: TabRule): UsedCredentials | null {
    const item = memory.get(id);
    return item && mayRead(item.tabID) ? item.credentials : null;
}

/** Stop the save prompt for a captured login (the one under its ID and the "last" one), where the rule allows */
export function stopSavePrompt(memory: SavedLoginMap, id: string, mayWrite: TabRule): void {
    for (const key of [id, "last"]) {
        const item = memory.has(key) ? memory.get(key) : undefined;
        if (item && item.credentials.id === id && mayWrite(item.tabID)) {
            memory.set(key, { ...item, credentials: { ...item.credentials, promptSave: false } });
        }
    }
}
