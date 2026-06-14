# Decluttifier

A browser extension that hides the stuff websites cram down your throat — as if it
were never there. If everything's getting worse, a clever extension can at least take
some of the harsh edges off.

**v1 targets desktop YouTube** (`www.youtube.com`) and can hide:

- **Shorts** — shelves in feeds and search, the Shorts sidebar entry, and the Shorts
  tab on channels.
- **Games / Playables** — the sidebar entry and any games shelves.
- **Feed clutter** — mixes, "people also watched", promo/news shelves, merch shelves,
  and end-screen suggestion cards (off by default).

Each is an independent toggle in the toolbar popup. Changes apply **live**, no reload.

## Design principles

- **Minimum permissions.** The extension requests only `storage` (to remember your
  toggles) and `activeTab` (so the popup knows which site you're on). It has **no**
  broad host access, **no** `tabs`, **no** network access. Its content script only runs
  on `www.youtube.com`.
- **No build step, no dependencies.** Plain HTML/CSS/JS — easy to read and audit before
  you trust it. What you see in this repo is exactly what runs.
- **Declarative and robust.** Hiding is done with CSS scoped under classes on `<html>`.
  The content script just toggles those classes from your saved settings; the CSS
  handles everything YouTube's single-page app injects afterward, with no flashing and
  no polling.

## How it works

| File             | Role                                                              |
| ---------------- | ----------------------------------------------------------------- |
| `manifest.json`  | MV3 manifest: permissions, the YouTube content script, the popup. |
| `src/rules.js`   | The rule registry — per-site list of toggleable rules (the data). |
| `src/styles.css` | Each rule's CSS, scoped under `html.dcl-<rule-id>`.                |
| `src/content.js` | Reads settings, toggles `dcl-*` classes on `<html>`, live-updates. |
| `popup/`         | The toolbar UI for flipping rules on and off.                     |

A rule with id `hide-shorts` is hidden exactly when `<html>` has the class
`dcl-hide-shorts`. `content.js` adds/removes that class based on `chrome.storage.local`.

## Install (load unpacked)

Works in any Chromium browser (Chrome, Edge, Brave, Arc, …):

1. Go to `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder.
4. Open YouTube. Use the toolbar icon to toggle rules.

## Adding rules or sites

It's mostly data:

1. **New rule for an existing site:** add an entry to that host in `src/rules.js`
   (`id`, `label`, `description`, `default`), then add selectors in `src/styles.css`
   scoped under `html.dcl-<id>`.
2. **New site:** add a hostname key in `src/rules.js`, add its selectors in
   `src/styles.css`, and add the host to `content_scripts[].matches` in `manifest.json`.

## Caveats

YouTube changes its markup over time, so selectors in `src/styles.css` occasionally need
maintenance. They're kept conservative to avoid hiding anything you actually want; if a
rule stops hiding something (or hides too much), adjust the relevant selector.

**English UI only (for now).** Several selectors match on visible text or accessibility
labels — e.g. `a[title="Shorts"]`, `aria-label="Playables"`, `tab-title="Shorts"`. YouTube
localizes these, so on a non-English interface the sidebar and channel-tab rules won't
match. Shelf/grid hiding (which keys off element types and `/shorts/` links) still works.
Adding locale coverage is a welcome contribution — see "Adding rules or sites" above.
