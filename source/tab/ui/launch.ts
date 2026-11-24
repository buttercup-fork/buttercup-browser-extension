import { el, mount, setStyle } from "redom";
import { isWithinKnownEditor, itemIsIgnored } from "../library/disable.js";
import { CLEAR_STYLES, findBestZIndexInContainer } from "../library/styles.js";
import { onElementDismount } from "../library/dismount.js";
import { onBodyWidthResize } from "../library/resize.js";
import { launchButtonGeometry } from "../library/launchPosition.js";
import type { FieldMeasurements, LaunchButtonGeometry } from "../library/launchPosition.js";
import { getExtensionURL } from "../../shared/library/extension.js";
import BUTTON_BACKGROUND_IMAGE_RES from "../../../resources/content-button-background.png";
import INPUT_BACKGROUND_IMAGE_RES from "../../../resources/buttercup-simple-150.png";
import { InputButtonType } from "../types.js";

const BUTTON_BACKGROUND_IMAGE = getExtensionURL(BUTTON_BACKGROUND_IMAGE_RES);
const INPUT_BACKGROUND_IMAGE = getExtensionURL(INPUT_BACKGROUND_IMAGE_RES);

// How many times to back off and retry when something is already sitting
// where our button would attach, before giving up on this input entirely
// (buttercup-browser-extension#226 - injected button blocking a site's own
// button, eg. JIRA's inline controls). A low ceiling avoids retrying forever
// on inputs that are permanently occupied.
const MAX_OCCUPIED_AREA_RETRIES = 10;

export function attachLaunchButton(
    input: HTMLInputElement,
    buttonType: InputButtonType,
    onClick: (input: HTMLInputElement) => void
): void {
    if (input.dataset.bcup === "attached" || itemIsIgnored(input) || isWithinKnownEditor(input)) {
        return;
    }
    let occupiedAreaRetries = 0;
    const tryToAttach = () => {
        const bounds = input.getBoundingClientRect();
        const { width } = bounds;
        // Flag has having been attached
        input.dataset.bcup = "attached";
        // Check if we can continue
        if (width <= 0 || !input.offsetParent) {
            setTimeout(tryToAttach, 250);
            return;
        }
        if (buttonType === InputButtonType.LargeButton && buttonAreaIsOccupied(input, bounds)) {
            // Something else is already sitting where our button would go.
            // Attaching would fully cover it (it isn't just a visual
            // overlap - our button also captures pointer events), so back
            // off instead of blocking it. Retry a few times in case this
            // was a transient render (eg. the site's own button not yet
            // mounted), then leave this input without a launch button
            // rather than cover whatever is already there.
            if (occupiedAreaRetries < MAX_OCCUPIED_AREA_RETRIES) {
                occupiedAreaRetries += 1;
                setTimeout(tryToAttach, 250);
            }
            return;
        }
        if (buttonType === InputButtonType.LargeButton) {
            renderButtonStyle(input, () => onClick(input), tryToAttach, bounds);
        } else if (buttonType === InputButtonType.InnerIcon) {
            renderInternalStyle(input, () => onClick(input), bounds);
        }
    };
    tryToAttach();
}

function buttonAreaIsOccupied(input: HTMLInputElement, bounds: DOMRect): boolean {
    if (typeof document.elementsFromPoint !== "function") {
        return false;
    }
    // Approximates renderButtonStyle's own placement: the button sits at
    // the input's trailing edge, sized relative to its height.
    const buttonWidth = 0.8 * bounds.height;
    const checkX = bounds.right - buttonWidth / 2;
    const checkY = bounds.top + bounds.height / 2;
    const elements = document.elementsFromPoint(checkX, checkY);
    return elements.some((el) => {
        if (el === input || el === document.documentElement || el === document.body) {
            return false;
        }
        if (!(el instanceof HTMLElement) || el.closest("[data-bcup]")) {
            return false;
        }
        try {
            return el.matches("button, a, [role='button'], input, select, textarea, [onclick]");
        } catch (err) {
            return false;
        }
    });
}

