// Deshittifier content script.
//
// Runs at document_start. All it does is toggle `dsh-<rule-id>` classes on
// <html> based on which rules are enabled in storage. The actual hiding is
// done declaratively by styles.css. Because the work is CSS-class-based,
// elements YouTube injects later (it's a SPA) are matched automatically —
// no MutationObserver or polling needed, and in-app navigation is a no-op.

(function () {
  var host = location.hostname;
  var rules = (typeof DSH_RULES !== "undefined" && DSH_RULES[host]) || [];
  if (rules.length === 0) return;

  var root = document.documentElement;

  function classFor(id) {
    return "dsh-" + id;
  }

  // Apply an enabled-map ({ ruleId: bool }) to the <html> classList.
  function apply(enabled) {
    rules.forEach(function (rule) {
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
    for (var k in base) out[k] = base[k];
    if (override) {
      for (var k2 in override) out[k2] = override[k2];
    }
    return out;
  }
})();
