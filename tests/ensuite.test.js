/* Pilotage (b240) : parcours des commandes et délai promis (21 jours, alerte à J-5), sans navigateur. Commandes inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-ensuite.js"), "utf8"));
const A = { esc: String, bq: {} }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const J = 864e5, now = Date.parse("2027-01-20T12:00:00Z"), il = (j) => new Date(now - j * J).toISOString();
const C = [{ statut: "payee", cree_le: il(2) }, { statut: "payee", cree_le: il(16) }, { statut: "fournisseur", cree_le: il(22) },
  { statut: "marquage", cree_le: il(15.9) }, { statut: "expediee", cree_le: il(30) }, { statut: "remboursee", cree_le: il(40) }];
assert.deepStrictEqual(A.pilotage.enRetard(C, now).map((c) => c.statut), ["payee", "fournisseur"], "J-5 atteint ou dépassé, commandes parties ignorées");
const P = Object.fromEntries(A.pilotage.parcours(C, now).map((e) => [e.k, e.n]));
assert.deepStrictEqual(P, { payee: 2, fournisseur: 1, marquage: 1, expediee: 1, livree: 0, retard: 2 });
console.log("ensuite : OK (parcours des commandes, délai promis)");
