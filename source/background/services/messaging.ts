import { Layerr } from "layerr";
import { EntryURLType, VaultSourceID, VaultSourceStatus, getEntryURLs } from "buttercup";
import { getExtensionAPI } from "../../shared/extension.js";
import {
    authenticateBrowserAccess,
    getEntrySearchResults,
    getOTPs,
    getVaultSources,
    getVaultsTree,
    hasConnection,
    initiateConnection,
    promptSourceLock,
    promptSourceUnlock,
    saveExistingEntry,
    saveNewEntry,
    searchEntriesByTerm,
    searchEntriesByURL,
    testAuth
} from "./desktop/actions.js";
import { clearLocalStorage, removeLocalValue, setLocalValue } from "./storage.js";
import { errorToString } from "../../shared/library/error.js";
import {
    clearCredentials,
    credentialsAlreadyStored,
    getAllCredentials,
    getCredentialsForID,
    getLastCredentials,
    stopPromptForID,
    updateUsedCredentials
} from "./loginMemory.js";
import { getConfig, updateConfigValue } from "./config.js";
import { disableLoginsOnDomain, getDisabledDomains, removeDisabledFlagForDomain } from "./disabledDomains.js";
import { log } from "./log.js";
import { resetInitialisation, waitForInitialisation } from "./init.js";
import { getRecents, trackRecentUsage } from "./recents.js";
import { openEntryPageInNewTab } from "./entry.js";
import { getAutoLoginForTab, registerAutoLogin } from "./autoLogin.js";
import { extractDomainFromCredentials } from "../library/domain.js";
import {
    BackgroundMessage,
    BackgroundMessageType,
    BackgroundResponse,
    LocalStorageItem,
    TabEventType
} from "../types.js";
import { markNotificationRead } from "./notifications.js";
import { createNewTab, getExtensionURL } from "../../shared/library/extension.js";
import { sendFrameMessage, sendTabsMessage } from "./tabs.js";
import { getPopupSessions } from "./popupSessions.js";
import { isMessageAllowedForSender, mayReadSavedLogin, type SenderKind } from "../library/framedPages.js";
import type { CaptureRule } from "../library/savedLogins.js";
import { otpURIToDigits } from "../../shared/library/otp.js";
import { formatURL } from "../../shared/library/url.js";
import { SAVED_ENTRY_TYPE } from "../../shared/library/savedEntry.js";

interface SenderFrame {
    documentId?: string;
    frameId: number;
    tabId: number;
    url: string;
}

/**
 * The tab, frame and URL of whoever sent a message, as the browser reports them. The
 * page cannot set these, which is why a popup session is built from them and from
 * nothing the popup says about itself.
 */
function getSenderFrame(sender: chrome.runtime.MessageSender): SenderFrame | null {
    const tabId = sender.tab?.id;
    if (typeof tabId !== "number" || typeof sender.frameId !== "number" || !sender.url) {
        return null;
    }
    return {
        documentId: (sender as { documentId?: string }).documentId,
        frameId: sender.frameId,
        tabId,
        url: sender.url
    };
}

function isPopupPageURL(url: string): boolean {
    return url.indexOf(getExtensionURL("popup.html")) === 0;
}

/**
 * Whether the sender is one of the extension's own pages in a frame of a tab (not the
 * toolbar popup, which has no tab, and not an extension tab, which is the top frame).
 * Content scripts are not matched: their URL is the web page's.
 */
function isFramedExtensionPage(sender: chrome.runtime.MessageSender): boolean {
    return (
        !!sender.tab &&
        typeof sender.frameId === "number" &&
        sender.frameId !== 0 &&
        !!sender.url &&
        sender.url.indexOf(getExtensionURL("")) === 0
    );
}

/** An extension page that is the whole tab (`full.html`), not a frame of a web page */
function isExtensionTab(sender: chrome.runtime.MessageSender): boolean {
    return !!sender.tab && sender.frameId === 0 && !!sender.url && sender.url.indexOf(getExtensionURL("")) === 0;
}

