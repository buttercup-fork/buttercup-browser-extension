import { FORM } from "../state/form.js";
import { fillFormDetails } from "./form.js";
import { closeDialog } from "../ui/saveDialog.js";
import { closePopup, popupVisibleForFill } from "../ui/popup.js";
import { getExtensionAPI } from "../../shared/extension.js";
import { findSenderFrame } from "../library/frames.js";
import { FrameEventType, TabEvent, TabEventType } from "../types.js";

export async function initialise() {
    const browser = getExtensionAPI();
    browser.runtime.onMessage.addListener(handleTabMessage);
}

function handleTabMessage(
    payload: unknown,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response: { handled: boolean; reason?: string | null }) => void
) {
    // Only this extension's own background sends these; credentials for a fill arrive
    // here and nowhere else (never through a message the page can see)
    if (sender.id !== getExtensionAPI().runtime.id) {
        return;
    }
    if (
        !payload ||
        typeof payload !== "object" ||
        Object.values(TabEventType).includes((payload as any).type) === false
    ) {
        return;
    }
    const event = payload as TabEvent;
    if (event.type === TabEventType.CloseSaveDialog) {
        closeDialog();
    } else if (event.type === TabEventType.CheckPopupVisible) {
        // Asked by the background before every fill from the in-page dialog (B-597)
        const { reason, visible } = popupVisibleForFill();
        sendResponse({ handled: visible, reason });
    } else if (event.type === TabEventType.ClosePopup) {
        closePopup();
        // The background waits for an answer (the browser reports "port closed" otherwise)
        sendResponse({ handled: true });
    } else if (event.type === TabEventType.FillForm) {
        const { formID } = event;
        if (formID && formID === FORM.currentFormID && FORM.currentLoginTarget) {
            fillFormDetails({
                formID,
                inputDetails: event.inputDetails,
                type: FrameEventType.FillForm
            });
            sendResponse({ handled: true });
        } else {
            sendResponse({ handled: false });
        }
    }
}

/**
 * Window messages from the content script of a child frame (they carry no credentials).
 * Only a real message from one of this document's own same-origin iframes is passed on,
 * with that iframe (B-600): the page, an opener or any other window cannot send one.
 */
export function listenForTabEvents(callback: (event: TabEvent, frame: HTMLIFrameElement) => void) {
    window.addEventListener("message", (event: MessageEvent<any>) => {
        if (!event.data?.type || !Object.values(TabEventType).includes(event.data.type)) {
            return;
        }
        const frame = findSenderFrame(event, window.location.origin, document.getElementsByTagName("iframe"));
        if (!frame) return;
        callback(event.data as TabEvent, frame);
    });
}

// Only to a parent on this frame's own origin ("/"), the only kind that accepts it (B-600)
export function sendTabEvent(event: TabEvent, destination: Window): void {
    destination.postMessage(event, "/");
}
