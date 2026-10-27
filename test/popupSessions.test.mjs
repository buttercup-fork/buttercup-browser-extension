import test from "node:test";
import assert from "node:assert/strict";
import { PopupSessions, FORM_TTL, SESSION_TTL, TOKEN_TTL } from "../source/background/library/popupSessions.ts";

function create() {
    let state = null;
    let now = 1_000_000;
    let counter = 0;
    const sessions = new PopupSessions({
        now: () => now,
        randomToken: () => `token-${++counter}`,
        store: {
            get: async () => (state ? JSON.parse(JSON.stringify(state)) : null),
            set: async (next) => {
                state = JSON.parse(JSON.stringify(next));
            }
        }
    });
    return {
        advance: (ms) => {
            now += ms;
        },
        raw: () => state,
        sessions
    };
}

const FORM = { tabId: 7, frameId: 3, formID: "form-1", url: "https://login.example.com/in" };

async function openPopup(env, form = FORM, popup = { tabId: form.tabId, frameId: 9 }) {
    assert.equal(await env.sessions.registerForm(form), true);
    const token = await env.sessions.claimToken({ tabId: form.tabId, frameId: 0, formID: form.formID });
    assert.ok(token);
    return { session: await env.sessions.redeemToken({ token, ...popup }), token };
}

test("a form frame, the top frame and the popup frame open one session bound to the form", async () => {
    const env = create();
    const { session } = await openPopup(env);
    assert.deepEqual(
        { tabId: session.tabId, popupFrameId: session.popupFrameId, formFrameId: session.formFrameId },
        { tabId: 7, popupFrameId: 9, formFrameId: 3 }
    );
    assert.equal(session.formID, "form-1");
    // The URL the entries are matched against is the one the browser reported for the form frame
    assert.equal(session.url, "https://login.example.com/in");
    assert.deepEqual(await env.sessions.getSession({ tabId: 7, frameId: 9 }), session);
});

test("a token is single use: a second redeem, even from the same frame, is refused", async () => {
    const env = create();
    const { token } = await openPopup(env);
    assert.equal(await env.sessions.redeemToken({ token, tabId: 7, frameId: 9 }), null);
});

test("accepted race (C-019): a page-created frame that redeems a copied token first wins, and the genuine popup then gets nothing", async () => {
    const env = create();
    await env.sessions.registerForm(FORM);
    const token = await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" });
    // The page copied the token and redeemed it first from a frame it created
    const stolen = await env.sessions.redeemToken({ token, tabId: 7, frameId: 44 });
    assert.ok(stolen);
    // The genuine popup then finds the token used and gets nothing
    assert.equal(await env.sessions.redeemToken({ token, tabId: 7, frameId: 9 }), null);
    assert.equal(await env.sessions.getSession({ tabId: 7, frameId: 9 }), null);
});

test("a token cannot be redeemed from another tab, and the attempt uses it up", async () => {
    const env = create();
    await env.sessions.registerForm(FORM);
    const token = await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" });
    assert.equal(await env.sessions.redeemToken({ token, tabId: 8, frameId: 9 }), null);
    assert.equal(await env.sessions.redeemToken({ token, tabId: 7, frameId: 9 }), null);
});

test("a token cannot be redeemed from the top frame", async () => {
    const env = create();
    await env.sessions.registerForm(FORM);
    const token = await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" });
    assert.equal(await env.sessions.redeemToken({ token, tabId: 7, frameId: 0 }), null);
});

test("a token expires", async () => {
    const env = create();
    await env.sessions.registerForm(FORM);
    const token = await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" });
    env.advance(TOKEN_TTL + 1);
    assert.equal(await env.sessions.redeemToken({ token, tabId: 7, frameId: 9 }), null);
});

