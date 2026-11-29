/* FM24 Manager Generator tab: settings, editable profile with locks, face panel, prompt, batch, history and export. */
(function () {
  "use strict";
  const FPR = window.FPR, F = FPR.face, M = FPR.manager, U = FPR.ui, $ = U.$;
  const HISTORY_MAX = 200;

  const saved = FPR.store.get("mgr", {}) || {};
  const state = {
    settings: M.cleanSettings(saved.settings),
    m: null,
    locks: new Set(saved.locks || []),
    faceLocks: new Set(saved.faceLocks || []),
    history: Array.isArray(FPR.store.get("mgrHistory", [])) ? FPR.store.get("mgrHistory", []) : [],
    filter: "all",
    batch: []
  };
  const faceLockSet = () => new Set([...state.faceLocks, "eth", "age"]);

  // ---------- persistence and history ----------
  function save() {
    FPR.store.set("mgr", { settings: state.settings, current: state.m, locks: [...state.locks], faceLocks: [...state.faceLocks] });
  }
  function saveHistory() {
    if (!FPR.store.set("mgrHistory", state.history)) U.toast("Browser storage is full or blocked, so history could not be saved");
  }
  function trimHistory() {
    let plain = 0;
    state.history = state.history.filter(h => h.favorite || ++plain <= HISTORY_MAX);
  }
  function upsert(m) {
    const copy = JSON.parse(JSON.stringify(m));
    const i = state.history.findIndex(h => h.id === m.id);
    if (i >= 0) state.history[i] = copy; else state.history.unshift(copy);
    trimHistory();
    saveHistory();
  }
  // Names and identities already used, so new managers do not repeat them.
  function ctx(extra = []) {
    const others = state.history.filter(h => !state.m || h.id !== state.m.id).concat(extra);
    const recent = new Set();
    for (const h of state.history.slice(0, 150).concat(extra)) { recent.add(FPR.normName(h.first || "")); recent.add(FPR.normName(h.last || "")); }
    return { used: new Set(others.map(M.identityKey)), usedNames: new Set(others.map(h => FPR.normName(h.full || ""))), recent };
  }

  // Make a stored or restored manager consistent with today's data and settings.
  function normalise(m) {
    if (!m || !FPR.countryBy[m.nat] || !M.validISO(m.dob) || !m.face) return null;
    if (m.nat2 && !FPR.countryBy[m.nat2]) m.nat2 = null;
    if (!FPR.countryBy[m.birthCountry]) m.birthCountry = m.nat;
    m.refDate = state.settings.refDate;
    m.age = M.ageOn(m.dob, m.refDate);
    if (!F.NAT_BY[m.face.eth]) m.face.eth = m.heritage && F.NAT_BY[m.heritage] ? m.heritage : FPR.countryBy[m.nat].adj;
    M.syncFace(m);
    F.roll(m.face, new Set(F.SLOTS.map(s => s.k).filter(k => m.face[k] != null)));
    F.repair(m.face, faceLockSet());
    return m;
  }

  // ---------- country menus ----------
  function fillCountries(sel, { random = false, none = false } = {}) {
    sel.innerHTML = "";
    const add = (parent, value, text) => { const o = document.createElement("option"); o.value = value; o.textContent = text; parent.appendChild(o); };
    if (random) add(sel, "random", "Random nationality");
    if (none) add(sel, "", "None");
    for (const region of FPR.REGIONS) {
      const list = FPR.countries.filter(c => c.region === region).sort((a, b) => a.name.localeCompare(b.name));
      if (!list.length) continue;
      const g = document.createElement("optgroup"); g.label = region;
      for (const c of list) add(g, c.code, c.name);
      sel.appendChild(g);
    }
  }

  // ---------- errors and confirmations ----------
  function fieldError(msg) { const e = $("m-error"); e.textContent = msg; e.hidden = false; render(); }
  function clearError() { $("m-error").hidden = true; }
  function confirmClick(btn, armedLabel, action) {
    if (btn.dataset.armed) {
      clearTimeout(btn._t); delete btn.dataset.armed; btn.classList.remove("armed"); btn.textContent = btn.dataset.label;
      action(); return;
    }
    btn.dataset.label = btn.textContent; btn.dataset.armed = "1"; btn.classList.add("armed"); btn.textContent = armedLabel;
    btn._t = setTimeout(() => { delete btn.dataset.armed; btn.classList.remove("armed"); btn.textContent = btn.dataset.label; }, 4000);
  }

  // ---------- profile fields ----------
  const FIELDS = [
    { k: "first", label: "First name", type: "text" },
    { k: "last", label: "Last name", type: "text" },
    { k: "common", label: "Common name", type: "text", placeholder: "None" },
    { k: "full", label: "Full name", type: "text" },
    { k: "gender", label: "Gender", type: "gender" },
    { k: "age", label: "Age", type: "number", lock: "dob", min: 18, max: 80 },
    { k: "dob", label: "Date of birth", type: "text", lock: "dob", placeholder: "e.g. 7 March 1972" },
    { k: "nat", label: "Nationality", type: "country" },
    { k: "nat2", label: "Second nationality", type: "country", none: true },
    { k: "birthCity", label: "City of birth", type: "text", list: "m-city-list" },
    { k: "birthCountry", label: "Country of birth", type: "country" },
    { k: "height", label: "Height (cm)", type: "number", min: 140, max: 215 },
    { k: "weight", label: "Weight (kg)", type: "number", min: 40, max: 160 }
  ];
  const lockKey = f => f.lock || f.k;

  function displayValue(m, f) {
    if (f.k === "dob") return M.fmtDate(m.dob);
    if (f.k === "nat2") return m.nat2 || "";
    const v = m[f.k];
    return v == null ? "" : String(v);
  }

  function renderFields() {
    const m = state.m, box = $("m-fields");
    const focusId = document.activeElement && document.activeElement.id;
    box.innerHTML = "";
    for (const f of FIELDS) {
      const id = "mfld-" + f.k;
      const locked = state.locks.has(lockKey(f));
      const row = document.createElement("div");
      row.className = "slot" + (locked ? " locked" : "");
      const lab = document.createElement("label");
      lab.htmlFor = id; lab.textContent = f.label;
      let input;
      if (f.type === "country") {
        input = document.createElement("select");
        fillCountries(input, { none: !!f.none });
      } else if (f.type === "gender") {
        input = document.createElement("select");
        for (const [v, t] of [["male", "Male"], ["female", "Female"]]) { const o = document.createElement("option"); o.value = v; o.textContent = t; input.appendChild(o); }
      } else {
        input = document.createElement("input");
        input.type = f.type === "number" ? "number" : "text";
        if (f.min != null) { input.min = f.min; input.max = f.max; input.inputMode = "numeric"; }
        if (f.placeholder) input.placeholder = f.placeholder;
        if (f.list) input.setAttribute("list", f.list);
        input.autocomplete = "off";
        input.spellcheck = false;
      }
      input.id = id;
      input.value = displayValue(m, f);
      input.addEventListener("change", () => commit(f, input.value));
      if (input.tagName === "INPUT") input.addEventListener("keydown", e => { if (e.key === "Enter") input.blur(); });
      const lb = document.createElement("button");
      lb.type = "button"; lb.className = "lockbtn";
      lb.setAttribute("aria-pressed", String(locked));
      lb.setAttribute("aria-label", (locked ? "Unlock " : "Lock ") + f.label);
      lb.title = locked ? "Locked: stays the same on reroll" : "Lock this field";
      lb.innerHTML = locked ? U.LOCK_ON : U.LOCK_OFF;
      lb.addEventListener("click", () => {
        const k = lockKey(f);
        if (state.locks.has(k)) state.locks.delete(k); else state.locks.add(k);
        render(); save();
        const again = document.getElementById(id);
        if (again) again.parentElement.querySelector(".lockbtn").focus();
      });
      row.append(lab, input, lb);
      box.appendChild(row);
    }
    // Suggested cities for the country of birth.
    let dl = document.getElementById("m-city-list");
    if (!dl) { dl = document.createElement("datalist"); dl.id = "m-city-list"; document.body.appendChild(dl); }
    dl.innerHTML = "";
    for (const c of FPR.countryBy[m.birthCountry].c) { const o = document.createElement("option"); o.value = c; dl.appendChild(o); }
    if (focusId && document.getElementById(focusId) && focusId.startsWith("mfld-")) document.getElementById(focusId).focus();
  }

  function commit(f, raw) {
    const m = state.m;
    clearError();
    const lockAnd = (field) => { state.locks.add(lockKey(f)); M.afterEdit(m, field, state.locks, state.faceLocks); };
    const num = () => Math.round(Number(String(raw).replace(",", ".")));
    switch (f.k) {
      case "age": {
        const a = num();
        if (!(a >= 18 && a <= 80)) return fieldError("Age must be a whole number from 18 to 80.");
        m.dob = M.dobForAge(a, m.refDate); lockAnd("dob"); break;
      }
      case "dob": {
        const iso = M.parseDate(raw);
        if (!iso) return fieldError("Write the date of birth like 7 March 1972 (07/03/1972 works too).");
        const a = M.ageOn(iso, m.refDate);
        if (a < 18 || a > 80) return fieldError(`That date makes the manager ${a} on the reference date. Use a date that gives an age from 18 to 80.`);
        m.dob = iso; lockAnd("dob"); break;
      }
      case "height": case "weight": {
        const n = num();
        if (!(n >= f.min && n <= f.max)) return fieldError(`${f.label} must be a number from ${f.min} to ${f.max}.`);
        m[f.k] = n; lockAnd(f.k); break;
      }
      case "first": case "full": {
        const v = raw.trim();
        if (!v) return fieldError(`${f.label} can't be empty.`);
        m[f.k] = v; lockAnd(f.k); break;
      }
      case "last": case "common": case "birthCity":
        m[f.k] = raw.trim(); lockAnd(f.k); break;
      case "nat2":
        if (raw && raw === m.nat) return fieldError("The second nationality must be different from the nationality.");
        m.nat2 = raw || null; lockAnd("nat2"); break;
      case "nat":
        m.nat = raw; lockAnd("nat"); break;
      default:
        m[f.k] = raw; lockAnd(f.k);
    }
    touch();
  }

  // ---------- face panel and prompt ----------
  function renderFace() {
    const m = state.m;
    const shown = new Set([...state.faceLocks, ...(state.locks.has("dob") ? ["age"] : [])]);
    U.renderSlotRows($("m-face-slots"), m.face, shown, {
      prefix: "mf-",
      hidden: k => k === "facial" && m.gender === "female",
      onChange(k, v) {
        if (k === "age") { m.dob = M.dobForAge(+v, m.refDate); state.locks.add("dob"); M.afterEdit(m, "dob", state.locks, state.faceLocks); }
        else {
          m.face[k] = v; state.faceLocks.add(k);
          if (k === "eth") m.heritage = v;
          F.repair(m.face, faceLockSet(), k);
        }
        touch();
      },
      onLock(k) {
        const set = k === "age" ? state.locks : state.faceLocks, key = k === "age" ? "dob" : k;
        if (set.has(key)) set.delete(key); else set.add(key);
        render(); save();
      }
    });
  }
  function renderPrompt() {
    if (!state.m) return;
    const r = M.promptFor(state.m, FPR.promptSettings);
    $("m-prompt").value = r.prompt;
    $("m-negative").value = r.negative;
    const sd = FPR.promptSettings.format === "sd";
    $("m-neg-field").hidden = !sd;
    $("m-neg-note").hidden = sd;
  }
  function renderHeader() {
    const m = state.m;
    $("m-name").textContent = M.displayName(m);
    const nats = M.countryName(m.nat) + (m.nat2 ? ` / ${M.countryName(m.nat2)}` : "");
    $("m-sub").textContent = `${nats} · ${m.gender === "female" ? "Female" : "Male"} · age ${m.age} on ${M.fmtDate(m.refDate)} · born ${m.birthCity}, ${M.countryName(m.birthCountry)}`;
    const fav = $("m-fav");
    fav.setAttribute("aria-pressed", String(!!m.favorite));
    fav.textContent = m.favorite ? "★ Favorite" : "☆ Favorite";
  }

  // ---------- settings ----------
  function renderSettings() {
    const s = state.settings;
    $("m-nat-pick").value = s.nationality;
    $("m-gender-pick").value = s.gender;
    $("m-min").value = s.minAge;
    $("m-max").value = s.maxAge;
    $("m-ref").value = s.refDate;
    for (const b of $("m-dual").querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.v === s.dual));
  }
  function readSettings() {
    state.settings = M.cleanSettings({
      nationality: $("m-nat-pick").value, gender: $("m-gender-pick").value,
      minAge: $("m-min").value, maxAge: $("m-max").value, refDate: $("m-ref").value || state.settings.refDate, dual: state.settings.dual
    });
    renderSettings();
    save();
  }
  function setRefDate(iso) {
    state.settings.refDate = iso;
    renderSettings();
    if (state.m) { state.m.refDate = iso; M.afterEdit(state.m, "refDate", state.locks, state.faceLocks); touch(); }
    else save();
  }

  // ---------- lists ----------
  function metaLine(m) {
    return `${M.countryName(m.nat)}${m.nat2 ? " / " + M.countryName(m.nat2) : ""} · ${m.age} · ${m.height} cm`;
  }
  function card(m, actions) {
    const li = document.createElement("li");
    if (state.m && m.id === state.m.id) li.className = "current";
    const main = document.createElement("div"); main.className = "card-main";
    const name = document.createElement("strong"); name.textContent = M.displayName(m);
    const meta = document.createElement("span"); meta.textContent = metaLine(m);
    main.append(name, meta);
    const box = document.createElement("div"); box.className = "card-actions";
    for (const a of actions) box.appendChild(a);
    li.append(main, box);
    return li;
  }
  function button(label, cls, onClick, extra = {}) {
    const b = document.createElement("button");
    b.type = "button"; b.className = cls; b.textContent = label;
    for (const [k, v] of Object.entries(extra)) b.setAttribute(k, v);
    b.addEventListener("click", onClick);
    return b;
  }
  function open(m) {
    const copy = normalise(JSON.parse(JSON.stringify(m)));
    if (!copy) return U.toast("That manager could not be opened");
    state.m = copy;
    state.locks.clear(); state.faceLocks.clear();
    clearError();
    render(); save();
    U.toast("Opened " + M.displayName(copy));
    $("m-name").scrollIntoView({ block: "nearest" });
  }
  function renderHistory() {
    const list = $("m-hist-list");
    list.innerHTML = "";
    const items = state.history.filter(h => state.filter === "all" || h.favorite);
    const favs = state.history.filter(h => h.favorite).length;
    $("m-hist-count").textContent = state.history.length
      ? `${state.history.length} saved, ${favs} favorite${favs === 1 ? "" : "s"}. Favorites are never removed automatically; other managers are trimmed after ${HISTORY_MAX}.`
      : "Managers you generate are saved here in this browser.";
    for (const h of items) {
      list.appendChild(card(h, [
        button(h.favorite ? "★" : "☆", "icon-btn", () => toggleFavorite(h.id), { "aria-pressed": String(!!h.favorite), "aria-label": (h.favorite ? "Remove from favorites: " : "Add to favorites: ") + M.displayName(h) }),
        button("Open", "btn small", () => open(h)),
        button("✕", "icon-btn", () => removeHistory(h.id), { "aria-label": "Delete " + M.displayName(h) })
      ]));
    }
    if (!items.length && state.filter === "fav") {
      const li = document.createElement("li"); li.textContent = "No favorites yet. Use the star on a manager to keep it here.";
      li.className = "hint"; li.style.display = "block"; list.appendChild(li);
    }
  }
  function renderBatch() {
    const list = $("m-batch-list");
    list.innerHTML = "";
    for (const b of state.batch) {
      const h = state.history.find(x => x.id === b.id) || b;
      list.appendChild(card(h, [
        button("Copy prompt", "btn small", () => U.copy(M.promptFor(JSON.parse(JSON.stringify(h)), FPR.promptSettings).prompt, null, "Copied face prompt for " + M.displayName(h))),
        button("Open", "btn small", () => open(h))
      ]));
    }
  }
  function toggleFavorite(id) {
    const h = state.history.find(x => x.id === id);
    if (!h) return;
    h.favorite = !h.favorite;
    if (state.m && state.m.id === id) state.m.favorite = h.favorite;
    saveHistory(); save(); render();
  }
  function removeHistory(id) {
    const h = state.history.find(x => x.id === id);
    state.history = state.history.filter(x => x.id !== id);
    state.batch = state.batch.filter(x => x.id !== id);
    saveHistory(); render();
    if (h) U.toast("Deleted " + M.displayName(h));
  }

  // ---------- render all ----------
  function render() {
    if (!state.m) return;
    renderHeader(); renderFields(); renderFace(); renderPrompt(); renderHistory(); renderBatch();
  }
  // Any change to the current manager: save, update its history entry, redraw.
  function touch() { upsert(state.m); save(); render(); }

  // ---------- actions ----------
  function newManager() {
    state.m = M.generate(state.settings, null, new Set(), new Set(), ctx());
    clearError();
    touch();
  }
  function rerollAll() {
    const old = state.m;
    const n = M.generate(state.settings, old, state.locks, state.faceLocks, ctx());
    n.id = old.id; n.created = old.created; n.favorite = old.favorite;
    state.m = n;
    touch();
  }
  function batch() {
    const count = +$("m-batch-n").value;
    const made = [];
    for (let i = 0; i < count; i++) {
      const m = M.generate(state.settings, null, new Set(), new Set(), ctx(made));
      made.push(m);
    }
    for (const m of made.slice().reverse()) state.history.unshift(m);
    trimHistory(); saveHistory();
    state.batch = made.map(m => ({ id: m.id, ...m }));
    render();
    U.toast(`Generated ${count} managers`);
  }
  const slug = m => FPR.normName(M.displayName(m)).replace(/ /g, "-") || "manager";
  function exportAll(kind) {
    if (!state.history.length) return U.toast("History is empty");
    if (kind === "json") {
      const data = state.history.map(h => Object.assign(M.toJSON(h), { favorite: !!h.favorite, facePrompt: M.promptFor(JSON.parse(JSON.stringify(h)), FPR.promptSettings).prompt }));
      U.download("fm24-managers.json", JSON.stringify(data, null, 2), "application/json");
    } else {
      const text = state.history.map(h => M.toText(h, M.promptFor(JSON.parse(JSON.stringify(h)), FPR.promptSettings).prompt)).join("\n\n----------\n\n");
      U.download("fm24-managers.txt", text, "text/plain");
    }
  }

  function init() {
    fillCountries($("m-nat-pick"), { random: true });
    renderSettings();
    $("m-nat-pick").addEventListener("change", readSettings);
    $("m-gender-pick").addEventListener("change", readSettings);
    $("m-min").addEventListener("change", readSettings);
    $("m-max").addEventListener("change", readSettings);
    $("m-ref").addEventListener("change", () => {
      if (M.validISO($("m-ref").value)) setRefDate($("m-ref").value);
      else { U.toast("Enter a full reference date"); renderSettings(); }
    });
    $("m-ref-default").addEventListener("click", () => setRefDate(M.DEFAULTS.refDate));
    $("m-nat-random").addEventListener("click", () => { state.settings.nationality = "random"; renderSettings(); save(); U.toast("Nationality set to random"); });
    $("m-dual").addEventListener("click", e => {
      const b = e.target.closest("button[data-v]");
      if (!b) return;
      state.settings.dual = b.dataset.v; renderSettings(); save();
    });

    $("m-generate").addEventListener("click", () => { state.locks.clear(); state.faceLocks.clear(); newManager(); });
    $("m-reroll-name").addEventListener("click", () => { M.rerollName(state.m, state.locks, ctx()); touch(); });
    const rerollFace = () => { M.rerollFace(state.m, state.faceLocks); touch(); };
    $("m-reroll-face").addEventListener("click", rerollFace);
    $("m-reroll-face-2").addEventListener("click", rerollFace);
    $("m-reroll-body").addEventListener("click", () => { M.rerollBody(state.m, state.locks, state.faceLocks); touch(); });
    $("m-reroll-all").addEventListener("click", rerollAll);
    $("m-reset").addEventListener("click", e => confirmClick(e.currentTarget, "Click again to reset", () => {
      state.settings = M.cleanSettings({});
      state.locks.clear(); state.faceLocks.clear();
      renderSettings();
      newManager();
      U.toast("Settings and locks reset. History kept.");
    }));

    $("m-fav").addEventListener("click", () => { state.m.favorite = !state.m.favorite; touch(); });
    $("m-copy-details").addEventListener("click", () => U.copy(M.toText(state.m), null, "Manager details copied"));
    $("m-copy-json").addEventListener("click", () => U.copy(JSON.stringify(M.toJSON(state.m), null, 2), null, "JSON copied"));
    $("m-export-json").addEventListener("click", () => U.download(slug(state.m) + ".json",
      JSON.stringify(Object.assign(M.toJSON(state.m), { facePrompt: $("m-prompt").value }), null, 2), "application/json"));
    $("m-export-txt").addEventListener("click", () => U.download(slug(state.m) + ".txt", M.toText(state.m, $("m-prompt").value), "text/plain"));
    $("m-copy-prompt").addEventListener("click", () => U.copy($("m-prompt").value, $("m-prompt"), "Face prompt copied"));
    $("m-copy-neg").addEventListener("click", () => U.copy($("m-negative").value, $("m-negative"), "Negative prompt copied"));
    $("m-send").addEventListener("click", () => {
      FPR.faceTab.receive(state.m.face, M.faceMeta(state.m));
      FPR.app.showTab("faces");
      U.toast("Sent to the Face Prompt Randomizer");
    });

    $("m-batch-go").addEventListener("click", batch);
    $("m-hist-filter").addEventListener("click", e => {
      const b = e.target.closest("button[data-v]");
      if (!b) return;
      state.filter = b.dataset.v;
      for (const x of $("m-hist-filter").querySelectorAll("button")) x.setAttribute("aria-pressed", String(x === b));
      renderHistory();
    });
    $("m-export-all").addEventListener("click", () => exportAll("json"));
    $("m-export-all-txt").addEventListener("click", () => exportAll("txt"));
    $("m-hist-clear").addEventListener("click", e => confirmClick(e.currentTarget, "Click again (favorites stay)", () => {
      state.history = state.history.filter(h => h.favorite || (state.m && h.id === state.m.id));
      state.batch = [];
      saveHistory(); render();
      U.toast("History cleared. Favorites and the open manager were kept.");
    }));

    U.bindSeg("m-format", "format");
    U.bindSeg("m-bg", "bg");
    U.on("prompt-settings", () => { renderPrompt(); });

    state.m = normalise(saved.current);
    if (state.m) { upsert(state.m); save(); render(); }
    else newManager();
  }

  FPR.managerTab = { init, state };
})();
