// What saving a captured login sends to Buttercup Desktop for a new entry: a Login
// with the page's address. Login and Website differed only in the URL field, and a
// Login has that field since core B-811. Desktop stores every property under any
// type, so a desktop with the older core keeps the address too (as a custom field).
import { EntryType } from "buttercup";
import type { UsedCredentials } from "../types.js";

export const SAVED_ENTRY_TYPE: EntryType = EntryType.Login;

export function savedEntryProperties(
    credentials: Pick<UsedCredentials, "password" | "title" | "url" | "username">
): Record<string, string> {
    return {
        password: credentials.password,
        title: credentials.title,
        url: credentials.url,
        username: credentials.username
    };
}
