import React, { useEffect, useState } from "react";
import {
    createHashRouter,
    RouterProvider,
    useLoaderData
} from "react-router-dom";
import { useSingleState } from "react-obstate";
import { Navigator } from "./navigation/Navigator.js";
import { APP_STATE } from "../state/app.js";
import { ThemeProvider } from "../../shared/components/ThemeProvider.js";
import { useBodyClass } from "../hooks/document.js";
import { LaunchContextProvider } from "./contexts/LaunchContext.js";
import { useBodyThemeClass, useTheme } from "../../shared/hooks/theme.js";
import { SaveDialogPage } from "./pages/SaveDialogPage.js";
import { useCurrentTabURL } from "../hooks/tab.js";
import { usePopupSession } from "../hooks/session.js";
import { PopupPage } from "../types.js";

const ROUTER = createHashRouter([
    {
        path: "/",
        element: <ToolbarRoute />
    },
    {
        path: "/dialog",
        element: <InPageApp />,
        // Nothing in the address says which page or form this dialog serves: that comes
        // from the session the background binds to this frame
        loader: ({ request }) => {
            const url = new URL(request.url);
            const initialTab = url.searchParams.get("initial");
            return { initialTab };
        }
    },
    {
        path: "/save-dialog",
        element: <SavePromptApp />,
        loader: ({ request }) => {
            const url = new URL(request.url);
            const loginID = url.searchParams.get("login");
            return { loginID };
        }
    }
]);

export function App() {
    const theme = useTheme();
    useBodyThemeClass(theme);
    return (
        <ThemeProvider darkMode={theme === "dark"}>
            <RouterProvider router={ROUTER} />
        </ThemeProvider>
    );
}

function InPageApp() {
    const [tab, setTab] = useSingleState(APP_STATE, "tab");
    useBodyClass("in-page");
    const { initialTab } = useLoaderData() as {
        initialTab: PopupPage;
    };
    const hasSession = usePopupSession();
    useEffect(() => {
        setTab(initialTab);
    }, [initialTab]);
    if (!hasSession) return null;
    return (
        <LaunchContextProvider source="page">
            <Navigator
                activeTab={tab}
                onChangeTab={setTab}
                tabs={[
                    PopupPage.Entries,
                    PopupPage.OTPs
                ]}
            />
        </LaunchContextProvider>
    );
}

function SavePromptApp() {
    const { loginID = null } = useLoaderData() as {
        loginID: string;
    };
    useBodyClass("in-page");
    return (
        <LaunchContextProvider source="page" loginID={loginID}>
            <SaveDialogPage />
        </LaunchContextProvider>
    );
}

/**
 * The toolbar popup is only ever the top document of the browser's popup. A copy of
 * this page in a frame (a web page can frame `popup.html`) renders nothing on this
 * route: only the in-page dialog and the save prompt routes work in a frame.
 */
function ToolbarRoute() {
    if (window.parent !== window) return null;
    return <ToolbarApp />;
}

function ToolbarApp() {
    const [tab, setTab] = useSingleState(APP_STATE, "tab");
    const [loadingURL, url] = useCurrentTabURL();
    const [hasLoadedURL, setHasLoadedURL] = useState<boolean>(false);
    useEffect(() => {
        if (!loadingURL) {
            setHasLoadedURL(true);
        }
    }, [loadingURL]);
    if (!hasLoadedURL) return null;
    return (
        <LaunchContextProvider source="popup" url={url}>
            <Navigator
                activeTab={tab}
                onChangeTab={setTab}
                tabs={[
                    PopupPage.About,
                    PopupPage.Entries,
                    PopupPage.OTPs,
                    PopupPage.Vaults,
                    PopupPage.Settings
                ]}
            />
        </LaunchContextProvider>
    );
}