function renderInternalStyle(input: HTMLInputElement, onClick: () => void, inputBounds: DOMRect) {
    const bounds = inputBounds || input.getBoundingClientRect();
    const { height } = bounds;
    const imageSize = height * 0.6;
    const rightOffset = 8;
    const buttonArea = imageSize + rightOffset + 4;
    const originalAutocomplete = input.getAttribute("autocomplete") ?? null;
    setStyle(input, {
        backgroundImage: `url(${INPUT_BACKGROUND_IMAGE})`,
        backgroundSize: `${imageSize}px`,
        backgroundPosition: `right ${rightOffset}px center`,
        backgroundRepeat: "no-repeat",
        paddingRight: `${buttonArea}px`
    });
    input.onclick = (event) => {
        // Only a real click opens the dialog, never a click that page script made up
        if (!event.isTrusted) return;
        if (event.offsetX >= input.offsetWidth - buttonArea) {
            event.preventDefault();
            event.stopPropagation();
            onClick();
        }
    };
    input.onmousemove = (event) => {
        if (event.offsetX >= input.offsetWidth - buttonArea) {
            input.setAttribute("autocomplete", "off");
            setStyle(input, {
                cursor: "pointer"
            });
        } else {
            if (originalAutocomplete) {
                input.setAttribute("autocomplete", originalAutocomplete);
            } else {
                input.removeAttribute("autocomplete");
            }
            setStyle(input, {
                cursor: "unset"
            });
        }
    };
}

// The page's own inline right padding of each input we pad, as it was before our first attach.
// Kept here, not on the element, so a reattach (the page removed our button) starts from the
// page's value instead of adding our padding on top of our padding.
const pageInlinePadding = new WeakMap<HTMLInputElement, { value: string; priority: string }>();

function rememberPageInlinePadding(input: HTMLInputElement): { value: string; priority: string } {
    let saved = pageInlinePadding.get(input);
    if (!saved) {
        saved = {
            value: input.style.getPropertyValue("padding-right"),
            priority: input.style.getPropertyPriority("padding-right")
        };
        pageInlinePadding.set(input, saved);
    }
    return saved;
}

/**
 * Measure the input as the page styles it now and give it the right padding for the button. Our
 * padding is taken off for the read, so the page's own padding (which can change after we attach)
 * is seen. The input's transitions are off while we do this: on a page that animates padding
 * (`transition: all`), the read would return a value partway back to our padding instead of the
 * page's, and each measurement would add the button's width on top of the last one, so the
 * padding grew without end and pushed the field's text, or the field itself, aside
 */
function measureAndPadField(
    input: HTMLInputElement,
    pagePadding: { value: string; priority: string }
): { geometry: LaunchButtonGeometry; measured: FieldMeasurements } {
    const { style } = input;
    const pageTransition = {
        value: style.getPropertyValue("transition-property"),
        priority: style.getPropertyPriority("transition-property")
    };
    style.setProperty("transition-property", "none", "important");
    try {
        style.setProperty("padding-right", pagePadding.value, pagePadding.priority);
        const { width, height } = input.getBoundingClientRect();
        const { boxSizing, paddingLeft, paddingRight } = window.getComputedStyle(input, null);
        const measured: FieldMeasurements = {
            boxSizing,
            height,
            offsetLeft: input.offsetLeft,
            offsetTop: input.offsetTop,
            paddingLeft: parseInt(paddingLeft, 10) || 0,
            paddingRight: parseInt(paddingRight, 10) || 0,
            width
        };
        const geometry = launchButtonGeometry(measured);
        style.setProperty("padding-right", `${geometry.inputPaddingRight}px`);
        // Let the browser apply our padding while transitions are still off, so putting the
        // page's transitions back starts none
        void window.getComputedStyle(input, null).paddingRight;
        return { geometry, measured };
    } finally {
        style.setProperty("transition-property", pageTransition.value, pageTransition.priority);
    }
}

