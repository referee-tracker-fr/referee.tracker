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
// lot 2 (26/12) : première commande, panier moyen, délai entre achats, retours, abonné
const L2 = A.clientsBoutique([
  { email: "a@example.com", total: 4000, statut: "livree", cree_le: "2027-01-01T10:00:00Z", user_id: "u1", mails: { avis: "x" } },
  { email: "a@example.com", total: 2000, statut: "livree", cree_le: "2027-01-21T10:00:00Z", retractations: [{ le: "2027-01-25" }] },
  { email: "b@example.com", total: 900, statut: "livree", cree_le: "2027-02-01T10:00:00Z" }],
  [{ email: "A@example.com", motif: "echange" }, { email: "a@example.com", motif: "question" }], new Set(["u1"]));
const a = L2.find((x) => x.email === "a@example.com"), b = L2.find((x) => x.email === "b@example.com");
assert.deepStrictEqual([a.premiere, a.moyen, a.entre, a.retours, a.abonne, a.avis], ["2027-01-01T10:00:00Z", 3000, 20, 2, true, true]);
assert.deepStrictEqual([b.entre, b.retours, b.abonne], [null, 0, false], "une seule commande : délai pas encore mesuré");
// b307 — le colis d'échange (cs_ech_…) n'est pas un achat de plus.
assert.deepStrictEqual(A.clientsBoutique([{ email: "c@example.com", total: 4000, statut: "livree", cree_le: "2027-01-01", session: "cs_1" }, { email: "c@example.com", total: 0, statut: "livree", cree_le: "2027-01-20", session: "cs_ech_1" }]).map((x) => [x.n, x.net]), [[1, 4000]]);
console.log("clients : OK (regroupement par client, analyses du lot 2)");
