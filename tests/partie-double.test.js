// Partie double (27/12/2026) : débit = crédit dans chaque écriture, un compte pour chaque poste de dépense. Chiffres inventés.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
global.window = global; window.RT_ADMIN_PAGES = []; (0, eval)(lire("admin-finance.js"));
const A = { esc: String, rendus: {}, regle: () => ({}), bq: { eurC: String }, compta: {}, docs: {} }; window.RT_ADMIN_PAGES[0](A);
const F = A.finance, CATS = JSON.parse(lire("admin-gestion.js").match(/const CATS = (\[.*?\]);/)[1]);
CATS.forEach((c) => { assert.ok(F.COMPTE_POSTE[c], "poste sans compte : " + c); assert.ok(F.COMPTES[F.compteDe(c)], "compte sans nom : " + c); });
assert.deepStrictEqual(Object.keys(F.COMPTE_POSTE).filter((c) => !CATS.includes(c)), [], "poste disparu de la liste des dépenses");
assert.deepStrictEqual([F.compteDe("Publicité"), F.compteDe("poste ancien"), F.nomCompte(512)], [623, 628, "512 Banque"]);
const E = [{ le: "2027-01-10", compte: 706, lib: "Paiement A", piece: "F-1", v: 5599 }, { le: "2027-01-10", compte: 627, lib: "Frais", v: -109 }, { le: "2027-01-12", compte: 627, lib: "Frais", v: -91 }, { le: "2027-01-20", compte: 707, lib: "Remboursement B", piece: "AV-1", v: -1000 },
  { le: "2027-01-22", compte: 607, lib: "Achat sans facture", v: -2000, paye: false }, { le: "2027-01-23", compte: 607, lib: "Achat payé", v: -500, paye: true }, { le: "2027-01-25", compte: 623, lib: "Pub", v: -3000, d: {} }, { le: "2027-01-26", compte: 627, lib: "Carte bancaire", v: -400, d: {} }, { le: "2027-01-27", compte: 628, lib: "Avoir reçu", v: 250, d: {} }, { le: "2027-01-28", compte: 706, lib: "Gratuit", v: 0 }];
const L = F.partieDouble(E, [{ id: "po_1", statut: "paid", arrivee: "2027-01-30", montant: 4000 }, { id: "po_2", statut: "in_transit", arrivee: "2027-01-31", montant: 900 }]), N = {}, som = (T, k) => T.reduce((t, x) => t + x[k], 0);
L.forEach((x) => { assert.ok(Number.isInteger(x.d) && Number.isInteger(x.c) && x.d >= 0 && x.c >= 0 && !(x.d && x.c)); (N[x.n] = N[x.n] || []).push(x); });
Object.values(N).forEach((T) => assert.ok(T.length === 2 && som(T, "d") === som(T, "c") && som(T, "d") > 0 && new Set(T.map((x) => x.j)).size === 1, "écriture non équilibrée"));
["VE", "AC", "BQ"].forEach((j) => { const T = L.filter((x) => x.j === j); assert.ok(T.length && som(T, "d") === som(T, "c"), "journal " + j); });
const S = Object.fromEntries(F.balance(L).map((b) => [b.compte, b.solde]));
assert.deepStrictEqual(S, { 401: -2000, 411: 0, 512: 350, 517: 399, 607: 2500, 623: 3000, 627: 600, 628: -250, 706: -5599, 707: 1000 }, "achat sans facture dû au fournisseur ; virement en route pas compté");
assert.strictEqual(Object.entries(S).filter(([c]) => c >= 600).reduce((t, x) => t - x[1], 0), som(E, "v"), "le résultat de la balance est celui des écritures");
assert.strictEqual(L.filter((x) => x.est).length, 2, "frais Stripe : une écriture par mois, dite estimée");
console.log("partie double : OK (équilibre, comptes, balance)");
