/* Face Prompt Randomizer tab: renders trait rows, prompt output, crop guide and batch list. */
(function () {
  "use strict";
  const FPR = (window.FPR = window.FPR || {});
  // ---------- crop guide ----------
  const CROP = {
    standard: ["Standard crop", "Top of the hair at the top edge, equal space beside each ear, 2 to 3 px of space below the chin with a bit of collar showing."],
    long: ["Long-hair crop", "Hair would get cut at the chin, so the frame ends at the bottom of the hair or at shoulder height, whichever is higher."],
    wide: ["Big-hair crop", "Keep the whole hairstyle in frame. Leave the same empty space above the hair as below the chin so the face stays centered."]
  };
  function cropSvg(mode, uid = "a") {
    const L = 'stroke="var(--muted)" stroke-width="1" stroke-dasharray="4 3"';
    const T = 'fill="var(--muted)" font-size="10" font-family="Inter, sans-serif"';
    const skin = 'fill="var(--chip)" stroke="var(--fg)" stroke-width="1.2"';
    const hair = 'fill="var(--fg)" opacity="0.85"';
    const shirt = 'fill="var(--accent)" opacity="0.8"';
    const collar = 'fill="var(--surface)" stroke="var(--fg)" stroke-width="0.8"';
    const tie = 'fill="var(--fg)"';
    let g = "", lines = "";
    if (mode === "standard") {
      g = `<path d="M60 136 L64 128 Q75 133 86 128 L90 136 Z" ${shirt}/>
        <rect x="66" y="112" width="18" height="20" ${skin}/>
        <path d="M65 129 L75 136 L85 129 Z" ${collar}/><path d="M73.5 131 L76.5 131 L77 136 L73 136 Z" ${tie}/>
        <ellipse cx="38" cy="78" rx="5" ry="9" ${skin}/><ellipse cx="112" cy="78" rx="5" ry="9" ${skin}/>
        <ellipse cx="75" cy="76" rx="35" ry="47" ${skin}/>
        <path d="M40 66 Q40 18 75 18 Q110 18 110 66 Q104 40 75 38 Q46 40 40 66 Z" ${hair}/>`;
      lines = `<line x1="10" y1="18" x2="150" y2="18" ${L}/><text x="156" y="21" ${T}>top of hair</text>
        <line x1="10" y1="126" x2="150" y2="126" ${L}/><text x="156" y="129" ${T}>2–3 px below chin</text>
        <text x="156" y="80" ${T}>equal space</text><text x="156" y="92" ${T}>beside ears</text>`;
    } else if (mode === "long") {
      g = `<path d="M22 136 Q26 118 52 114 L98 114 Q124 118 128 136 Z" ${shirt}/>
        <path d="M42 50 L38 122 L54 122 L52 60 Z" ${hair}/><path d="M108 50 L112 122 L96 122 L98 60 Z" ${hair}/>
        <rect x="67" y="96" width="16" height="20" ${skin}/>
        <path d="M64 115 L75 132 L86 115 Z" ${collar}/><path d="M73 118 L77 118 L78 136 L72 136 Z" ${tie}/>
        <ellipse cx="75" cy="64" rx="29" ry="39" ${skin}/>
        <path d="M44 62 Q42 18 75 18 Q108 18 106 62 Q100 34 75 32 Q50 34 44 62 Z" ${hair}/>`;
      lines = `<line x1="10" y1="18" x2="150" y2="18" ${L}/><text x="156" y="21" ${T}>top of hair</text>
        <line x1="10" y1="122" x2="150" y2="122" ${L}/><text x="156" y="125" ${T}>bottom of hair /</text><text x="156" y="137" ${T}>shoulder height</text>`;
    } else {
      g = `<path d="M58 136 L62 128 Q75 133 88 128 L92 136 Z" ${shirt}/>
        <circle cx="75" cy="62" r="46" ${hair}/>
        <rect x="67" y="102" width="16" height="26" ${skin}/>
        <path d="M64 128 L75 136 L86 128 Z" ${collar}/><path d="M73.5 131 L76.5 131 L77 136 L73 136 Z" ${tie}/>
        <ellipse cx="75" cy="80" rx="27" ry="36" ${skin}/>`;
      lines = `<line x1="10" y1="16" x2="150" y2="16" ${L}/><text x="156" y="19" ${T}>top of hair</text>
        <line x1="10" y1="116" x2="150" y2="116" ${L}/><text x="156" y="119" ${T}>chin</text>
        <text x="156" y="62" ${T}>same gap above</text><text x="156" y="74" ${T}>hair and below chin</text>`;
    }
    return `<rect x="15" y="16" width="120" height="120" fill="var(--bg)" stroke="var(--fg)" stroke-width="1.5"/>
      <clipPath id="sq-${uid}"><rect x="15" y="16" width="120" height="120"/></clipPath>
      <g clip-path="url(#sq-${uid})">${g}</g>${lines}`;
  }

  // ---------- render ----------
  const $ = id => document.getElementById(id);
  const LOCK_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const LOCK_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/></svg>';

  // ---------- shared helpers (also used by the Manager Generator) ----------
  let toastT;
  function toast(msg) {
    const t = $("toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 1600);
  }
  // Copy must run inside the click handler. Falls back to selecting the text.
  function copy(text, el, msg) {
    const fallback = () => {
      if (el && el.select) { el.focus(); el.select(); toast("Selected. Press Ctrl+C to copy"); }
      else toast("Copy failed. Select the text and copy it");
    };
    try { navigator.clipboard.writeText(text).then(() => toast(msg), fallback); } catch (e) { fallback(); }
  }
  function download(filename, text, type) {
    try {
      const url = URL.createObjectURL(new Blob([text], { type }));
      const a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast("Downloaded " + filename);
    } catch (e) { copy(text, null, "Download blocked, copied instead"); }
  }

  // Trait rows: label, dropdown with the engine's options, lock button.
  // opts: { prefix, onChange(key, value), onLock(key), hidden(key) }
  function renderSlotRows(box, t, locked, opts) {
    box.innerHTML = "";
    for (const s of FPR.face.SLOTS) {
      if (opts.hidden && opts.hidden(s.k)) continue;
      const isLocked = locked.has(s.k);
      const row = document.createElement("div");
      row.className = "slot" + (isLocked ? " locked" : "");
      const id = opts.prefix + s.k;
      const sel = document.createElement("select");
      sel.id = id;
      for (const o of s.opts) {
        const el = document.createElement("option");
        el.value = o.v; el.textContent = o.v;
        sel.appendChild(el);
      }
      sel.value = t[s.k];
      sel.addEventListener("change", () => opts.onChange(s.k, sel.value));
      const lab = document.createElement("label");
      lab.htmlFor = id; lab.textContent = s.label;
      const lb = document.createElement("button");
      lb.type = "button"; lb.className = "lockbtn";
      lb.setAttribute("aria-pressed", String(isLocked));
      lb.setAttribute("aria-label", (isLocked ? "Unlock " : "Lock ") + s.label);
      lb.title = isLocked ? "Locked: stays the same on reroll" : "Lock this trait";
      lb.innerHTML = isLocked ? LOCK_ON : LOCK_OFF;
      lb.addEventListener("click", () => {
        opts.onLock(s.k);
        const again = document.getElementById(id);
        if (again) again.parentElement.querySelector(".lockbtn").focus();
      });
      row.append(lab, sel, lb);
      box.appendChild(row);
    }
  }

  // Segmented controls bound to FPR.promptSettings[key]. Both tabs share the same settings.
  const segs = [];
  function repaintSegs() {
    for (const { el, key } of segs)
      for (const x of el.querySelectorAll("button")) x.setAttribute("aria-pressed", String(x.dataset.v === FPR.promptSettings[key]));
  }
  function bindSeg(id, key) {
    const el = $(id);
    segs.push({ el, key });
    el.addEventListener("click", e => {
      const b = e.target.closest("button[data-v]");
      if (!b) return;
      FPR.promptSettings[key] = b.dataset.v;
      FPR.savePromptSettings();
      repaintSegs();
      emit("prompt-settings");
    });
    repaintSegs();
  }
  const listeners = {};
  const on = (name, fn) => (listeners[name] = listeners[name] || []).push(fn);
  const emit = name => (listeners[name] || []).forEach(fn => fn());

  FPR.ui = { $, toast, copy, download, cropSvg, CROP, renderSlotRows, bindSeg, repaintSegs, on, emit, LOCK_ON, LOCK_OFF };

  // ---------- Face Prompt Randomizer tab ----------
  const F = FPR.face;
  const PROFILE_KEYS = ["role", "gender", "natl", "who"];
  const state = { t: {}, locked: new Set() };
  const saved = FPR.store.get("faceTab", null);
  if (saved && saved.t) {
    for (const s of F.SLOTS) if (s.opts.some(o => o.v === saved.t[s.k])) state.t[s.k] = saved.t[s.k];
    for (const k of PROFILE_KEYS) if (saved.t[k]) state.t[k] = saved.t[k];
    state.locked = new Set((saved.locked || []).filter(k => F.SLOTS.some(s => s.k === k)));
  }
  const save = () => FPR.store.set("faceTab", { t: state.t, locked: [...state.locked] });

  function rollAll() { F.roll(state.t, state.locked); update(); }

  function renderProfileBadge() {
    const t = state.t;
    const box = $("face-profile");
    if (!t.role && !t.natl && !t.gender) { box.hidden = true; return; }
    box.hidden = false;
    $("face-profile-text").textContent =
      `Face from the Manager Generator${t.who ? ` (${t.who})` : ""}. Prompts describe a ${F.subjectOf(t)}.`;
  }

  function update() {
    const t = state.t;
    renderSlotRows($("slots"), t, state.locked, {
      prefix: "slot-",
      hidden: k => k === "facial" && t.gender === "female",
      onChange(k, v) { t[k] = v; state.locked.add(k); F.repair(t, state.locked, k); update(); },
      onLock(k) { if (state.locked.has(k)) state.locked.delete(k); else state.locked.add(k); update(); }
    });
    renderProfileBadge();
    const r = F.build(t, FPR.promptSettings);
    $("prompt").value = r.prompt;
    $("negative").value = r.negative;
    const sd = FPR.promptSettings.format === "sd";
    $("neg-field").hidden = !sd;
    $("neg-note").hidden = sd;
    $("crop-svg").innerHTML = cropSvg(r.crop, "face");
    $("crop-title").textContent = CROP[r.crop][0];
    $("crop-desc").textContent = CROP[r.crop][1];
    save();
  }

  // A face sent from the Manager Generator. Appearance (Nationality) and Age are locked so Randomize keeps them.
  function receive(face, meta) {
    state.t = {};
    for (const s of F.SLOTS) state.t[s.k] = face[s.k];
    Object.assign(state.t, { role: meta.role, gender: meta.gender, natl: meta.natl, who: meta.who });
    state.locked = new Set(["eth", "age"]);
    F.repair(state.t, state.locked);
    update();
  }
  function clearProfile() {
    const t = state.t;
    for (const k of PROFILE_KEYS) delete t[k];
    F.repair(t, state.locked);
    update();
  }

  let batch = [];
  function makeBatch(fresh) {
    const n = +$("batch-n").value;
    if (fresh || !batch.length || batch.length !== n) {
      batch = Array.from({ length: n }, () => {
        const t = {};
        for (const k of PROFILE_KEYS) if (state.t[k]) t[k] = state.t[k];
        for (const k of state.locked) t[k] = state.t[k];
        return F.roll(t, state.locked);
      });
    }
    const list = $("batch-list");
    list.innerHTML = "";
    batch.forEach((t, i) => {
      const r = F.build(t, FPR.promptSettings);
      const li = document.createElement("li");
      const p = document.createElement("p");
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = `Face ${i + 1} · ${t.age} · ${t.eth} · ${t.hair}`;
      p.append(tag, document.createTextNode(r.prompt));
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn small"; b.textContent = "Copy";
      b.addEventListener("click", () => copy(r.prompt + (FPR.promptSettings.format === "sd" ? "\n\nNegative prompt: " + r.negative : ""), null, `Copied face ${i + 1}`));
      li.append(p, b);
      list.appendChild(li);
    });
    $("batch-copy").hidden = false;
  }

  function init() {
    $("roll").addEventListener("click", rollAll);
    $("copy-prompt").addEventListener("click", () => copy($("prompt").value, $("prompt"), "Prompt copied"));
    $("copy-neg").addEventListener("click", () => copy($("negative").value, $("negative"), "Negative prompt copied"));
    $("face-profile-clear").addEventListener("click", clearProfile);
    $("batch-go").addEventListener("click", () => makeBatch(true));
    $("batch-copy").addEventListener("click", () => {
      const all = batch.map(t => {
        const r = F.build(t, FPR.promptSettings);
        return r.prompt + (FPR.promptSettings.format === "sd" ? "\nNegative prompt: " + r.negative : "");
      }).join("\n\n");
      copy(all, null, `Copied ${batch.length} prompts`);
    });
    bindSeg("format", "format");
    bindSeg("bg", "bg");
    on("prompt-settings", () => { update(); if ($("batch-list").children.length) makeBatch(false); });
    document.addEventListener("keydown", e => {
      if ((e.key === "r" || e.key === "R") && !e.ctrlKey && !e.metaKey && !e.altKey &&
          !/^(SELECT|TEXTAREA|INPUT)$/.test(document.activeElement.tagName) && !$("panel-faces").hidden) rollAll();
    });

    // ---------- hand-off from the Retired Footballer Generator ----------
    // ?nat=Scottish&age=44 fills in and locks those two traits; everything else is still random. Unknown values are ignored.
    const params = new URLSearchParams(location.search);
    const filled = [];
    const pNat = params.get("nat"), pAge = params.get("age");
    if (pNat && F.NAT_BY[pNat]) { state.t.eth = pNat; state.locked.add("eth"); filled.push(pNat); }
    if (pAge && F.BY.age[pAge]) { state.t.age = pAge; state.locked.add("age"); filled.push(`age ${pAge}`); }
    if (filled.length) {
      for (const k of PROFILE_KEYS) delete state.t[k];
      const note = document.createElement("p");
      note.className = "hint";
      note.textContent = `Filled in from the Retired Footballer Generator and locked: ${filled.join(", ")}. ${filled.length > 1 ? "Unlock them to randomize those too." : "Unlock it to randomize it too."}`;
      $("slots").before(note);
    }

    F.roll(state.t, new Set(Object.keys(state.t)));
    F.repair(state.t, state.locked);
    update();
    makeBatch(true);
  }

  FPR.faceTab = { state, init, update, receive, clearProfile };
})();