/**
 * The trust class of a sender, used to gate which message types it may use (B-626). Fail-closed:
 *  - `trusted`: the toolbar popup (no tab) and the extension's own full-page tabs (`full.html`).
 *  - `framedExtensionPage`: a copy of `popup.html` in a frame of a web page (the in-page dialog).
 *  - `contentScript`: `tab.js` in a web page, AND any other tab-attached sender that is neither of
 *    the above (an unrecognised or url-less tab sender falls here, not into `trusted`).
 * The caller has already checked `sender.id === runtime.id`.
 */
function senderKind(sender: chrome.runtime.MessageSender): SenderKind {
    if (!sender.tab || isExtensionTab(sender)) {
        return "trusted";
    }
    if (isFramedExtensionPage(sender)) {
        return "framedExtensionPage";
    }
    return "contentScript";
}

/** The origin of a sender's frame (null if it has no parseable URL) */
function senderOrigin(sender: chrome.runtime.MessageSender): string | null {
    if (!sender.url) return null;
    try {
        return new URL(sender.url).origin;
    } catch (err) {
        return null;
    }
}

/**
 * Which captured logins this sender may read or change. The toolbar popup, the extension's own
 * tabs and its framed pages see every capture; a web content-script frame sees only a capture
 * made in its own tab and its own origin, so a cross-origin child frame cannot read the top
 * frame's capture (B-742).
 */
function savedLoginReader(sender: chrome.runtime.MessageSender): CaptureRule {
    const tabID = sender.tab?.id ?? null;
    const isExtensionContext = isExtensionTab(sender) || isFramedExtensionPage(sender);
    const origin = senderOrigin(sender);
    return (item) => mayReadSavedLogin(item, { tabID, isExtensionContext, origin });
}

async function requirePopupSession(sender: chrome.runtime.MessageSender) {
    const frame = getSenderFrame(sender);
    const session = frame && isPopupPageURL(frame.url) ? await getPopupSessions().getSession(frame) : null;
    // (getSession also compares the document ID where the browser gives one)
    if (!session) {
        throw new Error("No popup session for this frame");
    }
    return session;
}

