import { ulid } from "ulidx";
import { getElementRectInDocument, recalculateRectForIframe } from "../library/position.js";
import { FORM } from "../state/form.js";
import { FRAME } from "../state/frame.js";
import { closePopup, togglePopup } from "../ui/popup.js";
import { waitAndAttachLaunchButtons } from "./formDetection.js";
import { listenForTabEvents, sendTabEvent } from "./messaging.js";
import { registerPopupForm } from "./popupSession.js";
import { findIframeForWindow } from "../library/frames.js";
import { FrameEvent, FrameEventType, TabEventType } from "../types.js";

// Some sites (notably Microsoft/Okta-style multi-step SSO forms) gate their
// "Next"/submit button on keyboard events rather than on the input's value,
// `input` or `change` events - all of which Locust already dispatches while
// filling. A trailing keydown/keyup nudges those validators the same way a
// real keypress (e.g. selecting the field and pressing Ctrl+C) does.
function nudgeFieldValidation(input: HTMLInputElement | null | undefined) {
    if (!input) return;
    for (const eventType of ["keydown", "keyup"]) {
        input.dispatchEvent(new KeyboardEvent(eventType, { bubbles: true, cancelable: true, key: "Unidentified" }));
    }
}

export function fillFormDetails(frameEvent: FrameEvent): void {
    const { currentLoginTarget: loginTarget } = FORM;
    const { inputDetails } = frameEvent;
    if (!inputDetails) {
        throw new Error("No input details for form fill action");
    }
    if (!loginTarget) {
        throw new Error("No login target found");
    }
    // Locust types characters in with a small per-character delay, so
    // awaiting these before closing the popup (as this used to) made the
    // popup visibly hang open for the whole fill. Let each field type out
    // and nudge independently in the background instead, closing straight
    // away like before the keyboard nudge was added.
    if (inputDetails.username) {
        loginTarget.fillUsername(inputDetails.username).then(() => nudgeFieldValidation(loginTarget.usernameField));
    }
    if (inputDetails.password) {
        loginTarget.fillPassword(inputDetails.password).then(() => nudgeFieldValidation(loginTarget.passwordField));
    }
    if (inputDetails.otp) {
        loginTarget.fillOTP(inputDetails.otp).then(() => nudgeFieldValidation(loginTarget.otpField));
    }
    FORM.currentFormID = null;
    FORM.currentLoginTarget = null;
    closePopup();
}

export async function initialise() {
    // Watch for forms
    await waitAndAttachLaunchButtons(async (input, loginTarget, inputType) => {
        const formID = ulid();
        FORM.currentFormID = formID;
        FORM.currentLoginTarget = loginTarget;
        // Tell the background which form this is. It takes the tab, frame and URL
        // from the browser, and decides from them which entries the dialog may offer
        // and where a fill goes; the credentials never come back through the page.
        try {
            await registerPopupForm(formID);
        } catch (err) {
            console.error(err);
            return;
        }
        if (FRAME.isTop) {
            FORM.targetFormID = formID;
            togglePopup(getElementRectInDocument(input), inputType);
        } else {
            sendTabEvent(
                {
                    type: TabEventType.OpenPopupDialog,
                    formID,
                    inputPosition: getElementRectInDocument(input),
                    inputType
                },
                window.parent
            );
        }
    });
    // Listen for tab-specific events (they carry no credentials)
    listenForTabEvents((tabEvent) => {
        if (tabEvent.type === TabEventType.OpenPopupDialog) {
            if (!tabEvent.sourceURL) {
                console.error("No source URL provided");
                return;
            }
            if (!tabEvent.inputPosition) {
                console.error("No input position provided");
                return;
            }
            if (!tabEvent.inputType) {
                console.error("No input type provided");
                return;
            }
            // Re-calculate based upon the iframe the message came from
            const frame = findIframeForWindow(tabEvent.sourceURL);
            if (!frame) {
                console.error("Failed presening Buttercup popup: Could not trace iframe nesting");
                return;
            }
            const newPosition = recalculateRectForIframe(tabEvent.inputPosition, frame);
            // Show if top, or pass on to the next frame above
            if (FRAME.isTop) {
                FORM.targetFormID = tabEvent.formID ?? null;
                togglePopup(newPosition, tabEvent.inputType);
            } else {
                sendTabEvent(
                    {
                        ...tabEvent,
                        inputPosition: newPosition
                    },
                    window.parent
                );
            }
        }
    });
}
