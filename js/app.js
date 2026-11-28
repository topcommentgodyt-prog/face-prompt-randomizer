/* Tabs and start-up. Tab choice is kept in the URL hash (#faces / #managers) and in localStorage. */
(function () {
  "use strict";
  const FPR = window.FPR;
  const TABS = { faces: ["tab-faces", "panel-faces"], managers: ["tab-managers", "panel-managers"] };

  function showTab(name, { focus = false, updateHash = true } = {}) {
    if (!TABS[name]) name = "faces";
    for (const [key, [tabId, panelId]] of Object.entries(TABS)) {
      const on = key === name;
      const tab = document.getElementById(tabId);
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      document.getElementById(panelId).hidden = !on;
      if (on && focus) tab.focus();
    }
    FPR.store.set("tab", name);
    if (updateHash && location.hash !== "#" + name) {
      try { history.replaceState(null, "", "#" + name); } catch (e) { location.hash = name; }
    }
  }

  function init() {
    FPR.faceTab.init();
    FPR.managerTab.init();
    const names = Object.keys(TABS);
    for (const [key, [tabId]] of Object.entries(TABS)) {
      const tab = document.getElementById(tabId);
      tab.addEventListener("click", () => showTab(key));
      tab.addEventListener("keydown", e => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const i = names.indexOf(key) + (e.key === "ArrowRight" ? 1 : -1);
        showTab(names[(i + names.length) % names.length], { focus: true });
      });
    }
    window.addEventListener("hashchange", () => showTab(location.hash.slice(1), { updateHash: false }));
    const fromHash = location.hash.slice(1);
    // Links from the Retired Footballer Generator (?nat=...&age=...) always open the face tab.
    const q = new URLSearchParams(location.search);
    const fromLink = q.has("nat") || q.has("age");
    showTab(TABS[fromHash] ? fromHash : fromLink ? "faces" : FPR.store.get("tab", "faces"), { updateHash: !!TABS[fromHash] });
  }

  FPR.app = { showTab };
  init();
})();
