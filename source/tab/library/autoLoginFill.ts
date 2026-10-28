/**
 * The parts of a Locust login target that auto-login uses. Each fill types
 * its text in a character at a time and resolves when it has finished.
 */
export interface AutoLoginTarget {
    fillOTP(otp: string): Promise<void>;
    fillPassword(password: string): Promise<void>;
    fillUsername(username: string): Promise<void>;
    // Locust: whether submitting could send the form to another origin (B-656)
    readonly hasCrossOriginAction?: boolean;
    submit(): Promise<void>;
}

/**
 * Whether auto-login may fill and submit this form (B-660): only when Locust says
 * that submitting it stays on the page's origin. Fails closed: a Locust without the
 * check (the property is missing) counts as "might leave the origin".
 */
export function formStaysOnOrigin(loginTarget: AutoLoginTarget): boolean {
    return loginTarget.hasCrossOriginAction === false;
}

export interface AutoLoginDetails {
    otp?: string | null;
    password?: string | null;
    username?: string | null;
}

/**
 * Fill the login form and then submit it. The fills run side by side, as
 * they always did, but the form is submitted only once all of them have
 * finished: submitting while they were still typing sent the first character
 * of the username and of the password.
 * Nothing is filled when the form could send the credentials to another origin,
 * and nothing is submitted when the page changed that while the fields were typed.
 * @param loginTarget The target to fill and submit
 * @param details What to enter; empty or missing parts are left alone
 * @returns Whether the form was submitted
 */
export async function fillAndSubmit(loginTarget: AutoLoginTarget, details: AutoLoginDetails): Promise<boolean> {
    if (!formStaysOnOrigin(loginTarget)) return false;
    const fills: Array<Promise<void>> = [];
    if (details.username) {
        fills.push(loginTarget.fillUsername(details.username));
    }
    if (details.password) {
        fills.push(loginTarget.fillPassword(details.password));
    }
    if (details.otp) {
        fills.push(loginTarget.fillOTP(details.otp));
    }
    await Promise.all(fills);
    if (!formStaysOnOrigin(loginTarget)) return false;
    await loginTarget.submit();
    return true;
}
