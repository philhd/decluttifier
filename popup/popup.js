// Decluttifier popup.
//
// Shows the rules for whatever site the current tab is on (resolved via the
// activeTab permission, granted by the click that opened this popup) and lets
// the user toggle them. Toggles are written to chrome.storage.local; the
// content script's storage listener applies them live, so no reload needed.

(function () {
  var siteEl = document.getElementById("site");
  var rulesEl = document.getElementById("rules");

  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    var url = tabs && tabs[0] && tabs[0].url;
    var host = "";
    try {
      host = url ? new URL(url).hostname : "";
    } catch (e) {
      host = "";
    }

    var rules = (typeof DCL_RULES !== "undefined" && DCL_RULES[host]) || [];

    if (rules.length === 0) {
      siteEl.textContent = host || "this page";
      rulesEl.textContent = "";
      var empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "No rules for this site yet.";
      rulesEl.appendChild(empty);
      return;
    }

    siteEl.textContent = host;

    chrome.storage.local.get("enabled", function (data) {
      var enabled = (data && data.enabled) || {};
      render(rules, enabled);
    });
  });

  function render(rules, enabled) {
    rulesEl.textContent = "";
    rules.forEach(function (rule) {
      var checked = Object.prototype.hasOwnProperty.call(enabled, rule.id)
        ? !!enabled[rule.id]
        : !!rule.default;

      var label = document.createElement("label");
      label.className = "rule";

      var input = document.createElement("input");
      input.type = "checkbox";
      input.checked = checked;
      input.addEventListener("change", function () {
        setEnabled(rule.id, input.checked);
      });

      var text = document.createElement("div");
      text.className = "rule-text";

      var name = document.createElement("span");
      name.className = "rule-label";
      name.textContent = rule.label;

      var desc = document.createElement("span");
      desc.className = "rule-desc";
      desc.textContent = rule.description;

      text.appendChild(name);
      text.appendChild(desc);
      label.appendChild(input);
      label.appendChild(text);
      rulesEl.appendChild(label);
    });
  }

  function setEnabled(id, on) {
    chrome.storage.local.get("enabled", function (data) {
      var enabled = (data && data.enabled) || {};
      enabled[id] = on;
      chrome.storage.local.set({ enabled: enabled });
    });
  }
})();
