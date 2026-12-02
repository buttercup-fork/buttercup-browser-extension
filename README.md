<h1 align="center">
  <br/>
  <img src="images/browsers.svg" alt="Buttercup for Browsers" width="120">
  <br/>
  <br/>
  <br/>
</h1>

# Buttercup Browser Extension
Buttercup credentials manager extension for the browser.

**3.0.0 / 4.0.0 (2026-11-24) fix security problems in the original Buttercup apps.** What to do: [release notes](https://github.com/buttercup-fork/buttercup-desktop/releases/tag/v3.0.0). Install from the [Chrome Web Store](https://chromewebstore.google.com/detail/amdcpkkbhgnebjhmbfboefpijlajkffb) or [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/buttercup-codekunde/) (4.0.1 in both).

<a href="https://chromewebstore.google.com/detail/amdcpkkbhgnebjhmbfboefpijlajkffb"><img src="images/chrome-web-store-badge.png" alt="Available in the Chrome Web Store" height="58" /></a>
<a href="https://addons.mozilla.org/en-US/firefox/addon/buttercup-codekunde/"><img src="images/firefox-get-the-add-on.png" alt="Get the add-on for Firefox" height="58" /></a>

<sub>Chrome Web Store is a trademark of Google LLC. Firefox is a trademark of the Mozilla Foundation.</sub>

<img src="images/b-b-e-entry.png" alt="CodeKunde's Buttercup browser extension - entries list" width="350" />

[![Buttercup](images/buttercup-slim.svg)](https://buttercup.codekunde.net) [![Tests status](https://github.com/buttercup-fork/buttercup-browser-extension/actions/workflows/test.yml/badge.svg)](https://github.com/buttercup-fork/buttercup-browser-extension/actions/workflows/test.yml)

---

⚠️ **Project Closure (upstream)** ⚠️

The original Buttercup project has come to an end, and its repositories are archived. This notice is kept here for context since this fork's code and history originate from that project; it does **not** apply to this repository, which CodeKunde actively maintains (see "About this fork" below). Please do not create issues or PRs on the archived **upstream** repositories - they will unfortunately be ignored. Discussion can be found [here](https://github.com/buttercup/buttercup-desktop/discussions/1395), and explanation [here](https://gist.github.com/perry-mitchell/43ebfcec4d874b77a704be1d4f2262e6).

---

ℹ️ **About this fork**

This is an independent fork of the original [Buttercup browser extension](https://github.com/buttercup/buttercup-browser-extension), archived by its maintainers, now maintained by **CodeKunde** to rebuild, modernize and keep the extension working alongside our [buttercup-desktop fork](https://github.com/buttercup-fork/buttercup-desktop).

This fork is not affiliated with, endorsed by, or supported by the original Buttercup maintainers. It has not yet undergone an independent security audit (this line will be removed once/if one happens).

Releases, version tags and store listings originate from CodeKunde and are not continuations of the upstream project's releases. See [FORK.md](FORK.md) for maintenance notes: extension identity, the self-generated Firefox add-on ID, store-listing status and dependency strategy. **Chrome:** [Buttercup (CodeKunde) on the Chrome Web Store](https://chromewebstore.google.com/detail/amdcpkkbhgnebjhmbfboefpijlajkffb). **Firefox:** [Buttercup (CodeKunde) on Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/buttercup-codekunde/). There is no Edge store listing (see [Development](#development) below to build and load the extension yourself).

Questions or support requests for this fork: **buttercup@codekunde.net**.

---

## About
This browser extension allows users to interface with password archives authored by the [Buttercup password manager](https://github.com/buttercup-pw/buttercup) (it _requires_ the desktop application to be installed to function: use [Buttercup Desktop 3.0.0](https://github.com/buttercup-fork/buttercup-desktop/releases/tag/v3.0.0) or later).

The extension makes secured requests to the desktop application for information within its unlocked vaults, and makes those credentials available within the browser. It is also able to save new logins from the browser extension as they're recognised. Besides a username and password, the extension can also enter OTP codes when required.

<img src="images/b-b-e-otp.png" alt="CodeKunde's Buttercup browser extension - OTP list" width="350" />

### Forms & Logins

Buttercup for Browsers auto-detects some login forms and login inputs, allowing the user to auto-fill them at their discretion. This extension uses [Locust](https://github.com/buttercup/locust) under the hood to **detect forms and inputs**. CodeKunde maintains its own fork at [buttercup-fork/locust](https://github.com/buttercup-fork/locust), which the extension installs straight from GitHub.

### Supported browsers

Chrome, Firefox, Edge (version 79+) and Brave (Chromium-based, loads the same build as Chrome) are supported. Install from the [Chrome Web Store](https://chromewebstore.google.com/detail/amdcpkkbhgnebjhmbfboefpijlajkffb) or the [Firefox Add-ons listing](https://addons.mozilla.org/en-US/firefox/addon/buttercup-codekunde/). There is no store listing for Edge — see [Development](#development) below for building and loading the extension yourself.

Other browsers will be supported in order of request/popularity.

**Opera** is not supported due to their incredibly slow and unreliable release process. We will not be adding support for Opera.

### Integrated platforms

The extension allows for connections to several services, such as Dropbox and Google Drive. The extension supports whatever platforms the desktop application does, including local vaults.

#### Supported platforms

The browsers listed above, running on Windows, Mac or Linux on a desktop platform. This extension is not supported on any mobile or tablet devices.

### Usage

The browser extension can be controlled from the **popup menu**, which is launched by pressing the Buttercup button in the browser menu. This menu displays a list of archives as well as settings and other items.

When viewing pages that contain login forms, Buttercup can assist logging in when you interact with the login buttons (displayed beside detected login inputs).

Buttercup can also remember new logins, which are detected as they occur.

You can **block** Buttercup from detecting forms and inputs by applying the attribute `data-bcupignore=true`:

```html
<input type="email" data-bcupignore="true" />
```

### Development

Development of features and bugfixes is supported in the following environment:

 * NodeJS version 22 or greater
 * Windows, Linux or Mac
 * Tested in at least Chrome / Firefox

To set up your development environment:
 * Clone this repo
 * Ensure API keys are available (Google Drive)
 * Execute `npm install` inside the project directory
 * Run `npm run dev:chrome` or similar
 * Load the unpacked `dist` folder in your browser addons

The `release:*` scripts (`npm run release`) still assume a POSIX shell (`zip`,
`mv`) — run those from Git Bash / WSL on Windows. The `build:*` / `dev:*`
scripts work natively on any platform.

#### Chrome

Run the following to develop the extension:

 1. Execute `npm run dev:chrome` to build and watch the project (to build production code, execute `npm run build`)
 2. Go to [chrome://extensions](chrome://extensions) and enable _"Developer mode"_
 3. Select the new button _"Load unpacked"_, then select the `./dist` directory built on step 1

#### Firefox

Run the following to develop the extension:

 * Execute `npm run dev:firefox` to build and watch the project (to build production code, execute `npm run build:firefox`)

#### Releasing

To build release-ready zip archives, run the command `npm run release` after having set up the development environment. The archives will be written to `release/(browser)` where `(browser)` is the browser type. Archives named `extension.zip` contain the built extension sourcecode and `source.zip` contains the raw source.

### Adding to Chrome

You can load an **unpacked extension** in Chrome by navigating to [chrome://extensions/](chrome://extensions/). Simply locate the project's directory and use **dist/** as the extension directory.

### Adding to Firefox

You can load an **unpacked extension** in Firefox by navigating to [about:debugging](about:debugging). Click "Load Temporary Add-on" and locate the project's directory, using **dist/** as the extension directory.
