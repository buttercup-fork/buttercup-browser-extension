import { PopupSessions, PopupSessionState, SessionStore } from "../library/popupSessions.js";

const STATE_KEY = "bcup:popupSessions";

let __memoryState: PopupSessionState | null = null;
let __sessions: PopupSessions | null = null;

/**
 * The sessions live in `storage.session` where it exists (the MV3 service worker can
 * be stopped at any time and its variables go with it; the default access level of
 * that area keeps it away from content scripts). Where it does not, they are kept in
 * memory, which is enough for a background page that stays loaded.
 */
function createStore(): SessionStore {
    // The `chrome` namespace takes callbacks in Chromium and in Firefox
    const area = (chrome.storage as typeof chrome.storage | undefined)?.session;
    if (!area) {
        return {
            get: async () => __memoryState,
            set: async (state) => {
                __memoryState = state;
            }
        };
    }
    return {
        get: () =>
            new Promise((resolve) => {
                area.get(STATE_KEY, (items) => resolve((items?.[STATE_KEY] as PopupSessionState | undefined) ?? null));
            }),
        set: (state) =>
            new Promise((resolve) => {
                area.set({ [STATE_KEY]: state }, () => resolve());
            })
    };
}

export function getPopupSessions(): PopupSessions {
    if (!__sessions) {
        __sessions = new PopupSessions({ store: createStore() });
    }
    return __sessions;
}
