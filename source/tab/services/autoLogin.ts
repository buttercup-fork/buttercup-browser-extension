import { LoginTarget } from "@buttercup/locust";
import { Layerr } from "layerr";
import { sendBackgroundMessage } from "../../shared/services/messaging.js";
import { AutoLoginCredentials, BackgroundMessageType } from "../types.js";
import { fillAndSubmit, formStaysOnOrigin } from "../library/autoLoginFill.js";
import { log } from "./log.js";

async function getAutoLogin(): Promise<AutoLoginCredentials | null> {
    const resp = await sendBackgroundMessage({
        type: BackgroundMessageType.GetAutoLoginForTab
    });
    if (resp.error) {
        throw new Layerr(resp.error, "Failed fetching auto-login data");
    }
    return resp.autoLogin ?? null;
}

export async function processTargetAutoLogin(loginTarget: LoginTarget): Promise<void> {
    // Before asking: the background hands the entry out once, so a form that is
    // refused here leaves it for a form in this frame that stays on the origin (B-660)
    if (!formStaysOnOrigin(loginTarget)) return;
    const credentials = await getAutoLogin();
    if (!credentials) return;
    const submitted = await fillAndSubmit(loginTarget, {
        username: credentials.username,
        password: credentials.password,
        otp: loginTarget.otpField ? credentials.otp : null
    });
    if (!submitted) {
        log("auto-login not submitted: the form's action is on another origin");
    }
}
