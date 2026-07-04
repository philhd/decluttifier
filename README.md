# Decluttifier

A browser extension that hides the stuff websites cram down your throat — as if it
were never there. If everything's getting worse, we can at least try to make things less worse.

**v1 targets desktop YouTube** (`www.youtube.com`) and can hide:

- **Shorts** — shelves in feeds and search, the Shorts sidebar entry, and the Shorts
  tab on channels.
- **Games / Playables** — the sidebar entry and any games shelves.
- **Feed clutter** — mixes, "people also watched", promo/news shelves, merch shelves,
  and end-screen suggestion cards (off by default).
- **Feed filter chips** — the topic filter chip bar above the home feed (off by default).
- **Community posts** — the "Latest YouTube posts" shelf of Twitter-style channel posts
  (text/image cards) in the home feed, including its Show more/less buttons.
- **Explore more topics** — the AI-generated topic-chip carousel and its attached video
  shelf in the home feed.
- **More from YouTube** — the left-sidebar section promoting Premium, YouTube TV, Music,
  and Kids.
- **Explore** — the left-sidebar Explore section (Trending, Shopping, Music, Movies & TV,
  Gaming, etc.).

Each is an independent toggle in the toolbar popup. Changes apply **live**, no reload.

## Before / after

The YouTube home feed as delivered — topic chips, a Shorts shelf:

![YouTube home feed before: a topic-chip filter bar across the top and a shelf of Shorts below the first row of videos](screenshots/before.png)

The same feed with Decluttifier on — just videos:

![YouTube home feed after: only regular video thumbnails in a clean grid](screenshots/after.png)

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
| `scripts/check.js` | Safety-envelope checker: proves the registry is data-only and the CSS stays in the safe subset (see below). |

A rule with id `hide-shorts` is hidden exactly when `<html>` has the class
`dcl-hide-shorts`. `content.js` adds/removes that class based on `chrome.storage.local`.

## Security & privacy

This extension is built to be easy to trust by an outsider reading the source. The
whole thing is ~150 lines of dependency-free HTML/CSS/JS.

- **Two narrow permissions.**
  - `storage` — saves your on/off toggles to `chrome.storage.local` (local to your
    machine; not `sync`, so nothing is sent to your Google account).
  - `activeTab` — a deferred grant that only activates for the **current** tab when you
    click the toolbar icon, and expires when that tab navigates. The popup uses it solely
    to read the tab's `url` so it knows which site's rules to show.
- **No code injection into arbitrary tabs.** There is **no `scripting` permission and no
  `tabs` permission**. The only code that runs inside a page is the content script, and it
  is injected **only on `www.youtube.com`** (`content_scripts[].matches`). On any other
  site, no extension code runs in the page at all — so it cannot read the DOM, cookies, or
  form data of sites it has no rules for.
- **What `activeTab` can and can't see.** It exposes a tab's `url`, `pendingUrl`, `title`,
  and `favIconUrl` (the popup reads only `url`). It does **not** expose page content — that
  would require the `scripting` permission this extension doesn't request.
- **No network access, enforced.** The code makes zero network requests, and the popup's
  Content-Security-Policy (`extension_pages` in `manifest.json`) sets `connect-src 'none'`
  plus `script-src 'self'` / `img-src 'self'`, so the browser **blocks** any attempt to
  phone home, load a remote script, or beacon data out — even if a future edit tried to.
- **No remote code, no eval, no analytics.** Everything that runs ships in this repo.
- **Rule additions are machine-checked data.** Adding a rule only touches the rule
  registry and the CSS, and `node scripts/check.js` (zero dependencies) enforces that
  both stay inert: the registry body must parse as **strict JSON** (data, provably not
  code — the file runs as a script in two contexts), rule ids must be safe class-name
  tokens and globally unique, registry hosts must match `manifest.json` exactly, and
  every CSS selector must be scoped under a known `html.dcl-<id>` with properties from
  a layout-only allowlist — no `url()`, `@import`, `content:`, or escape sequences, so
  CSS-based beacons and text injection are structurally impossible. The executable core
  (`content.js`, `popup.js`) never changes for a new rule.
- **The site can tell the extension is running (by design, and that's all it learns).**
  To hide things, the content script adds CSS classes (`dcl-hide-shorts`, `dcl-hide-games`,
  …) to YouTube's own `<html>` element so the stylesheet can target them. Scripts on the
  page can read those classes, so YouTube — or anything it loads — can detect that
  Decluttifier is installed and see **which rules you've enabled**. This is inherent to any
  CSS-based content script: the markers have to live on the page's DOM in order to style it.
  Nothing is read back and nothing is sent anywhere — the only thing exposed is the set of
  toggles you've turned on, and only to the site you're actively using them on. The class
  names are kept human-readable on purpose (so this repo stays easy to audit) rather than
  obfuscated for stealth that a determined site could defeat anyway.

> Note: the CSP protects the extension's own pages (the popup). MV3 provides no way to set
> a CSP for content scripts — `src/content.js` running on YouTube is governed by YouTube's
> CSP. The content script only toggles CSS classes; it makes no network calls.

## Install (load unpacked)

Works in any Chromium browser (Chrome, Edge, Brave, Arc, …):

1. Go to `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder.
4. Open YouTube. Use the toolbar icon to toggle rules.

## Adding rules or sites

It's pure data, and the checker proves it stays that way:

1. **New rule for an existing site:** add an entry to that host in `src/rules.js`
   (`id`, `label`, `description`, `default`) — the registry body between the
   `<dcl-rules-json>` markers is strict JSON — then add selectors in `src/styles.css`
   scoped under `html.dcl-<id>`.
2. **New site:** add a hostname key in `src/rules.js`, add its selectors in
   `src/styles.css`, and add the host to `content_scripts[].matches` in `manifest.json`
   (exact-host `https://<host>/*` patterns only).
3. **Run `node scripts/check.js`.** It fails if the registry isn't strict JSON, an id
   is unsafe or duplicated, a selector isn't scoped under a known `html.dcl-<id>`, a
   property is outside the layout allowlist, anything exfiltration-shaped (`url()`,
   `@import`, escapes) appears in the CSS, or registry hosts and manifest hosts drift
   apart.

If the checker passes, the change can't have touched executable code — review new
rules for correctness (do they hide the right thing?), not security.

## Caveats

YouTube changes its markup over time, so selectors in `src/styles.css` occasionally need
maintenance. They're kept conservative to avoid hiding anything you actually want; if a
rule stops hiding something (or hides too much), adjust the relevant selector.

**English UI only (for now).** Several selectors match on visible text or accessibility
labels — e.g. `a[title="Shorts"]`, `aria-label="Playables"`, `tab-title="Shorts"`. YouTube
localizes these, so on a non-English interface the sidebar and channel-tab rules won't
match. Shelf/grid hiding (which keys off element types and `/shorts/` links) still works.
Adding locale coverage is a welcome contribution — see "Adding rules or sites" above.
