# Buttercup browser extension changelog

## v4.1.1 (CodeKunde fork, 2026-12-20)

 * **Fixed**: when the desktop app was closed or could not be reached, the toolbar popup and the in-page login dialog showed "Unexpected Application Error! String contains an invalid character" instead of the "Could not reach the Buttercup desktop app" message. The arrow (→) that 4.1.0 added to that message broke how the message was labelled; the label is now fixed text (B-931)

## v4.1.0 (CodeKunde fork, 2026-12-17)

 * **Added**: French translation, contributed by Virvolta (GitHub pull request #2). The extension shows it when the browser's language is French (B-847)
 * **Changed**: the "can't reach the desktop app" message now names where browser access is switched on in the desktop app: **Buttercup → Preferences → Connectivity → Enable browser access**. The idea came from Virvolta (GitHub pull request #3) (B-847)
 * **Changed**: a login saved from a page becomes a **Login** entry with the page's address in its URL field, instead of a **Website** entry. Login and Website differed only in that field, and Buttercup Desktop now offers only Login. The address is kept with any Desktop version, so the entry is still offered on that site; Desktop 3.0.0 shows it as a custom field named `url`. Website entries already in a vault work as before and show the Login icon (B-811)
 * **Changed**: the welcome page now tells you to turn on browser access under **Buttercup → Preferences… → Connectivity** in the desktop app. It named the desktop app's **Connection** menu, which Buttercup Desktop is dropping; the Preferences switch exists in every Desktop version (B-836)
 * **Changed**: the extension is now called **Buttercup Password Manager (CodeKunde)** in the browser and the stores (was Buttercup (CodeKunde)), so a search for "buttercup password manager" can find it. It is the same extension, with the same ID and settings (B-902)
 * **Changed**: the core library is now 8.2.0 (was a build from just before 8.0.0). The extension uses its entry types and field helpers only; vaults are opened by the desktop app (B-822)
 * **Changed**: the privacy policy has the extension's new name and names the company responsible for it, CODEKUNDE LIMITED. What the extension reads, stores and sends is the same

## v4.0.1 (CodeKunde fork, 2026-11-24)

 * **Changed**: the extension's name, description, toolbar button title and welcome page now spell the fork's name "CodeKunde" (they said "Codekunde")
 * **Fixed**: on pages whose input fields animate their padding (CSS `transition: all`, common on shop checkouts), the right padding the extension adds for its launch button grew by the button's width every second or so, until the field's text had no room left or the field stretched across the page. The extension now turns the field's transitions off while it measures the page's own padding, so it reads the real value instead of one partway through an animation (B-814)

## v4.0.0 (CodeKunde fork, 2026-11-24)

The first release of the CodeKunde fork. It replaces 3.3.0.

 * **Breaking** (building from source): requires NodeJS 22 or newer; CI builds on NodeJS 22
 * **Changed**: new privacy policy, written for this extension as it works today (the old text was upstream's and said that vaults are decrypted in the browser). Also published at https://buttercup.codekunde.net/privacy-extension.html. The contact address is now buttercup@codekunde.net everywhere, including the extension's own help text (B-195)
 * **Security**:
   * Core updated to the CodeKunde fork's current master: dependency and security updates, and HTTP requests through the built-in `fetch`
   * `npm audit`: 56 findings (9 critical, 27 high) down to 2 moderate. In-range updates for everything, plus `web-ext` 7 → 10 and `copy-webpack-plugin` 11 → 14. The 2 left are in React Router (`react-router` and `react-router-dom`): an open redirect via backslashes in `<Link>`/`useNavigate`, and one in server-side rendering, which the extension doesn't use. Both need React Router 7 and so React 18+ (the extension is on React 17)
   * The in-page dialog no longer sends the chosen username and password to the web page: they used to be posted to the page's window, where any script on the page could receive them. The dialog now tells the background which entry was chosen, and the background sends the credentials to the form's frame over the extension's own messaging. The dialog also gets a one-time token from the background (handed to the dialog's own window, never put in the page), and a copy of the dialog that a web page frames on its own gets nothing. Address bar values `page=` and `form=` are gone: the entries offered come from the address of the frame that holds the form
   * A copy of the extension's popup page inside a web page's frame (the in-page dialog, or one the page frames itself) can now ask the background only for what the dialog and the save prompt need, not for searches, recents, vault lists, pairing, settings or every saved login. A saved login captured in one tab can only be read, or have its save prompt switched off, from the same tab
   * Auto-login no longer fills or submits a login form that would send the credentials to another origin (the form's `action`, or a submit button's `formaction`), and does not submit if the page changes that while the fields are typed in. The check comes from Locust (`hasCrossOriginAction`); with a Locust that does not have it, auto-login fills nothing. The Locust version that has it is in the fork's Locust `master` and comes with the next Locust update here; until then auto-login is off
   * The request to open the in-page dialog for a form in a frame is only accepted from a real message sent by one of the page's own same-origin frames. A web page (or another window) could send it itself, to open the dialog for a frame's form at a place it chose or to close an open dialog; a made-up message event was accepted too. The frame is now found by the window that sent the message, and the message no longer carries the frame's address
   * "Don't ask to save on this site" switched the save prompt off on other sites too: a site counted as switched off when its name merely ended with the switched-off one (`evil-example.com` for `example.com`), or was one character shorter than it. Now only the site itself and its subdomains count (`login.example.com` for `example.com`) (B-601)
   * Replies from the desktop app are only decrypted when they are AES-GCM encrypted. Before, the extension decrypted whatever mode a reply named, including AES-CBC, and read a reply without a mode as CBC. The desktop app has always encrypted its replies with GCM, so nothing changes with a real desktop (B-760, ASVS 11.3.2). Unencrypted replies are a separate, known gap (B-738)
   * The "remove disabled domain" dialog in the settings page now escapes the domain's name. It was inserted into the dialog's HTML as it was, so markup in a stored domain would have been rendered; a `$'` or `$&` in it also pulled other parts of the text in. Domains come from a page's address, where `<` is percent-encoded, so a normal web page could not do this (B-768, ASVS 1.2.1)
   * After **Reset settings**, the background handled every message twice, because the reset registered its message and tab listeners a second time. Requests that may run only once (the in-page dialog's one-time tokens) could then fail. The listeners are now registered once per background start (B-627)
   * Auto-login hands the page only what it fills: the username, the password and the current one-time code. Before, the content script in the web page's process received the whole entry, with every field, the notes, recovery codes and the one-time code's secret. The code's digits are now made in the background, as for a fill from the popup; an entry whose one-time code can't be read still fills the username and password (B-770, ASVS 15.3.1)
 * **Bugfix** (launch button): on a login page whose stylesheet arrives after the form is shown, the Buttercup button kept the size it had on the unstyled field and sat small in the field's top corner. It now takes its size, position and padding from the field as the page styles it now, and keeps the page's own padding as the base for its own. When the page hides the field (switching to another sign-in method), the button now goes at once instead of floating over the page for up to a second and a quarter (B-783)
 * **Bugfix** (save prompt): **Disable** now turns the prompt off for the whole site, not one host. A sign-in that runs across several hosts of a site (a login page on one subdomain, an SSO or second-factor step on another) prompted again on the host that was not disabled; it now stores the site's registrable domain (`example.com` for `login.example.com`), which covers all its hosts. Sites that only share a hosting suffix (`*.github.io`) stay separate, and an IP address or intranet name is stored as it is. A site on a port (`intranet.example:8443`) could never stay disabled, because the port was stored but the check compares the host without it; entries already saved with a port now match too (B-781)
 * **Bugfix** (launch button): on a login page that shows the password field later (a two-step login), the Buttercup button stayed at the field's narrow first width and sat over the left of the password until the page was reloaded. It now follows the field's right edge when the field widens (B-721)
 * **Bugfix** (in-page dialog): a login form two or more frames deep (a same-origin frame inside another) now opens the dialog; on the previous build it did not
 * **Changed** (in-page dialog): it now offers only the entries that match the address of the frame that holds the form. Recents and manual search are no longer in the in-page dialog; they stay in the toolbar popup. Launch buttons only react to real clicks, not to clicks that a web page makes up
 * **Changed**: the extension no longer asks for the `unlimitedStorage` permission, which nothing used: it keeps only a few small settings and keys (B-789)
 * **Changed**: the extension's icon (toolbar, browser's extension list, popup header, About page) is now the fork's new padlock icon, the same as the desktop app's (B-787)
 * New entry-type icons (login, website, note, SSH key, credit card), shown when an entry has no site icon: a rounded tile in one colour per type with a white line symbol, readable at the popup's small sizes and the same in light and dark. They match the desktop app's
 * Core updated again (`bb3a66e` → `e1d83f9`): vaults no longer rebuild every group, entry and tag after each change, so large vaults update much faster; field names such as `toString` or `constructor` no longer break a vault (`__proto__` is refused); field history lists only previous values in both vault formats
 * Core updated again (`e1d83f9` → `da041a8`), matching desktop: vault files are written without ever being left half-written, a damaged vault can be restored from its offline copy, a second overlapping lock is a no-op and a lock no longer waits forever on a save that never finishes, setting a field to its current value no longer adds history, a changed field type is kept, finding an entry's group no longer scans the whole vault, and listing a large Google Drive is much faster (googledrive-client `e91dfc3`)
 * `@buttercup/ui` removed: upstream deprecated it, and the extension only used its entry icon component (`SiteIcon`). That component now lives in the extension (`source/shared/components/SiteIcon.tsx`, the same as desktop's), with its 5 entry-type icons, so the popup and save pages look the same. Drops about 380 lines of dependencies from the lockfile (fuse.js 3, zxcvbn, ramda, react-popover, otpauth 7, and others)
 * Popup: the entry info dialog has an **open in a new tab** button next to copy for each web address (any `http(s)` value, or an address without `https://` in a field named like a URL), so every URL of an entry can be opened, not just the first login URL. Hovering an entry in the toolbar popup shows the site that a click opens. Other schemes (`javascript:`, `file:`...) are never opened. Also fixed the "Copy to clipoard" tooltip typo (upstream buttercup/ui#72)
 * **Bugfix**: entry icons showed only the generic placeholder again. The 2026-09-17 fix (icons fetched from each entry's own site) lived in our `@buttercup/ui` fork, and was lost when `SiteIcon` moved into the extension with upstream's lookup through `icon.buttercup.pw`, which is offline. `SiteIcon` loads `https://<site>/favicon.ico` straight from the entry's own site again: no icon service, so no third party learns which sites a vault holds logins for. Sites without a favicon at that address keep the placeholder
 * **Bugfix** (Chrome, Edge): the extension couldn't be loaded ("Could not load file 'tab.js' for content script. It isn't UTF-8 encoded"). The bundles contained the Unicode noncharacters U+FFFF and U+EFFFF (in the XML name-character ranges of `fast-xml-parser`, pulled in through core's WebDAV client), which Chrome refuses in content scripts. The minifier now writes all non-ASCII characters as `\u` escapes (`format.ascii_only`), so the bundles are plain ASCII. Firefox wasn't affected
 * Popup: hovering an entry's icon now also shows the site a click opens ("Open <url>"), like hovering its name already did
 * New welcome page for the CodeKunde fork, in English and Dutch: what the extension is, that it needs the desktop app (download link), how to connect, and the support address. It replaces upstream's "Welcome to V3" page and has a new ID, so existing users see it once too. The Dutch page no longer repeats its second paragraph
 * Merged the v3.3.0 release (the fork's identity and Firefox add-on ID, OTP search and copy, SSO badge, #473/#474/#485/#486/#488/#495/#499) into `master`; it had only been on its release branch. Dutch translations added for the strings v3.3.0 brought in (OTP search and copy, SSO badge, copy buttons, the desktop connection errors)
 * Popup, OTPs tab: OTPs for the current site come first, under a "This site" heading, with everything else under "Other OTPs" (no headings when there's only one group), like the Entries tab already does
 * Popup: clicking an entry's icon opens its details (tooltip "Show entry properties"), replacing the separate "i" button, which frees room on the row. Clicking the rest of the row still opens the site
 * Popup: entries that have an OTP get a "Copy OTP code" button on their row, next to copy username and password. Entries without an OTP are unchanged
 * **Bugfix** ([#304](https://github.com/buttercup/buttercup-browser-extension/issues/304)): no launch button (or its input styling) inside a rich-text editor's own interface (WordPress Gutenberg's writing area and popovers, the Classic Editor's TinyMCE toolbar). Adding it there could crash the editor or get undone when the editor redraws. Login and password fields elsewhere, including the rest of wp-admin, are unchanged
 * README and FORK.md: the Firefox add-on is published on addons.mozilla.org (linked), Chrome and Edge listings still to come. The README's badges are local SVGs instead of dead rawgit links, and the screenshots are new (mock data, current popup)
 * Store listing assets for the Chrome and Edge submissions: `scripts/store-screenshots.py` turns the README screenshots into 1280x800 store images (into `release/screenshots/`, needs Pillow), and `images/promo-tile-440x280.png` is the small promo tile

## v3.3.0
_2026-09-17 - CodeKunde fork - first CodeKunde release_

 * ([#226](https://github.com/buttercup/buttercup-browser-extension/issues/226)) The injected launch button no longer covers an existing button on the page (partial fix: the false-positive field detection behind it is still open)
 * Firefox: declared `data_collection_permissions: none` in the manifest, now required by addons.mozilla.org for new listings
 * Indicate entries with no password because they sign in via a third-party account (Google/GitHub/Facebook/etc) - add a custom field named `SSO` in the desktop app (value = provider name, or leave it blank) and the popup shows a badge for it
 * Tightened the spacing between an entry's name and username in the results list, and fixed descenders (e.g. the "g" in a username) being visually clipped by the SSO/vault name tags on the row below
 * Reordered the popup's tabs to Entries, OTPs, Vaults, Settings
 * Added a search field to the OTPs tab, matching the one on Entries
 * Pinned `buttercup-core` to a specific commit instead of floating on `master`
 * Dropped the paused 2-column entry-row redesign (kebab menu, launch-URL action) - the copy-username/copy-password buttons already shipped stay

 * ([#474](https://github.com/buttercup/buttercup-browser-extension/issues/474)) Focus the search field when the popup opens
 * ([#473](https://github.com/buttercup/buttercup-browser-extension/issues/473)) Show the vault name on entry results when more than one vault is connected
 * ([#485](https://github.com/buttercup/buttercup-browser-extension/issues/485)) Copy an OTP code to the clipboard from the popover
 * Copy username / copy password buttons on each entry result row (popup mode)
 * Shortened the copy-to-clipboard toast to "{{property}} copied" (was "Copied value to clipboard: {{property}}")
 * **Bugfix**:
   * "Save Login" prompt reappearing after clicking Disable on a multi-domain/SSO login (e.g. federated Microsoft logins) — the credential's save-prompt flag was never cleared on Disable, only on Close
   * ([#482](https://github.com/buttercup/buttercup-browser-extension/issues/482)) Autofilled fields not registering as filled on some SPA login forms (e.g. Microsoft/Okta-style "Next" button staying disabled) — added a keyboard-event nudge after fill, partial fix
   * ([#486](https://github.com/buttercup/buttercup-browser-extension/issues/486)) Popup crash when Chrome's Site access is set to "On click" — background message handling could run before the service worker finished initialising, and vault-source lookups could crash on an unexpected empty response
 * Removed a build-time Sass deprecation warning (`sass-loader` bumped to 14.2.1 with the modern compiler API; no output change)
 * **Bugfix**:
   * ([#495](https://github.com/buttercup/buttercup-browser-extension/issues/495)) "No API client ID set" after using the popup's Reconnect flow - it was clearing the client ID without ever regenerating it
   * ([#488](https://github.com/buttercup/buttercup-browser-extension/issues/488)) Desktop connection failures now show an actionable message (can't reach the app / connection rejected / other) instead of a raw "Desktop request failed: 403 Forbidden"
 * Shortened toast durations: success/confirmation toasts 3-4s -> 2s, error toasts 10s -> 5s; shortened the OTP-copied toast text to "OTP copied"
 * Toasts sized to their message instead of Blueprint's 300px minimum
 * **Bugfix**:
   * ([#499](https://github.com/buttercup/buttercup-browser-extension/issues/499)) Injected launch button "jumping" after switching browser tabs and back - repositions immediately on tab visibility change instead of waiting for a throttled background-tab timer; also no longer snaps to the top of the page when its input is temporarily hidden by an in-page tab/panel switch (e.g. a site's own tabbed form)
   * Autofill popup hanging open for a second or two while filling - it now closes immediately and fills/nudges each field in the background, instead of waiting for simulated typing to finish first
 * Build fixes: Node 22+ compatibility, Windows-compatible `build`/`dev` scripts, LF normalisation
 * Fork rebrand: extension name, Firefox add-on ID, `@buttercup/locust` pinned

## v3.2.0
_2024-04-09_

 * Input button customisation (global)
 * Dutch language (not yet selectable)
 * **Bugfix**:
   * Some fields not filled correctly (partial fix)
   * Login save prompt shown for existing credentials

## v3.1.0
_2024-03-27_

 * ([#467](https://github.com/buttercup/buttercup-browser-extension/issues/467)) Entry info popup
 * **Bugfix**:
   * ([#469](https://github.com/buttercup/buttercup-browser-extension/issues/469)) Forms recognised as login forms when they should not be
   * ([#466](https://github.com/buttercup/buttercup-browser-extension/issues/466)) Bad OTP URIs crash application
   * Entry page search does nothing when first opening the extension

## v3.0.0
_2024-03-26_

 * **Major rewrite**
   * Requires desktop application for vault access
   * Nested iframe traversal
   * OTP support

## v2.26.0
_2023-11-08_

 * **Important version 3 update notice**
 * Updates for core libraries and datasources

## v2.25.3
_2023-01-31_

 * **Bugfix**:
   * Google Drive would fail when tokens expire (new response format)

## v2.25.2
_2022-09-03_

 * **Bugfix**:
   * Fixed Dropbox connectivity issues
   * Fixed Google Drive re-authentication loop, short auth time

## v2.25.1
_2022-08-16_

 * **Bugfix**:
   * Format B saving new properties would fail
   * Format B conversion would omit history

## v2.25.0
_2022-06-02_

 * Buttercup upgrade: v6
   * Improved Dropbox/Google Drive integrations
   * Improved vault stability and performance
   * Improved support for Vault Format B
 * Removed My Buttercup integration
 * Vault editor page redesign
 * Updated vault UI

## v2.24.3
_2021-05-24_

 * **Bugfix**:
   * Vault pages not taking up 100% of the height of the window

## v2.24.2
_2021-05-22_

 * **Bugfix**:
   * ([#381](https://github.com/buttercup/buttercup-browser-extension/issues/381)) Search results not showing most recent result (URL detection)
   * WebDAV connection crashes tab during failed connection attempt (when adding a vault)
   * **Critical auto-update issue**: Core crash when receiving updated vaults in the background

## v2.24.1
_2021-01-06_

 * Remove `activeTab` permission requirement
 * **Bugfix**:
   * ([#393](https://github.com/buttercup/buttercup-browser-extension/issues/393)) Copy to clipboard not working for in-page dialog

## v2.24.0
_2020-12-09_

 * Site icons for results within in-page search dialog
 * Performance improvements regarding search
 * Vault unlock/save performance improvements

## v2.23.1
_2020-11-27_

 * **Bugfix**:
   * ([#368](https://github.com/buttercup/buttercup-browser-extension/issues/368)) Popup / Dialog menus very slow to open (performance bugfix for search)

## v2.23.0
_2020-09-05_

 * Dynamic icons defaults to **enabled**
   * Removed dynamic icons setting popup page
 * **Bugfix**:
   * ([#366](https://github.com/buttercup/buttercup-browser-extension/issues/366)) Google Drive bad refresh-token method call

## v2.22.0
_2020-09-04_

 * Core group/entry lookup performance upgrades
 * **Bugfix**:
   * ([#370](https://github.com/buttercup/buttercup-browser-extension/issues/370)) Critical CPU/memory use after some time
   * Entries not able to be moved from group to group

## v2.21.0
_2020-08-30_

 * **Buttercup Core v5**
   * Improved performance
   * Improved stability
   * Future support for **Vault Format B**
 * Dynamic icons for entries (optional)
 * Reduced extension size (< 50% of the size of 2.20.2)
 * Removed `Buffer` dependencies
 * **Bugfix**:
   * Search wouldn't work (no results)

## v2.20.2
_2020-08-19_

 * **Bugfix**:
   * ([buttercup-core#287](https://github.com/buttercup/buttercup-core/issues/287)) Vaults grow to enormous size

## v2.20.1
_2020-08-03_

 * **Attachments** (My Buttercup)
   * Add, remove, preview and download attachments when using My Buttercup vaults
 * Core memory/stability improvements when merging vault changes from remote sources

## v2.19.0
_2020-07-25_

 * New Buttercup form button behaviour (to improve login form stability)
 * Clipboard-writing permission for certain browsers
 * Improved auto-update stability

## v2.18.0
_2020-07-07_

 * Search results won't show items in trash
 * **Bugfix**:
   * ([#337](https://github.com/buttercup/buttercup-browser-extension/pull/337)) No login-save-prompt when entry selected for login form (includes auto login)

## v2.17.0
_2020-07-05_

 * New search functionality
   * Result scoring per domain
 * Vault type icons on unlock-all-vaults page

## v2.16.2
_2020-07-02_

 * **Bugfix**:
   * Unable to enter form details when selecting entry result in dialog

## v2.16.1
_2020-07-01_

 * **Bugfix**:
   * Unable to select vault in save credentials form
   * No search results in popup dialog
   * Broken vault lock state in menu

## v2.16.0
_2020-06-30_

 * Core version 4
 * My Buttercup datasource support
 * ([#340](https://github.com/buttercup/buttercup-browser-extension/pull/340)) Allow localhost in disabled domains

## v2.15.1
_2020-04-02_

 * **Bugfix**:
   * WebDAV would fail to connect on some services, such as ownCloud

## v2.15.0
_2020-03-18_

 * Disable save prompt for domains
 * Memory for all login form inputs
 * **Bugfix**:
   * Buttons would disappear from some forms (Dropbox)

## v2.14.0
_2020-02-03_

 * Upgrade webdav for reduced application size
 * **Bugfix**:
   * ([#325](https://github.com/buttercup/buttercup-browser-extension/issues/325)) New vaults fail to create
   * ([#286](https://github.com/buttercup/buttercup-browser-extension/issues/286)) Unlock-vaults page not opening in FF after clicking button in on-page dialog

## v2.13.1
_2020-01-24_

 * **Bugfix**:
   * ([#324](https://github.com/buttercup/buttercup-browser-extension/issues/324)) Very slow vault contents navigation
   * ([#323](https://github.com/buttercup/buttercup-browser-extension/issues/323)) OTP (HOTP) failures crashing entire vault management UI
   * ([#322](https://github.com/buttercup/buttercup-browser-extension/issues/322)) Auto-update of search results by URL not working

## v2.13.0
_2020-01-22_

 * Group context menu: creation, renaming, moving and deletion
 * New group in root button
 * Entry field history (basic)
 * **Bugfix**:
   * Credit card entry type would crash application
   * State sync for vault management interface inconsistent

## v2.12.0
_2020-01-18_

 * ([#320](https://github.com/buttercup/buttercup-browser-extension/issues/320)) Open permissions option when adding Google Drive vaults
 * **Bugfix**:
   * ([#270](https://github.com/buttercup/buttercup-browser-extension/issues/270)) _(2nd attempt)_: Support multiple Google accounts
   * ([#319](https://github.com/buttercup/buttercup-browser-extension/issues/319)) Google Drive authentication not working in Microsoft Edge (unofficial patch - pre-release)

## v2.11.1
_2020-01-08_

 * **Bugfix**:
   * ([#316](https://github.com/buttercup/buttercup-browser-extension/issues/316)) `createSession` is not defined (local file host vaults)

## v2.11.0
_2020-01-05_

 * Core integration with App-Env for web-based crypto improvement
 * ([#270](https://github.com/buttercup/buttercup-browser-extension/issues/270)) Prompt for account-selection on Google authentication (Google Drive) to support multiple accounts
 * ([#245](https://github.com/buttercup/buttercup-browser-extension/issues/245)) Google Drive permissions reduced - Only files touched by Buttercup are accessible to the application
 * **Bugfix**:
   * ([#314](https://github.com/buttercup/buttercup-browser-extension/issues/314)) Unable to open Google Drive vault

## v2.10.1
_2019-12-26_

 * **Bugfix**:
   * ([#312](https://github.com/buttercup/buttercup-browser-extension/issues/312)) No login prompt visible on Firefox

## v2.10.0
_2019-12-24_

 * Ability to change vault password
 * **Bugfix**:
   * ([#307](https://github.com/buttercup/buttercup-browser-extension/issues/307)) Cannot save new note-type entry (or any other custom types)

## v2.9.0
_2019-11-12_

 * My Buttercup preparation
 * ownCloud/Nextcloud removed in favour of WebDAV (existing connections should still function)
 * ([#95](https://github.com/buttercup/buttercup-browser-extension/issues/95)) Context menus to choose credentials for form-filling and login

## v2.8.2
_2019-09-01_

 * **Bugfix**:
   * ([#269](https://github.com/buttercup/buttercup-browser-extension/issues/269)) Password field in popup menu not copy-able and always visible

## v2.8.1
_2019-09-01_

 * **Bugfix**:
   * ([#253](https://github.com/buttercup/buttercup-browser-extension/issues/253)) Vault saving via editing UI (second attempt)

## v2.8.0
_2019-07-23_

 * **Bugfix**:
   * ~~([#253](https://github.com/buttercup/buttercup-browser-extension/issues/253)) Vault saving via editing UI~~
 * ([#259](https://github.com/buttercup/buttercup-browser-extension/pull/259)) General improvements to the add-vault page
 * Unlock button on in-page dialog when vaults are locked
 * Unlock button for single-vault now navigates to edit page
 * TOTP / HOTP support via vault UI (display only, no form-fill)
 * Entry value type support via vault UI
 * Updated Dropbox/Google Drive clients for compatibiltiy

## v2.7.0
_2019-04-28_

 * Vault editing interface

## v2.6.0
_2019-04-14_

 * ([#246](https://github.com/buttercup/buttercup-browser-extension/issues/246)) Google Drive refresh token support

## v2.5.1
_2019-03-13_

 * **Bugfix**:
   * ([#244](https://github.com/buttercup/buttercup-browser-extension/issues/244)) Google Drive fetching fails on large directories

## v2.5.0
_2019-03-09_

 * **Google Drive** support
 * Unlock-vaults button in popup

## v2.4.1
_2019-02-05_

 * **Bugfix**:
   * Regression in auto-unlock functionality

## v2.4.0
_2019-02-04_

 * ([#235](https://github.com/buttercup/buttercup-browser-extension/issues/235)) Use local (static) icons and don't request them from remote sources
 * ([#171](https://github.com/buttercup/buttercup-browser-extension/issues/171)) Auto-lock vaults after a configurable time
 * Auto-login button in popup menu

## v2.3.1
_2019-01-19_

 * **Bugfixes**:
   * ([#214](https://github.com/buttercup/buttercup-browser-extension/issues/214)) Popup menu layout broken for long items
 * ([#216](https://github.com/buttercup/buttercup-browser-extension/issues/216)) Autofocus extension popover search input

## v2.3.0
_2018-01-12_

 * **Bugfixes**:
   * ([#217](https://github.com/buttercup/buttercup-browser-extension/issues/217)) Popup menu layout broken
   * ([#218](https://github.com/buttercup/buttercup-browser-extension/issues/218)) Some website forms not recognised
 * Improved entry details UI in popup menus
 * Improved entry results in popup menus
 * What's New section on auto-unlock page
 * Improved login form detection

## v2.2.0
_2019-01-05_

 * ([#212](https://github.com/buttercup/buttercup-browser-extension/issues/212)) Poor search results performance
 * ([#202](https://github.com/buttercup/buttercup-browser-extension/issues/202)) Auto-unlock setting not working

## v2.1.3
_2018-12-16_

 * ([#190](https://github.com/buttercup/buttercup-browser-extension/issues/190)) Dropbox connection never completes loading procedure (UI spinner)

## v2.1.2
_2018-12-08_

 * ([#203](https://github.com/buttercup/buttercup-browser-extension/issues/203)) Failure saving Dropbox changes

## v2.1.1
_2018-11-27_

 * **Bugfix**: ownCloud / Nextcloud / WebDAV vaults could not be added (Chrome)

## v2.1.0
_2018-11-24_

 * ([#91](https://github.com/buttercup/buttercup-browser-extension/issues/91)) Connect through desktop application (local filesystem access)
 * New WebDAV client
 * New Dropbox client

## v2.0.0
_2018-10-29_

 * **Major UI overhaul**
 * ([#180](https://github.com/buttercup/buttercup-browser-extension/issues/180)) Option to disable "save-new" dialog
 * ([#160](https://github.com/buttercup/buttercup-browser-extension/issues/160)) Settings page
 * ([#173](https://github.com/buttercup/buttercup-browser-extension/issues/173)) Source type is empty - display glitches (final cleanup)
 * Dark/Light mode themes
 * Setting for showing the auto-unlock page (default on)
 * Vault/Account sync via Chrome/Firefox's account logins (sync storage)
 * Show/Copy entry properties in dialog/popup menus

## v1.12.1
_2018-10-18_

 * ([#173](https://github.com/buttercup/buttercup-browser-extension/issues/173)) Source type is empty - display glitches
 * ([#182](https://github.com/buttercup/buttercup-browser-extension/issues/182)) Add bundling process for Chrome/Firefox

## v1.12.0
_2018-10-07_

 * ([#110](https://github.com/buttercup/buttercup-browser-extension/issues/110)) Reload archives after some time
 * ([#174](https://github.com/buttercup/buttercup-browser-extension/issues/174)) Unable to access via WebDAV (Seafile)

## v1.11.1
_2018-08-27_

 * ([#164](https://github.com/buttercup/buttercup-browser-extension/issues/164)) `t is null` error when unlocking archives

## v1.11.0
_2018-08-24_

 * ([#136](https://github.com/buttercup/buttercup-browser-extension/issues/136)) Use last generated password form context menu
 * ([#153](https://github.com/buttercup/buttercup-browser-extension/issues/153)) **Bugfix**: Button layout issues
 * Upgraded login form targetting

## v1.10.0
_2018-07-11_

 * New popup menu design
   * Search and open items from the popup

## v1.9.1
_2018-07-08_

 * ([#152](https://github.com/buttercup/buttercup-browser-extension/issues/152)) **Bugfix**: Failure while adding WebDAV archives

## v1.9.0
_2018-06-29_

 * ([#131](https://github.com/buttercup/buttercup-browser-extension/issues/131)) Upgrade core to v2
   * New archive format (supporting future encryption standards)
 * ([#130](https://github.com/buttercup/buttercup-browser-extension/issues/130)) Auto unlock prompt shown when browser is opened
 * ([#147](https://github.com/buttercup/buttercup-browser-extension/issues/147)) Remove settings page link

## v1.8.0
_2018-06-22_

 * Upgrade core to 1.7.1
   * Future proofing for archive format

## v1.7.0
_2018-04-28_

 * ([#124](https://github.com/buttercup/buttercup-browser-extension/issues/124)) Simplify save-new login screen by removing password confirmation
 * ([#141](https://github.com/buttercup/buttercup-browser-extension/issues/141)) Buttercup launch button layout issues
 * Dependency updates

## v1.6.2
_2018-04-24_

 * ([#139](https://github.com/buttercup/buttercup-browser-extension/issues/139)) No "Generate password" option shown when right-clicking inputs (Firefox/Chrome)

## v1.6.1
_2018-04-01_

 * ([#137](https://github.com/buttercup/buttercup-browser-extension/issues/137)) Unable to close save-new dialog

## v1.6.0
_2018-04-01_

 * "password" type input support for Firefox and the password generator
 * ([#134](https://github.com/buttercup/buttercup-browser-extension/issues/134)) Password generator "Use this" button fails on Firefox
 * ([#133](https://github.com/buttercup/buttercup-browser-extension/issues/133)) Password generator bad padding issue

## v1.5.0
_2018-03-31_

 * Password generator
 * Right-click context menu

## v1.4.0
_2018-03-23_

 * ([#126](https://github.com/buttercup/buttercup-browser-extension/issues/126)) Add an attribute to allow inputs and forms to be ignored by Buttercup
 * Support new login forms
 * Update login form detection priorities

## v1.3.1
_2018-02-20_

 * ([#121](https://github.com/buttercup/buttercup-browser-extension/issues/121)) Unable to click "Save" for new logins

## v1.3.0
_2018-02-05_

 * Use `chrome.storage` for better data persistence

## v1.2.1
_2018-02-04_

 * Update code splitting configuration (Firefox submission fixes)

## v1.1.1
_2018-02-04_

 * Improve URL filtering for new credentials saving

## v1.1.0
_2018-02-04_

 * ([#112](https://github.com/buttercup/buttercup-browser-extension/issues/106)) Save newly-entered credentials

## v1.0.7
_2018-01-22_

 * Add data collection event listeners for form attachments

## v1.0.6
_2018-01-21_

 * Fix component communication in Firefox
 * Add storage permission

## v1.0.5
_2018-01-21_

 * ([#106](https://github.com/buttercup/buttercup-browser-extension/issues/106)) Fix Nextcloud archive searching

## v1.0.4
_2018-01-20_

 * First 1.* release for Firefox
 * Fix character encoding
 * Fix button icon not showing on some sites
 * Fix scrollbars in popup

## v1.0.3
_2018-01-19_

 * Fix GitHub login
 * Fix logins that have multiple detected inputs

## v1.0.2
_2018-01-18_

 * ([#97](https://github.com/buttercup/buttercup-browser-extension/issues/97)) Fixed Twitter login bug

## **v1.0.1**
_2018-01-18_

 * Full re-work of the entire extension
 * **Nextcloud** official support
 * ([#92](https://github.com/buttercup/buttercup-browser-extension/issues/92)) Fixed security vulnerability

## v0.14.2
_2017-07-15_

 * Bugfix: [ownCloud subfolder installations: Subfolder ignored](https://github.com/buttercup/buttercup-browser-extension/issues/80)

## v0.14.1
_2017-06-24_

 * Bugfix: [Unable to connect to certain WebDAV services](https://github.com/buttercup/buttercup-desktop/issues/303)

## v0.14.0
_2017-06-07_

 * Bugfix: [Malformed URL error](https://github.com/buttercup/buttercup-browser-extension/issues/71) - old WebDAV client caused issues with special characters in passwords
 * Add back old Buttercup-core-web classes for compatibility

## v0.13.1
_2017-05-27_

 * Bugfix: Archive creation in root level

## v0.13.0
_2017-04-23_

 * Added right-click context menu drilldown for choosing which entry to fill form with
 * Updated hotkey for auto-login (Command+Shift+L for Mac, Ctrl+Shift+L for Windows/Linux)
 * Fixed deprecation warnings during build and updated some packages

## v0.12.1
_2017-04-19_

 * Spring clean:
   * Reduced permissions requirements in manifest
   * Improved last submitted form security

## v0.12.0
_2017-04-15_

 * Bugfix: Popup formatting issues
 * Added hotkey for auto-login (Command+B (Mac) / Ctrl+B (Windows/Linux))

## v0.11.0
_2017-04-14_

 * Bugfix: Clicking "No" on save prompt would not cancel further popups
 * Bugfix: Form submission error when selecting credentials
 * Prefill title when saving new credentials

## v0.10.0
_2017-03-31_

 * Added right-click context menu on form inputs
 * Fixed overflow on remote filesystem explorer when adding archives
 * Finalised styling on unlock-archive form

## v0.9.0
_2017-03-29_

 * Improved UI for popup password list (archive + groups pathing)
 * Bugfix: Fixed wrong-password during unlock sequence breaking state

## v0.8.0
_2017-03-22_

 * Fuzzy searching for entries on login-forms
 * Login-form popup available on password fields

## v0.7.0
_2017-03-15_

 * **Support for Firefox**
 * Auto-submit when selecting credentials on a form
 * Styles normalisation

## v0.6.0
_2017-03-14_

 * Upgrade core
    * Use serialisation for archive properties

## v0.5.0
_2017-03-09_

 * Upgrade core
    * Drastically increase PBKDF2 rounds
    * Improve URI matching

## v0.4.0
_2017-02-11_

 * First alpha release

## v0.3.0

 * Pre-release development build
