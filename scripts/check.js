#!/usr/bin/env node
/*
 * Decluttifier safety-envelope checker — zero dependencies, no build step.
 *
 * Makes "adding a rule is pure data" machine-enforced instead of a review
 * convention:
 *
 *   src/rules.js    the body between the <dcl-rules-json> markers must be
 *                   strict JSON; outside the markers only line comments and
 *                   the known boilerplate lines are allowed, so no executable
 *                   code can be smuggled into a file that runs as a <script>
 *                   in the popup and as a content script on matched sites.
 *   rule schema     ids are safe class-name tokens and globally unique;
 *                   labels/descriptions are non-empty strings; defaults are
 *                   booleans; no unexpected keys.
 *   manifest.json   content-script hosts and rule hosts match 1:1, and match
 *                   patterns are exact-host https patterns.
 *   src/styles.css  every selector is scoped under html.dcl-<known-id>; only
 *                   allowlisted layout properties; no @-rules, url(), escapes,
 *                   or quoted values — the CSS exfiltration primitives are
 *                   structurally impossible.
 *
 * Usage: node scripts/check.js [--root <dir>]
 * Exits 0 on pass, 1 with a list of problems otherwise.
 */

"use strict";

var fs = require("fs");
var path = require("path");

var argv = process.argv.slice(2);
var rootFlag = argv.indexOf("--root");
var ROOT =
  rootFlag !== -1 && argv[rootFlag + 1]
    ? path.resolve(argv[rootFlag + 1])
    : path.join(__dirname, "..");

var problems = [];
function fail(msg) {
  problems.push(msg);
}
function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

var ID_RE = /^[a-z][a-z0-9-]*$/;
var HOST_RE = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/;

/* ---------------------------------------------------------------- rules.js */

var OPEN_MARK = "// <dcl-rules-json>";
var CLOSE_MARK = "// </dcl-rules-json>";

// The only executable lines rules.js may contain outside the JSON markers.
var ALLOWED_CODE_LINES = [
  "var DCL_RULES =",
  ";",
  'if (typeof window !== "undefined") {',
  "  window.DCL_RULES = DCL_RULES;",
  "}",
];

function checkRulesFile() {
  var lines = read("src/rules.js").split("\n");
  var open = lines.indexOf(OPEN_MARK);
  var close = lines.indexOf(CLOSE_MARK);

  if (open === -1 || close === -1 || close < open) {
    fail("rules.js: <dcl-rules-json> markers missing or out of order");
    return null;
  }
  if (
    lines.indexOf(OPEN_MARK, open + 1) !== -1 ||
    lines.indexOf(CLOSE_MARK, close + 1) !== -1
  ) {
    fail("rules.js: duplicate <dcl-rules-json> markers");
    return null;
  }

  lines
    .slice(0, open)
    .concat(lines.slice(close + 1))
    .forEach(function (line) {
      if (line.trim() === "") return;
      if (line.trimStart().indexOf("//") === 0) return; // line comments are inert
      if (ALLOWED_CODE_LINES.indexOf(line) === -1) {
        fail(
          "rules.js: unexpected code outside the JSON markers: " +
            JSON.stringify(line)
        );
      }
    });

  var body = lines.slice(open + 1, close).join("\n");
  try {
    return JSON.parse(body);
  } catch (e) {
    fail("rules.js: body between markers is not strict JSON — " + e.message);
    return null;
  }
}

