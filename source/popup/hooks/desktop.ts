import { Intent } from "@blueprintjs/core";
import { SearchResult } from "buttercup";
import { useCallback, useEffect, useState } from "react";
import { useAsync, useAsyncWithTimer } from "../../shared/hooks/async.js";
import { t } from "../../shared/i18n/trans.js";
import { localisedErrorMessage } from "../../shared/library/error.js";
import { getToaster } from "../../shared/services/notifications.js";
import { connectionCheckFailedToast } from "../library/connectionToast.js";
import {
    getDesktopConnectionAvailable,
    getOTPs,
    getPopupEntries,
    getPopupOTPs,
    getRecentEntries,
    getVaultSources,
    searchEntriesByTerm,
    searchEntriesByURL
} from "../queries/desktop.js";
import { DesktopConnectionState, OTP, VaultSourceDescription } from "../types.js";

const OTPS_UPDATE_DELAY = 7500;
const SEARCH_DEBOUNCE = 600;
const SOURCES_UPDATE_DELAY = 3500;

export function useDesktopConnectionState(): DesktopConnectionState {
    const checkConnection = useCallback(async () => {
        const isAvailable = await getDesktopConnectionAvailable();
        return isAvailable;
    }, []);
    const { value, error } = useAsync(checkConnection, [checkConnection]);
    useEffect(() => {
        if (!error) return;
        console.error(error);
        const { key, message } = connectionCheckFailedToast(t, localisedErrorMessage(error));
        getToaster().show(
            {
                intent: Intent.DANGER,
                message,
                timeout: 5000
            },
            key
        );
    }, [error]);
    if (error) {
        return DesktopConnectionState.Error;
    } else if (value === true) {
        return DesktopConnectionState.Connected;
    } else if (value === false) {
        return DesktopConnectionState.NotConnected;
    }
    return DesktopConnectionState.Pending;
}

export function useEntriesForURL(url: string | null): Array<SearchResult> {
    const performSearch = useCallback(async () => {
        if (!url) return [];
        const results = await searchEntriesByURL(url);
        return results;
    }, [url]);
    const { value, error } = useAsync(performSearch, [performSearch]);
    useEffect(() => {
        if (!error) return;
        console.error(error);
        getToaster().show({
            intent: Intent.DANGER,
            message: t("error.desktop.search-failed", { message: localisedErrorMessage(error) }),
            timeout: 5000
        });
    }, [error]);
    return value === null ? [] : value;
}

/**
 * Use all available OTP items
 * @returns A tuple: First the list of OTPs, second a loading state
 */
export function useOTPs(forPageDialog: boolean = false): [Array<OTP>, boolean] {
    // The in-page dialog only gets the OTPs of entries that match its form's frame
    const getItems = useCallback(forPageDialog ? getPopupOTPs : getOTPs, [forPageDialog]);
    const { value: rawOTPs, loading, error } = useAsyncWithTimer(getItems, OTPS_UPDATE_DELAY, [getItems]);
    const [otps, setOTPs] = useState<Array<OTP>>([]);
    useEffect(() => {
        if (!error) return;
        console.error(error);
        getToaster().show({
            intent: Intent.DANGER,
            message: t("error.desktop.otps-fetch-failed", { message: localisedErrorMessage(error) }),
            timeout: 5000
        });
    }, [error]);
    useEffect(() => {
        if ((error || !rawOTPs) && otps.length > 0) {
            setOTPs([]);
            return;
        }
        if (
            Array.isArray(rawOTPs) &&
            (rawOTPs.length !== otps.length ||
                rawOTPs.some(
                    (raw) =>
                        !otps.find(
                            (otp) =>
                                raw.entryID === otp.entryID &&
                                raw.otpURL === otp.otpURL &&
                                raw.sourceID === otp.sourceID
                        )
                ))
        ) {
            setOTPs(rawOTPs);
        }
    }, [rawOTPs, otps, error]);
    return [otps, loading];
}

/**
 * The entries the in-page dialog may offer: the ones that match the URL of the frame
 * that holds the form, decided by the background from the dialog's session
 */
export function usePopupEntries(enabled: boolean): Array<SearchResult> {
    const performSearch = useCallback(async () => (enabled ? getPopupEntries() : []), [enabled]);
    const { value, error } = useAsync(performSearch, [performSearch]);
    useEffect(() => {
        if (!error) return;
        console.error(error);
        getToaster().show({
            intent: Intent.DANGER,
            message: t("error.desktop.search-failed", { message: localisedErrorMessage(error) }),
            timeout: 5000
        });
    }, [error]);
    return value === null ? [] : value;
}

export function useRecentEntries(enabled: boolean = true): Array<SearchResult> {
    const performSearch = useCallback(async () => (enabled ? getRecentEntries() : []), [enabled]);
    const { value, error } = useAsync(performSearch, [performSearch]);
    useEffect(() => {
        if (!error) return;
        console.error(error);
        getToaster().show({
            intent: Intent.DANGER,
            message: t("error.desktop.search-failed", { message: localisedErrorMessage(error) }),
            timeout: 5000
        });
    }, [error]);
    return value === null ? [] : value;
}

export function useSearchedEntries(term: string): Array<SearchResult> {
    const [currentTerm, setCurrentTerm] = useState<string>("");
    const performSearch = useCallback(async () => {
        if (/^\s*$/.test(currentTerm)) return [];
        const results = await searchEntriesByTerm(currentTerm);
        return results;
    }, [currentTerm]);
    const { value, error } = useAsync(performSearch, [performSearch]);
    useEffect(() => {
        if (!error) return;
        console.error(error);
        getToaster().show({
            intent: Intent.DANGER,
            message: t("error.desktop.search-failed", { message: localisedErrorMessage(error) }),
            timeout: 5000
        });
    }, [error]);
    useEffect(() => {
        const timeout = setTimeout(() => {
            setCurrentTerm(term);
        }, SEARCH_DEBOUNCE);
        return () => {
            clearTimeout(timeout);
        };
    }, [term]);
    return value === null ? [] : value;
}

export function useVaultSources(): Array<VaultSourceDescription> {
    const getSources = useCallback(getVaultSources, []);
    const { value: sources, error } = useAsyncWithTimer(getSources, SOURCES_UPDATE_DELAY, [getSources]);
    useEffect(() => {
        if (!error) return;
        console.error(error);
        getToaster().show({
            intent: Intent.DANGER,
            message: t("error.desktop.sources-fetch-failed", { message: localisedErrorMessage(error) }),
            timeout: 5000
        });
    }, [error]);
    return sources === null || error ? [] : sources;
}