async function handleMessage(
    msg: BackgroundMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (resp: BackgroundResponse) => void
) {
    // MV3 service workers are woken on demand and can receive a message
    // (e.g. from a popup opening) before background initialise() has
    // finished - notably before config.ts's getConfig() has a value to
    // return. Wait for it rather than letting every handler race it.
    await waitForInitialisation();
    switch (msg.type) {
        case BackgroundMessageType.AuthenticateDesktopConnection: {
            const { code } = msg;
            if (!code) {
                throw new Error("No auth code provided");
            }
            log("complete desktop authentication");
            const publicKey = await authenticateBrowserAccess(code);
            await setLocalValue(LocalStorageItem.APIServerPublicKey, publicKey);
            sendResponse({});
            break;
        }
        case BackgroundMessageType.CheckDesktopConnection: {
            const available = await hasConnection();
            if (available) {
                await testAuth();
            }
            sendResponse({
                available
            });
            break;
        }
        case BackgroundMessageType.ClearDesktopAuthentication: {
            log("clear desktop authentication");
            // Only forget the desktop's authorisation (APIServerPublicKey) -
            // NOT the client ID. This is used by the popup's "Reconnect" flow
            // (shown on a connection error) to re-request a fresh auth code
            // while keeping this browser's own identity. Removing the client
            // ID here left it unset until the next full Settings reset,
            // so the very next authenticateBrowserAccess() call threw
            // "No API client ID set" (buttercup-browser-extension#495).
            await removeLocalValue(LocalStorageItem.APIServerPublicKey);
            sendResponse({});
            break;
        }
        case BackgroundMessageType.ClearSavedCredentials: {
            const { credentialsID } = msg;
            if (!credentialsID) {
                throw new Error("No credentials ID provided");
            }
            log(`clear saved credentials: ${credentialsID}`);
            clearCredentials(credentialsID);
            sendResponse({});
            break;
        }
        case BackgroundMessageType.ClearSavedCredentialsPrompt: {
            const { credentialsID } = msg;
            if (!credentialsID) {
                throw new Error("No credentials ID provided");
            }
            log(`clear saved credentials prompt: ${credentialsID}`);
            stopPromptForID(credentialsID, savedLoginReader(sender));
            await sendTabsMessage({
                type: TabEventType.CloseSaveDialog
            });
            sendResponse({});
            break;
        }
        case BackgroundMessageType.DeleteDisabledDomains: {
            const { domains } = msg;
            if (!domains) {
                throw new Error("No domains list provided");
            }
            log(`remove disabled domains: ${domains.join(", ")}`);
            for (const domain of domains) {
                await removeDisabledFlagForDomain(domain);
            }
            sendResponse({});
            break;
        }
        case BackgroundMessageType.DisableSavePromptForCredentials: {
            const { credentialsID } = msg;
            if (!credentialsID) {
                throw new Error("No credentials ID provided");
            }
            log(`disable save prompt for credentials: ${credentialsID}`);
            try {
                const credentials = getCredentialsForID(credentialsID, savedLoginReader(sender));
                const domain = credentials ? extractDomainFromCredentials(credentials) : null;
                if (domain) {
                    log(`disable save prompt for domain: ${domain}`);
                    await disableLoginsOnDomain(domain);
                }
            } catch (err) {
                throw new Layerr(err, "Failed disabling save prompt for domain");
            }
            // Also stop prompting for this specific credentials entry, same as
            // ClearSavedCredentialsPrompt does. Without this, a captured login
            // that survives across a multi-domain redirect (SSO/federated
            // login flows) re-triggers the save prompt on the next hop, since
            // the new domain isn't in the disabled list yet the credentials
            // are still marked promptSave=true.
            stopPromptForID(credentialsID, savedLoginReader(sender));
            await sendTabsMessage({
                type: TabEventType.CloseSaveDialog
            });
            sendResponse({});
            break;
        }
        case BackgroundMessageType.GetAutoLoginForTab: {
            const tabID = sender.tab?.id;
            if (!tabID) {
                sendResponse({ autoLogin: null });
                break;
            }
            // The browser reports the asking frame's URL; only a frame on the opened page's site gets the entry (B-599)
            // Username, password and OTP digits only, not the entry (B-770)
            const autoLogin = getAutoLoginForTab(tabID, sender.url);
            sendResponse({ autoLogin });
            break;
        }
        case BackgroundMessageType.GetConfiguration: {
            const config = getConfig();
            sendResponse({
                config
            });
            break;
        }
        case BackgroundMessageType.GetDesktopVaultSources: {
            const sources = await getVaultSources();
            sendResponse({
                vaultSources: sources
            });
            break;
        }
        case BackgroundMessageType.GetDesktopVaultsTree: {
            const tree = await getVaultsTree();
            sendResponse({
                vaultsTree: tree
            });
            break;
        }
        case BackgroundMessageType.GetDisabledDomains: {
            const domains = await getDisabledDomains();
            sendResponse({
                domains
            });
            break;
        }
        case BackgroundMessageType.GetLastSavedCredentials: {
            const { excludeSaved = false } = msg;
            const tabID = sender.tab?.id;
            if (!tabID) {
                sendResponse({ credentials: [null] });
                break;
            }
            // Scoped to the requesting frame's tab and origin, so a cross-origin child frame
            // does not receive the top frame's capture (B-742)
            let credentials = getLastCredentials(savedLoginReader(sender));
            if (credentials && excludeSaved && (await credentialsAlreadyStored(credentials))) {
                credentials = null;
            }
            sendResponse({
                credentials: [credentials]
            });
            break;
        }
        case BackgroundMessageType.GetOTPs: {
            const otps = await getOTPs();
            sendResponse({
                otps
            });
            break;
        }
        case BackgroundMessageType.GetRecentEntries: {
            const { count = 10 } = msg;
            const sources = await getVaultSources();
            const unlockedIDs: Array<VaultSourceID> = sources.reduce((output, source) => {
                if (source.state === VaultSourceStatus.Unlocked) {
                    return [...output, source.id];
                }
                return output;
            }, []);
            const recentItems = await getRecents(unlockedIDs);
            recentItems.splice(count, Infinity);
            const searchResults = await getEntrySearchResults(
                recentItems.map((item) => ({
                    entryID: item.entryID,
                    sourceID: item.sourceID
                }))
            );
            sendResponse({
                searchResults
            });
            break;
        }
        case BackgroundMessageType.GetSavedCredentials: {
            const credentials = getAllCredentials();
            sendResponse({
                credentials
            });
            break;
        }
        case BackgroundMessageType.GetSavedCredentialsForID: {
            const { credentialsID, excludeSaved = false } = msg;
            if (!credentialsID) {
                throw new Error("No credentials ID provided");
            }
            let credentials = getCredentialsForID(credentialsID, savedLoginReader(sender));
            if (credentials && excludeSaved && (await credentialsAlreadyStored(credentials))) {
                credentials = null;
            }
            sendResponse({
                credentials: [credentials]
            });
            break;
        }
        case BackgroundMessageType.InitiateDesktopConnection: {
            log("start desktop authentication");
            await initiateConnection();
            await createNewTab(getExtensionURL("full.html#/connect"));
            sendResponse({});
            break;
        }
        case BackgroundMessageType.MarkNotificationRead: {
            const { notification } = msg;
            if (!notification) {
                throw new Error("No notification provided");
            }
            log(`mark notification read: ${notification}`);
            await markNotificationRead(notification);
            sendResponse({});
            break;
        }
        case BackgroundMessageType.OpenEntryPage: {
            const { autoLogin, entry } = msg;
            if (!entry) {
                throw new Error("No entry provided");
            }
            const [url = null] = getEntryURLs(entry.properties, EntryURLType.Login);
            if (!url) {
                sendResponse({ opened: false });
                return;
            }
            log(`open entry page by url: ${entry.id} (${url})`);
            const tabID = await openEntryPageInNewTab(entry, url);
            if (autoLogin) {
                registerAutoLogin(entry, tabID, formatURL(url));
            }
            sendResponse({ opened: true });
            break;
        }
        case BackgroundMessageType.OpenSaveCredentialsPage: {
            await createNewTab(getExtensionURL("full.html#/save-credentials"));
            await sendTabsMessage({
                type: TabEventType.CloseSaveDialog
            });
            sendResponse({});
            break;
        }
        case BackgroundMessageType.PromptLockSource: {
            const { sourceID } = msg;
            if (!sourceID) {
                throw new Error("No source ID provided");
            }
            log(`request lock source: ${sourceID}`);
            const locked = await promptSourceLock(sourceID);
            sendResponse({
                locked
            });
            break;
        }
        case BackgroundMessageType.PromptUnlockSource: {
            const { sourceID } = msg;
            if (!sourceID) {
                throw new Error("No source ID provided");
            }
            log(`request unlock source: ${sourceID}`);
            await promptSourceUnlock(sourceID);
            sendResponse({});
            break;
        }
        case BackgroundMessageType.ResetSettings: {
            log(`reset settings`);
            await clearLocalStorage();
            await resetInitialisation();
            sendResponse({});
            break;
        }
        case BackgroundMessageType.SaveCredentialsToVault: {
            const { sourceID, groupID, entryID = null, entryProperties, entryType = SAVED_ENTRY_TYPE } = msg;
            if (!sourceID) {
                throw new Error("No source ID provided");
            }
            if (!groupID) {
                throw new Error("No group ID provided");
            }
            if (!entryProperties) {
                throw new Error("No entry properties provided");
            }
            if (entryID) {
                log(`save credentials to existing entry: ${entryID} (source=${sourceID})`);
                await saveExistingEntry(sourceID, groupID, entryID, entryProperties);
                sendResponse({
                    entryID: null
                });
            } else {
                log(`save credentials to new entry (source=${sourceID})`);
                const entryID = await saveNewEntry(sourceID, groupID, entryType, entryProperties);
                sendResponse({
                    entryID
                });
            }
            break;
        }
        case BackgroundMessageType.SaveUsedCredentials: {
            const { credentials } = msg;
            if (!credentials) {
                throw new Error("No source ID provided");
            }
            if (!sender.tab?.id) {
                throw new Error("No tab ID available for background message");
            }
            // Record the capturing frame's origin so only that origin can read it back (B-742)
            updateUsedCredentials(credentials, sender.tab.id, senderOrigin(sender));
            sendResponse({});
            break;
        }
        case BackgroundMessageType.SearchEntriesByTerm: {
            const { searchTerm } = msg;
            if (!searchTerm) {
                throw new Error("No search term provided");
            }
            const searchResults = await searchEntriesByTerm(searchTerm);
            sendResponse({
                searchResults
            });
            break;
        }
        case BackgroundMessageType.SearchEntriesByURL: {
            const { url } = msg;
            if (!url) {
                throw new Error("No URL provided");
            }
            const searchResults = await searchEntriesByURL(url);
            sendResponse({
                searchResults
            });
            break;
        }
        case BackgroundMessageType.SetConfigurationValue: {
            const { configKey, configValue } = msg;
            if (!configKey || typeof configValue === "undefined") {
                throw new Error("Invalid configuration proivided provided");
            }
            await updateConfigValue(configKey, configValue);
            sendResponse({});
            break;
        }
        case BackgroundMessageType.TrackRecentEntry: {
            const { entry } = msg;
            if (!entry) {
                throw new Error("No entry provided");
            }
            if (!entry.sourceID) {
                throw new Error(`No source ID in entry result: ${entry.id}`);
            }
            await trackRecentUsage(entry.sourceID, entry.id);
            sendResponse({});
            break;
        }
        case BackgroundMessageType.RegisterPopupForm: {
            // From the content script of the frame that holds the form
            const { formID } = msg;
            const frame = getSenderFrame(sender);
            if (!formID || !frame || !/^https?:\/\//i.test(frame.url)) {
                throw new Error("Cannot register a form for this sender");
            }
            await getPopupSessions().registerForm({ ...frame, formID });
            sendResponse({});
            break;
        }
        case BackgroundMessageType.ClaimPopupToken: {
            // From the content script of the top frame, which mounts the popup
            const { formID } = msg;
            const frame = getSenderFrame(sender);
            if (!formID || !frame) {
                throw new Error("Cannot claim a popup token for this sender");
            }
            const token = await getPopupSessions().claimToken({ formID, frameId: frame.frameId, tabId: frame.tabId });
            sendResponse({ token });
            break;
        }
        case BackgroundMessageType.RedeemPopupToken: {
            // From the popup iframe
            const { token } = msg;
            const frame = getSenderFrame(sender);
            if (!token || !frame || !isPopupPageURL(frame.url)) {
                throw new Error("Cannot redeem a popup token for this sender");
            }
            const session = await getPopupSessions().redeemToken({
                documentId: frame.documentId,
                frameId: frame.frameId,
                tabId: frame.tabId,
                token
            });
            sendResponse({ redeemed: !!session });
            break;
        }
        case BackgroundMessageType.EndPopupSession: {
            // From the content script of the top frame, when the popup closes
            const frame = getSenderFrame(sender);
            if (!frame || frame.frameId !== 0 || !/^https?:\/\//i.test(frame.url)) {
                throw new Error("Cannot end a popup session for this sender");
            }
            await getPopupSessions().endSessionsForTab(frame.tabId);
            sendResponse({});
            break;
        }
        case BackgroundMessageType.GetPopupEntries: {
            // Only the entries for the URL of the frame that holds the form
            const session = await requirePopupSession(sender);
            const searchResults = await searchEntriesByURL(session.url);
            sendResponse({ searchResults });
            break;
        }
        case BackgroundMessageType.GetPopupOTPs: {
            const session = await requirePopupSession(sender);
            const entries = await searchEntriesByURL(session.url);
            const otps = (await getOTPs()).filter((otp) =>
                entries.some((entry) => entry.id === otp.entryID && entry.sourceID === otp.sourceID)
            );
            sendResponse({ otps });
            break;
        }
        case BackgroundMessageType.FillFromPopup: {
            // The popup names an entry (or an OTP); the credentials are looked up here,
            // only for an entry that matches the URL of the form's frame, and go to that
            // frame only, over extension messaging
            const { entryID, otpURL, sourceID } = msg;
            const session = await requirePopupSession(sender);
            if (!entryID || !sourceID) {
                throw new Error("No entry provided");
            }
            const entries = await searchEntriesByURL(session.url);
            const entry = entries.find((result) => result.id === entryID && result.sourceID === sourceID);
            if (!entry) {
                throw new Error("The entry does not match this page");
            }
            let inputDetails: { otp?: string; password?: string; username?: string };
            if (otpURL) {
                const otp = (await getOTPs()).find(
                    (item) => item.entryID === entryID && item.sourceID === sourceID && item.otpURL === otpURL
                );
                if (!otp) {
                    throw new Error("The OTP does not belong to this entry");
                }
                inputDetails = { otp: otpURIToDigits(otp.otpURL) };
            } else {
                inputDetails = {
                    password: entry.properties.password ?? undefined,
                    username: entry.properties.username ?? undefined
                };
            }
            // The dialog lives in the tab's top frame: fill only if it has been fully visible
            // there for a while, so a page cannot steer a click onto a hidden dialog (B-597)
            const visibility = await sendFrameMessage(session.tabId, 0, { type: TabEventType.CheckPopupVisible }).catch(
                () => undefined
            );
            if (!visibility?.handled) {
                log(`fill refused, dialog not visible: ${visibility?.reason ?? "no answer"} (tab=${session.tabId})`);
                await getPopupSessions().endSession({ frameId: session.popupFrameId, tabId: session.tabId });
                await sendFrameMessage(session.tabId, 0, { type: TabEventType.ClosePopup }).catch(() => undefined);
                throw new Error("The dialog was hidden or covered on the page, so nothing was filled");
            }
            log(`fill form from popup: ${entryID} (tab=${session.tabId})`);
            const filled = await sendFrameMessage(session.tabId, session.formFrameId, {
                formID: session.formID,
                inputDetails,
                type: TabEventType.FillForm
            });
            if (!filled?.handled) {
                throw new Error("The form is no longer on the page");
            }
            await trackRecentUsage(sourceID, entryID);
            await getPopupSessions().endSession({ frameId: session.popupFrameId, tabId: session.tabId });
            await sendFrameMessage(session.tabId, 0, { type: TabEventType.ClosePopup });
            sendResponse({});
            break;
        }
        default:
            throw new Layerr(`Unrecognised message type: ${(msg as any).type}`);
    }
}

