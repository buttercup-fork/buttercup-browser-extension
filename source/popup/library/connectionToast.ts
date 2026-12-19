type Translate = (key: string, options?: Record<string, unknown>) => string;

// One key for every failed check, so a later failure replaces the toast instead of adding one.
// It used to be btoa(message), which throws on any character above U+00FF (the arrow in the
// "can't reach the desktop app" text), and the error replaced the whole dialog (B-931).
const CONNECTION_CHECK_FAILED_KEY = "desktop-connection-check-failed";

export interface ConnectionCheckFailedToast {
    key: string;
    message: string;
}

/**
 * The toast that reports a failed desktop connection check
 * @param translate The translation function
 * @param errorMessage The (translated) reason the check failed
 */
export function connectionCheckFailedToast(translate: Translate, errorMessage: string): ConnectionCheckFailedToast {
    return {
        key: CONNECTION_CHECK_FAILED_KEY,
        message: translate("error.desktop.connection-check-failed", { message: errorMessage })
    };
}
