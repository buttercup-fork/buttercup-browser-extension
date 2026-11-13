export interface LaunchButtonMeasurements {
    // Extra right padding we added to the input to make room for the button
    // (0 before it is applied). With content-box sizing it widens the input,
    // so it is taken off the measured width again.
    addedPadding: number;
    boxSizing: string;
    buttonWidth: number;
    offsetLeft: number;
    // The input's original left and right padding, before ours was added
    paddingLeft: number;
    paddingRight: number;
    // The input's current rendered width (getBoundingClientRect)
    width: number;
}

// Left position of the large launch button inside the input's offset parent.
// The width must be measured each time: a field can attach while it is still
// narrow (a login step that is not shown yet) and widen later (B-721).
export function launchButtonLeft(m: LaunchButtonMeasurements): number {
    if (m.boxSizing === "border-box") {
        return m.offsetLeft + m.width - m.buttonWidth;
    }
    return m.offsetLeft + (m.width - m.addedPadding) + m.paddingLeft - m.paddingRight;
}

/** The input as the page styles it, measured with our own padding taken off */
export interface FieldMeasurements {
    boxSizing: string;
    height: number;
    offsetLeft: number;
    offsetTop: number;
    paddingLeft: number;
    paddingRight: number;
    width: number;
}

export interface LaunchButtonGeometry {
    buttonHeight: number;
    buttonWidth: number;
    iconSize: number;
    /** The right padding to give the input so its text stays clear of the button */
    inputPaddingRight: number;
    left: number;
    top: number;
}

/**
 * Size and place the large launch button from the field's current measurements. Everything is
 * derived from them each time, never kept from when the button attached: a page can restyle the
 * field after that (an unstyled form whose stylesheet arrives later: the field grows from 21 to
 * 34 px tall and its padding from 2 to 15 px), and a button sized at attach time stays small in
 * the corner (B-783). The page's own padding is the base for ours, so its value is kept.
 */
export function launchButtonGeometry(m: FieldMeasurements): LaunchButtonGeometry {
    const buttonWidth = 0.8 * m.height;
    return {
        buttonHeight: m.height,
        buttonWidth,
        iconSize: Math.ceil(buttonWidth / 2),
        inputPaddingRight: m.paddingRight + buttonWidth,
        left: launchButtonLeft({
            addedPadding: 0,
            boxSizing: m.boxSizing,
            buttonWidth,
            offsetLeft: m.offsetLeft,
            paddingLeft: m.paddingLeft,
            paddingRight: m.paddingRight,
            width: m.width
        }),
        top: m.offsetTop
    };
}
