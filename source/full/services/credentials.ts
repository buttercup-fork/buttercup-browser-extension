import { Layerr } from "layerr";
import { sendBackgroundMessage } from "../../shared/services/messaging.js";
import { SAVED_ENTRY_TYPE, savedEntryProperties } from "../../shared/library/savedEntry.js";
import { BackgroundMessageType, SavedCredentials, UsedCredentials } from "../types.js";

export async function clearSavedCredentials(id: string): Promise<void> {
    const resp = await sendBackgroundMessage({
        credentialsID: id,
        type: BackgroundMessageType.ClearSavedCredentials
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed clearing saved credentials");
    }
}

export async function getCredentials(): Promise<Array<UsedCredentials | null>> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.GetSavedCredentials
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed fetching saved credentials");
    }
    return resp.credentials ?? [];
}

export async function saveCredentialsToEntry(credentials: SavedCredentials): Promise<void> {
    const { entryID = null } = await sendBackgroundMessage({
        sourceID: credentials.sourceID,
        groupID: credentials.groupID,
        entryID: credentials.entryID ?? undefined,
        entryProperties: savedEntryProperties(credentials),
        entryType: SAVED_ENTRY_TYPE,
        type: BackgroundMessageType.SaveCredentialsToVault
    });
}