function checkSchema(data) {
  var ids = new Map(); // id -> host, for global-uniqueness errors

  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    fail("rules.js: top level must be an object of { hostname: [rules] }");
    return ids;
  }

  Object.keys(data).forEach(function (host) {
    if (!HOST_RE.test(host)) {
      fail('rules.js: "' + host + '" is not a plain lowercase hostname');
    }
    var rules = data[host];
    if (!Array.isArray(rules) || rules.length === 0) {
      fail("rules.js: " + host + " must map to a non-empty array of rules");
      return;
    }
    rules.forEach(function (rule, i) {
      var where = "rules.js: " + host + "[" + i + "]";
      if (typeof rule !== "object" || rule === null || Array.isArray(rule)) {
        fail(where + ": not an object");
        return;
      }
      var keys = Object.keys(rule).sort().join(",");
      if (keys !== "default,description,id,label") {
        fail(
          where +
            ": keys must be exactly id, label, description, default (got: " +
            keys +
            ")"
        );
      }
      if (typeof rule.id !== "string" || !ID_RE.test(rule.id)) {
        fail(
          where +
            ": id must match " +
            ID_RE +
            " (it becomes a CSS class and a storage key)"
        );
      } else if (ids.has(rule.id)) {
        fail(
          where +
            ': duplicate id "' +
            rule.id +
            '" (also on ' +
            ids.get(rule.id) +
            ") — ids share one global storage/class namespace"
        );
      } else {
        ids.set(rule.id, host);
      }
      if (typeof rule.label !== "string" || rule.label.trim() === "") {
        fail(where + ": label must be a non-empty string");
      }
      if (typeof rule.description !== "string" || rule.description.trim() === "") {
        fail(where + ": description must be a non-empty string");
      }
      if (typeof rule.default !== "boolean") {
        fail(where + ": default must be true or false");
      }
    });
  });

  return ids;
}

/* ------------------------------------------------------------ manifest.json */

function checkManifest(ruleHosts) {
  var manifest;
  try {
    manifest = JSON.parse(read("manifest.json"));
  } catch (e) {
    fail("manifest.json: not valid JSON — " + e.message);
    return;
  }

  var matchHosts = [];
  (manifest.content_scripts || []).forEach(function (cs) {
    (cs.matches || []).forEach(function (pattern) {
      var m = /^https:\/\/([a-z0-9.-]+)\/\*$/.exec(pattern);
      if (!m) {
        fail(
          'manifest.json: match pattern "' +
            pattern +
            '" — only exact-host https://<host>/* patterns are allowed' +
            " (content.js looks rules up by exact hostname, so a wildcard" +
            " would inject a dead script on unmatched subdomains)"
        );
      } else {
        matchHosts.push(m[1]);
      }
    });
  });

  ruleHosts.forEach(function (host) {
    if (matchHosts.indexOf(host) === -1) {
      fail(
        "manifest.json: rules.js has rules for " +
          host +
          " but no content script matches it"
      );
    }
  });
  matchHosts.forEach(function (host) {
    if (ruleHosts.indexOf(host) === -1) {
      fail(
        "manifest.json: content script runs on " +
          host +
          " but rules.js has no rules for it — remove the match or add rules"
      );
    }
  });
}

/* -------------------------------------------------------------- styles.css */

// Properties a rule's declarations may use. Everything here is pure layout —
// none of these can trigger a network request or alter page text.
var PROP_ALLOWLIST = [
  "display",
  "visibility",
  "opacity",
  "height",
  "max-height",
  "min-height",
  "width",
  "max-width",
  "min-width",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
];

// Value charset: keywords, numbers, units, var()/calc() punctuation. No
// quotes, colons, slashes, or escapes — so no URLs of any kind.
var VALUE_RE = /^[a-z0-9 .,%()!+*-]+$/i;

// A selector must begin with html.dcl-<rule-id> at word boundary.
var SEL_RE = /^html\.dcl-([a-z][a-z0-9-]*)(?![a-z0-9-])/;

