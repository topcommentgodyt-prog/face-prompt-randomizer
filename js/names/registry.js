/*
  Country registry for the Manager Generator.

  To add a country, call FPR.addCountries([{ ... }]) from any file loaded after this one:
    code    3-letter code, unique (used for links between countries)
    name    country name shown in menus ("Ivory Coast")
    adj     nationality adjective used in prompts ("Ivorian")
    region  one of FPR.REGIONS
    m, f    male / female first names, comma-separated
    s       surnames, comma-separated (store the male form; conventions derive female forms)
    c       cities and towns, comma-separated
    her     appearance heritage mix as "Face label:weight,...". Labels must exist in the
            face randomizer's Nationality list. Example: "French:72,Afro-French:10,Algerian:6"
    conv    naming convention (see manager-engine.js): western, hispanic, portuguese, brazil,
            polish, czech, slavic, baltic-lt, baltic-lv, greek, icelandic, family-first,
            vietnamese, arabic, patronymic, indonesian. Default: western
    h       average height offset in cm versus the global default (optional)
    dual    country codes often held as a second nationality, comma-separated (optional)
*/
(function () {
  "use strict";
  const FPR = (window.FPR = window.FPR || {});
  FPR.REGIONS = ["Western Europe", "Scandinavia", "Eastern Europe", "Balkans", "North America", "Central America",
    "Caribbean", "South America", "Africa", "Middle East", "Central Asia", "East Asia", "Southeast Asia", "South Asia", "Oceania"];
  FPR.countries = [];
  FPR.countryBy = {};
  const list = s => (s ? [...new Set(s.split(",").map(x => x.trim()).filter(Boolean))] : []);
  FPR.addCountries = function (arr) {
    for (const c of arr) {
      const country = {
        code: c.code, name: c.name, adj: c.adj, region: c.region,
        m: list(c.m), f: list(c.f), s: list(c.s), c: list(c.c),
        her: list(c.her).map(p => { const i = p.lastIndexOf(":"); return [p.slice(0, i), +p.slice(i + 1)]; }),
        conv: c.conv || "western", h: c.h || 0, dual: list(c.dual)
      };
      if (FPR.countryBy[country.code]) throw new Error("Duplicate country code " + country.code);
      FPR.countries.push(country);
      FPR.countryBy[country.code] = country;
    }
  };
})();
