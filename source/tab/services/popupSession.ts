import { Layerr } from "layerr";
import { sendBackgroundMessage } from "../../shared/services/messaging.js";
import { BackgroundMessageType } from "../types.js";

/**
 * Top frame: ask the background for the one-time token for a form that a frame has
 * registered. The token is for the popup iframe and never goes into the page's DOM
 * or through a message the page can see.
 */
export async function claimPopupToken(formID: string): Promise<string | null> {
    const resp = await sendBackgroundMessage({
        formID,
        type: BackgroundMessageType.ClaimPopupToken
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed claiming popup token");
    }
    return resp.token ?? null;
}

/** Top frame: the popup has closed, so its session (and any unused token) ends */
export async function endPopupSession(): Promise<void> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.EndPopupSession
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed ending popup session");
    }
}

/**
 * Frame that holds the form: tell the background about the form. The background
 * takes the tab, frame and URL from the browser, not from here.
 */
export async function registerPopupForm(formID: string): Promise<void> {
    const resp = await sendBackgroundMessage({
        formID,
        type: BackgroundMessageType.RegisterPopupForm
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed registering form for the popup");
    }
}
