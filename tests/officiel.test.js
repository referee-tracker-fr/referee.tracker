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