function splitTopLevel(s, sep) {
  var out = [];
  var cur = "";
  var depth = 0;
  var quote = null;
  for (var i = 0; i < s.length; i++) {
    var ch = s[i];
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    if (ch === sep && depth === 0) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}

function checkStyles(ids) {
  var css = read("src/styles.css");

  // Strip comments first; they're inert and may mention anything.
  css = css.replace(/\/\*[\s\S]*?\*\//g, " ");

  if (css.indexOf("@") !== -1) {
    fail("styles.css: @-rules (@import/@media/...) are not allowed");
  }
  if (css.indexOf("\\") !== -1) {
    fail("styles.css: backslash escapes are not allowed");
  }
  if (/url\s*\(/i.test(css)) {
    fail("styles.css: url() is not allowed anywhere");
  }
  if (css.indexOf("<") !== -1) {
    fail("styles.css: '<' is not allowed");
  }

  // Tokenize into top-level `selector { declarations }` blocks.
  var blocks = [];
  var buf = "";
  var sel = null;
  var depth = 0;
  var quote = null;
  var broken = false;
  for (var i = 0; i < css.length; i++) {
    var ch = css[i];
    if (quote) {
      buf += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === "{") {
      depth++;
      if (depth === 1) {
        sel = buf;
        buf = "";
      } else {
        fail("styles.css: nested braces are not allowed");
        broken = true;
        break;
      }
      continue;
    }
    if (ch === "}") {
      depth--;
      if (depth === 0) {
        blocks.push({ sel: sel, decls: buf });
        buf = "";
        sel = null;
      } else {
        fail("styles.css: unbalanced braces");
        broken = true;
        break;
      }
      continue;
    }
    buf += ch;
  }
  if (!broken) {
    if (depth !== 0 || quote) {
      fail("styles.css: unbalanced braces or unterminated string");
    }
    if (buf.trim() !== "") {
      fail(
        "styles.css: stray content outside rule blocks: " +
          JSON.stringify(buf.trim().slice(0, 60))
      );
    }
  }

  var usedIds = new Map(); // id -> true
  var declCount = 0;

  blocks.forEach(function (block) {
    splitTopLevel(block.sel, ",").forEach(function (raw) {
      var s = raw.trim();
      if (!s) return;
      var m = SEL_RE.exec(s);
      if (!m) {
        fail('styles.css: selector not scoped under html.dcl-<rule-id>: "' + s + '"');
        return;
      }
      if (!ids.has(m[1])) {
        fail('styles.css: selector references unknown rule id "' + m[1] + '"');
        return;
      }
      usedIds.set(m[1], true);
    });

    block.decls.split(";").forEach(function (d) {
      var t = d.trim();
      if (!t) return;
      declCount++;
      var ci = t.indexOf(":");
      if (ci === -1) {
        fail('styles.css: malformed declaration "' + t + '"');
        return;
      }
      var prop = t.slice(0, ci).trim().toLowerCase();
      var value = t.slice(ci + 1).trim();
      if (PROP_ALLOWLIST.indexOf(prop) === -1) {
        fail(
          'styles.css: property "' +
            prop +
            '" is not in the layout allowlist (' +
            PROP_ALLOWLIST.join(", ") +
            ")"
        );
      }
      if (!VALUE_RE.test(value)) {
        fail(
          'styles.css: value contains disallowed characters: "' +
            prop +
            ": " +
            value +
            '"'
        );
      }
    });
  });

  ids.forEach(function (host, id) {
    if (!usedIds.has(id)) {
      fail(
        'styles.css: rule "' +
          id +
          '" (' +
          host +
          ") has no CSS block — a toggle that does nothing"
      );
    }
  });

  return { blocks: blocks.length, decls: declCount };
}

/* --------------------------------------------------------------------- main */

var data = checkRulesFile();
var ids = new Map();
var cssStats = null;
if (data) {
  ids = checkSchema(data);
  checkManifest(Object.keys(data));
  cssStats = checkStyles(ids);
}

if (problems.length > 0) {
  console.error("FAIL — " + problems.length + " problem(s):\n");
  problems.forEach(function (p) {
    console.error("  x " + p);
  });
  process.exit(1);
}

console.log(
  "OK — " +
    ids.size +
    " rule(s) across " +
    Object.keys(data).length +
    " site(s), " +
    cssStats.blocks +
    " CSS block(s), " +
    cssStats.decls +
    " declaration(s) — all inside the safety envelope."
);
