import { LoginTarget } from "@buttercup/locust";
import { SearchResult } from "buttercup";
import { Layerr } from "layerr";
import { sendBackgroundMessage } from "../../shared/services/messaging.js";
import { BackgroundMessageType } from "../types.js";
import { searchResultToOTP } from "../../shared/library/otp.js";
import { fillAndSubmit, formStaysOnOrigin } from "../library/autoLoginFill.js";
import { log } from "./log.js";

async function getAutoLogin(): Promise<SearchResult | null> {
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
    const entry = await getAutoLogin();
    if (!entry) return;
    const submitted = await fillAndSubmit(loginTarget, {
        username: entry.properties.username,
        password: entry.properties.password,
        otp: loginTarget.otpField ? searchResultToOTP(entry) : null
    });
    if (!submitted) {
        log("auto-login not submitted: the form's action is on another origin");
    }
}
