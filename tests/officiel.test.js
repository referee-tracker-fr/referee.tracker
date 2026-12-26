// Type d'officiel (b226) : arbitre, OTM ou les deux, d'après les matchs « OTM » comptés par le serveur (arbitres.liste → matchs_otm).
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global; window.RT_ADMIN_PAGES = [];
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-applis.js"), "utf8"));
const A = { $: () => null, esc: String, badge: String, regle: () => ({}), bq: {}, rendus: {}, cache: {}, aFaire: { ajouter() {} }, SECTIONS: {}, ONGLETS: {} }; window.RT_ADMIN_PAGES[0](A);
const f = A.officielDe;
assert.strictEqual(f({ matchs: 10 }), null, "ancien serveur : on ne devine pas");
assert.strictEqual(f({ matchs: 10, matchs_otm: 0 }), "arbitre");
assert.strictEqual(f({ matchs: 10, matchs_otm: 3 }), "les-deux");
assert.strictEqual(f({ matchs: 4, matchs_otm: 4 }), "otm");
assert.strictEqual(f({ matchs: 0, matchs_otm: 0 }), "arbitre", "aucun match : arbitre (comme l'app)");
console.log("officiel : OK (arbitre, OTM, les deux)");

// b282 — pages OTM Tracker : qui est officiel de table, et l'activité (actifs sur 7 et 30 jours, dormants)
{ const j = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const L = [{ id: 1, matchs: 4, matchs_otm: 4, derniere_connexion: j(2) }, { id: 2, matchs: 10, matchs_otm: 3, derniere_connexion: j(20) }, { id: 3, matchs: 10, matchs_otm: 0, derniere_connexion: j(1) },
    { id: 4, matchs: 0, matchs_otm: 0, profil: { officiel: "otm" } }, { id: 5, matchs: 6, matchs_otm: 6, derniere_connexion: j(45) }];
  const O = L.filter(A.otm.estOtm); assert.deepStrictEqual(O.map((a) => a.id), [1, 2, 4, 5], "OTM par les matchs ou par le rôle déclaré ; l'arbitre seul n'en est pas");
  const S = A.otm.otmActivite(O); assert.deepStrictEqual([S.n, S.a7, S.a30, S.matchs], [4, 1, 2, 13]);
  assert.deepStrictEqual(S.dormants.map((a) => a.id), [4, 5], "jamais vu d'abord, puis le plus ancien"); }
console.log("officiel : OK (pages OTM Tracker)");
