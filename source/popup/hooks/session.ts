import { useEffect, useState } from "react";
import { redeemPopupToken } from "../queries/desktop.js";

/**
 * Whether this in-page dialog has been given a session. The content script of the top
 * frame hands the dialog a one-time token when the dialog says it is ready (a message
 * sent to this window only, with the extension's origin as the target, so the page does
 * not see it); the background binds this frame to the form the token was issued for.
 * Until then the dialog shows nothing, and a copy of this page that was framed by the
 * page itself never gets a token.
 */
export function usePopupSession(): boolean {
    const [ready, setReady] = useState<boolean>(false);
    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            if (event.source !== window.parent) return;
            if (event.data?.type !== "bcup-popup-token" || typeof event.data.token !== "string") return;
            redeemPopupToken(event.data.token)
                .then((redeemed) => {
                    if (redeemed) {
                        window.removeEventListener("message", handleMessage);
                        setReady(true);
                    }
                })
                .catch((err) => console.error(err));
        };
        window.addEventListener("message", handleMessage);
        // Carries no secret: only tells the content script that this frame has loaded
        window.parent.postMessage({ type: "bcup-popup-ready" }, "*");
        return () => {
            window.removeEventListener("message", handleMessage);
        };
    }, []);
    return ready;
}
