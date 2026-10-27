import { EntryID, SearchResult, VaultSourceID } from "buttercup";
import { Layerr } from "layerr";
import { sendBackgroundMessage } from "../../shared/services/messaging.js";
import { BackgroundMessageType, OTP, VaultSourceDescription } from "../types.js";
import { occlusionAllowsFill } from "../library/occlusion.js";

export async function clearDesktopConnectionAuth(): Promise<void> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.ClearDesktopAuthentication
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed clearing desktop authentication");
    }
}

export async function getDesktopConnectionAvailable(): Promise<boolean> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.CheckDesktopConnection
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed checking desktop connection availability");
    }
    return resp.available ?? false;
}

export async function getOTPs(): Promise<Array<OTP>> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.GetOTPs
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed fetching OTPs from desktop application");
    }
    return resp.otps ?? [];
}

export async function getRecentEntries(): Promise<Array<SearchResult>> {
    const resp = await sendBackgroundMessage({
        count: 5,
        type: BackgroundMessageType.GetRecentEntries
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed fetching recent entries from desktop application");
    }
    return resp.searchResults ?? [];
}

export async function getVaultSources(): Promise<Array<VaultSourceDescription>> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.GetDesktopVaultSources
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed fetching vaults from desktop application");
    }
    return resp.vaultSources ?? [];
}

export async function initiateDesktopConnectionRequest(): Promise<void> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.InitiateDesktopConnection
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed initiating desktop connection");
    }
}

export async function promptLockVault(sourceID: VaultSourceID): Promise<boolean> {
    const resp = await sendBackgroundMessage({
        sourceID,
        type: BackgroundMessageType.PromptLockSource
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed locking vault");
    }
    return !!resp.locked;
}

export async function promptUnlockVault(sourceID: VaultSourceID): Promise<void> {
    const resp = await sendBackgroundMessage({
        sourceID,
        type: BackgroundMessageType.PromptUnlockSource
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed prompting vault unlock");
    }
}

/**
 * In-page dialog: fill the form this dialog serves with an entry (or one of its
 * OTPs). The background looks the credentials up itself and sends them to the form's
 * frame; nothing secret passes through the page.
 */
export async function fillFromPopup(args: {
    entryID: EntryID;
    otpURL?: string;
    sourceID: VaultSourceID;
}): Promise<void> {
    if (!occlusionAllowsFill()) {
        // The browser says the page hid or covered this dialog just now (B-597)
        throw new Layerr("The dialog was hidden or covered on the page, so nothing was filled");
    }
    const resp = await sendBackgroundMessage({
        entryID: args.entryID,
        otpURL: args.otpURL,
        sourceID: args.sourceID,
        type: BackgroundMessageType.FillFromPopup
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed filling the form");
    }
}

/** In-page dialog: only the entries that match the URL of the frame that holds the form */
export async function getPopupEntries(): Promise<Array<SearchResult>> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.GetPopupEntries
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed fetching entries for this page");
    }
    return resp.searchResults ?? [];
}

/** In-page dialog: only the OTPs of the entries that match the form's frame */
export async function getPopupOTPs(): Promise<Array<OTP>> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.GetPopupOTPs
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed fetching OTPs for this page");
    }
    return resp.otps ?? [];
}

export async function redeemPopupToken(token: string): Promise<boolean> {
    const resp = await sendBackgroundMessage({
        token,
        type: BackgroundMessageType.RedeemPopupToken
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed redeeming popup token");
    }
    return !!resp.redeemed;
}

export async function searchEntriesByTerm(term: string): Promise<Array<SearchResult>> {
    const resp = await sendBackgroundMessage({
        searchTerm: term,
        type: BackgroundMessageType.SearchEntriesByTerm
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed fetching search results from desktop application");
    }
    return resp.searchResults ?? [];
}

export async function searchEntriesByURL(url: string): Promise<Array<SearchResult>> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.SearchEntriesByURL,
        url
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed fetching URL results from desktop application");
    }
    return resp.searchResults ?? [];
}
