/* Expédition (b244) : quelles commandes sont prêtes à emballer, sans navigateur. Commandes inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-expedition.js"), "utf8"));
const LA = { tout: [{ m: 1 }, { m: 1 }], retire: [{ m: 1 }, { x: 1 }], vide: [{ x: 1 }], reste: [{ m: 1 }, { r: 1 }], partie: [{ m: 1 }] };
const A = { esc: String, SECTIONS: {}, rendus: {}, bq: { ENCOURS: ["payee", "fournisseur", "marquage"], lignesAt: (c) => LA[c.session] } };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const C = ["tout", "retire", "vide", "reste"].map((s) => ({ session: s, statut: "marquage" })).concat([{ session: "partie", statut: "expediee" }]);
assert.deepStrictEqual(A.expedition.pretes(C).map((c) => c.session), ["tout", "retire"], "toutes les pièces floquées ou retirées, au moins une à envoyer, commande en cours");
console.log("expedition : OK (commandes prêtes à emballer)");