let __listening = false;

export function initialise() {
    // Once per background page or service worker. A settings reset runs the
    // initialisation again (resetInitialisation), and before B-627 that added
    // a second set of listeners: every message was then handled twice, which
    // the single-use popup tokens (B-596) do not tolerate
    if (__listening) return;
    __listening = true;
    const browser = getExtensionAPI();
    // A popup session belongs to one page in one tab: drop it when the tab navigates or closes
    browser.tabs.onRemoved.addListener((tabId) => {
        getPopupSessions().endTab(tabId).catch(console.error);
    });
    browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
        if (changeInfo.url) {
            getPopupSessions().endTab(tabId).catch(console.error);
        }
    });
    browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (sender.id !== browser.runtime.id) {
            return;
        }
        // Gate the background API by the sender's trust class (B-626). A copy of popup.html in a
        // frame of a web page (the dialog) is limited to the framed-page allow-list; a content
        // script - and any other tab-attached sender - is limited to the content-script allow-list,
        // so a page-context sender cannot reach vault reads/writes, desktop auth, settings or reset.
        const kind = senderKind(sender);
        if (!isMessageAllowedForSender(kind, request?.type)) {
            sendResponse({
                error:
                    kind === "framedExtensionPage"
                        ? "Not available to a framed page"
                        : "Not available to a content script"
            });
            return;
        }
        handleMessage(request, sender, sendResponse).catch((err) => {
            console.error(err);
            sendResponse({
                error: errorToString(new Layerr(err, "Background task failed"))
            });
        });
        return true;
    });
}
