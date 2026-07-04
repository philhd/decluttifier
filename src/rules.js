// Rule registry — the single source of truth for what Decluttifier can hide.
//
// Shape: { "<hostname>": [ { id, label, description, default }, ... ] }
//
// Each rule's `id` maps to:
//   - a storage flag (in the `enabled` map under chrome.storage.local), and
//   - a CSS class `dcl-<id>` toggled on <html> by content.js, which the
//     selectors in styles.css are scoped under.
//
// Adding a new site is pure data: add a hostname key here, add matching
// selectors in styles.css, and add the host to `matches` in manifest.json.
// Then run `node scripts/check.js`.
//
// SAFETY ENVELOPE: everything between the <dcl-rules-json> markers must be
// strict JSON (double-quoted keys, no trailing commas, no comments) — data,
// never code. This file is executed as a <script> in the popup and as a
// content script on matched sites, so `node scripts/check.js` enforces the
// JSON body, the rule schema, and that nothing outside the markers changes.
//
// This file is loaded into BOTH the content script (shared isolated world)
// and the popup (via <script src>), so it must stay dependency-free.

var DCL_RULES =
// <dcl-rules-json>
{
  "www.youtube.com": [
    {
      "id": "hide-shorts",
      "label": "Hide Shorts",
      "description": "Shorts shelves in feeds and search, the Shorts sidebar entry, and the Shorts tab on channels.",
      "default": true
    },
    {
      "id": "hide-games",
      "label": "Hide Games / Playables",
      "description": "The Playables/Games sidebar entry and any games shelves.",
      "default": true
    },
    {
      "id": "hide-clutter",
      "label": "Hide feed clutter",
      "description": "Mixes, 'people also watched', promo/news shelves, merch shelves, and end-screen suggestions.",
      "default": false
    },
    {
      "id": "hide-voice-search",
      "label": "Hide voice search button",
      "description": "The microphone button inside the search box.",
      "default": true
    },
    {
      "id": "hide-ask-button",
      "label": "Hide \"Ask\" button",
      "description": "The Ask YouTube button inside the search box.",
      "default": true
    },
    {
      "id": "hide-ai-suggestions",
      "label": "Hide AI suggestions in search dropdown",
      "description": "\"Ask YouTube\" header and prompt chips that appear when you focus the search box.",
      "default": true
    },
    {
      "id": "hide-feed-filter-chips",
      "label": "Hide feed filter chips",
      "description": "The topic filter chip bar above the home feed (\"All\", \"Music\", \"Podcasts\", \"AI\", etc.).",
      "default": false
    },
    {
      "id": "hide-posts",
      "label": "Hide community posts",
      "description": "The \"Latest YouTube posts\" shelf (Twitter-style text/image cards, plus its Show more/less buttons) and any standalone posts in the home feed.",
      "default": true
    },
    {
      "id": "hide-explore-topics",
      "label": "Hide \"Explore more topics\"",
      "description": "The AI-generated topic-chip carousel and its attached video shelf in the home feed.",
      "default": true
    },
    {
      "id": "hide-more-from-youtube",
      "label": "Hide \"More from YouTube\"",
      "description": "The left-sidebar section promoting Premium, YouTube TV, Music, and Kids.",
      "default": true
    },
    {
      "id": "hide-feed-nudges",
      "label": "Hide feed nudges",
      "description": "Nudge cards in the home grid that take a video's slot to promote another feed (\"Looking for something different?\").",
      "default": true
    },
    {
      "id": "hide-explore",
      "label": "Hide \"Explore\" section",
      "description": "The left-sidebar Explore section (Trending, Shopping, Music, Movies & TV, Gaming, etc.).",
      "default": true
    }
  ]
}
// </dcl-rules-json>
;

// Make the registry reachable from the popup as well, without assuming a
// module system. In the content script's isolated world `var` is enough;
// in the popup we read DCL_RULES directly too.
if (typeof window !== "undefined") {
  window.DCL_RULES = DCL_RULES;
}
