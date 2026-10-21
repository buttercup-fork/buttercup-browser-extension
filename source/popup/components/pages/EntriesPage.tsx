import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { Button, InputGroup, Intent, NonIdealState, Spinner } from "@blueprintjs/core";
import { SearchResult, VaultSourceStatus } from "buttercup";
import { t } from "../../../shared/i18n/trans.js";
import { useDesktopConnectionState, useEntriesForURL, useOTPs, usePopupEntries, useRecentEntries, useSearchedEntries, useVaultSources } from "../../hooks/desktop.js";
import { PreparedOTP, otpEntryKey, usePreparedOTPs } from "../../hooks/otp.js";
import { EntryItemList } from "../entries/EntryItemList.js";
import { LaunchContext } from "../contexts/LaunchContext.js";
import { fillFromPopup } from "../../queries/desktop.js";
import { trackEntryRecentUse } from "../../services/recents.js";
import { getToaster } from "../../../shared/services/notifications.js";
import { localisedErrorMessage } from "../../../shared/library/error.js";
import { DesktopConnectionState } from "../../types.js";
import { openPageForEntry } from "../../services/entry.js";
import { EntryInfoDialog } from "../entries/EntryInfoDialog.js";

interface EntriesPageProps {
    onConnectClick: () => Promise<void>;
    onReconnectClick: () => Promise<void>;
    searchTerm: string;
}

interface EntriesPageControlsProps {
    onSearchTermChange: (term: string) => void;
    searchTerm: string;
}

const Container = styled.div`
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    align-items: stretch;
`;
const Input = styled(InputGroup)`
    margin-right: 2px !important;
`;
const InvalidState = styled(NonIdealState)`
    margin-top: 28px;
`;

export function EntriesPage(props: EntriesPageProps) {
    const desktopState = useDesktopConnectionState();
    return (
        <Container>
            {desktopState === DesktopConnectionState.NotConnected && (
                <InvalidState
                    title={t("popup.vaults.no-connection.title")}
                    description={t("popup.vaults.no-connection.description")}
                    icon="offline"
                    action={(
                        <Button
                            icon="link"
                            onClick={props.onConnectClick}
                            text={t("popup.vaults.no-connection.action-text")}
                        />
                    )}
                />
            )}
            {desktopState === DesktopConnectionState.Connected && (
                <EntriesPageList {...props} />
            )}
            {desktopState === DesktopConnectionState.Pending && (
                <Spinner size={40} />
            )}
            {desktopState === DesktopConnectionState.Error && (
                <InvalidState
                    title={t("popup.connection.check-error.title")}
                    description={t("popup.connection.check-error.description")}
                    icon="error"
                    intent={Intent.DANGER}
                    action={(
                        <Button
                            icon="link"
                            onClick={props.onReconnectClick}
                            text={t("popup.vaults.no-connection.action-text")}
                        />
                    )}
                />
            )}
        </Container>
    );
}