test("a form registration expires before it is claimed", async () => {
    const env = create();
    await env.sessions.registerForm(FORM);
    env.advance(FORM_TTL + 1);
    assert.equal(await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" }), null);
});

test("only the top frame of the same tab can claim a token, and only once", async () => {
    const env = create();
    await env.sessions.registerForm(FORM);
    assert.equal(await env.sessions.claimToken({ tabId: 7, frameId: 3, formID: "form-1" }), null);
    assert.equal(await env.sessions.claimToken({ tabId: 8, frameId: 0, formID: "form-1" }), null);
    assert.equal(await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-2" }), null);
    assert.ok(await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" }));
    assert.equal(await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" }), null);
});

test("another frame cannot take over a form ID that a frame has registered", async () => {
    const env = create();
    assert.equal(await env.sessions.registerForm(FORM), true);
    assert.equal(await env.sessions.registerForm({ ...FORM, frameId: 5, url: "https://evil.example/" }), false);
    const token = await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" });
    const session = await env.sessions.redeemToken({ token, tabId: 7, frameId: 9 });
    assert.equal(session.formFrameId, 3);
    assert.equal(session.url, "https://login.example.com/in");
});

test("a frame that never redeemed a token has no session", async () => {
    const env = create();
    await openPopup(env);
    assert.equal(await env.sessions.getSession({ tabId: 7, frameId: 10 }), null);
    assert.equal(await env.sessions.getSession({ tabId: 8, frameId: 9 }), null);
});

test("a session expires and can be ended", async () => {
    const env = create();
    await openPopup(env);
    env.advance(SESSION_TTL + 1);
    assert.equal(await env.sessions.getSession({ tabId: 7, frameId: 9 }), null);
    await openPopup(env);
    await env.sessions.endSession({ tabId: 7, frameId: 9 });
    assert.equal(await env.sessions.getSession({ tabId: 7, frameId: 9 }), null);
});

test("closing a tab ends everything that belongs to it", async () => {
    const env = create();
    await openPopup(env);
    await openPopup(env, { tabId: 8, frameId: 0, formID: "form-9", url: "https://other.example/" }, { tabId: 8, frameId: 2 });
    await env.sessions.endTab(7);
    assert.equal(await env.sessions.getSession({ tabId: 7, frameId: 9 }), null);
    assert.ok(await env.sessions.getSession({ tabId: 8, frameId: 2 }));
});

test("the state holds no credentials, only identifiers and a URL", async () => {
    const env = create();
    await openPopup(env);
    assert.doesNotMatch(JSON.stringify(env.raw()), /password|username/i);
});

test("state survives a service worker restart (a new instance on the same store)", async () => {
    const env = create();
    await env.sessions.registerForm(FORM);
    const token = await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" });
    const restarted = new PopupSessions({
        now: () => 1_000_000,
        randomToken: () => "unused",
        store: {
            get: async () => env.raw(),
            set: async () => {}
        }
    });
    assert.ok(await restarted.redeemToken({ token, tabId: 7, frameId: 9 }));
});

test("concurrent claims of one form give one token", async () => {
    const env = create();
    await env.sessions.registerForm(FORM);
    const claims = await Promise.all([
        env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" }),
        env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" })
    ]);
    assert.equal(claims.filter(Boolean).length, 1);
});

test("a session lasts two minutes", () => {
    assert.equal(SESSION_TTL, 120_000);
});

test("a session is bound to the popup document where the browser gives an ID", async () => {
    const env = create();
    await env.sessions.registerForm(FORM);
    const token = await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-1" });
    await env.sessions.redeemToken({ token, tabId: 7, frameId: 9, documentId: "doc-A" });
    assert.ok(await env.sessions.getSession({ tabId: 7, frameId: 9, documentId: "doc-A" }));
    // A later frame that was given the same frame ID is another document
    assert.equal(await env.sessions.getSession({ tabId: 7, frameId: 9, documentId: "doc-B" }), null);
    assert.equal(await env.sessions.getSession({ tabId: 7, frameId: 9 }), null);
});

test("ending the sessions of a tab keeps the forms that frames registered", async () => {
    const env = create();
    await openPopup(env);
    await env.sessions.registerForm({ ...FORM, formID: "form-2" });
    await env.sessions.registerForm({ ...FORM, formID: "form-3" });
    const unredeemed = await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-3" });
    await env.sessions.endSessionsForTab(7);
    assert.equal(await env.sessions.getSession({ tabId: 7, frameId: 9 }), null);
    assert.equal(await env.sessions.redeemToken({ token: unredeemed, tabId: 7, frameId: 9 }), null);
    assert.ok(await env.sessions.claimToken({ tabId: 7, frameId: 0, formID: "form-2" }));
});
