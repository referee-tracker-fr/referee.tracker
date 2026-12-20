/* Ventes > Clients (b245) : regroupement des commandes par client, sans navigateur. Commandes inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-clients.js"), "utf8"));
const A = { esc: String, SECTIONS: {}, rendus: {}, bq: { ENCOURS: ["payee", "marquage"] } }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const L = A.clientsBoutique([
  { email: "ALEX@example.com", nom: "Alex", total: 4500, statut: "livree", cree_le: "2027-01-02" },
  { email: "alex@example.com ", nom: "Alex M.", total: 2200, rembourse: 1000, statut: "remboursee_partiel", cree_le: "2027-02-01" },
  { email: "alex@example.com", nom: "Alex", total: 3000, rembourse: 3000, statut: "remboursee", cree_le: "2026-12-01" },
  { email: "sam@example.com", nom: "Sam", total: 900, statut: "payee", cree_le: "2027-03-01" }, { email: "", total: 100 }]);
assert.strictEqual(L.length, 2, "un client par mail, casse et espaces ignorés ; commande sans mail ignorée");
assert.deepStrictEqual([L[0].nom, L[0].n, L[0].net, L[0].derniere], ["Alex M.", 2, 5700, "2027-02-01"], "commande remboursée non comptée, remboursements déduits, nom de la dernière commande");
assert.strictEqual(L[1].encours, 1);
console.log("clients : OK (regroupement par client)");
