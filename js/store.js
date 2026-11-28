/* localStorage wrapper. Every read and write is guarded: private windows and blocked storage just fall back to defaults. */
(function () {
  "use strict";
  const FPR = (window.FPR = window.FPR || {});
  const PREFIX = "fpr:";
  FPR.store = {
    get(key, fallback) {
      try {
        const raw = window.localStorage.getItem(PREFIX + key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { window.localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch (e) { return false; }
    },
    remove(key) {
      try { window.localStorage.removeItem(PREFIX + key); } catch (e) { /* storage unavailable */ }
    }
  };
  // Prompt format and background are shared by both tabs.
  FPR.promptSettings = Object.assign({ format: "plain", bg: "light grey" }, FPR.store.get("prompt", {}));
  FPR.savePromptSettings = () => FPR.store.set("prompt", FPR.promptSettings);
})();
