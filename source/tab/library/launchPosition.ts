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
