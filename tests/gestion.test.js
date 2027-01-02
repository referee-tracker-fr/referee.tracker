/* Comptabilité et codes-barres de l'admin (b212) : les calculs, sans navigateur. Chiffres et clients inventés. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} };
for (const f of ["admin-gestion.js", "admin-scan.js"]) (0, eval)(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const A = { SECTIONS: {}, rendus: {}, bq: { eurC: (c) => (c / 100).toFixed(2) + " €" }, aFaire: { ajouter() {} }, esc: String, jourIso: () => "2027-06-15", regle: () => C0 };
const C0 = { stripe_pct: 1.5, stripe_fixe: 0.25, emballage_cout: 0.4, marge_pack: 30, stock_bas: 2, taux_m: 12.4, taux_s: 21.4, acre: false, acre_pct: 25, acre_fin: "", liberatoire: false, rythme: "trimestre", pl_micro: 203100, pl_services: 83600, pl_tva: 85000, pl_tva_s: 37500 };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const { recettesBoutique, recettesLivre, parMois, cotisations, echeance } = A.compta, de = (T, m) => T[m - 1];

// Tarifs : les deux formules OTM sont dans la grille ; restées au prix du code et jamais réglées, elles ne partent pas vers un serveur qui ne les connaît pas encore.
{ const { PRIX_CODE, NOMS_F, grilleAEnvoyer } = A.tarifs, T = JSON.parse(JSON.stringify(PRIX_CODE));
  assert.deepStrictEqual([PRIX_CODE.otm_table, PRIX_CODE.otm_table_pro], [{ mois: 199, saison: 1599 }, { mois: 349, saison: 2799 }]); assert.ok(Object.keys(PRIX_CODE).every((k) => NOMS_F[k]), "chaque formule a un nom");
  assert.deepStrictEqual(Object.keys(grilleAEnvoyer(T, null)), ["essentiel", "pro", "elite", "clips", "option_clips", "fondateur"]);
  T.otm_table.mois = 249; assert.ok("otm_table" in grilleAEnvoyer(T, null) && !("otm_table_pro" in grilleAEnvoyer(T, null)), "un prix OTM changé part");
  assert.ok("otm_table_pro" in grilleAEnvoyer(T, { otm_table_pro: { mois: 349, saison: 2799 } }), "déjà réglée une fois : elle reste dans la grille"); }

// Boutique seule : vente, remboursement partiel daté, remboursement total, changement d'année à minuit (heure de Paris).
const C = [{ cree_le: "2027-03-31T22:30:00Z", total: 5000, statut: "payee", cout_envoi: 400 }, { cree_le: "2027-02-10T10:00:00Z", total: 3000, statut: "remboursee_partiel", rembourse: 1000, remboursements: [{ le: "2027-04-02T10:00:00Z", montant: 1000 }] },
  { cree_le: "2027-01-05T10:00:00Z", total: 2000, statut: "remboursee", rembourse: 2000, remboursements: [] }, { cree_le: "2026-12-31T23:30:00Z", total: 700, statut: "payee" }];
let T = parMois(2027, recettesBoutique(C), [{ statut: "recu", cout: 1500, cree_le: "2027-02-01T10:00:00Z" }, { statut: "annule", cout: 9900, cree_le: "2027-02-01T10:00:00Z" }, { statut: "commande", cout: null, cree_le: "2027-02-02T10:00:00Z" }], C);
assert.strictEqual(de(T, 1).m, 700, "vente du 31/12 à 23 h 30 UTC = 1er janvier à Paris ; commande remboursée = 0");
assert.strictEqual(de(T, 2).m, 3000); assert.strictEqual(de(T, 4).m, 5000 - 1000, "remboursement compté au mois où il est fait");
assert.strictEqual(de(T, 2).achats, 1500, "achat annulé ou sans montant ignoré"); assert.strictEqual(de(T, 4).port, 400);

// Livre des recettes : guillemets, point-virgule dans un nom, virgule décimale, remboursement, ligne « Total » ignorée.
const csv = "﻿Date d'encaissement;Référence de la pièce;Client;Nature de la prestation;Montant (€);Mode de règlement\r\n05/03/2027;F-1;\"Nom; \"\"Test\"\"\";Abonnement;39,99;Carte\r\n2027-03-09;F-2;X;Vente de marchandises;1 061,49;Carte\r\n01/04/2027;R-1;X;Vente de marchandises;-10,00;Carte\r\n;;;Total;1091,48;\r\n";
T = parMois(2027, recettesLivre(csv), [], []);
assert.deepStrictEqual([de(T, 3).s, de(T, 3).m, de(T, 4).m], [3999, 106149, -1000]);
assert.strictEqual(cotisations({ m: 10000, s: 10000 }), 1240 + 2140); assert.strictEqual(cotisations({ m: -500, s: 0 }), 0);
const e = (a, m, j) => { const x = echeance(new Date(a, m - 1, j)); return [x.quoi, x.dans]; };
assert.deepStrictEqual(e(2027, 1, 31), ["4e trimestre 2026", 0]); assert.deepStrictEqual(e(2027, 2, 1)[0], "1er trimestre 2027"); assert.deepStrictEqual(e(2027, 11, 1)[0], "4e trimestre 2027");

C0.acre = true; C0.acre_fin = "2027-06-30"; assert.strictEqual(cotisations({ m: 10000, s: 0 }, "2027-06-15"), 930, "ACRE : 25 % de moins"); assert.strictEqual(cotisations({ m: 10000, s: 0 }, "2027-07-15"), 1240, "ACRE terminée");
C0.acre = false; C0.liberatoire = true; assert.strictEqual(cotisations({ m: 10000, s: 10000 }), 1340 + 2310); C0.liberatoire = false;
C0.rythme = "mois"; assert.deepStrictEqual(e(2027, 1, 10), ["Décembre 2026", 21]); C0.rythme = "trimestre";
T = parMois(2027, [], [], [], [{ le: "2027-05-03", montant: 1299 }, { le: "2026-05-03", montant: 5 }]); assert.strictEqual(de(T, 5).dep, 1299);

// Codes-barres (Code 39) : 5 barres par caractère, étoiles de début et de fin comprises ; un caractère interdit ne donne rien.
const barres = (t) => (A.codeBarres(t).match(/<rect x="/g) || []).length;
assert.strictEqual(barres("TT-A1B2C3-1"), 13 * 5); assert.strictEqual(A.codeBarres("<x>"), "");
console.log("gestion : OK (recettes, achats, cotisations, échéances, codes-barres)");

// D20 : aucune vente à perte ; pack ≥ 30 % après Stripe ; stock de sécurité des 5 meilleures ventes (chiffres inventés).
const d20 = (id, prix, cout, mq) => A.prixD20({ id, prix, atelier: cout == null ? {} : { cout, cout_marquage: mq || 0 } });
assert.strictEqual(d20("tee", 2500, null).etat, "inconnu");
assert.strictEqual(d20("tee", 2500, 900, 400).etat, "ok", "2500 − 63 Stripe − 310 cotisations − 1340 = 787");
assert.strictEqual(d20("fox", 1000, 900).etat, "perte", "sifflet à 10 € acheté 9 € : perte après emballage et frais");
assert.strictEqual(d20("pack-match", 1890, 1100).etat, "ok", "(1890 − 53 Stripe − 1140) / 1890 = 36,9 %");
assert.strictEqual(d20("pack-match", 1890, 1250).etat, "pack", "(1890 − 53 − 1290) / 1890 = 28,9 % < 30 %");
const S = A.stockD20([1, 2, 3, 4, 5, 6].map((n) => ({ cree_le: new Date().toISOString(), statut: "livree", lignes: [{ id: "a" + n, couleur: "noir", qte: 10 - n }] })), [{ article: "a1", couleur: "noir", qte: 1 }, { article: "a6", couleur: "noir", qte: 3 }]);
assert.deepStrictEqual(S.manque.map((m) => m.k), ["a1|noir", "a2|noir", "a3|noir", "a4|noir", "a5|noir"]); assert.deepStrictEqual(S.enTrop.map((x) => x.article), ["a6"], "6e vente : rien en stock");
// b234 (D35) : justificatifs (TopTex, Boxtal, Stripe) et pièces sans montant hors totaux ; un avoir fournisseur (négatif) réduit les dépenses.
{ const D = [{ le: "2027-03-02", montant: 2532 }, { le: "2027-03-03", montant: 8000, justificatif: true }, { le: "2027-03-04", montant: null, statut: "a_verifier" }, { le: "2027-03-05", montant: -400 }];
  assert.strictEqual(de(parMois(2027, [], [], [], D), 3).dep, 2132); assert.deepStrictEqual(D.map(A.compta.compte), [true, false, false, true]); }
// b236 — essai d'un code promo (même règle que le serveur ; parité complète : SUPABASE/boutique/boutique/promo-parite.test.ts)
assert.deepStrictEqual(A.promoEssai({ actif: true, type: "pourcent", valeur: 10 }, 6000, "2027-06-15"), { remise: 600 });
assert.deepStrictEqual(A.promoEssai({ actif: true, type: "montant", valeur: 99999 }, 6000, "2027-06-15"), { remise: 6000 });
assert.deepStrictEqual(A.promoEssai({ actif: true, type: "pourcent", valeur: 20, min_panier: 5000 }, 4999, "2027-06-15"), { erreur: "PROMO_MIN", min: 5000 });
assert.deepStrictEqual(A.promoEssai({ actif: true, type: "montant", valeur: 500, fin: "2027-06-14" }, 6000, "2027-06-15"), { erreur: "PROMO" });
assert.deepStrictEqual(A.promoEssai({ actif: true, type: "montant", valeur: 500, max_usages: 1, usages: 1 }, 6000, "2027-06-15"), { erreur: "PROMO" });
assert.deepStrictEqual(A.promoEssai(null, 6000, "2027-06-15"), { erreur: "PROMO" });
// b271 — plafonds : prorata de l'année de création (exemple de l'URSSAF : début le 1er mars 2026, services 83 600 × 306 ÷ 365 = 70 087 €), projection au 31/12.
C0.creation = "2026-03-01";
assert.strictEqual(Math.round(83600 * A.compta.partAnnee(2026)), 70087, "prorata de l'année de création");
assert.strictEqual(A.compta.partAnnee(2027), 1, "année pleine : pas de prorata");
assert.strictEqual(A.compta.plafonds(2026).find((x) => x[0] === "Plafond micro, services")[1], 7008658, "plafond des services au prorata, en centimes");
C0.creation = "";
assert.deepStrictEqual(A.compta.projection(2027, 1000000, 3750000, "2027-06-30"), { fin: Math.round(1000000 / 181 * 365), le: null }, "10 000 € au 30 juin : environ 20 166 € au 31/12, seuil non atteint");
assert.strictEqual(A.compta.projection(2027, 2000000, 3750000, "2027-06-30").le, "2027-12-06", "20 000 € au 30 juin : 37 500 € atteints début décembre");
assert.strictEqual(A.compta.projection(2027, 0, 3750000, "2027-06-30"), null, "rien encaissé : pas de projection");
// b277 (audit de l'argent, lots 2 et 3) ; les recettes de LUMIVEL : compta.test.js
{ const T = [{ m: 0, s: 10000 }, { m: 0, s: -5000 }, { m: 0, s: 0 }, { m: 0, s: -3000 }, { m: 0, s: 0 }, { m: 0, s: 0 }];
  assert.strictEqual(A.compta.cotiser(T), 1070, "cotisations sur la période : 100 € puis 50 € remboursés = 10,70 €, et un trimestre négatif vaut 0");
  assert.deepStrictEqual(T.map((x) => x.cot), [2140, -1070, 0, -642, 0, 0], "le mois d'un remboursement s'affiche en négatif");
  C0.rythme = "mois"; assert.strictEqual(A.compta.cotiser(T.slice(0, 3)), 2140, "au mois : chaque mois est une période"); C0.rythme = "trimestre"; }
assert.deepStrictEqual([{ montant: 2000 }, { montant: 2000, statut: "a_verifier" }, { montant: 2000, statut: "annule" }, { montant: 2000, justificatif: true }, { montant: null }].map(A.compta.compte), [true, false, false, false, false], "à vérifier, annulée, justificatif : hors totaux");
// b278 (audit de l'argent) : activité dite par le livre, ACRE bornée, versement libératoire des services réglable
assert.deepStrictEqual(A.compta.recettesLivre("h\n05/01/2027;L;;Contestation bancaire (retrait);-60,00;Carte;Marchandises\n06/01/2027;x;;Vente de marchandises;10,00;Carte;Services\n07/01/2027;x;;Vente de marchandises : Polo;10,00;Carte").map((r) => r.genre), ["m", "s", "m"], "la colonne Activité classe ; sans elle, le libellé");
{ const avant = { acre: C0.acre, acre_fin: C0.acre_fin, creation: C0.creation, liberatoire: C0.liberatoire };
  Object.assign(C0, { acre: true, acre_fin: "", creation: "2027-01-05" });
  assert.strictEqual(A.compta.acreFin(), "2027-12-31", "ACRE sans date : fin du 3e trimestre civil après celui de la création");
  assert.ok(A.compta.taux("s", "2027-12-31") < A.compta.taux("s", "2028-01-01"), "ACRE finie au 1er janvier suivant");
  C0.creation = "2027-05-20"; assert.strictEqual(A.compta.acreFin(), "2028-03-31");
  C0.creation = ""; assert.strictEqual(A.compta.taux("s", "2027-06-01"), C0.taux_s, "ni fin ni création : pas d'ACRE");
  Object.assign(C0, { acre: false, liberatoire: true, lib_s: 2.2 }); assert.strictEqual(Math.round(A.compta.taux("s") * 10), Math.round((C0.taux_s + 2.2) * 10), "libératoire libéral : 2,2 %");
  delete C0.lib_s; Object.assign(C0, avant); }
// b284 — clôture du mois : les points d'un mois, et ce qui empêche de clôturer
{ const P = A.compta.pointsCloture, per = [{ quoi: "4e trimestre 2026", le: new Date(2027, 0, 31), mois: ["2026-10", "2026-11", "2026-12"] }];
  const D = { dep: [{ le: "2026-11-03", quoi: "Hébergement", statut: "ok" }, { le: "2026-11-20", quoi: "Facture floue", statut: "a_verifier" }, { le: "2026-11-21", quoi: "Annulée", statut: "annule" }, { le: "2026-12-02", quoi: "Autre mois", statut: "a_verifier" }],
    archives: ["livres/2026/livre-des-recettes-2026-10.csv"], faites: [], periodes: per, auj: "2026-12-26" };
  assert.deepStrictEqual(P("2026-11", D).map((x) => x.etat), ["afaire", "afaire"], "novembre : une facture à vérifier, livre pas archivé ; pas de déclaration à ce mois (le trimestre finit en décembre)");
  assert.deepStrictEqual(P("2026-10", Object.assign({}, D, { dep: [] })).map((x) => x.etat), ["ok", "ok"], "octobre : rien à vérifier, livre archivé");
  assert.deepStrictEqual(P("2026-12", Object.assign({}, D, { archives: null })).map((x) => x.etat), ["afaire", "avenir", "avenir"], "décembre : déclaration du trimestre pas encore due ; archives illisibles = pas bloquant");
  assert.strictEqual(P("2026-12", Object.assign({}, D, { auj: "2027-02-05" })).pop().etat, "afaire", "date limite passée, pas notée : à faire");
  assert.strictEqual(P("2026-12", Object.assign({}, D, { faites: ["4e trimestre 2026"] })).pop().etat, "ok"); }
console.log("gestion : OK (règle de prix D20, stock de sécurité, plafonds au prorata et projection, cotisations par période, ACRE)");

