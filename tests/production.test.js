/* Production (b243) : quelles pièces entrent dans la file de flocage, sans navigateur. Commandes inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-production.js"), "utf8"));
const LA = { c1: [{ r: 1 }, { r: 1, m: 1 }, { r: 1, x: 1 }, {}], c2: [{ r: 1 }] };
const A = { esc: String, SECTIONS: {}, rendus: {}, bq: { ENCOURS: ["payee", "fournisseur", "marquage"], lignesAt: (c) => LA[c.session] } };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const C = [{ session: "c1", statut: "marquage", lignes: [{}, {}, {}, {}] }, { session: "c2", statut: "expediee", lignes: [{}] }];
assert.deepStrictEqual(A.production.aFloquer(C).map((p) => p.c.session + "-" + p.piece), ["c1-1"], "reçue, ni floquée ni retirée, commande en cours ; n° de pièce = ligne + 1");
console.log("production : OK (file de flocage)");
