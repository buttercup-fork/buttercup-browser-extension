import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import i18next from "i18next";
import { connectionCheckFailedToast } from "../source/popup/library/connectionToast.ts";

const LANGUAGES = ["en", "fr", "nl"];

function loadTranslation(lang) {
    return JSON.parse(
        readFileSync(new URL(`../source/shared/i18n/translations/${lang}.json`, import.meta.url), "utf8")
    );
}

// Initialised as source/shared/i18n/trans.ts does it (no interpolation options).
async function translatorFor(lang) {
    const instance = i18next.createInstance();
    await instance.init({
        lng: lang,
        fallbackLng: "en",
        debug: false,
        resources: Object.fromEntries(LANGUAGES.map((l) => [l, { translation: loadTranslation(l) }]))
    });
    return (key, options) => instance.t(key, options);
}

for (const lang of LANGUAGES) {
    test(`connectionCheckFailedToast (${lang}): the "can't reach the desktop app" text gives a toast (B-931)`, async () => {
        const translate = await translatorFor(lang);
        const reason = translate("error.code.desktop-unreachable");
        // The menu path in this text has an arrow (U+2192), above the Latin-1 range.
        assert.match(reason, /\u2192/);
        const toast = connectionCheckFailedToast(translate, reason);
        assert.ok(toast.message.length > reason.length);
        assert.equal(typeof toast.key, "string");
        assert.ok(toast.key.length > 0);
    });
}

test("connectionCheckFailedToast: a later failure replaces the toast instead of adding one", async () => {
    const translate = await translatorFor("en");
    const first = connectionCheckFailedToast(translate, "Desktop request failed");
    const second = connectionCheckFailedToast(translate, translate("error.code.desktop-unreachable"));
    assert.notEqual(first.message, second.message);
    assert.equal(first.key, second.key);
});
