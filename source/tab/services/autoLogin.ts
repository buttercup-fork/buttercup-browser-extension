import { LoginTarget } from "@buttercup/locust";
import { SearchResult } from "buttercup";
import { Layerr } from "layerr";
import { sendBackgroundMessage } from "../../shared/services/messaging.js";
import { BackgroundMessageType } from "../types.js";
import { searchResultToOTP } from "../../shared/library/otp.js";
import { fillAndSubmit } from "../library/autoLoginFill.js";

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
    const entry = await getAutoLogin();
    if (!entry) return;
    await fillAndSubmit(loginTarget, {
        username: entry.properties.username,
        password: entry.properties.password,
        otp: loginTarget.otpField ? searchResultToOTP(entry) : null
    });
}
