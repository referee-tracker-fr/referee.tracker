/* Synthèse du jour (admin-assistant.js) : trois points au plus, rien d'hier, rien que des nombres envoyés à l'IA. node tests/synthese.test.js */
"use strict";
const assert = require("node:assert"), fs = require("fs"), s = fs.readFileSync(__dirname + "/../admin-assistant.js", "utf8");
const i = s.indexOf("  // ---------- Synthèse du jour (30/12)"), j = s.indexOf("  // ---------- Pseudonymes"); assert.ok(i > 0 && j > i); const A = {}; new Function("A", s.slice(i, j))(A); const S = A.synthese;
const pt = (titre, chiffre, page) => ({ titre, chiffre, page });

assert.equal(S.norm({ points: [1, 2, 3, 4].map((n) => pt("p" + n, n, "ca")) }).points.length, 3); assert.deepEqual(S.norm({ a_faire: [{ titre: "x", pourquoi: "2 h", page: "moteurs" }] }).points[0], { titre: "x", chiffre: "2 h", cause: "", action: "", page: "moteurs" }, "une synthèse d'avant se lit encore");
[null, "texte", { points: "x", meteo: "Calme" }, { points: ["phrase"] }].forEach((o) => assert.deepEqual(S.norm(o).points, [])); assert.deepEqual(S.norm({ points: [pt("a", "1", "ca")] }).a_faire, [{ titre: "a", pourquoi: "1", page: "ca" }], "l'accueil lit a_faire");

const hier = { points: [pt("Un moteur est muet", "1 sur 5, 6 h", "moteurs"), pt("Tickets", "2 ouverts", "tickets")] };
const N = S.sansRepeter({ points: [pt("Toujours le moteur", "1 moteur sur 5 depuis 6 h", "moteurs"), pt("Tickets", "4 ouverts", "tickets")] }, hier); assert.deepEqual(N.points.map((x) => x.chiffre), ["4 ouverts"], "mêmes chiffres = déjà dit ; chiffre changé = nouveau"); assert.equal(N.deja, 1); assert.equal(S.sansRepeter({ points: [pt("a", "1", "ca")] }, null).deja, 0);

const F = JSON.stringify(S.faits({ ck: { file: { tickets_ouverts: 2, dernier: "Lou" }, series: [{ jour: "2026-12-30", erreurs: 1, message: "lou@example.com" }], moteurs: [{ prenom: "Lou" }] }, ap: { kpi: { comptes: 5 } }, bq: { commandes: [{ cree_le: new Date().toISOString(), nom: "Lou" }], sav: [] }, chiffres: { comptes: 5 }, veille: { jour: "2026-12-29", chiffres: {}, synthese: { points: [pt("Lou ne vient plus", "Lou, 12 j", "suivi")] } }, quand: "2026-12-30" }));
assert.ok(!/lou/i.test(F), "aucun texte de la base ne part : " + F); assert.match(F, /"deja_dit_hier":\[\{"page":"suivi","chiffres":"12"\}\]/); assert.match(F, /"commandes_7j":1/);
console.log("synthese : tout est bon");
