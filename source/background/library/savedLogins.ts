// Reading and changing a captured login by ID, limited to the tabs a sender may use. The
// store itself (`loginMemory.ts`) is a map with an expiry. No runtime imports on purpose,
// so that the unit tests can run this file directly.
import type { UsedCredentials } from "../../shared/types.js";

export interface SavedLoginItem {
    credentials: UsedCredentials;
    tabID: number;
    /** The origin of the frame that captured the login (null for legacy items without one) */
    origin: string | null;
}

export interface SavedLoginMap {
    get(key: string): SavedLoginItem | undefined;
    has(key: string): boolean;
    set(key: string, value: SavedLoginItem): unknown;
}

/** Decides, for a captured login, whether a sender may read or change it (tab and origin) */
export type CaptureRule = (item: Pick<SavedLoginItem, "tabID" | "origin">) => boolean;

export function readSavedLogin(memory: SavedLoginMap, id: string, mayRead: CaptureRule): UsedCredentials | null {
    const item = memory.get(id);
    return item && mayRead(item) ? item.credentials : null;
}

/** Stop the save prompt for a captured login (the one under its ID and the "last" one), where the rule allows */
export function stopSavePrompt(memory: SavedLoginMap, id: string, mayWrite: CaptureRule): void {
    for (const key of [id, "last"]) {
        const item = memory.has(key) ? memory.get(key) : undefined;
        if (item && item.credentials.id === id && mayWrite(item)) {
            memory.set(key, { ...item, credentials: { ...item.credentials, promptSave: false } });
        }
    }
}