function EntriesPageList(props: EntriesPageProps) {
    const sources = useVaultSources();
    const unlockedCount = useMemo(
        () => sources.reduce(
            (count, source) => source.state === VaultSourceStatus.Unlocked ? count + 1 : count,
            0
        ),
        [sources]
    );
    // The in-page dialog is a target for clickjacking, so it offers only the entries
    // that match the URL of the frame that holds the form (no recents, no search);
    // those stay in the toolbar popup
    const { source: popupSource, url } = useContext(LaunchContext);
    const inPage = popupSource === "page";
    const searchedEntries = useSearchedEntries(inPage ? "" : props.searchTerm);
    const sourceNames = useMemo<Record<string, string> | undefined>(() => {
        // Only worth showing which vault an entry belongs to when more than
        // one vault is connected (buttercup-browser-extension#473)
        if (sources.length <= 1) return undefined;
        return sources.reduce((output, source) => {
            output[source.id] = source.name;
            return output;
        }, {} as Record<string, string>);
    }, [sources]);
    const [selectedEntryInfo, setSelectedEntryInfo] = useState<SearchResult | null>(null);
    const toolbarURLEntries = useEntriesForURL(inPage ? null : url);
    const pageEntries = usePopupEntries(inPage);
    const urlEntries = inPage ? pageEntries : toolbarURLEntries;
    const recentEntries = useRecentEntries(!inPage);
    const [rawOTPs] = useOTPs(inPage);
    const preparedOTPs = usePreparedOTPs(rawOTPs);
    const otpsByEntry = useMemo(() => {
        const output: Record<string, PreparedOTP> = {};
        for (const otp of preparedOTPs) {
            const key = otpEntryKey(otp.sourceID, otp.entryID);
            // An entry with several OTPs shows the first one
            if (!output[key]) output[key] = otp;
        }
        return output;
    }, [preparedOTPs]);
    const handleEntryClick = useCallback((entry: SearchResult, autoLogin: boolean) => {
        if (popupSource === "page") {
            if (!entry.sourceID) return;
            fillFromPopup({ entryID: entry.id, sourceID: entry.sourceID }).catch(err => {
                console.error(err);
                getToaster().show({
                    intent: Intent.DANGER,
                    message: localisedErrorMessage(err),
                    timeout: 5000
                });
            });
            // The background tracks the recent use when it fills
            return;
        } else if (popupSource === "popup") {
            openPageForEntry(entry, autoLogin)
                .then(opened => {
                    if (!opened) {
                        getToaster().show({
                            intent: Intent.PRIMARY,
                            message: t("popup.entries.click.no-url-available"),
                            timeout: 2000
                        });
                    }
                })
                .catch(err => {
                    console.error(err);
                    getToaster().show({
                        intent: Intent.DANGER,
                        message: t("popup.entries.click.open-error", { message: localisedErrorMessage(err) }),
                        timeout: 5000
                    });
                });
        }
        trackEntryRecentUse(entry).catch(err => {
            console.error(err);
            getToaster().show({
                intent: Intent.DANGER,
                message: t("popup.entries.click.recent-set-error", { message: localisedErrorMessage(err) }),
                timeout: 5000
            });
        });
    }, [popupSource]);
    const handleEntryAutoLoginClick = useCallback((entry: SearchResult) => {
        handleEntryClick(entry, true);
    }, [handleEntryClick]);
    const handleEntryBodyClick = useCallback((entry: SearchResult) => {
        handleEntryClick(entry, false);
    }, [handleEntryClick]);
    const handleEntryInfoClick = useCallback((entry: SearchResult) => {
        setSelectedEntryInfo(entry);
    }, []);
    // Render
    return (
        <>
            {unlockedCount === 0 && (
                <InvalidState
                    title={t("popup.all-locked.title")}
                    description={t("popup.all-locked.description")}
                    icon="folder-close"
                />
            ) || searchedEntries.length > 0 && (
                <EntryItemList
                    entries={searchedEntries}
                    otpsByEntry={otpsByEntry}
                    sourceNames={sourceNames}
                    onEntryAutoClick={handleEntryAutoLoginClick}
                    onEntryClick={handleEntryBodyClick}
                    onEntryInfoClick={handleEntryInfoClick}
                />
            ) || (urlEntries.length <= 0 && recentEntries.length <= 0) && (
                <InvalidState
                    title={t("popup.no-entries.title")}
                    description={t("popup.no-entries.description")}
                    icon="clean"
                />
            ) || (
                <EntryItemList
                    entries={inPage ? { "URL Entries": urlEntries } : {
                        "URL Entries": urlEntries,
                        "Recents": recentEntries
                    }}
                    otpsByEntry={otpsByEntry}
                    sourceNames={sourceNames}
                    onEntryAutoClick={handleEntryAutoLoginClick}
                    onEntryClick={handleEntryBodyClick}
                    onEntryInfoClick={handleEntryInfoClick}
                />
            )}
            <EntryInfoDialog entry={selectedEntryInfo} onClose={() => setSelectedEntryInfo(null)} />
        </>
    );
}

export function EntriesPageControls(props: EntriesPageControlsProps) {
    const desktopState = useDesktopConnectionState();
    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const connected = desktopState === DesktopConnectionState.Connected;
    const { source: popupSource } = useContext(LaunchContext);
    // Focus the search field as soon as it becomes usable, so the popup is
    // immediately keyboard-ready (buttercup-browser-extension#474)
    useEffect(() => {
        if (connected && searchInputRef.current) {
            searchInputRef.current.focus();
        }
    }, [connected]);
    // No manual search in the in-page dialog: it offers the entries for the page only
    if (popupSource === "page") return null;
    return (
        <>
            <Input
                disabled={!connected}
                inputRef={searchInputRef}
                onChange={evt => props.onSearchTermChange(evt.target.value)}
                placeholder={t("popup.entries.search.placeholder")}
                round
                value={props.searchTerm}
            />
            <Button
                disabled={desktopState !== DesktopConnectionState.Connected}
                icon="search"
                minimal
                title={t("popup.entries.search.button")}
            />
        </>
    );
}
