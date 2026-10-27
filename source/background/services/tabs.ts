import { getExtensionAPI } from "../../shared/extension.js";
import { TabEvent } from "../types.js";

/**
 * Send a message to one frame of one tab (the content script in it)
 */
export function sendFrameMessage(
    tabID: number,
    frameId: number,
    payload: TabEvent
): Promise<{ handled: boolean; reason?: string | null } | undefined> {
    // The callback style of the `chrome` namespace works in Chromium and in Firefox
    return new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(tabID, payload, { frameId }, (response) => {
            const err = chrome.runtime.lastError;
            if (err) {
                reject(new Error(err.message));
                return;
            }
            resolve(response);
        });
    });
}

export async function sendTabsMessage(payload: TabEvent, tabIDs: Array<number> | null = null): Promise<void> {
    const browser = getExtensionAPI();
    const targetTabIDs = Array.isArray(tabIDs)
        ? tabIDs
        : (
              await browser.tabs.query({
                  status: "complete"
              })
          ).reduce((output: Array<number>, tab) => {
              if (!tab.id) return output;
              return [...output, tab.id];
          }, []);
    await Promise.all(
        targetTabIDs.map(async (tabID) => {
            browser.tabs.sendMessage(tabID, payload);
        })
    );
}
