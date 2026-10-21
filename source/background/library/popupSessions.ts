// Popup sessions: how the in-page dialog proves to the background which form it
// serves. No imports on purpose, so that the unit tests can run this file directly.
//
//   1. the frame that holds the form registers it (tab, frame and URL come from
//      the browser's `sender`, never from the page);
//   2. the top frame claims a one-time token for that form and hands it to the
//      popup iframe;
//   3. the popup iframe redeems the token once, which binds that frame to a session;
//   4. the session decides which entries are offered (the form frame's own URL)
//      and where a fill goes (that frame only).
// The state holds identifiers and a URL, never credentials.

export const FORM_TTL = 30_000;
export const TOKEN_TTL = 15_000;
export const SESSION_TTL = 120_000;

export interface FormRecord {
    expires: number;
    formID: string;
    frameId: number;
    tabId: number;
    url: string;
}

export interface TokenRecord {
    expires: number;
    formFrameId: number;
    formID: string;
    tabId: number;
    url: string;
}

export interface SessionRecord {
    expires: number;
    formFrameId: number;
    formID: string;
    // The browser's ID of the popup document, where it gives one (Chromium does), so that
    // a later frame that is given the same frame ID cannot use the session
    popupDocumentId?: string;
    popupFrameId: number;
    tabId: number;
    url: string;
}

export interface PopupSessionState {
    forms: Record<string, FormRecord>;
    sessions: Record<string, SessionRecord>;
    tokens: Record<string, TokenRecord>;
}

export interface SessionStore {
    get: () => Promise<PopupSessionState | null>;
    set: (state: PopupSessionState) => Promise<void>;
}

interface PopupSessionsOptions {
    now?: () => number;
    randomToken?: () => string;
    store: SessionStore;
}

function defaultRandomToken(): string {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => `0${byte.toString(16)}`.slice(-2)).join("");
}

function formKey(tabId: number, formID: string): string {
    return `${tabId}:${formID}`;
}

function sessionKey(tabId: number, frameId: number): string {
    return `${tabId}:${frameId}`;
}

export class PopupSessions {
    now: () => number;
    queue: Promise<unknown> = Promise.resolve();
    randomToken: () => string;
    store: SessionStore;

    constructor(options: PopupSessionsOptions) {
        this.now = options.now ?? Date.now;
        this.randomToken = options.randomToken ?? defaultRandomToken;
        this.store = options.store;
    }

    /**
     * The top frame claims the one-time token for a registered form. The form
     * registration is used up: a second claim gets nothing.
     */
    claimToken(args: { formID: string; frameId: number; tabId: number }): Promise<string | null> {
        return this.update((state) => {
            // Only the top frame mounts the popup
            if (args.frameId !== 0) return null;
            const key = formKey(args.tabId, args.formID);
            const form = state.forms[key];
            if (!form) return null;
            delete state.forms[key];
            const token = this.randomToken();
            state.tokens[token] = {
                expires: this.now() + TOKEN_TTL,
                formFrameId: form.frameId,
                formID: form.formID,
                tabId: form.tabId,
                url: form.url
            };
            return token;
        });
    }

    endSession(args: { frameId: number; tabId: number }): Promise<void> {
        return this.update((state) => {
            delete state.sessions[sessionKey(args.tabId, args.frameId)];
        });
    }

    /**
     * End the sessions and unredeemed tokens of a tab (the popup closed), keeping forms
     * that frames have registered for the next time the popup opens
     */
    endSessionsForTab(tabId: number): Promise<void> {
        return this.update((state) => {
            for (const group of [state.sessions, state.tokens] as Array<Record<string, { tabId: number }>>) {
                for (const key of Object.keys(group)) {
                    if (group[key].tabId === tabId) delete group[key];
                }
            }
        });
    }

    endTab(tabId: number): Promise<void> {
        return this.update((state) => {
            for (const group of [state.forms, state.sessions, state.tokens] as Array<
                Record<string, { tabId: number }>
            >) {
                for (const key of Object.keys(group)) {
                    if (group[key].tabId === tabId) delete group[key];
                }
            }
        });
    }

    getSession(args: { documentId?: string; frameId: number; tabId: number }): Promise<SessionRecord | null> {
        return this.update((state) => {
            const session = state.sessions[sessionKey(args.tabId, args.frameId)];
            if (!session) return null;
            if (session.popupDocumentId !== undefined && session.popupDocumentId !== args.documentId) return null;
            return session;
        });
    }

    /**
     * Redeem a token from the popup frame. A token is single use: any attempt that
     * finds it uses it up, whether or not it succeeds.
     */
    redeemToken(args: {
        documentId?: string;
        frameId: number;
        tabId: number;
        token: string;
    }): Promise<SessionRecord | null> {
        return this.update((state) => {
            const record = Object.prototype.hasOwnProperty.call(state.tokens, args.token)
                ? state.tokens[args.token]
                : undefined;
            if (!record) return null;
            delete state.tokens[args.token];
            // The popup is an iframe in the same tab as the form, never the top frame
            if (args.tabId !== record.tabId || args.frameId === 0) return null;
            const session: SessionRecord = {
                expires: this.now() + SESSION_TTL,
                formFrameId: record.formFrameId,
                formID: record.formID,
                popupFrameId: args.frameId,
                tabId: record.tabId,
                url: record.url
            };
            if (args.documentId !== undefined) session.popupDocumentId = args.documentId;
            state.sessions[sessionKey(args.tabId, args.frameId)] = session;
            return session;
        });
    }

    /**
     * The frame that holds the form registers it. The tab, frame and URL are the
     * browser's own values for that frame. A form ID already registered by another
     * frame of the tab is not taken over.
     */
    registerForm(args: { formID: string; frameId: number; tabId: number; url: string }): Promise<boolean> {
        return this.update((state) => {
            const key = formKey(args.tabId, args.formID);
            const existing = state.forms[key];
            if (existing && existing.frameId !== args.frameId) return false;
            state.forms[key] = {
                expires: this.now() + FORM_TTL,
                formID: args.formID,
                frameId: args.frameId,
                tabId: args.tabId,
                url: args.url
            };
            return true;
        });
    }

    /**
     * Run one change against the stored state, one at a time, dropping whatever has
     * expired first. The state is written back after every change.
     */
    update<T>(change: (state: PopupSessionState) => T): Promise<T> {
        const run = async () => {
            const state: PopupSessionState = (await this.store.get()) ?? { forms: {}, sessions: {}, tokens: {} };
            const now = this.now();
            for (const group of [state.forms, state.sessions, state.tokens] as Array<
                Record<string, { expires: number }>
            >) {
                for (const key of Object.keys(group)) {
                    if (group[key].expires <= now) delete group[key];
                }
            }
            const result = change(state);
            await this.store.set(state);
            return result;
        };
        const next = this.queue.then(run, run);
        this.queue = next.catch(() => {});
        return next;
    }
}
