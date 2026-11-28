/* Face engine: trait data, rolling and prompt building. No DOM access. */
(function () {
  "use strict";
  const FPR = (window.FPR = window.FPR || {});
  // ---------- helpers ----------
  const art = w => (/^[aeiou]/i.test(w) ? "an" : "a");
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  // O(label, phrase, weight, extra): one menu option. phrase defaults to label.
  const O = (v, p, w = 1, x = {}) => Object.assign({ v, p: p == null ? v : p, w }, x);
  const group = (spec, key, make) => spec.flatMap(([tag, list]) => list.map(v => Object.assign(make(v), { [key]: tag })));

  // ---------- nationality profiles ----------
  // skin: allowed skin tiers 1 (palest) to 8 (darkest). eyes / hair: allowed color families.
  // tex: "yes" = textured hair styles only, "no" = no textured styles, "mix" = everything.
  const PR = {
    subSahara:   { skin: [6, 7, 8], eyes: ["dark", "brown"], hair: ["black", "darkbrown"], tex: "yes" },
    horn:        { skin: [5, 6, 7], eyes: ["dark", "brown"], hair: ["black", "darkbrown"], tex: "yes" },
    diaspora:    { skin: [5, 6, 7, 8], eyes: ["dark", "brown", "light"], hair: ["black", "darkbrown"], tex: "yes" },
    nordic:      { skin: [1, 2], eyes: ["blue", "grey", "green", "light", "brown"], hair: ["blond", "lightbrown", "brown", "red"], tex: "no" },
    westEuro:    { skin: [1, 2, 3], eyes: ["blue", "grey", "green", "light", "brown"], hair: ["blond", "lightbrown", "brown", "darkbrown", "red"], tex: "no" },
    southEuro:   { skin: [2, 3, 4, 5], eyes: ["dark", "brown", "light", "green"], hair: ["black", "darkbrown", "brown"], tex: "no" },
    balkan:      { skin: [2, 3, 4], eyes: ["brown", "light", "green", "blue", "grey"], hair: ["black", "darkbrown", "brown", "lightbrown"], tex: "no" },
    eastEuro:    { skin: [1, 2, 3], eyes: ["blue", "grey", "green", "light", "brown"], hair: ["blond", "lightbrown", "brown", "darkbrown"], tex: "no" },
    caucasus:    { skin: [3, 4], eyes: ["dark", "brown", "light", "green"], hair: ["black", "darkbrown"], tex: "no" },
    turkish:     { skin: [3, 4, 5], eyes: ["dark", "brown", "light", "green"], hair: ["black", "darkbrown", "brown"], tex: "no" },
    rioplata:    { skin: [2, 3, 4], eyes: ["dark", "brown", "light", "green", "blue"], hair: ["black", "darkbrown", "brown", "lightbrown"], tex: "no" },
    latin:       { skin: [3, 4, 5, 6], eyes: ["dark", "brown", "light"], hair: ["black", "darkbrown"], tex: "no" },
    latinMix:    { skin: [3, 4, 5, 6, 7], eyes: ["dark", "brown", "light", "green"], hair: ["black", "darkbrown", "brown"], tex: "mix" },
    brazil:      { skin: [2, 3, 4, 5, 6, 7, 8], eyes: ["dark", "brown", "light", "green", "blue"], hair: ["black", "darkbrown", "brown", "lightbrown", "blond"], tex: "mix" },
    mideast:     { skin: [3, 4, 5], eyes: ["dark", "brown", "light", "green"], hair: ["black", "darkbrown"], tex: "no" },
    maghreb:     { skin: [3, 4, 5, 6], eyes: ["dark", "brown", "light", "green"], hair: ["black", "darkbrown"], tex: "mix" },
    eastAsia:    { skin: [2, 3], eyes: ["dark", "brown"], hair: ["black", "darkbrown"], tex: "no" },
    seAsia:      { skin: [3, 4, 5], eyes: ["dark", "brown"], hair: ["black", "darkbrown"], tex: "no" },
    southAsia:   { skin: [4, 5, 6, 7], eyes: ["dark", "brown", "light"], hair: ["black", "darkbrown"], tex: "no" },
    centralAsia: { skin: [2, 3, 4], eyes: ["dark", "brown", "light"], hair: ["black", "darkbrown"], tex: "no" },
    pacific:     { skin: [5, 6, 7], eyes: ["dark", "brown"], hair: ["black", "darkbrown"], tex: "mix" },
    mixed:       { skin: [3, 4, 5, 6, 7], eyes: ["dark", "brown", "light", "green", "grey", "blue"], hair: ["black", "darkbrown", "brown", "lightbrown"], tex: "mix" }
  };
  const NAT = group([
    ["subSahara", ["Nigerian", "Ghanaian", "Senegalese", "Ivorian", "Cameroonian", "Malian", "Congolese", "Guinean", "Gambian", "Burkinabé", "Kenyan", "Ugandan", "Tanzanian", "South African", "Zambian", "Angolan"]],
    ["horn", ["Ethiopian", "Eritrean", "Somali", "Sudanese"]],
    ["diaspora", ["African American", "Black British", "Afro-French", "Black Dutch", "Afro-Brazilian", "Jamaican", "Haitian", "Trinidadian", "Cape Verdean"]],
    ["nordic", ["Swedish", "Norwegian", "Danish", "Icelandic", "Finnish"]],
    ["westEuro", ["English", "Irish", "Scottish", "Welsh", "Dutch", "German", "Belgian", "French", "Swiss", "Austrian", "Northern Irish", "Luxembourgish", "American", "Canadian", "Australian", "New Zealander"]],
    ["southEuro", ["Spanish", "Portuguese", "Italian", "Greek", "Maltese"]],
    ["balkan", ["Croatian", "Serbian", "Albanian", "Bosnian", "Slovenian", "Montenegrin", "Kosovar", "North Macedonian"]],
    ["eastEuro", ["Polish", "Ukrainian", "Russian", "Czech", "Slovak", "Romanian", "Hungarian", "Lithuanian", "Bulgarian", "Latvian", "Estonian", "Belarusian", "Moldovan"]],
    ["caucasus", ["Georgian", "Armenian", "Azerbaijani"]],
    ["turkish", ["Turkish"]],
    ["rioplata", ["Argentine", "Uruguayan"]],
    ["latin", ["Mexican", "Peruvian", "Chilean", "Ecuadorian", "Paraguayan", "Bolivian", "Honduran", "Guatemalan", "Salvadoran", "Nicaraguan"]],
    ["latinMix", ["Colombian", "Venezuelan", "Panamanian", "Costa Rican", "Cuban", "Dominican", "Puerto Rican"]],
    ["brazil", ["Brazilian"]],
    ["mideast", ["Saudi", "Iraqi", "Lebanese", "Iranian", "Syrian", "Jordanian", "Qatari", "Emirati", "Israeli", "Kuwaiti", "Omani", "Bahraini"]],
    ["maghreb", ["Moroccan", "Algerian", "Tunisian", "Egyptian"]],
    ["eastAsia", ["Japanese", "South Korean", "Chinese"]],
    ["seAsia", ["Vietnamese", "Thai", "Indonesian", "Filipino", "Malaysian"]],
    ["southAsia", ["Indian", "Pakistani", "Bangladeshi"]],
    ["centralAsia", ["Kazakh", "Uzbek"]],
    ["pacific", ["Samoan", "Tongan", "Fijian", "Maori"]],
    ["mixed", ["mixed-race"]]
  ], "prof", v => O(v));

  // ---------- trait lists ----------
  // 18-80 in the menu. Random rolls on the face tab stay 18-50 (weight 0 above 50);
  // older ages come from the Manager Generator or a manual pick.
  const AGES = Array.from({ length: 63 }, (_, i) => 18 + i).map(a =>
    O(String(a), null, a >= 21 && a <= 31 ? 3 : a <= 35 ? 2 : a <= 50 ? 1 : 0));

  const SKIN = group([
    [1, ["porcelain", "very fair", "pale", "rosy fair", "ivory", "fair with pink undertones"]],
    [2, ["fair", "fair freckled", "light", "light beige", "sandy beige", "fair, lightly tanned"]],
    [3, ["light warm beige", "light golden", "light olive", "medium beige", "sun-kissed light"]],
    [4, ["olive", "medium olive", "golden olive", "light tan", "deep olive"]],
    [5, ["tan", "golden tan", "warm tan", "sun-tanned", "caramel", "honey"]],
    [6, ["light brown", "honey brown", "warm medium brown", "copper brown", "bronze", "reddish brown"]],
    [7, ["medium brown", "chestnut brown", "rich brown", "deep brown", "mahogany", "cool brown"]],
    [8, ["dark brown", "very dark", "espresso", "deep ebony", "rich dark brown", "deep cool brown"]]
  ], "tier", v => O(v, `${v} skin with natural texture and visible pores`));

  const EYES = group([
    ["dark", ["very dark brown", "almost-black", "deep brown", "dark brown", "dark chocolate brown", "espresso brown"]],
    ["brown", ["brown", "warm brown", "medium brown", "chestnut brown", "light brown", "golden brown", "coffee brown"]],
    ["light", ["amber", "honey", "hazel", "light hazel", "golden hazel", "brown-hazel", "green-hazel"]],
    ["green", ["green", "olive green", "pale green", "moss green", "grey-green", "jade green"]],
    ["grey", ["grey", "steel grey", "blue-grey", "slate grey", "silver grey"]],
    ["blue", ["blue", "light blue", "pale blue", "ice blue", "deep blue", "blue-green", "sky blue"]]
  ], "fam", v => O(v, `${v} eyes`, v === "dark brown" || v === "brown" ? 2 : 1));

  const HAIRC = group([
    ["black", ["jet-black", "black", "soft black", "blue-black"]],
    ["darkbrown", ["dark brown", "espresso brown", "dark chocolate brown", "dark ash brown"]],
    ["brown", ["brown", "medium brown", "chestnut brown", "warm brown", "mousy brown"]],
    ["lightbrown", ["light brown", "ash brown", "honey brown", "light ash brown"]],
    ["blond", ["dirty-blond", "dark blond", "sandy blond", "golden blond", "ash blond", "light blond", "platinum blond"]],
    ["red", ["strawberry blond", "ginger", "copper red", "auburn", "dark auburn"]],
    ["dyed", ["bleached blond", "dyed platinum", "dyed copper"]]
  ], "fam", v => O(v, null, v.startsWith("bleached") || v.startsWith("dyed") ? 0.3 : 1)).concat([
    O("greying dark", null, 1, { fam: "grey", minAge: 30 }),
    O("salt-and-pepper", null, 1, { fam: "grey", minAge: 33 }),
    O("steel grey", null, 1, { fam: "grey", minAge: 40 }),
    O("silver-grey", null, 1, { fam: "grey", minAge: 44 }),
    O("white-grey", null, 1, { fam: "grey", minAge: 48 }),
    O("thinning grey", null, 1, { fam: "grey", minAge: 50 }),
    O("pure white", null, 1, { fam: "grey", minAge: 56 })
  ]);

  // tex: textured-hair style. str: straight/wavy-hair style. crop: "long" or "wide" changes the framing.
  const H = (v, p, x = {}) => O(v, p, 1, x);
  const HAIR = [
    H("buzz cut", "{c} hair in a short buzz cut"),
    H("induction cut", "{c} hair shaved to a very short induction cut"),
    H("skin fade", "{c} hair in a skin fade with a short top"),
    H("crew cut", "{c} hair in a crew cut"),
    H("Caesar cut", "{c} hair in a Caesar cut"),
    H("textured crop", "{c} hair in a short textured crop"),
    H("taper fade", "{c} hair in a taper fade with a short top"),
    H("burst fade", "{c} hair in a burst fade"),
    H("drop fade", "{c} hair in a drop fade with a longer top"),
    H("curly top, mid fade", "curly {c} hair on top with a mid fade"),
    H("faux hawk", "{c} hair styled into a faux hawk"),
    H("short mohawk", "{c} hair in a short mohawk with shaved sides"),
    H("shoulder-length curls", "shoulder-length curly {c} hair", { crop: "long" }),
    H("curly mop", "a thick mop of {c} curls"),
    H("tight cropped curls", "tight {c} curls cropped close to the head"),
    H("receding hairline", "short {c} hair with a receding hairline"),
    H("thinning crown", "short, thinning {c} hair"),
    H("horseshoe balding", "a nearly bald head with a short {c} horseshoe of hair"),
    H("shaved bald", "a shaved bald head"),
    H("shaved with stubble", "a shaved head with a {c} stubble shadow"),
    H("French crop", "{c} hair in a French crop with a short blunt fringe", { str: true }),
    H("Ivy League", "{c} hair in a neat Ivy League cut", { str: true }),
    H("quiff", "{c} hair styled up in a quiff", { str: true }),
    H("textured quiff", "{c} hair in a messy textured quiff", { str: true }),
    H("pompadour", "{c} hair in a pompadour", { str: true }),
    H("modern mullet", "{c} hair in a modern mullet, short at the front and sides", { str: true }),
    H("Edgar cut", "{c} hair in an Edgar cut with a blunt straight fringe and faded sides", { str: true }),
    H("mop top", "{c} hair in a shaggy mop top", { str: true }),
    H("curtains", "{c} hair parted in the middle in curtains", { str: true }),
    H("chin-length middle part", "chin-length {c} hair parted in the middle", { str: true }),
    H("side part", "short {c} hair with a neat side part", { str: true }),
    H("comb-over fade", "{c} hair combed over with a faded side", { str: true }),
    H("slicked-back undercut", "{c} hair slicked back in an undercut", { str: true }),
    H("wet-look slick back", "{c} hair slicked straight back with wet-look gel", { str: true }),
    H("short spikes", "short {c} hair styled into spikes", { str: true }),
    H("messy fringe", "short {c} hair with a messy fringe", { str: true }),
    H("long side fringe", "{c} hair with a long side-swept fringe", { str: true }),
    H("messy medium-length", "messy medium-length {c} hair", { str: true }),
    H("wavy medium-length", "wavy medium-length {c} hair", { str: true }),
    H("hair flowing back", "{c} hair flowing back to the nape of the neck", { str: true }),
    H("man bun", "{c} hair tied up in a man bun", { str: true }),
    H("top knot, undercut", "{c} hair tied in a top knot with an undercut", { str: true }),
    H("low ponytail", "long {c} hair tied back in a low ponytail", { str: true }),
    H("half-up, shoulder-length", "shoulder-length {c} hair, half tied up", { str: true, crop: "long" }),
    H("shoulder-length straight", "straight shoulder-length {c} hair", { str: true, crop: "long" }),
    H("shoulder-length waves", "shoulder-length wavy {c} hair", { str: true, crop: "long" }),
    H("short afro", "a short {c} afro", { tex: true }),
    H("medium afro", "a medium-sized {c} afro", { tex: true }),
    H("tapered afro", "a {c} afro with tapered sides", { tex: true }),
    H("large afro", "a large rounded {c} afro", { tex: true, crop: "wide" }),
    H("high-top fade", "a {c} high-top fade", { tex: true }),
    H("flat-top", "{c} hair in a flat-top", { tex: true }),
    H("temple fade, edge-up", "a short {c} cut with a temple fade and a sharp edge-up", { tex: true }),
    H("buzz cut, shaved line", "a {c} buzz cut with a line shaved in", { tex: true }),
    H("360 waves", "{c} 360 waves with a low fade", { tex: true }),
    H("cornrows", "{c} hair in tight cornrows", { tex: true }),
    H("cornrows, faded sides", "{c} cornrows with faded sides", { tex: true }),
    H("zigzag cornrows", "{c} cornrows braided in a zigzag pattern", { tex: true }),
    H("short braids, fade", "short {c} braids with a fade", { tex: true }),
    H("box braids tied back", "{c} box braids tied back", { tex: true }),
    H("shoulder-length braids", "shoulder-length {c} braids", { tex: true, crop: "long" }),
    H("short twists", "short {c} twists", { tex: true }),
    H("sponge twists, fade", "{c} sponge twists on top with a fade", { tex: true }),
    H("finger coils", "{c} finger coils", { tex: true }),
    H("short dreadlocks", "short {c} dreadlocks", { tex: true }),
    H("freeform locs", "short freeform {c} locs", { tex: true }),
    H("locs tied up", "{c} dreadlocks tied up on top of the head", { tex: true }),
    H("long locs tied back", "long {c} dreadlocks tied back", { tex: true }),
    H("shoulder-length dreadlocks", "shoulder-length {c} dreadlocks", { tex: true, crop: "long" })
  ];
  // g: "m" = men only, "f" = women only, "any" = both. Women only appear via the Manager Generator.
  const MALE_ONLY = ["induction cut", "skin fade", "crew cut", "Caesar cut", "taper fade", "burst fade", "drop fade",
    "curly top, mid fade", "faux hawk", "short mohawk", "receding hairline", "thinning crown", "horseshoe balding",
    "shaved bald", "shaved with stubble", "Ivy League", "quiff", "textured quiff", "pompadour", "modern mullet",
    "Edgar cut", "comb-over fade", "slicked-back undercut", "wet-look slick back", "short spikes", "man bun",
    "top knot, undercut", "high-top fade", "flat-top", "temple fade, edge-up", "buzz cut, shaved line", "360 waves",
    "cornrows, faded sides", "zigzag cornrows", "short braids, fade", "sponge twists, fade"];
  for (const h of HAIR) h.g = MALE_ONLY.includes(h.v) ? "m" : "any";
  HAIR.push(...[
    H("pixie cut", "{c} hair in a short pixie cut"),
    H("long pixie", "{c} hair in a long, side-swept pixie cut"),
    H("sleek low bun", "{c} hair pulled back into a sleek low bun"),
    H("tight bun", "{c} hair pulled back in a tight bun"),
    H("high ponytail", "{c} hair pulled back in a high ponytail"),
    H("chin-length bob", "a chin-length {c} bob"),
    H("long bob", "a shoulder-grazing {c} long bob"),
    H("asymmetric bob", "an asymmetric {c} bob"),
    H("layered shoulder-length", "layered shoulder-length {c} hair", { crop: "long" }),
    H("curly shoulder-length bob", "a curly shoulder-length {c} bob", { crop: "long" }),
    H("braided crown", "{c} hair braided into a crown"),
    H("long straight", "long straight {c} hair falling past the shoulders", { str: true, crop: "long" }),
    H("long waves", "long wavy {c} hair past the shoulders", { str: true, crop: "long" }),
    H("French braid", "{c} hair in a single French braid", { str: true }),
    H("short natural curls", "short natural {c} curls", { tex: true }),
    H("tapered natural cut", "a short tapered natural {c} cut", { tex: true }),
    H("afro puff", "a {c} afro puff", { tex: true }),
    H("cornrow ponytail", "{c} cornrows gathered into a ponytail", { tex: true }),
    H("silk press", "shoulder-length silk-pressed {c} hair", { tex: true, crop: "long" }),
    H("locs in a bun", "{c} locs gathered into a bun", { tex: true }),
    H("long box braids", "long {c} box braids", { tex: true, crop: "long" }),
    H("knotless braids up", "{c} knotless braids tied up in a bun", { tex: true })
  ].map(h => Object.assign(h, { g: "f" })));
  const BALDING = ["receding hairline", "thinning crown", "horseshoe balding", "shaved bald", "shaved with stubble"];

  const FACIAL = [
    O("clean-shaven", "a clean-shaven face", 6),
    O("freshly shaved", "a freshly shaved face with a faint shadow", 2),
    O("five o'clock shadow", "a {c} five o'clock shadow", 4),
    O("light stubble", "light {c} stubble", 6),
    O("patchy stubble", "patchy {c} stubble", 2),
    O("heavy stubble", "heavy {c} stubble", 4, { minAge: 20 }),
    O("designer stubble", "neatly trimmed {c} designer stubble", 3, { minAge: 20 }),
    O("short boxed beard", "a short, neatly trimmed {c} beard", 3, { minAge: 20 }),
    O("medium boxed beard", "a medium-length boxed {c} beard", 2, { minAge: 22 }),
    O("full beard", "a full, thick {c} beard", 2, { minAge: 22 }),
    O("long full beard", "a long, full {c} beard", 1, { minAge: 24 }),
    O("bushy beard", "a bushy, untamed {c} beard", 1, { minAge: 24 }),
    O("thin patchy beard", "a thin, patchy {c} beard", 1),
    O("faded beard", "a {c} beard faded into the sideburns", 1, { minAge: 20 }),
    O("beard with shaved lines", "a short {c} beard with sharp shaved lines", 1, { minAge: 20 }),
    O("thin chinstrap", "a thin {c} chinstrap beard", 1),
    O("chinstrap and mustache", "a {c} chinstrap beard and mustache", 1),
    O("jawline beard", "a short {c} beard along the jawline only", 1),
    O("short beard, long sideburns", "a short {c} beard with long sideburns", 1, { minAge: 22 }),
    O("Garibaldi", "a wide, rounded {c} Garibaldi beard", 1, { minAge: 26 }),
    O("ducktail", "a {c} ducktail beard", 1, { minAge: 26 }),
    O("goatee", "a {c} goatee", 1),
    O("circle beard", "a {c} circle beard", 1),
    O("extended goatee", "an extended {c} goatee", 1),
    O("Van Dyke", "a {c} Van Dyke beard", 1, { minAge: 22 }),
    O("anchor beard", "a {c} anchor beard", 1, { minAge: 22 }),
    O("Balbo", "a {c} Balbo beard", 1, { minAge: 22 }),
    O("soul patch", "a small {c} soul patch", 1),
    O("chin tuft", "a small tuft of {c} hair on the chin", 1),
    O("pencil mustache", "a {c} pencil mustache", 1),
    O("thin mustache", "a thin {c} mustache", 1),
    O("thick mustache", "a thick {c} mustache", 1, { minAge: 22 }),
    O("chevron mustache", "a {c} chevron mustache", 1, { minAge: 24 }),
    O("horseshoe mustache", "a {c} horseshoe mustache", 1, { minAge: 26 }),
    O("mustache and stubble", "a {c} mustache over light stubble", 1),
    O("mustache and soul patch", "a {c} mustache and soul patch", 1),
    O("long sideburns", "long {c} sideburns and a shaved chin", 1),
    O("mutton chops", "{c} mutton chop sideburns", 1, { minAge: 26 }),
    O("stubble flecked grey", "{c} stubble flecked with grey", 1, { minAge: 32 }),
    O("beard with grey streaks", "a short {c} beard with grey streaks", 1, { minAge: 34 }),
    O("teenage fuzz", "faint, wispy facial hair", 2, { maxAge: 21 })
  ];

  const FACE = [
    ["oval", "an oval face"], ["oval, strong jaw", "an oval face with a strong jawline"], ["long oval", "a long oval face"],
    ["soft oval", "a softly rounded oval face"], ["oval, high forehead", "an oval face with a high forehead"],
    ["oval, receding chin", "an oval face with a slightly receding chin"], ["square", "a square face"],
    ["square-jawed", "a square-jawed face"], ["broad square", "a broad, square face"],
    ["square, heavy brow", "a square face with a heavy brow"], ["square, low forehead", "a square face with a low forehead"],
    ["rectangular", "a rectangular face"], ["rectangular, long chin", "a rectangular face with a long chin"],
    ["round", "a round face"], ["round, soft cheeks", "a round face with soft cheeks"],
    ["long and narrow", "a long, narrow face"], ["oblong", "an oblong face"],
    ["narrow, hollow cheeks", "a narrow face with hollow cheeks"], ["heart-shaped", "a heart-shaped face"],
    ["heart, narrow chin", "a heart-shaped face with a narrow chin"],
    ["inverted triangle", "an inverted-triangle face with a wide forehead"],
    ["triangular, wide jaw", "a triangular face with a wide jaw"], ["diamond", "a diamond-shaped face"],
    ["diamond, cheekbones", "a diamond-shaped face with prominent cheekbones"], ["angular", "an angular face"],
    ["angular, high cheekbones", "an angular face with high cheekbones"], ["lantern-jawed", "a long, lantern-jawed face"],
    ["chiselled", "a chiselled face with a sharp jawline"], ["broad", "a broad face"],
    ["broad, flat cheekbones", "a broad face with flat cheekbones"], ["wide-cheeked", "a wide-cheeked face"],
    ["compact, short chin", "a compact face with a short chin"], ["long, pointed chin", "a long face with a pointed chin"],
    ["long, jutting chin", "a long face with a strong, jutting chin"], ["wide, flat chin", "a wide face with a flat chin"],
    ["boyish round", "a boyish, rounded face", { maxAge: 28 }], ["baby-faced", "a baby face with soft features", { maxAge: 25 }],
    ["rugged", "a rugged, weathered face", { minAge: 28 }], ["slightly asymmetrical", "a slightly asymmetrical face"],
    ["full", "a full, fleshy face"]
  ].map(([v, p, x]) => O(v, p, 1, x || {}));

  const NOSE = ["straight narrow", "straight medium-width", "long straight", "short straight", "broad", "wide flat",
    "broad flat-bridged", "hooked", "aquiline", "prominent Roman", "Greek", "small button", "small upturned", "snub",
    "upturned", "bulbous-tipped", "round-tipped", "pointed", "thin pointed", "slightly crooked",
    "previously broken, slightly crooked", "flattened boxer's", "bumpy-bridged", "high-bridged", "low-bridged",
    "wide-nostrilled", "narrow-nostrilled", "fleshy", "large", "small", "long", "wide", "Nubian", "droopy-tipped",
    "sharp narrow-bridged", "slightly off-centre", "prominent-bridged", "short wide", "long thin", "hawk-like", "ski-slope"
  ].map(v => O(v, `${art(v)} ${v} nose`));

  const BROWS = ["thick straight", "thin", "bushy", "softly arched", "heavy low-set", "high-arched", "flat", "sharply angled",
    "S-curved", "nearly joined", "sparse", "patchy", "light fair", "dark thick", "neatly groomed", "ungroomed", "wide-set",
    "close-set", "short", "long", "tapered", "rounded", "low straight", "thick angular", "faint", "downturned", "upturned",
    "uneven", "wiry", "full", "bold", "neat thin", "slightly furrowed", "peaked", "bushy unkempt", "medium-thick natural",
    "soft straight", "slightly raised", "heavy", "fine"
  ].map(v => O(v, `${v} eyebrows`)).concat([O("heavy brow ridge", "heavy eyebrows over a strong brow ridge")]);

  const BUILD = [
    ["lean"], ["very lean"], ["gaunt"], ["angular"], ["chiselled"], ["sharp"], ["well-defined"], ["athletic"], ["rugged"],
    ["weathered", { minAge: 30 }], ["sun-weathered", { minAge: 30 }], ["soft"], ["boyish", { maxAge: 26 }],
    ["youthful", { maxAge: 26 }], ["fresh-faced", { maxAge: 26 }], ["baby-faced", { maxAge: 23 }], ["full-cheeked"],
    ["chubby-cheeked"], ["heavy-set"], ["broad"], ["fleshy"], ["hollow-cheeked"], ["high-cheekboned"], ["strong-boned"],
    ["fine-boned"], ["delicate"], ["coarse"], ["square-boned"], ["wide-boned"], ["compact"], ["symmetrical"],
    ["slightly asymmetrical"], ["tough"], ["mature", { minAge: 30 }], ["worn", { minAge: 33 }], ["sharp-jawed"], ["heavy"], ["bony"],
    ["jowly", { minAge: 48 }], ["deeply lined", { minAge: 52 }], ["distinguished", { minAge: 45 }]
  ].map(([v, x]) => O(v, `${v} features`, 1, x || {}));

  const EXPR = [
    ["neutral", "a neutral expression", 6], ["slight smile", "a slight closed-mouth smile", 5], ["serious", "a serious expression", 4],
    ["relaxed", "a relaxed expression", 2], ["confident half-smile", "a confident half-smile", 2], ["broad smile", "a broad smile showing teeth"],
    ["wide grin", "a wide grin"], ["smirk", "a smirk"], ["calm", "a calm expression"], ["focused", "a focused expression"],
    ["stern", "a stern expression"], ["intense stare", "an intense stare"], ["determined", "a determined expression"],
    ["friendly", "a friendly expression"], ["warm smile", "a warm smile"], ["shy smile", "a shy smile"], ["bored", "a bored expression"],
    ["tired", "a tired expression"], ["proud", "a proud expression"], ["cocky", "a cocky expression"], ["deadpan", "a deadpan expression"],
    ["pensive", "a pensive expression"], ["unimpressed", "an unimpressed look"], ["slightly amused", "a slightly amused look"],
    ["mischievous grin", "a mischievous grin"], ["gentle", "a gentle expression"], ["content", "a contented expression"],
    ["solemn", "a solemn expression"], ["steely gaze", "a steely gaze"], ["cheerful", "a cheerful expression"],
    ["toothy grin", "a toothy grin"], ["tight-lipped", "a tight-lipped expression"], ["hint of a smile", "the hint of a smile"],
    ["composed", "a composed expression"], ["alert", "an alert expression"], ["earnest", "an earnest expression"],
    ["stoic", "a stoic expression"], ["sceptical", "a sceptical look"], ["satisfied smile", "a satisfied smile"],
    ["slightly nervous", "a slightly nervous expression"]
  ].map(([v, p, w]) => O(v, p, w || 1));

  const EXTRA = [
    ["none", "", 35], ["freckles", "light freckles across the nose and cheeks"], ["eyebrow scar", "a small scar through one eyebrow"],
    ["cheek mole", "a small mole on one cheek"], ["protruding ears", "slightly protruding ears"], ["cleft chin", "a cleft chin"],
    ["acne scarring", "light acne scarring on the cheeks"], ["eyebrow slit", "a shaved slit in one eyebrow"],
    ["laugh lines", "faint laugh lines around the eyes", 1, 28], ["teeth gap", "a small gap between the front teeth"],
    ["chipped tooth", "a slightly chipped front tooth"], ["chin scar", "a small scar on the chin"],
    ["lip scar", "a small scar on the upper lip"], ["forehead scar", "a faint scar on the forehead"],
    ["cauliflower ear", "a slightly cauliflowered ear"], ["dark circles", "dark circles under the eyes"],
    ["crow's feet", "crow's feet at the corners of the eyes", 1, 32], ["forehead lines", "lines across the forehead", 1, 30],
    ["deep smile lines", "deep lines running from the nose to the mouth", 1, 35], ["dimples", "dimples in both cheeks"],
    ["single dimple", "a dimple in one cheek"], ["beauty mark", "a beauty mark near the lip"],
    ["temple birthmark", "a small birthmark on the temple"], ["rosy cheeks", "naturally rosy cheeks"],
    ["sunburnt nose", "a lightly sunburnt nose"], ["vitiligo", "small vitiligo patches near the eyes"],
    ["neck tattoo", "a small tattoo on the side of the neck just above the collar"], ["heavy-lidded eyes", "heavy-lidded eyes"],
    ["deep-set eyes", "deep-set eyes"], ["wide-set eyes", "wide-set eyes"], ["close-set eyes", "close-set eyes"],
    ["hooded eyes", "hooded eyes"], ["Adam's apple", "a prominent Adam's apple"], ["thick neck", "a thick, muscular neck"],
    ["large ears", "large ears"], ["small ears", "small, close-set ears"], ["slight overbite", "a slight overbite"],
    ["prominent chin", "a prominent chin"], ["weak chin", "a weak chin"], ["pockmarks", "faint pockmarks on the cheeks"],
    ["under-eye bags", "slight bags under the eyes", 1, 35], ["grey at temples", "a few grey hairs at the temples", 1, 33],
    ["deep forehead wrinkles", "deep wrinkles across the forehead", 1, 45], ["deep crow's feet", "deep crow's feet around the eyes", 1, 45],
    ["sagging jowls", "slightly sagging jowls", 1, 52], ["age spots", "a few faint age spots on the temples", 1, 55],
    ["loose neck skin", "loose skin under the chin", 1, 58]
  ].map(([v, p, w, minAge]) => O(v, p, w || 1, minAge ? { minAge } : {}));
  EXTRA.find(o => o.v === "Adam's apple").g = "m";

  // Suit jacket. Plain colors are written "a/an {color} suit"; the rest carry their own phrase.
  const SUIT = [
    ["navy", 6], ["midnight navy", 3], ["charcoal", 5], ["dark grey", 4], ["mid grey", 3], ["light grey", 2], ["black", 4],
    ["royal blue"], ["cobalt blue"], ["petrol blue"], ["slate blue"], ["powder blue"], ["dark green"], ["bottle green"],
    ["olive"], ["sage green"], ["burgundy"], ["maroon"], ["plum"], ["brown"], ["chocolate brown"], ["tan"], ["camel"],
    ["beige"], ["sand"], ["cream"], ["white"]
  ].map(([v, w]) => O(v, `${art(v)} ${v} suit`, w || 1)).concat([
    O("navy pinstripe", "a navy pinstripe suit", 2),
    O("charcoal pinstripe", "a charcoal pinstripe suit", 2),
    O("grey chalk-stripe", "a grey chalk-stripe suit"),
    O("Prince of Wales check", "a grey Prince of Wales check suit"),
    O("blue glen check", "a blue glen check suit"),
    O("grey houndstooth", "a grey houndstooth suit"),
    O("navy windowpane check", "a navy windowpane check suit"),
    O("grey herringbone", "a grey herringbone suit"),
    O("brown tweed", "a brown tweed suit"),
    O("grey tweed", "a grey tweed suit"),
    O("charcoal three-piece", "a charcoal three-piece suit with a waistcoat", 2),
    O("navy three-piece", "a navy three-piece suit with a waistcoat", 2),
    O("grey three-piece", "a grey three-piece suit with a waistcoat"),
    O("navy double-breasted", "a navy double-breasted suit"),
    O("black velvet jacket", "a black velvet suit jacket"),
    O("midnight blue velvet jacket", "a midnight blue velvet suit jacket"),
    O("black tuxedo", "a black tuxedo with satin lapels"),
    O("white dinner jacket", "a white dinner jacket")
  ]);

  // What shows at the collar under the jacket.
  const TIE = (shirt, tie, w = 1) => O(`${shirt} shirt, ${tie} tie`, `a crisp ${shirt} shirt and ${art(tie)} ${tie} tie`, w);
  const NECK = [
    TIE("white", "navy", 6), TIE("white", "black", 4), TIE("white", "burgundy", 3), TIE("white", "red", 2), TIE("white", "silver", 2),
    TIE("white", "dark green"), TIE("white", "royal blue"), TIE("white", "gold"), TIE("white", "orange"), TIE("white", "teal"),
    TIE("white", "purple"), TIE("white", "striped navy and white"), TIE("white", "navy polka-dot"), TIE("white", "paisley"),
    TIE("white", "knitted navy"), TIE("white", "brown knitted"), TIE("white", "skinny black"), TIE("white", "grey"),
    TIE("light blue", "navy", 4), TIE("light blue", "burgundy", 2), TIE("light blue", "yellow"), TIE("light blue", "grey"),
    TIE("light blue", "striped"), TIE("pale pink", "navy"), TIE("pale pink", "grey"), TIE("lavender", "purple"),
    TIE("black", "black"), TIE("black", "silver"), TIE("grey", "black"),
    O("white shirt, black bow tie", "a crisp white shirt and a black bow tie"),
    O("light blue shirt, navy bow tie", "a light blue shirt and a navy bow tie"),
    O("white shirt, open collar", "an open-collared white shirt with no tie", 3),
    O("light blue shirt, open collar", "an open-collared light blue shirt with no tie", 2),
    O("black shirt, open collar", "an open-collared black shirt with no tie"),
    O("white shirt, buttoned up, no tie", "a white shirt buttoned to the top with no tie"),
    O("white grandad collar", "a white grandad-collar shirt"),
    O("black turtleneck", "a fine black turtleneck"),
    O("grey turtleneck", "a fine grey turtleneck"),
    O("navy turtleneck", "a fine navy turtleneck"),
    O("cream turtleneck", "a fine cream turtleneck"),
    O("white T-shirt", "a plain white crew-neck T-shirt"),
    O("black T-shirt", "a plain black crew-neck T-shirt"),
    O("white blouse", "a crisp white blouse", 1, { g: "f" }),
    O("cream silk blouse", "a cream silk blouse", 1, { g: "f" }),
    O("black blouse", "a black blouse", 1, { g: "f" })
  ];

  // ---------- slots ----------
  const P = t => PR[NAT_BY[t.eth].prof];
  const SLOTS = [
    { k: "eth", label: "Nationality", opts: NAT },
    { k: "age", label: "Age", opts: AGES },
    { k: "skin", label: "Skin", opts: SKIN, ok: (o, p) => p.skin.includes(o.tier) },
    { k: "eyes", label: "Eyes", opts: EYES, ok: (o, p) => p.eyes.includes(o.fam) },
    { k: "hairc", label: "Hair color", opts: HAIRC, ok: (o, p) => o.fam === "grey" || o.fam === "dyed" || p.hair.includes(o.fam),
      wt: (o, t) => o.fam === "grey" ? (+t.age >= 58 ? 8 : +t.age >= 50 ? 5 : +t.age >= 42 ? 2.5 : 1) : o.w },
    { k: "hair", label: "Hair", opts: HAIR, ok: (o, p) => !(p.tex === "no" && o.tex) && !(p.tex === "yes" && o.str),
      wt: (o, t) => BALDING.includes(o.v) ? (+t.age >= 55 ? 4 : +t.age >= 45 ? 2.5 : +t.age >= 38 ? 1.5 : 1) : o.w },
    { k: "facial", label: "Facial hair", opts: FACIAL },
    { k: "face", label: "Face shape", opts: FACE },
    { k: "nose", label: "Nose", opts: NOSE },
    { k: "brows", label: "Eyebrows", opts: BROWS },
    { k: "build", label: "Facial build", opts: BUILD },
    { k: "expr", label: "Expression", opts: EXPR },
    { k: "extra", label: "Detail", opts: EXTRA },
    { k: "suit", label: "Suit", opts: SUIT },
    { k: "neck", label: "Shirt & tie", opts: NECK }
  ];
  const NAT_BY = Object.fromEntries(NAT.map(o => [o.v, o]));
  const BY = Object.fromEntries(SLOTS.map(s => [s.k, Object.fromEntries(s.opts.map(o => [o.v, o]))]));

  function poolOf(s, t) {
    const age = +t.age;
    const g = t.gender === "female" ? "f" : "m";
    return s.opts.filter(o =>
      (o.minAge == null || age >= o.minAge) &&
      (o.maxAge == null || age <= o.maxAge) &&
      (o.g == null || o.g === "any" || o.g === g) &&
      (!s.ok || s.ok(o, P(t))));
  }
  // Weighted pick. A slot may define wt(option, traits) to change weights by age or gender.
  function pickW(opts, t, s) {
    const ws = opts.map(o => (s && s.wt ? s.wt(o, t) : o.w));
    const total = ws.reduce((a, b) => a + b, 0);
    if (!(total > 0)) return opts[Math.floor(Math.random() * opts.length)].v;
    let r = Math.random() * total;
    for (let i = 0; i < opts.length; i++) { r -= ws[i]; if (r < 0) return opts[i].v; }
    return opts[opts.length - 1].v;
  }

  // ---------- prompt ----------
  const NEG = ["hat", "cap", "headband", "sunglasses", "glasses", "earrings", "jewelry", "text", "watermark", "logo", "hands",
    "tilted head", "three-quarter view", "profile view", "airbrushed skin", "smooth plastic skin", "beauty filter",
    "blur", "bokeh", "green tint", "color cast", "overexposed", "cartoon", "painting", "CGI", "extra people", "football shirt", "jersey", "sportswear"];

  // Diaspora labels that already name the nationality ("Afro-French" for a French national).
  const SELF_LABEL = {
    "Black British": ["English", "Scottish", "Welsh", "Northern Irish"], "Afro-French": ["French"],
    "Black Dutch": ["Dutch"], "African American": ["American"], "Afro-Brazilian": ["Brazilian"]
  };
  // Who the photo is of. t.natl / t.role / t.gender are optional (set by the Manager Generator).
  function subjectOf(t) {
    const role = t.role || "professional footballer";
    const sex = t.gender === "female" ? "female" : "male";
    const natl = t.natl, eth = t.eth;
    if (!natl || natl === eth) return `${eth} ${sex} ${role}`;
    if (eth === "mixed-race") return `mixed-race ${natl} ${sex} ${role}`;
    if (SELF_LABEL[eth] && SELF_LABEL[eth].includes(natl)) return `${eth} ${sex} ${role}`;
    return `${natl} ${sex} ${role} of ${eth} descent`;
  }

  // opts: { format: "plain" | "mj" | "sd", bg: background color words }
  function build(t, opts = {}) {
    const format = opts.format || "plain", bg = opts.bg || "light grey";
    const L = k => BY[k][t[k]];
    const female = t.gender === "female";
    const He = female ? "She" : "He";
    const h = L("hair"), hc = L("hairc"), ex = L("extra");
    const crop = h.crop || "standard";
    const beardC = hc.fam === "dyed" ? "natural-coloured" : t.hairc;
    const hairP = h.p.replace("{c}", t.hairc);
    const facialP = L("facial").p.replace("{c}", beardC);
    const exP = ex.v === "none" ? "" : `, plus ${ex.p}`;
    let s = `Ultra-realistic close-up headshot photograph of ${/^(18|8\d)$/.test(t.age) ? "an" : "a"} ${t.age}-year-old ${subjectOf(t)}. `;
    s += `${He} has ${L("face").p}, ${L("build").p}, ${L("skin").p}, ${L("nose").p}, ${L("brows").p} and ${L("eyes").p}. `;
    s += female ? `${He} has ${hairP}${exP}. ` : `${He} has ${hairP} and ${facialP}${exP}. `;
    s += `Wearing ${L("expr").p}. `;
    s += "Head perfectly straight-on facing the camera, eyes level and horizontal, looking directly into the lens. ";
    const outfit = `${L("suit").p} over ${L("neck").p}`;
    s += `${He} is dressed in ${outfit}. `;
    const nv = t.neck;
    const top = /turtleneck|T-shirt/.test(nv) ? "the neckline"
      : / tie$/.test(nv) && !/no tie$/.test(nv) ? "the shirt collar, the tie knot" : "the shirt collar";
    if (crop === "long") s += `Square crop: top of the hair near the top edge, face centered with equal space on both sides, frame ends at shoulder height so the hair is not cut off, showing ${top} and the top of the suit lapels. `;
    else if (crop === "wide") s += `Square crop with the whole hairstyle inside the frame: equal empty space above the hair and below the chin, face centered horizontally, showing just ${top} and the top of the suit lapels. `;
    else s += `Tight square crop: top of the hair almost touching the top edge, face centered with equal space between each ear and the side of the frame, frame ends just below the chin showing only ${top} and the edge of the suit lapels. `;
    s += `Plain flat solid ${bg} background, soft even frontal studio lighting, no color cast, sharp focus, 85mm lens, f/8, high resolution, 1:1 square image.`;

    let prompt = s, negative = NEG.join(", ");
    if (format === "plain") prompt = s + ` Do not include: ${negative}.`;
    else if (format === "mj") prompt = s + ` --ar 1:1 --style raw --no ${negative}`;
    return { prompt, negative, crop };
  }

  // ---------- rolling ----------
  // Rolls every slot not in `locked` (or missing). Keeps t.gender / t.role / t.natl as they are.
  function roll(t, locked = new Set()) {
    for (const s of SLOTS) {
      if (!locked.has(s.k) || t[s.k] == null) t[s.k] = pickW(poolOf(s, t), t, s);
    }
    return t;
  }
  // After `key` changes, reroll later unlocked slots whose value no longer fits.
  function repair(t, locked, key) {
    const start = key ? SLOTS.findIndex(s => s.k === key) + 1 : 0;
    for (const s of SLOTS.slice(start)) {
      if (locked.has(s.k)) continue;
      const pool = poolOf(s, t);
      if (!pool.some(o => o.v === t[s.k])) t[s.k] = pickW(pool, t, s);
    }
    return t;
  }
  function rollSlot(t, key) {
    const s = SLOTS.find(x => x.k === key);
    t[key] = pickW(poolOf(s, t), t, s);
    return t;
  }
  const isValid = (t, key) => {
    const s = SLOTS.find(x => x.k === key);
    return poolOf(s, t).some(o => o.v === t[key]);
  };

  FPR.face = { SLOTS, BY, NAT, NAT_BY, PR, roll, repair, rollSlot, isValid, poolOf, build, subjectOf, FACE_MAX_AGE: 50 };
})();

