// Compte unique (b215, D10) : accès arbitre / OTM / REF CLIPS affichés d'après la ligne d'abonnement (même règle que rt_acces, b173).
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global; window.RT_ADMIN_PAGES = [];
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-compte.js"), "utf8"));
const A = { esc: String, badge: String, bq: {}, PACKS: { essentiel: "Essentiel", pro: "Pro", elite: "Élite", clips: "REF CLIPS seul" } }; window.RT_ADMIN_PAGES[0](A);
const x = A.compte.acces, demain = new Date(Date.now() + 864e5).toISOString(), hier = new Date(Date.now() - 864e5).toISOString(), v = (r) => [r.arbitre, r.otm, r.clips].join();
assert.strictEqual(v(x(null, false)), "true,true,true", "vente fermée : tout");
assert.strictEqual(v(x({ pack: "elite", etat: "essai", essai_fin: demain }, true)), "true,true,true", "essai = pack haut");
assert.strictEqual(v(x({ pack: "pro", formule: "pro" }, true)), "true,true,false", "Pro sans option");
assert.strictEqual(v(x({ pack: "pro", formule: "pro", option_clips: true, payee_jusqu_au: demain }, true)), "true,true,true", "Pro + option payée");
assert.strictEqual(v(x({ pack: "pro", formule: "pro", option_clips: true, payee_jusqu_au: hier }, true)), "true,true,false", "option échue");
assert.strictEqual(v(x({ pack: "lecture_seule", formule: "clips", payee_jusqu_au: demain }, true)), "false,false,true", "REF CLIPS seul");
assert.strictEqual(v(x({ pack: "decouverte", etat: "essai", essai_fin: hier }, true)), "true,true,false", "b239 : Découverte ouvre l'app, pas REF CLIPS");
assert.strictEqual(v(x({ pack: "lecture_seule" }, true)), "false,false,false", "rien de payé");
console.log("compte : OK (accès arbitre, OTM et REF CLIPS)");
