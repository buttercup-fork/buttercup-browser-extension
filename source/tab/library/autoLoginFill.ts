/**
 * The parts of a Locust login target that auto-login uses. Each fill types
 * its text in a character at a time and resolves when it has finished.
 */
export interface AutoLoginTarget {
    fillOTP(otp: string): Promise<void>;
    fillPassword(password: string): Promise<void>;
    fillUsername(username: string): Promise<void>;
    submit(): Promise<void>;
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
 * @param loginTarget The target to fill and submit
 * @param details What to enter; empty or missing parts are left alone
 */
export async function fillAndSubmit(loginTarget: AutoLoginTarget, details: AutoLoginDetails): Promise<void> {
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
    await loginTarget.submit();
}
