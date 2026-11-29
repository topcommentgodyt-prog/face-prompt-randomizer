/* Manager Generator engine: fictional identities, dates, body and a face profile from the shared face engine. No DOM access. */
(function () {
  "use strict";
  const FPR = (window.FPR = window.FPR || {});
  const F = FPR.face;

  // ---------- random helpers ----------
  const rand = Math.random;
  const pick = arr => arr[Math.floor(rand() * arr.length)];
  const pickW = pairs => {
    const total = pairs.reduce((a, p) => a + p[1], 0);
    let r = rand() * total;
    for (const p of pairs) { r -= p[1]; if (r < 0) return p[0]; }
    return pairs[pairs.length - 1][0];
  };
  const gauss = () => { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const uid = () => Date.now().toString(36) + Math.floor(rand() * 1e9).toString(36);

  // ---------- dates (ISO yyyy-mm-dd, computed in UTC so time zones never shift a day) ----------
  const toDate = iso => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const toISO = dt => dt.toISOString().slice(0, 10);
  const validISO = iso => typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso) && toISO(toDate(iso)) === iso;
  function ageOn(dobISO, refISO) {
    const b = toDate(dobISO), r = toDate(refISO);
    let a = r.getUTCFullYear() - b.getUTCFullYear();
    if (r.getUTCMonth() < b.getUTCMonth() || (r.getUTCMonth() === b.getUTCMonth() && r.getUTCDate() < b.getUTCDate())) a--;
    return a;
  }
  // A birth date that makes the person exactly `age` on the reference date.
  function dobForAge(age, refISO) {
    const r = toDate(refISO);
    const latest = new Date(Date.UTC(r.getUTCFullYear() - age, r.getUTCMonth(), r.getUTCDate()));
    const earliest = new Date(Date.UTC(r.getUTCFullYear() - age - 1, r.getUTCMonth(), r.getUTCDate() + 1));
    const span = Math.round((latest - earliest) / 86400000);
    for (let i = 0; i < 5; i++) {
      const d = toISO(new Date(earliest.getTime() + Math.floor(rand() * (span + 1)) * 86400000));
      if (ageOn(d, refISO) === age) return d;
    }
    return toISO(latest);
  }
  // Dates are shown with the month spelled out ("7 March 1972") so they can't be misread.
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const fmtDate = iso => (validISO(iso) ? `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : "");
  const isoOf = (y, mo, d) => { const iso = `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`; return validISO(iso) ? iso : null; };
  // "mar", "Sept." and "september" all match; at least 3 letters so "Ma" isn't guessed.
  const monthOf = w => { const k = w.toLowerCase().replace(/\.$/, ""); return k.length < 3 ? 0 : MONTHS.findIndex(n => n.toLowerCase().startsWith(k)) + 1; };
  // Reads "7 March 1972", "7th of March 1972", "March 7, 1972", "7 Mar 1972", "07/03/1972" and "1972-03-07".
  function parseDate(s) {
    const t = String(s || "").trim();
    let m;
    if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))) return isoOf(m[3], m[2], m[1]);
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) return isoOf(m[1], m[2], m[3]);
    const w = t.replace(/[\s,/-]+/g, " ");
    if ((m = /^(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]+\.?) (\d{4})$/i.exec(w))) { const mo = monthOf(m[2]); return mo ? isoOf(m[3], mo, m[1]) : null; }
    if ((m = /^([a-z]+\.?) (\d{1,2})(?:st|nd|rd|th)? (\d{4})$/i.exec(w))) { const mo = monthOf(m[1]); return mo ? isoOf(m[3], mo, m[2]) : null; }
    return null;
  }

  // ---------- naming conventions ----------
  const ICE_GENITIVE = { "Hörður": "Harðar", "Þórður": "Þórðar", "Guðmundur": "Guðmundar" };
  function icelandicLast(father, female) {
    let g = ICE_GENITIVE[father];
    if (!g) {
      if (/ur$/.test(father)) g = father.slice(0, -2) + "s";
      else if (/i$/.test(father)) g = father.slice(0, -1) + "a";
      else if (/s$/.test(father)) g = father;
      else g = father + "s";
    }
    return g + (female ? "dóttir" : "son");
  }
  const RU_STEM = { "Pavel": "Pavl", "Lev": "Lv", "Pyotr": "Petr", "Fyodor": "Fyodor" };
  function russianPatronymic(father, female) {
    if (RU_STEM[father]) return RU_STEM[father] + (female ? "ovna" : "ovich");
    if (/ei$/.test(father)) return father.slice(0, -2) + (female ? "eyevna" : "eyevich");
    if (/ai$/.test(father)) return father.slice(0, -2) + (female ? "ayevna" : "ayevich");
    if (/i$/.test(father)) return father.slice(0, -1) + (female ? "iyevna" : "iyevich");
    if (/a$/.test(father)) return father.slice(0, -1) + (female ? "ichna" : "ich");
    return father + (female ? "ovna" : "ovich");
  }
  // Female surname forms. Surname lists store the male form.
  const FEMININE = {
    polish: s => s.replace(/(ski|cki|dzki)$/, m => m.slice(0, -1) + "a"),
    czech: s => /ý$/.test(s) ? s.slice(0, -1) + "á" : /a$/.test(s) ? s.slice(0, -1) + "ová" : /ek$/.test(s) ? s.slice(0, -2) + "ková"
      : /ec$/.test(s) ? s.slice(0, -2) + "cová" : /[áéíóúůě]$/.test(s) ? s : s + "ová",
    slavic: s => /(ov|ev|in|yn)$/.test(s) ? s + "a" : /(skiy|skii|sky)$/.test(s) ? s.replace(/(skiy|skii|sky)$/, "skaya")
      : /skyi$/.test(s) ? s.replace(/skyi$/, "ska") : /ski$/.test(s) ? s.replace(/ski$/, "ska") : /iy$/.test(s) ? s.replace(/iy$/, "aya") : s,
    "baltic-lt": s => { const married = rand() < 0.5;
      if (/ius$/.test(s)) return s.slice(0, -3) + (married ? "ienė" : "iūtė");
      if (/as$/.test(s)) return s.slice(0, -2) + (married ? "ienė" : "aitė");
      if (/(is|ys)$/.test(s)) return s.slice(0, -2) + (married ? "ienė" : "ytė");
      if (/us$/.test(s)) return s.slice(0, -2) + (married ? "ienė" : "utė");
      return s; },
    "baltic-lv": s => /skis$/.test(s) ? s.slice(0, -4) + "ska" : /ns$/.test(s) ? s.slice(0, -1) + "e" : /[šs]$/.test(s) ? s.slice(0, -1) + "a" : s,
    greek: s => /idis$/.test(s) ? s.slice(0, -4) + "idou" : /os$/.test(s) ? s.slice(0, -2) + "ou" : /is$/.test(s) ? s.slice(0, -1)
      : /as$/.test(s) ? s.slice(0, -1) : s
  };
  const PATRONYMIC_COUNTRIES = ["RUS", "BLR"];
  const ES_NICK = { "José": "Pepe", "Francisco": "Paco", "Ignacio": "Nacho", "Manuel": "Manolo", "Santiago": "Santi", "Alejandro": "Álex",
    "Daniel": "Dani", "Javier": "Javi", "Rafael": "Rafa", "Joaquín": "Quino", "Jesús": "Chus", "Enrique": "Quique", "Fernando": "Nando",
    "Gonzalo": "Gonza", "Guillermo": "Guille", "Vicente": "Vicen", "Sebastián": "Seba", "Nicolás": "Nico", "Juan José": "Juanjo",
    "José Luis": "Pepelu", "José María": "Chema", "Juan Carlos": "Juanca", "Antonio": "Toni" };
  const PT_NICK = { "José": "Zé", "António": "Toni", "Antônio": "Toninho", "Joaquim": "Quim", "Francisco": "Chico", "Paulo": "Paulinho",
    "João": "Joãozinho", "Luiz": "Luizinho", "Carlos": "Carlinhos", "Eduardo": "Dudu", "Marcelo": "Marcelinho", "Pedro": "Pedrinho",
    "Fernando": "Nando", "Ricardo": "Ricardinho", "Sérgio": "Serginho", "Rafael": "Rafinha", "Leonardo": "Léo", "Gustavo": "Guga" };
  const VN_MIDDLE = { m: ["Văn", "Đức", "Minh", "Quang", "Hữu", "Thành", "Công", "Xuân"], f: ["Thị", "Ngọc", "Thu", "Thanh", "Mỹ", "Kim"] };
  const distinct = (list, avoid) => { for (let i = 0; i < 6; i++) { const x = pick(list); if (x !== avoid) return x; } return pick(list); };

  // Builds every name field for a country's convention. Returns parts so full names can be rebuilt after edits.
  function makeName(c, gender, pickFirst, pickSurname) {
    const female = gender === "female";
    const firsts = female && c.f.length ? c.f : c.m;
    const first = pickFirst(firsts);
    const sur = () => pickSurname(c.s);
    const conv = c.conv;
    let last, full, common = "", order = "western", extra = [];
    if (conv === "hispanic") {
      const s1 = sur(), s2 = distinct(c.s, s1);
      last = rand() < 0.2 ? `${s1} ${s2}` : s1;
      extra = [s2];
      full = `${first} ${s1} ${s2}`;
      if (ES_NICK[first] && rand() < 0.25) common = `${ES_NICK[first]} ${s1}`;
    } else if (conv === "portuguese" || conv === "brazil") {
      const paternal = sur(), maternal = distinct(c.s, paternal);
      const middle = rand() < 0.35 ? distinct(firsts, first) : "";
      last = paternal;
      extra = [middle, maternal].filter(Boolean);
      full = [first, middle, maternal, paternal].filter(Boolean).join(" ");
      if (conv === "brazil" && !female && rand() < 0.35) {
        const r = rand();
        common = r < 0.45 ? first : r < 0.75 && PT_NICK[first] ? PT_NICK[first] : `${first} ${paternal}`;
      } else if (PT_NICK[first] && rand() < 0.1) common = `${PT_NICK[first]} ${paternal}`;
    } else if (conv === "icelandic") {
      last = rand() < 0.08 ? sur() : icelandicLast(pickFirst(c.m), female);
      full = `${first} ${last}`;
    } else if (conv === "family-first") {
      last = sur(); order = "family-first";
      full = `${last} ${first}`; common = full;
    } else if (conv === "vietnamese") {
      last = sur(); order = "family-first";
      const mid = pick(VN_MIDDLE[female ? "f" : "m"]);
      extra = [mid];
      full = `${last} ${mid} ${first}`; common = full;
    } else if (conv === "arabic") {
      last = sur();
      const father = rand() < 0.5 ? distinct(c.m, first) : "";
      extra = father ? [father] : [];
      full = [first, father, last].filter(Boolean).join(" ");
    } else if (conv === "patronymic") {
      const father = distinct(c.m, first);
      last = rand() < 0.85 ? father : sur();
      const grand = rand() < 0.5 ? distinct(c.m, last) : "";
      extra = grand ? [grand] : [];
      full = [first, last, grand].filter(Boolean).join(" ");
    } else if (conv === "indonesian" && rand() < 0.3) {
      last = ""; full = first; common = first;
    } else {
      const base = sur();
      last = female && FEMININE[conv] ? FEMININE[conv](base) : base;
      let middle = "";
      if (PATRONYMIC_COUNTRIES.includes(c.code)) middle = russianPatronymic(pickFirst(c.m), female);
      else if (rand() < 0.15) middle = distinct(firsts, first);
      extra = middle ? [middle] : [];
      full = [first, middle, last].filter(Boolean).join(" ");
    }
    return { first, last, common, full, order, extra };
  }
  // Rebuild the full name after first/last were edited or locked.
  function composeFull(m) {
    const ex = (m.nameExtra || []).filter(Boolean);
    if (m.nameOrder === "family-first") return [m.last, ...ex, m.first].filter(Boolean).join(" ");
    const c = FPR.countryBy[m.nat];
    if (c && c.conv === "hispanic") {
      // The last name may already hold both surnames ("Araya Morales"); never add the second one twice.
      const extra = ex.filter(x => !m.last.split(" ").includes(x));
      return [m.first, m.last, ...extra].filter(Boolean).join(" ");
    }
    if (c && (c.conv === "portuguese" || c.conv === "brazil")) return [m.first, ...ex, m.last].filter(Boolean).join(" ");
    if (c && c.conv === "patronymic") return [m.first, m.last, ...ex].filter(Boolean).join(" ");
    return [m.first, ...ex, m.last].filter(Boolean).join(" ");
  }

  // ---------- nationality, heritage, birthplace ----------
  const ADJ_TO_CODE = () => Object.fromEntries(FPR.countries.map(c => [c.adj, c.code]));
  function heritageFor(c) { return pickW(c.her.filter(([l, w]) => w > 0 && F.NAT_BY[l])); }
  function secondNationality(c, heritage, mode) {
    if (mode === "never") return null;
    const fromHeritage = ADJ_TO_CODE()[heritage];
    const herCountry = fromHeritage && fromHeritage !== c.code ? fromHeritage : null;
    const duals = c.dual.filter(d => FPR.countryBy[d] && d !== c.code);
    if (mode === "always") {
      if (herCountry) return herCountry;
      if (duals.length) return pick(duals);
      const same = FPR.countries.filter(x => x.region === c.region && x.code !== c.code);
      return same.length ? pick(same).code : null;
    }
    if (herCountry && rand() < 0.55) return herCountry;
    if (duals.length && rand() < 0.08) return pick(duals);
    return null;
  }

  // ---------- body ----------
  function makeBody(c, gender, age) {
    const female = gender === "female";
    const height = Math.round(clamp((female ? 165 : 178) + c.h * (female ? 0.9 : 1) + gauss() * (female ? 6 : 6.5), female ? 148 : 158, female ? 192 : 204));
    const bmi = clamp((female ? 24 : 25.4) + (age - 40) * 0.06 + gauss() * (female ? 3 : 2.6), 19, 35);
    const weight = Math.round(bmi * (height / 100) ** 2);
    return { height, weight };
  }
  const bmiOf = m => m.weight / (m.height / 100) ** 2;
  const HEAVY = ["heavy-set", "fleshy", "full-cheeked", "heavy", "broad", "chubby-cheeked", "jowly", "wide-boned"];
  const LEAN = ["lean", "very lean", "gaunt", "angular", "bony", "hollow-cheeked", "sharp", "chiselled", "sharp-jawed"];
  // Facial build follows body mass: heavy builds for BMI 29+, lean ones under 22.
  function fitBuildToBody(face, m) {
    const s = F.SLOTS.find(x => x.k === "build");
    const pool = F.poolOf(s, face);
    const bmi = bmiOf(m);
    const want = bmi >= 29 ? pool.filter(o => HEAVY.includes(o.v)) : bmi < 22 ? pool.filter(o => LEAN.includes(o.v))
      : pool.filter(o => !HEAVY.includes(o.v) && !LEAN.includes(o.v));
    if (want.length && !want.some(o => o.v === face.build)) face.build = pick(want).v;
  }

  // ---------- face ----------
  function faceMeta(m) {
    const c = FPR.countryBy[m.nat];
    return { role: "football manager", gender: m.gender, natl: c ? c.adj : undefined, who: displayName(m) };
  }
  function syncFace(m) {
    const meta = faceMeta(m);
    m.face.age = String(clamp(m.age, 18, 80));
    m.face.gender = meta.gender; m.face.role = meta.role; m.face.natl = meta.natl;
  }
  function makeFace(m, faceLocked) {
    const face = Object.assign({}, m.face || {});
    face.eth = faceLocked.has("eth") && face.eth ? face.eth : m.heritage;
    m.face = face;
    syncFace(m);
    F.roll(face, new Set([...faceLocked, "eth", "age"]));
    F.repair(face, new Set([...faceLocked, "eth", "age"]));
    if (!faceLocked.has("build")) fitBuildToBody(face, m);
    return face;
  }

  // ---------- identity checks ----------
  const displayName = m => m.common || [m.first, m.last].filter(Boolean).join(" ");
  const identityKey = m => FPR.normName(m.full || displayName(m)) + "|" + m.dob;
  const nameIsReal = m => FPR.isRealPerson(`${m.first} ${m.last}`, `${m.last} ${m.first}`, m.common, m.full);

  // ---------- generation ----------
  const DEFAULTS = { minAge: 30, maxAge: 65, refDate: "2023-07-01", gender: "male", nationality: "random", dual: "sometimes" };
  function cleanSettings(s) {
    const out = Object.assign({}, DEFAULTS, s || {});
    out.minAge = clamp(Math.round(+out.minAge || DEFAULTS.minAge), 18, 80);
    out.maxAge = clamp(Math.round(+out.maxAge || DEFAULTS.maxAge), 18, 80);
    if (out.minAge > out.maxAge) [out.minAge, out.maxAge] = [out.maxAge, out.minAge];
    if (!validISO(out.refDate)) out.refDate = DEFAULTS.refDate;
    if (!["male", "female", "random"].includes(out.gender)) out.gender = DEFAULTS.gender;
    if (out.nationality !== "random" && !FPR.countryBy[out.nationality]) out.nationality = "random";
    if (!["never", "sometimes", "always"].includes(out.dual)) out.dual = DEFAULTS.dual;
    return out;
  }
  // Region weights keep Europe and South America common, like an FM database, without excluding anywhere.
  const REGION_W = { "Western Europe": 3, "Scandinavia": 2, "Eastern Europe": 2, "Balkans": 2, "South America": 2.5, "Africa": 1.5 };
  const randomCountry = () => pickW(FPR.countries.map(c => [c.code, REGION_W[c.region] || 1]));

  // ctx: { recent: Set of normalized first names and surnames recently used, used: Set of identity keys, usedNames: Set of normalized full names }
  function nameFor(m, c, locks, ctx) {
    const avoid = ctx.recent || new Set();
    const fresh = list => { for (let i = 0; i < 8; i++) { const x = pick(list); if (!avoid.has(FPR.normName(x))) return x; } return pick(list); };
    for (let attempt = 0; attempt < 40; attempt++) {
      const n = makeName(c, m.gender, fresh, fresh);
      if (!locks.has("first")) m.first = n.first;
      if (!locks.has("last")) m.last = n.last;
      // Extra parts (second surname, middle or father's name) travel with a fresh surname.
      if (!locks.has("last")) { m.nameExtra = n.extra; m.nameOrder = n.order; }
      if (!locks.has("common")) m.common = n.common;
      if (!locks.has("full")) m.full = locks.has("first") || locks.has("last") ? composeFull(m) : n.full;
      const taken = ctx.usedNames && ctx.usedNames.has(FPR.normName(m.full));
      if (!nameIsReal(m) && !taken) return true;
      if (locks.has("first") && locks.has("last") && locks.has("full")) return !nameIsReal(m);
    }
    return false;
  }

  function generate(settings, prev, locks = new Set(), faceLocks = new Set(), ctx = {}) {
    const s = cleanSettings(settings);
    const p = prev || {};
    const keep = k => locks.has(k) && p[k] != null;
    const m = { id: uid(), created: new Date().toISOString(), refDate: s.refDate, favorite: false };
    m.gender = keep("gender") ? p.gender : s.gender === "random" ? (rand() < 0.5 ? "female" : "male") : s.gender;
    m.nat = keep("nat") ? p.nat : s.nationality === "random" ? randomCountry() : s.nationality;
    const c = FPR.countryBy[m.nat];
    m.heritage = faceLocks.has("eth") && p.face && p.face.eth ? p.face.eth : heritageFor(c);
    m.nat2 = locks.has("nat2") && "nat2" in p ? p.nat2 : secondNationality(c, m.heritage, s.dual);
    m.birthCountry = keep("birthCountry") ? p.birthCountry : m.nat2 && rand() < 0.3 ? m.nat2 : m.nat;
    m.birthCity = keep("birthCity") ? p.birthCity : pick(FPR.countryBy[m.birthCountry].c);
    if (keep("dob")) m.dob = p.dob;
    else m.dob = dobForAge(s.minAge + Math.floor(rand() * (s.maxAge - s.minAge + 1)), s.refDate);
    m.age = ageOn(m.dob, s.refDate);
    for (const k of ["first", "last", "common", "full"]) if (keep(k)) m[k] = p[k];
    if (keep("first") || keep("last")) { m.nameExtra = p.nameExtra || []; m.nameOrder = p.nameOrder || "western"; }
    let ok = false;
    for (let i = 0; i < 10 && !ok; i++) {
      nameFor(m, c, locks, ctx);
      m.dob = keep("dob") ? p.dob : (i ? dobForAge(m.age, s.refDate) : m.dob);
      ok = !(ctx.used && ctx.used.has(identityKey(m)));
    }
    const body = makeBody(c, m.gender, m.age);
    m.height = keep("height") ? p.height : body.height;
    m.weight = keep("weight") ? p.weight : body.weight;
    m.face = Object.assign({}, p.face || {});
    makeFace(m, faceLocks);
    return m;
  }

  // ---------- partial rerolls ----------
  function rerollName(m, locks, ctx) {
    const c = FPR.countryBy[m.nat];
    nameFor(m, c, locks, ctx);
    syncFace(m);
    return m;
  }
  function rerollFace(m, faceLocks) {
    if (!faceLocks.has("eth")) m.heritage = heritageFor(FPR.countryBy[m.nat]);
    for (const s of F.SLOTS) if (!faceLocks.has(s.k)) delete m.face[s.k];
    makeFace(m, faceLocks);
    return m;
  }
  function rerollBody(m, locks, faceLocks) {
    const b = makeBody(FPR.countryBy[m.nat], m.gender, m.age);
    if (!locks.has("height")) m.height = b.height;
    if (!locks.has("weight")) m.weight = b.weight;
    if (!faceLocks.has("build")) fitBuildToBody(m.face, m);
    return m;
  }
  // After a manual edit: keep derived fields consistent.
  function afterEdit(m, field, locks, faceLocks) {
    if (field === "dob" || field === "refDate") m.age = ageOn(m.dob, m.refDate);
    if ((field === "first" || field === "last") && !locks.has("full")) m.full = composeFull(m);
    if (field === "nat" && m.nat2 === m.nat) m.nat2 = null;
    if (field === "birthCountry" && !locks.has("birthCity")) m.birthCity = pick(FPR.countryBy[m.birthCountry].c);
    if (field === "gender") { syncFace(m); F.repair(m.face, new Set([...faceLocks, "eth", "age"])); }
    if (field === "height" || field === "weight") { if (!faceLocks.has("build")) fitBuildToBody(m.face, m); }
    syncFace(m);
    if (field === "dob" || field === "refDate") F.repair(m.face, new Set([...faceLocks, "eth", "age"]));
    return m;
  }

  // ---------- output ----------
  const countryName = code => (code && FPR.countryBy[code] ? FPR.countryBy[code].name : "");
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function toText(m, promptText) {
    const lines = [
      `First name: ${m.first}`, `Last name: ${m.last || "(none)"}`,
      m.common ? `Common name: ${m.common}` : null,
      `Full name: ${m.full}`, `Gender: ${cap(m.gender)}`,
      `Date of birth: ${fmtDate(m.dob)} (age ${m.age} on ${fmtDate(m.refDate)})`,
      `Nationality: ${countryName(m.nat)}`, m.nat2 ? `Second nationality: ${countryName(m.nat2)}` : null,
      `City of birth: ${m.birthCity}`, `Country of birth: ${countryName(m.birthCountry)}`,
      `Height: ${m.height} cm`, `Weight: ${m.weight} kg`
    ];
    if (promptText) lines.push("", "Face prompt:", promptText);
    return lines.filter(l => l != null).join("\n");
  }
  function toJSON(m) {
    return {
      firstName: m.first, lastName: m.last, commonName: m.common || null, fullName: m.full, gender: m.gender,
      age: m.age, dateOfBirth: fmtDate(m.dob), referenceDate: fmtDate(m.refDate),
      nationality: countryName(m.nat), secondNationality: m.nat2 ? countryName(m.nat2) : null,
      cityOfBirth: m.birthCity, countryOfBirth: countryName(m.birthCountry), heightCm: m.height, weightKg: m.weight,
      face: Object.fromEntries(F.SLOTS.map(s => [s.label, m.face[s.k]]))
    };
  }
  function promptFor(m, opts) { syncFace(m); return F.build(m.face, opts); }

  FPR.manager = {
    DEFAULTS, cleanSettings, generate, rerollName, rerollFace, rerollBody, afterEdit, composeFull, promptFor, faceMeta, syncFace,
    ageOn, dobForAge, fmtDate, parseDate, validISO, toText, toJSON, displayName, identityKey, nameIsReal, countryName, makeName, FEMININE
  };
})();
