# CodeKunde fork — maintenance notes

This repository is an independent, hard fork of the archived
[buttercup/buttercup-browser-extension](https://github.com/buttercup/buttercup-browser-extension).
CodeKunde maintains it going forward: all releases, version tags and store
listings originate from CodeKunde and are **not** continuations of the upstream
project's releases.

## Privacy design principle

**No vault metadata — not just credentials, but entry domains, titles, or any
other per-entry data — is ever routed through a third-party service, even for
purely cosmetic features.** Decided 2026-09-17 while fixing entry favicons:
the original approach (`icon.buttercup.pw`, an upstream favicon-lookup proxy;
also considered a public API like Google's `s2/favicons`, and a
CodeKunde-hosted replacement) would each leak the list of services a user has
stored credentials for to whoever runs that lookup. `PRIVACY_POLICY.md`
commits to "as little information as possible being handled by the
application" — that promise only means something if it also holds for small,
easy-to-justify conveniences, not just the big obvious cases like vault
storage. The planned fix (see `TODO.md`) instead fetches each favicon directly from the
entry's own domain (a party the entry already has a relationship with), and
falls back to a generic placeholder rather than a proxy when a site doesn't
serve one. Apply the same default to any future feature that could touch
per-entry data: prefer "fetch from the thing itself" or "do without" over
routing through any intermediary, self-hosted or not.

## Extension identity

| Field | Value | Where |
| --- | --- | --- |
| Display name | `Buttercup Password Manager (CodeKunde)` | `resources/manifest.v2.json`, `resources/manifest.v3.json` |
| Homepage | `https://github.com/buttercup-fork/buttercup-browser-extension` | both manifests |
| Firefox add-on ID | `{245ac273-f695-41d0-836f-ffe171c92cce}` | `resources/manifest.v2.json` → `browser_specific_settings.gecko.id` |

The Firefox ID was generated fresh for this fork. There is **no upstream
Firefox/AMO listing, signing key, or add-on ID inherited from Buttercup** — the
original `{10e7d273-…}` ID belonged to the upstream project and must never be
reused here. The AMO listing is a brand-new listing under the ID above.

## Store listings

- **Firefox AMO**: **published** (submitted 2026-09-17, approved by 2026-09-20)
  at https://addons.mozilla.org/en-US/firefox/addon/buttercup-codekunde/ under
  the fork's `gecko.id`. Manifest declares
  `data_collection_permissions: {required: ["none"]}`. 4.0.1 live by
  2026-11-25.
- **Chrome Web Store**: **published** 2026-11-24 (4.0.0; 4.0.1 live by
  2026-11-26) at
  https://chromewebstore.google.com/detail/amdcpkkbhgnebjhmbfboefpijlajkffb,
  a new listing. The upstream Chrome item (`heflipieckodmcppbnembejjmabajjjj`)
  is not ours.
- **Edge Add-ons**: no listing. Edge and Brave install the Chrome Web Store
  version.
- **Support/contact email**: `buttercup@codekunde.net` (owner, 2026-11-16;
  was `support@codekunde.net` from 2026-09-17) — use it for everything
  Buttercup: the public support-contact address on each store listing, the
  privacy policy, the README and the extension's own text.

## Dependency strategy

- **buttercup-core**: consumed from
  [buttercup-fork/buttercup-core](https://github.com/buttercup-fork/buttercup-core),
  pinned to an exact commit in `package.json`. No release tag exists on that
  repo yet; re-pin to the npm package `@buttercup-fork/core` once it is published.
- **@buttercup/locust**: consumed from our fork,
  [buttercup-fork/locust](https://github.com/buttercup-fork/locust), pinned to
  an exact commit. The fork has a `prepare` build script, so the install builds
  it (the upstream npm package ships `dist/` only).

## Toolchain

- Node 20+ required. The webpack config uses `import ... with { type: "json" }`,
  so Node 20.10+ / 22 / 24 are all fine.
- `build:*` / `dev:*` scripts use `cross-env`, so they run on Windows as well as
  macOS/Linux.
- `release:*` scripts still assume a POSIX shell (`zip`, `mv`). Run releases
  from Git Bash / WSL / CI until these are ported.
