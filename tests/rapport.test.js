/* Rapport et OTM Tracker (admin-applis.js) : périodes, pourquoi, fil rouge, trois actions, constats de la table. Données inventées. node tests/rapport.test.js */
"use strict";
const assert = require("node:assert"); global.window = {}; require("../admin-applis.js");
const A = { rendus: {}, cache: {}, SECTIONS: {}, bq: {}, badge: String, esc: String, regle: () => ({}), libO: (x) => x, aFaire: { ajouter() {} } }; window.RT_ADMIN_PAGES[0](A); const R = A.rapport;

assert.deepEqual(R.bornes(1, "2027-01-01"), [["2026-12-31", "2026-12-31"], ["2026-12-30", "2026-12-30"]], "le jour = hier, un jour entier");
assert.deepEqual(R.bornes(7, "2026-12-30"), [["2026-12-24", "2026-12-30"], ["2026-12-17", "2026-12-23"]]); assert.deepEqual(R.bornes(30, "2026-12-30"), [["2026-12-01", "2026-12-30"], ["2026-11-01", "2026-11-30"]]);
assert.equal(R.debutSaison("2026-08-01"), "2026-08-01"); assert.equal(R.debutSaison("2027-07-31"), "2026-08-01");

// Pourquoi : l'effet le plus fort dans le sens de l'écart, et rien quand les données ne le disent pas.
const ca = (o) => R.pourquoi("Chiffre d'affaires", o);
assert.match(ca({ ventes: [6, 3], brut: [120, 60], net: [120, 60] }), /3 ventes de plus/); assert.match(ca({ ventes: [2, 3], brut: [40, 60], net: [40, 60] }), /1 vente de moins/);
assert.match(ca({ ventes: [3, 3], brut: [120, 60], net: [120, 60] }), /montant moyen, de 20,00.€ à 40,00.€/); assert.match(ca({ ventes: [3, 3], brut: [60, 60], net: [10, 60] }), /remboursements/);
assert.equal(ca({ ventes: [3, 0], brut: [60, 0], net: [60, 0] }), null, "pas de vente avant : rien à comparer"); assert.equal(ca({ ventes: null, brut: null, net: null }), null);
assert.match(R.pourquoi("Temps passé dans l'app", { passages: [10, 5], minutes: [100, 50] }), /plus souvent/); assert.match(R.pourquoi("Temps passé dans l'app", { passages: [5, 5], minutes: [100, 50] }), /de 10 à 20 minutes/); assert.equal(R.pourquoi("Tickets reçus", {}), null);

const F = R.filRouge([["Comptes", 30, 60, false], ["Matchs", 50, 100, true], ["Commandes", 4, 100, true], ["CA", null, 500, true], ["Pas fixé", 3, 0, false], ["Atteint", 12, 10, true]], 0.4);
assert.deepEqual(F.map((x) => [x.l, x.pc, x.bien]), [["Comptes", 50, true], ["Matchs", 50, true], ["Commandes", 4, false], ["CA", null, false], ["Atteint", 120, true]], "un objectif à 0 n'existe pas"); assert.equal(F[3].dit, "pas encore mesuré"); assert.match(F[2].dit, /en retard : 40 % de la saison/);

const X = R.rapport([{ l: "Commandes", v: [2, 1], page: "boutique" }, { l: "Tickets reçus", v: [20, 10], bas: true }, { l: "Matchs importés", v: [30, 60] }, { l: "Venus dans l'app", v: [9, null] }, { l: "Nouveaux comptes", v: null }, { l: "Stable", v: [4, 4] }], {}, [{ s: 3, t: "c", l: "#tech" }, { s: 1, t: "a", l: "#moteurs" }, { s: 2, t: "b" }, { s: 4, t: "d" }], F);
assert.deepEqual(X.monte.map((x) => [x.l, x.bon]), [["Tickets reçus", false], ["Commandes", true]], "les petits nombres passent après"); assert.match(X.monte[1].pourquoi, /petit nombre/); assert.deepEqual(X.baisse.map((x) => x.l), ["Matchs importés"]);
assert.deepEqual(X.actions.map((x) => x.t + x.page), ["amoteurs", "b", "ctech"]); assert.deepEqual(X.cinq.map((x) => x.l), ["Nouveaux comptes", "Venus dans l'app", "Matchs importés", "Commandes"]);

const O = A.otm.otmConstats, Q = O({ n: 5, saison: { matchs: 21, roles: [{ l: "Chrono", v: 16 }, { l: "Marqueur", v: 5 }], categories: [{ l: "Séniors", v: 18 }], sans_indemnite: 21 }, profil: { n: 5, role: 5, niveau: 1 }, ecrans: [], regularite: [{ l: "Jamais ce mois", v: 1 }] });
assert.match(Q.bien[0].d, /76 %.*Marqueur, 5/); assert.deepEqual(Q.mal.map((x) => x.t), ["4 profils sans niveau de table", "21 matchs sans montant", "1 officiel pas venu ce mois-ci"]);
assert.deepEqual(O(null), { bien: [], mal: [] }); assert.equal(O({ saison: { matchs: 4, roles: [{ l: "Chrono", v: 4 }] } }).bien.length, 0, "quatre matchs : on ne conclut rien");
console.log("rapport : tout est bon");
