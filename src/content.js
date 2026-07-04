// Decluttifier content script.
//
// Runs at document_start. All it does is toggle `dcl-<rule-id>` classes on
// <html> based on which rules are enabled in storage. The actual hiding is
// done declaratively by styles.css. Because the work is CSS-class-based,
// elements YouTube injects later (it's a SPA) are matched automatically —
// no MutationObserver or polling needed, and in-app navigation is a no-op.

(function () {
  var host = location.hostname;
  var rules = (typeof DCL_RULES !== "undefined" && DCL_RULES[host]) || [];
  if (rules.length === 0) return;

  var root = document.documentElement;

  // Rule ids must be safe class-name tokens. scripts/check.js enforces this
  // shape in the registry; re-checking here means a malformed id can never
  // reach classList.
  var SAFE_ID = /^[a-z][a-z0-9-]*$/;

  function classFor(id) {
    return "dcl-" + id;
  }

  // Apply an enabled-map ({ ruleId: bool }) to the <html> classList.
  function apply(enabled) {
    rules.forEach(function (rule) {
      if (typeof rule.id !== "string" || !SAFE_ID.test(rule.id)) return;
      var on = Object.prototype.hasOwnProperty.call(enabled, rule.id)
        ? enabled[rule.id]
        : rule.default;
      root.classList.toggle(classFor(rule.id), !!on);
    });
  }

  // 1) Optimistically apply defaults synchronously so default-on rules hide
  //    their targets before first paint (no flash) while storage resolves.
  var defaults = {};
  rules.forEach(function (rule) {
    defaults[rule.id] = rule.default;
  });
  apply(defaults);

  // 2) Reconcile with stored preferences once they load.
  chrome.storage.local.get("enabled", function (data) {
    apply(merge(defaults, data && data.enabled));
  });

  // 3) Live updates: react when the popup (or another tab) changes settings.
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== "local" || !changes.enabled) return;
    apply(merge(defaults, changes.enabled.newValue));
  });

  function merge(base, override) {
    var out = {};
    for (var k in base) {
      if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
    }
    if (override) {
      for (var k2 in override) {
        if (Object.prototype.hasOwnProperty.call(override, k2)) {
          out[k2] = override[k2];
        }
      }
    }
    return out;
  }
})();
