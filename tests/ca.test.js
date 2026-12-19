// Chiffre d'affaires (b231, D27) : colonnes du livre, périodes, tableau par mois, abonnés. Chiffres inventés, sans navigateur.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global; window.RT_ADMIN_PAGES = [];
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-ca.js"), "utf8"));
const A = { esc: String, bq: { eurC: String }, rendus: {}, SECTIONS: {} };
window.RT_ADMIN_PAGES[0](A);
const { categorie, periode, tableau, abonnes } = A.ca;

// Natures telles que la fonction « paiement » les écrit (NOMS de logique.ts)
assert.strictEqual(categorie("Referee Tracker Élite (REF CLIPS inclus)", 799), "elite");
assert.strictEqual(categorie("Referee Tracker Pro + Option REF CLIPS", 4999), "pro");
assert.strictEqual(categorie("Referee Tracker Essentiel", 399), "essentiel");
assert.strictEqual(categorie("REF CLIPS", 299), "clips");
assert.strictEqual(categorie("Offre Fondateur Referee Tracker (Élite jusqu'au 31/08/2028)", 3499), "fondateur");
assert.strictEqual(categorie("Soutien Referee Tracker", 300), "soutien");
assert.strictEqual(categorie("Vente de marchandises : Polo", 6149), "boutique");
assert.strictEqual(categorie("Remboursement (vente de marchandises)", -1000), "retour");
assert.strictEqual(categorie("Contestation bancaire gagnée (restitution)", 500), "retour");
assert.strictEqual(categorie("Abonnement", 100), "autre");
assert.strictEqual(categorie("Programme de progression", 100), "autre", "« pro » seulement en mot entier");

// Saison : 1er septembre → 31 août ; année civile
const S = periode("saison:2026"), Y = periode("annee:2027");
assert.deepStrictEqual([S.du, S.au, S.mois[0], S.mois[11]], ["2026-09-01", "2027-08-31", "2026-09", "2027-08"]);
assert.deepStrictEqual([Y.du, Y.au, Y.mois.length], ["2027-01-01", "2027-12-31", 12]);

// Tableau : chaque ligne dans sa colonne et son mois ; hors période ignorée ; Soutien mêlé signalé
const L = [{ jour: "2026-09-03", nature: "Referee Tracker Pro", v: 3999 }, { jour: "2026-09-20", nature: "Referee Tracker Pro + Soutien Referee Tracker", v: 4299 },
  { jour: "2026-10-01", nature: "Vente de marchandises : Polo", v: 6149 }, { jour: "2026-10-05", nature: "Remboursement", v: -1000 }, { jour: "2026-08-31", nature: "Referee Tracker Pro", v: 999999 }];
const t = tableau(L, S.mois);
assert.strictEqual(t.T[0].pro, 8298); assert.strictEqual(t.T[1].boutique, 6149); assert.strictEqual(t.T[1].retour, -1000);
assert.strictEqual(t.tot.total, 3999 + 4299 + 6149 - 1000, "août 2026 = saison d'avant");
assert.strictEqual(t.soutienMele, 1);

// Abonnés : payants (actifs ou résiliés encore payés), essais en cours, résiliation ≠ rétractation (accès coupé le jour même)
const now = Date.parse("2026-12-19T12:00:00Z"), j = (n) => new Date(now + n * 864e5).toISOString();
const U = [{ etat: "actif", formule: "pro" }, { etat: "actif", formule: "fondateur" }, { etat: "essai", essai_fin: j(5) }, { etat: "essai", essai_fin: j(-1) },
  { etat: "resilie", formule: "essentiel", resilie_le: j(-3), payee_jusqu_au: j(20) }, { etat: "resilie", formule: "elite", resilie_le: j(-2), payee_jusqu_au: j(-2) }];
const a = abonnes(U, "2026-09-01", "2027-08-31", now);
assert.deepStrictEqual([a.payes, a.essais, a.resiliations, a.retractations], [3, 1, 1, 1]);
assert.deepStrictEqual(a.parFormule.filter((x) => x[1]).map((x) => x[0]), ["Essentiel", "Pro", "Fondateur"]);

// Source Pennylane (D32), réponses SIMULÉES de la fonction admin : active, sans clé, serveur ancien, panne → Stripe.
(async () => {
  let reponse; const appels = [];
  Object.assign(A, { lireAbos: async () => null, livreJson: async () => ({ csv: "x" }), finance: { lignesLivre: () => [{ le: "2027-01-02", ref: "in_1", tiers: "S", nature: "Referee Tracker Pro", v: 3999 }] },
    admin: async (action, b) => { appels.push([action, b]); if (reponse instanceof Error) throw reponse; return reponse; } });
  const P = A.comptaSources.pennylane;
  reponse = { ok: true, actif: true, lignes: [{ date: "05/01/2027", reference: "F-1", client: "Alex", nature: "Referee Tracker Élite", montant: 7.99, pdf: "https://app.pennylane.com/f.pdf" }, { date: "06/01/2027", reference: "AV-1", client: "Alex", nature: "Avoir", montant: -2.5, pdf: null }] };
  let R = await P.recettes("2027-01-01", "2027-03-31");
  assert.ok(R.pennylane && R.stripe); assert.deepStrictEqual(R.L.map((x) => [x.jour, x.v, x.pdf]), [["2027-01-05", 799, "https://app.pennylane.com/f.pdf"], ["2027-01-06", -250, null]]);
  assert.deepStrictEqual(appels[0], ["compta.pennylane", { du: "2027-01-01", au: "2027-03-31" }]); assert.strictEqual(P.nom, "Pennylane (plateforme agréée)");
  reponse = new Error("Erreur 502 PENNYLANE_429"); R = await P.recettes("2027-01-01", "2027-03-31");
  assert.ok(!R.pennylane && R.panne && R.L[0].ref === "in_1", "panne : Stripe, et la page le dit");
  P.actif = null; reponse = { ok: true, actif: false }; R = await P.recettes("2027-01-01", "2027-03-31");
  assert.ok(!R.pennylane && !R.panne && P.actif === false && P.nom.startsWith("Stripe"), "sans clé : Stripe");
  const n = appels.length; await P.recettes("2027-01-01", "2027-03-31"); assert.strictEqual(appels.length, n, "sans clé : plus d'appel inutile");
  P.actif = null; reponse = new Error("Action inconnue"); R = await P.recettes("2027-01-01", "2027-03-31"); assert.ok(P.actif === false && !R.panne, "serveur ancien : Stripe sans alerte");
  console.log("ca.test.js : OK (source Pennylane simulée)");
})().catch((e) => { console.error(e); process.exit(1); });
console.log("ca.test.js : OK");
