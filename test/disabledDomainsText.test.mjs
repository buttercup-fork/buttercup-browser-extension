import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import i18next from "i18next";
import { deleteDomainDescriptionHTML } from "../source/shared/library/disabledDomainsText.ts";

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
    test(`deleteDomainDescriptionHTML (${lang}): a plain domain appears in bold (positive control)`, async () => {
        const html = deleteDomainDescriptionHTML(await translatorFor(lang), "login.example.com");
        assert.match(html, /<strong>login\.example\.com<\/strong>$/);
        assert.doesNotMatch(html, /\{\{domain\}\}/);
    });

    test(`deleteDomainDescriptionHTML (${lang}): markup in the domain is escaped, not rendered (B-768)`, async () => {
        const html = deleteDomainDescriptionHTML(await translatorFor(lang), `<img src=x onerror="alert(1)">`);
        assert.doesNotMatch(html, /<img/);
        assert.match(html, /<strong>&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;<\/strong>$/);
        // The translation's own markup stays.
        assert.equal(html.match(/<strong>/g).length, 1);
    });

    test(`deleteDomainDescriptionHTML (${lang}): replacement patterns in the domain stay literal (B-768)`, async () => {
        const translate = await translatorFor(lang);
        // Expected output is the domain HTML-escaped (i18next escapes & < > " ' /), nothing else.
        for (const [domain, expected] of [
            ["$'", "$&#39;"],
            ["$&", "$&amp;"],
            ["$`", "$`"]
        ]) {
            const html = deleteDomainDescriptionHTML(translate, domain);
            assert.ok(html.endsWith(`<strong>${expected}</strong>`), `${domain}: ${html}`);
        }
    });

    test(`deleteDomainDescriptionHTML (${lang}): placeholders and nesting in the domain are not expanded (B-768)`, async () => {
        const translate = await translatorFor(lang);
        for (const domain of ["{{domain}}", "$t(disabled-domains-page.title)"]) {
            const html = deleteDomainDescriptionHTML(translate, domain);
            assert.ok(html.endsWith(`<strong>${domain}</strong>`), `${domain}: ${html}`);
        }
    });
}
