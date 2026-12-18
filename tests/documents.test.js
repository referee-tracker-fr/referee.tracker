// Registre des documents (b217) : numéros suivis CMD / AV / ACH / DEP / SAV / TK, sans navigateur. Données inventées.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global; window.RT_ADMIN_PAGES = [];
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-documents.js"), "utf8"));
const cmd = (s, le, extra) => Object.assign({ session: s, cree_le: le, nom: "Client " + s, total: 1000, statut: "livree", lignes: [] }, extra);
const B = { commandes: [cmd("b", "2027-02-01T10:00:00Z", { remboursements: [{ le: "2027-02-10", montant: 300 }, { le: "2027-01-20", montant: 200 }] }), cmd("a", "2027-01-05T10:00:00Z", { remboursements: [{ le: "2027-01-15", montant: 1000 }] }), cmd("c", "2027-02-01T10:00:00Z")],
  achats: [{ id: 7, cree_le: "2027-01-03", fournisseur: "F", cout: 500, statut: "recu" }], sav: [{ id: 12, cree_le: "2027-02-02", session: "b", statut: "ouvert" }] };
const A = { esc: String, badge: String, toast() {}, rendus: {}, cache: { arbitres: [] }, nomDe: () => "X", admin: async (a) => (a === "compta.depenses.liste" ? { data: [{ id: 3, le: "2027-01-09", quoi: "Q", cat: "Matériel", montant: 890 }] } : { data: [{ id: 11, user_id: "u", created_at: "2027-01-02" }] }),
  bq: { charger: async () => B, eurC: (c) => c / 100 + " €", refCmd: (s) => "TT-" + s, statutTxt: (s) => s } };
window.RT_ADMIN_PAGES[0](A);
A.docs.pieces(false).then((R) => {
  const n = (t) => R.L.filter((x) => x.t === t).map((x) => x.n + ":" + x.cle).sort();
  assert.deepStrictEqual(n("CMD"), ["CMD-0001:a", "CMD-0002:b", "CMD-0003:c"], "ordre des ventes, égalité départagée par la session");
  assert.deepStrictEqual(R.L.filter((x) => x.t === "AV").sort((x, y) => x.n.localeCompare(y.n)).map((x) => x.n + ":" + x.montant), ["AV-0001:-1000", "AV-0002:-200", "AV-0003:-300"], "avoirs dans l'ordre des dates");
  assert.deepStrictEqual([n("ACH")[0], n("DEP")[0], n("SAV")[0], n("TK")[0]], ["ACH-0007:7", "DEP-0003:3", "SAV-12:12", "TK-11:11"]);
  assert.strictEqual(R.L.find((x) => x.t === "SAV").ref, "CMD-0002", "le SAV renvoie au numéro de sa commande");
  // audit 13/12 : commande « remboursée » sans ligne datée → un avoir du montant manquant, à la date de la vente ; achat annulé sans montant
  B.commandes.push(cmd("d", "2027-03-01T10:00:00Z", { statut: "remboursee", remboursements: [] })); B.achats.push({ id: 8, cree_le: "2027-03-02", fournisseur: "F", cout: 900, statut: "annule" });
  return A.docs.pieces(false).then((R2) => { const av = R2.L.filter((x) => x.t === "AV" && x.o.session === "d"); assert.strictEqual(av.length, 1); assert.strictEqual(av[0].montant, -1000);
    assert.strictEqual(R2.L.find((x) => x.t === "ACH" && x.cle === "8").montant, null, "achat annulé : aucun montant");
  console.log("documents : OK (numéros suivis des 6 types de pièces, avoirs non datés, achats annulés)"); });
}).catch((e) => { console.error(e); process.exit(1); });
