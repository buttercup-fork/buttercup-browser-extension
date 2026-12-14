# Privacy policy: Buttercup Password Manager (CodeKunde) browser extension

Last updated: 2026-12-17

This policy covers the browser extension "Buttercup Password Manager (CodeKunde)", named "Buttercup (CodeKunde)" up to version 4.0.1, an independent fork of the Buttercup browser extension. It is not made by, or connected to, the original Buttercup project. CODEKUNDE LIMITED ("CodeKunde") maintains the extension and is responsible for this policy.

## In short

- The extension collects no analytics and sends nothing to CodeKunde or to any other company.
- Your vaults stay in the Buttercup desktop app on your computer. The extension asks the desktop app for what it needs over an encrypted connection on your own computer, and never keeps a copy of a vault.
- Logins are filled into a web page only when you ask for it.

## How the extension works

The extension needs the Buttercup desktop app, installed and running on the same computer. The desktop app holds your vaults and unlocks them with your master password; the extension never sees your master password and never reads or writes a vault file.

When you pair the extension with the desktop app, the two exchange keys and you confirm the pairing with a code shown in the desktop app. From then on, the extension talks to the desktop app at `localhost` (port 12822) only, and the requests and replies are encrypted with those keys. Nothing in this exchange leaves your computer.

## What the extension reads in web pages

To offer logins, the extension runs in the web pages you open. It looks for login forms, username and password fields and their submit buttons, and adds its own button to those fields. Web pages and their scripts may be able to tell from these changes that the extension is installed.

When you sign in on a page, the extension keeps the username and password you typed in memory for up to 15 minutes, so that it can offer to save them to your vault. They are not written to disk, and they are gone when that time is up or the browser closes. A login is saved to your vault only when you choose to save it.

## What the extension stores

In the browser's local storage, on this computer only:

- the keys and the client ID used for the encrypted connection to the desktop app.

In the browser's sync storage, which your browser may copy to your other devices through your browser account (for example a Google or Firefox account), depending on your browser's settings:

- the extension's settings;
- the list of sites where you switched off the offer to save logins (site names);
- your recently used entries, as entry and vault IDs with the time of use (no titles, usernames, passwords or web addresses);
- which of the extension's notices you have already dismissed.

No vault content, password or username is kept in browser storage.

## What leaves your computer

- **Site icons:** to show an entry's icon, the extension loads `https://<site>/favicon.ico` directly from the website the entry is for. That website sees the request, as it would when you visit it. No icon service or other third party is used, so no one else learns which sites your vault holds logins for.
- **Filling and opening sites:** when you choose to fill a login, the username, password or one-time code goes into that page's form. When you open an entry's site from the extension, your browser goes to that site.
- **Clipboard:** when you copy a username, password or one-time code, it is placed on your system clipboard, where other programs can read it.
- **The browser stores:** Google (Chrome Web Store) and Mozilla (Firefox Add-ons) may keep their own statistics about the extension, such as install counts, under their own privacy policies. CodeKunde does not receive any data about you from them.

Your vault files themselves are stored wherever you keep them through the desktop app (a local file or a cloud storage service you chose). The desktop app encrypts them before they are saved; that is covered by the desktop app, not this extension.

## Your control

- Switch off the offer to save logins for a site from the save prompt, and manage that list in the extension's settings.
- **Reset settings** in the extension clears its local storage and pairing keys.
- Removing the extension removes everything it stored in this browser. Data in your browser's sync storage follows your browser's own settings.

## Changes and contact

Changes to this policy are listed in the extension's changelog and on this page, with the date above.

Questions about this policy go to CODEKUNDE LIMITED at **buttercup@codekunde.net**.

The same policy is published at https://buttercup.codekunde.net/privacy-extension.html.