function renderButtonStyle(
    input: HTMLInputElement,
    onClick: () => void,
    reattachCB: () => void,
    _inputBounds: DOMRect
) {
    const pagePadding = rememberPageInlinePadding(input);
    const { borderTopLeftRadius, borderBottomLeftRadius } = window.getComputedStyle(input, null);
    // Measures the field and gives it our padding
    let { geometry } = measureAndPadField(input, pagePadding);
    const buttonZ = findBestZIndexInContainer(input.offsetParent as HTMLElement);
    // Update input style
    updateOffsetParentPositioning(input.offsetParent as HTMLElement);
    // Create and add button
    const button = el("button", {
        type: "button",
        tabIndex: -1,
        style: {
            ...CLEAR_STYLES,
            position: "absolute",
            width: `${geometry.buttonWidth}px`,
            height: `${geometry.buttonHeight}px`,
            left: `${geometry.left}px`,
            top: `${geometry.top}px`,
            borderRadius: `0 ${borderTopLeftRadius} ${borderBottomLeftRadius} 0`,
            background: `rgb(0, 183, 172) url(${BUTTON_BACKGROUND_IMAGE})`,
            backgroundSize: `${geometry.iconSize}px`,
            backgroundRepeat: "no-repeat",
            backgroundPosition: "50% 50%",
            border: "1px solid rgb(0, 155, 145)",
            cursor: "pointer",
            zIndex: buttonZ,
            outline: "none"
        }
    });
    button.onclick = (event) => {
        // Only a real click opens the dialog, never a click that page script made up
        if (!event.isTrusted) return;
        event.preventDefault();
        event.stopPropagation();
        // toggleInputDialog(input, DIALOG_TYPE_ENTRY_PICKER);
        onClick();
    };
    // @ts-ignore
    mount(input.offsetParent, button);
    let hidden = false;
    let resizeObserver: ResizeObserver | null = null;
    const setHidden = (hide: boolean) => {
        if (hide === hidden) return;
        hidden = hide;
        setStyle(button, { display: hide ? "none" : "" });
    };
    const reprocessButton = () => {
        try {
            if (!button.isConnected) {
                // The page removed our button; the dismount handler takes over
                return;
            }
            if (!input.isConnected || !input.offsetParent) {
                // The input is hidden (a collapsed panel, an inactive tab) or
                // was removed from the page, while the container holding our
                // button may still be visible. Hide the button rather than
                // leave it floating over unrelated content (B-745). This runs
                // every tick, so the button comes back as soon as the input
                // is rendered again.
                setHidden(true);
                return;
            }
            // Measure the field again, as the page styles it now: it may have
            // attached while narrow and widened since (B-721), or been
            // restyled after we attached (its stylesheet arrived later), so
            // its height and padding changed too (B-783)
            const result = measureAndPadField(input, pagePadding);
            geometry = result.geometry;
            const { measured } = result;
            if (measured.width <= 0 || measured.height <= 0) {
                setHidden(true);
                return;
            }
            const offsetParent = input.offsetParent as HTMLElement;
            if (button.parentElement !== offsetParent) {
                // offsetLeft/offsetTop are now relative to a different
                // container (an ancestor became positioned, or the input was
                // moved), so follow the input into it (B-745)
                updateOffsetParentPositioning(offsetParent);
                setStyle(button, { zIndex: findBestZIndexInContainer(offsetParent) });
                offsetParent.appendChild(button);
            }
            setStyle(button, {
                top: `${geometry.top}px`,
                left: `${geometry.left}px`,
                width: `${geometry.buttonWidth}px`,
                height: `${geometry.buttonHeight}px`,
                backgroundSize: `${geometry.iconSize}px`
            });
            setHidden(false);
        } catch (err) {
            teardown();
        }
    };
    const teardown = () => {
        clearInterval(reprocessInterval);
        removeOnBodyWidthResize();
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        resizeObserver?.disconnect();
    };
    // Browsers throttle setInterval heavily in background tabs (down to
    // roughly once a minute), so a layout shift that happens while this tab
    // is hidden only gets corrected once the throttled timer next fires -
    // visible as the button "jumping" once you switch back
    // (buttercup-browser-extension#499). Reposition immediately instead of
    // waiting for that.
    const handleVisibilityChange = () => {
        if (document.visibilityState === "visible") {
            reprocessButton();
        }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    const removeOnBodyWidthResize = onBodyWidthResize(reprocessButton);
    const reprocessInterval = setInterval(reprocessButton, 1250);
    // React when the field itself changes size (restyled, or hidden by the
    // page: its border box drops to zero) instead of waiting up to a tick,
    // during which the button floated where the field had been (B-783). The
    // interval stays as the fallback for moves that do not resize the field.
    // The callback can change only our padding back to the value it already
    // had, so it settles after one run.
    if (typeof ResizeObserver === "function") {
        resizeObserver = new ResizeObserver(() => reprocessButton());
        resizeObserver.observe(input, { box: "border-box" });
    }
    const watchDismount = () =>
        onElementDismount(button, () => {
            if (button.isConnected) {
                // We moved it into the input's new offset parent: keep watching
                watchDismount();
                return;
            }
            // The page removed the button: stop this one's timers before
            // attaching a fresh one, so two never run for the same input
            teardown();
            reattachCB();
        });
    watchDismount();
    reprocessButton();
}

function updateOffsetParentPositioning(offsetParent: HTMLElement): void {
    const { position: computedPosition } = window.getComputedStyle(offsetParent, null);
    const position = computedPosition || offsetParent.style.position || "static";
    if (position === "static") {
        setStyle(offsetParent, {
            position: "relative"
        });
    }
}
