import { el, mount, setStyle, unmount } from "redom";
import { getExtensionURL } from "../../shared/library/extension.js";
import { BRAND_COLOUR_DARK } from "../../shared/symbols.js";
import { onBodyResize } from "../library/resize.js";
import { onElementDismount } from "../library/dismount.js";
import { claimPopupToken, endPopupSession } from "../services/popupSession.js";
import { FORM } from "../state/form.js";
import { ElementRect, InputType, PopupPage } from "../types.js";
import { VisibilityGuard, raiseToTopLayer, watchDialogVisibility } from "../library/visibilityGuard.js";

interface LastPopup {
    cleanup: () => void;
    guard: VisibilityGuard;
    host: HTMLElement;
    inputRect: ElementRect;
    popup: HTMLElement;
}

const CLEAR_STYLES = {
    margin: "0px",
    minWidth: "0px",
    minHeight: "0px",
    padding: "0px"
};
const POPUP_HEIGHT = 300;
const POPUP_WIDTH = 320;

let __popup: LastPopup | null = null;

function buildNewPopup(inputRect: ElementRect, forInputType: InputType) {
    const formID = FORM.targetFormID || "";
    const initialPage = forInputType === InputType.OTP ? PopupPage.OTPs : PopupPage.Entries;
    // Nothing about the page or the form in the address: the dialog gets that from a
    // session that the background binds to it once it redeems its token
    const popupURL = getExtensionURL(`popup.html#/dialog?initial=${initialPage}`);
    const popupLocation = new URL(popupURL);
    const popupOrigin = `${popupLocation.protocol}//${popupLocation.host}`;
    const frame = el("iframe", {
        style: {
            width: "100%",
            height: "100%"
        },
        src: popupURL,
        frameBorder: "0"
    });
    const container = el(
        "div",
        {
            style: {
                ...CLEAR_STYLES,
                background: "#fff",
                borderRadius: "6px",
                overflow: "hidden",
                border: `2px solid ${BRAND_COLOUR_DARK}`,
                width: `${POPUP_WIDTH}px`,
                height: `${POPUP_HEIGHT}px`,
                minWidth: `${POPUP_WIDTH}px`,
                position: "absolute",
                zIndex: 9999999
            }
        },
        frame
    );
    // The container sits in a closed shadow root so that page scripts cannot reach the
    // iframe through the DOM (this is extra cover: the token never depends on it)
    // The host goes into the browser's top layer (B-597) when the Popover API is there:
    // these styles undo the browser's own popover styles so the box keeps its page
    // coordinates (in the top layer the host is placed against the whole document)
    const host = el("div", {
        style: {
            ...CLEAR_STYLES,
            background: "transparent",
            border: "0px",
            height: "0px",
            inset: "auto",
            left: "0px",
            overflow: "visible",
            position: "absolute",
            top: "0px",
            width: "0px"
        }
    });
    const shadowRoot = host.attachShadow({ mode: "closed" });
    shadowRoot.appendChild(container);
    // Hand-over: when the dialog says it has loaded, give it a one-time token in a
    // message to its own window with the extension's origin as the target. A message
    // to the iframe's window is not delivered to the page.
    const handleFrameMessage = (event: MessageEvent) => {
        const frameWindow = frame.contentWindow;
        if (!frameWindow || event.source !== frameWindow || event.data?.type !== "bcup-popup-ready") {
            return;
        }
        window.removeEventListener("message", handleFrameMessage);
        claimPopupToken(formID)
            .then((token) => {
                if (!token) {
                    closePopup();
                    return;
                }
                frameWindow.postMessage({ token, type: "bcup-popup-token" }, popupOrigin);
            })
            .catch((err) => {
                console.error(err);
                closePopup();
            });
    };
    window.addEventListener("message", handleFrameMessage);
    mount(document.body, host);
    // Above every ordinary page element, so no see-through decoy can lie over it, and
    // watched while open: the background asks before every fill (B-597)
    raiseToTopLayer(host);
    const guard = watchDialogVisibility(host, container, { height: POPUP_HEIGHT, width: POPUP_WIDTH });
    // If the page takes the dialog out of the DOM, end its session as well
    onElementDismount(host, closePopup);
    const removeBodyResizeListener = onBodyResize(() => updatePopupPosition((__popup as LastPopup).inputRect));
    document.body.addEventListener("click", closePopup, false);
    __popup = {
        cleanup: () => {
            guard.stop();
            window.removeEventListener("message", handleFrameMessage);
            removeBodyResizeListener();
            document.body.removeEventListener("click", closePopup, false);
        },
        guard,
        host,
        inputRect,
        popup: container
    };
    updatePopupPosition(inputRect);
}

export function closePopup() {
    if (!__popup) return;
    __popup.cleanup();
    try {
        unmount(document.body, __popup.host);
    } catch (err) {
        // The page has already removed it
    }
    __popup = null;
    FORM.targetFormID = null;
    // The dialog's session ends with the dialog, not only when something was filled
    endPopupSession().catch((err) => console.error(err));
}

/**
 * Whether the in-page dialog is open and has been fully visible for long enough
 * for a fill to go ahead (B-597). The reason is for the log only.
 */
export function popupVisibleForFill(): { reason: string | null; visible: boolean } {
    if (!__popup) return { reason: "no-dialog", visible: false };
    const visible = __popup.guard.isStable();
    return { reason: visible ? null : __popup.guard.lastReason(), visible };
}

export function togglePopup(inputRect: ElementRect, forInputType: InputType) {
    if (__popup === null) {
        buildNewPopup(inputRect, forInputType);
    } else {
        // Tear down
        closePopup();
    }
}

export function updatePopupPosition(inputRect: ElementRect): void {
    if (!__popup) return;
    __popup.inputRect = inputRect;
    setStyle(__popup.popup, {
        left: `${inputRect.x}px`,
        top: `${inputRect.y + inputRect.height + 2}px`
    });
}
