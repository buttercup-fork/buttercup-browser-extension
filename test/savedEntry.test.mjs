import test from "node:test";
import assert from "node:assert/strict";
import { EntryType, EntryURLType, getEntryURLs } from "buttercup";
import { SAVED_ENTRY_TYPE, savedEntryProperties } from "../source/shared/library/savedEntry.ts";

const CAPTURED = {
    fromEntry: false,
    id: "login-1",
    password: "p",
    promptSave: true,
    timestamp: 1,
    title: "Shop",
    url: "https://shop.example.com/login",
    username: "u"
};

test("a saved login becomes a Login entry, not a Website (B-811)", () => {
    assert.equal(SAVED_ENTRY_TYPE, EntryType.Login);
});

test("a saved login keeps the page's address under url, where the URL lookup finds it", () => {
    const properties = savedEntryProperties(CAPTURED);
    assert.deepEqual(properties, {
        password: "p",
        title: "Shop",
        url: "https://shop.example.com/login",
        username: "u"
    });
    // The extension and desktop match entries to a site by these URLs (by property name)
    assert.deepEqual(getEntryURLs(properties, EntryURLType.Any), ["https://shop.example.com/login"]);
});
