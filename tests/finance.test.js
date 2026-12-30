// Finance (b218) : écritures du grand livre et trésorerie prévue, sans navigateur. Chiffres inventés.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global; window.RT_ADMIN_PAGES = [];
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-finance.js"), "utf8"));
const K = { stripe_pct: 1.5, stripe_fixe: 0.25, rythme: "trimestre", objectif: 0 };
const pieces = { L: [{ t: "CMD", n: "CMD-0001", le: "2027-01-10T10:00:00Z", tiers: "C", montant: 5000, o: { cout_envoi: 400, expediee_le: "2027-01-12" } }, { t: "AV", n: "AV-0001", le: "2027-01-20", tiers: "C", montant: -1000, o: {} },
  { t: "ACH", n: "ACH-0002", le: "2027-01-05", tiers: "F", montant: -2000, ref: "R", o: { statut: "recu" } }, { t: "DEP", n: "DEP-0001", le: "2027-02-03", tiers: "Q", statut: "Matériel", montant: -890, o: {} }], absent: {} };
let livre = null;
const jp = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? String(d) : new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }));
const A = { esc: String, rendus: {}, regle: () => K, bq: { eurC: String }, docs: { pieces: async () => pieces, jourParis: jp }, livreRecettes: async () => { if (livre == null) throw new Error("Action inconnue"); return livre; },
  compta: { estM: (activite, nature) => (activite ? /^marchandise/i.test(activite) : /marchandise/i.test(nature || "")), montantLivre: (x) => { let t = String(x).replace(/[^\d,.-]/g, ""); if (t.includes(",")) t = t.replace(/\./g, "").replace(",", "."); return Math.round(Number(t) * 100) || 0; }, echeance: () => ({ le: new Date(2027, 3, 30) }), cotisations: (t) => Math.round(t.m * 0.124 + t.s * 0.214) } };
window.RT_ADMIN_PAGES[0](A);
(async () => {
  let { E } = await A.finance.ecritures(2027);
  assert.ok(E.every((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.le)), "dates au jour");
  const s = (c) => E.filter((e) => e.compte === c).reduce((t, e) => t + e.v, 0);
  assert.deepStrictEqual([s(707), s(627), s(624), s(607), s(628)], [4000, -100, -400, -2000, -890], "boutique seule : vente − avoir, frais Stripe 1,5 % + 0,25, étiquette, achat, dépense");
  livre = "Date;Référence;Client;Nature;Montant;Mode\n10/01/2027;in_1;A;Abonnement (services);55,99;carte\n10/01/2027;cs_1;C;Vente de marchandises;50,00;carte\n20/01/2027;re_1;C;Vente de marchandises;-10,00;carte\nTotal;;;;95,99;";
  ({ E } = await A.finance.ecritures(2027));
  assert.deepStrictEqual([s(706), s(707), s(627)], [5599, 4000, -(Math.round(5599 * 0.015 + 25) + 100)], "avec le livre Stripe : la vente n'est pas comptée deux fois");
  A.compta.aPiece = () => false; { const O = await A.finance.operations("2027-01-01", "2027-12-31"), f = O.L.filter((x) => x.compte === 627); assert.deepStrictEqual([f.length, O.L.find((x) => x.d).facture, O.entre - O.sorti === O.reste, O.entre], [1, false, true, 9599], "opérations : frais Stripe groupés par mois, facture manquante"); }
  const P = A.finance.prevision([{ le: "2027-01-15", compte: 707, v: 3000 }, { le: "2027-02-15", compte: 707, v: 3000 }, { le: "2027-03-15", compte: 706, v: 6000 }, { le: "2027-03-20", compte: 607, v: -3000 }], Date.UTC(2027, 3, 2));
  assert.strictEqual(P[0].flux, 3000, "moyenne des 3 derniers mois (janvier à mars)");
  assert.strictEqual(P[0].coti, Math.round(6000 * 0.124) + Math.round(6000 * 0.214), "avril : cotisations du 1er trimestre");
  assert.strictEqual(P[1].coti, 0);
  // audit 13/12 : vente du 1er janvier 2027 à 0 h 30 (heure de Paris) = 2027, pas 2026
  livre = null; A.cache = {}; pieces.L.push({ t: "CMD", n: "CMD-0009", le: "2026-12-31T23:30:00Z", tiers: "N", montant: 700, o: {} });
  assert.ok(!(await A.finance.ecritures(2026)).E.some((e) => e.piece === "CMD-0009")); assert.ok((await A.finance.ecritures(2027)).E.some((e) => e.piece === "CMD-0009" && e.le === "2027-01-01"));
  // étiquette d'une commande de décembre expédiée en janvier : rangée en janvier
  pieces.L.push({ t: "CMD", n: "CMD-0010", le: "2026-12-28T10:00:00Z", tiers: "E", montant: 100, o: { cout_envoi: 377, expediee_le: "2027-01-03T10:00:00Z" } });
  assert.ok((await A.finance.ecritures(2027)).E.some((e) => e.compte === 624 && e.piece === "CMD-0010")); assert.ok(!(await A.finance.ecritures(2026)).E.some((e) => e.compte === 624 && e.piece === "CMD-0010"));
  // trésorerie de janvier : les 3 derniers mois et les cotisations du 4e trimestre viennent de l'année d'avant
  K.rythme = "trimestre"; A.compta.echeance = () => ({ le: new Date(2027, 0, 31) });
  const J = A.finance.prevision([{ le: "2026-10-10", compte: 707, v: 3000 }, { le: "2026-11-10", compte: 707, v: 3000 }, { le: "2026-12-10", compte: 707, v: 3000 }, { le: "2026-12-20", compte: 707, v: -1000 }], Date.UTC(2027, 0, 10));
  assert.strictEqual(J[0].flux, Math.round(8000 / 3)); assert.strictEqual(J[0].coti, Math.round(8000 * 0.124), "cotisations sur le trimestre, remboursement déduit");
  assert.strictEqual(A.compta.montantLivre("1.234,56 €"), 123456); assert.strictEqual(A.compta.montantLivre("-10,00"), -1000);
    // b236 — relevé bancaire et rapprochement avec les virements Stripe
  const R1 = A.finance.lireReleve("Date;Libellé;Débit;Crédit\n02/03/2027;VIR STRIPE PAYMENTS;;64,30\n03/03/2027;CB BOULANGERIE;4,20;\n05/03/2027;VIR STRIPE;;12,00\nTotal;;;");
  assert.deepStrictEqual(R1.map((x) => [x.le, x.v]), [["2027-03-02", 6430], ["2027-03-03", -420], ["2027-03-05", 1200]], "colonnes Débit / Crédit");
  const R2 = A.finance.lireReleve('date,label,amount\n2027-03-04,"STRIPE, payout",1234.50\n2027-03-04,Loyer,-500.00');
  assert.deepStrictEqual(R2.map((x) => [x.le, x.v]), [["2027-03-04", 123450], ["2027-03-04", -50000]], "virgule et montant signé");
  // b277 (audit de l'argent) : le solde n'est pas un montant ; les dates avec heure sont lues
  assert.deepStrictEqual(A.finance.lireReleve("Date d'operation;Libelle;Montant;Solde\n05/01/2027;STRIPE;7,07;1007,07").map((x) => x.v), [707], "colonne Solde ignorée");
  assert.deepStrictEqual(A.finance.lireReleve("Date de valeur;Contrepartie;Montant total (TTC)\n05-01-2027 10:12:13;Stripe;7,07\n2027-01-06T08:00:00Z;Stripe;-1,00").map((x) => [x.le, x.v]), [["2027-01-05", 707], ["2027-01-06", -100]], "dates avec heure");
  const RA = A.finance.rapprocher([{ montant: 6430, arrivee: "2027-03-01" }, { montant: 999, arrivee: "2027-03-01" }], R1);
  assert.deepStrictEqual(RA.map((x) => [x.v && x.v.montant, x.ligne && x.ligne.le]), [[6430, "2027-03-02"], [999, null], [null, "2027-03-05"]], "trouvé à 1 jour près, absent, crédit Stripe sans virement");
  assert.strictEqual(A.finance.rapprocher([{ montant: 6430, arrivee: "2027-02-20" }], R1)[0].ligne, null, "plus de 4 jours d'écart : pas rapproché");
  // 30/12 — Qonto : chaque mouvement avec la pièce qui lui ressemble (même montant, 7 jours au plus, la plus proche, une seule fois)
  const mv = (le, v) => ({ le, v, lib: "m" }), pc = (le, v, lib) => ({ le, v, lib }), PR = A.finance.proposer([mv("2027-03-10", -1290), mv("2027-03-12", -1290), mv("2027-03-13", -1290), mv("2027-03-10", 1290), mv("2027-03-10", -1291), mv("2027-03-20", 500)], [pc("2027-03-03", -1290, "loin"), pc("2027-03-11", -1290, "proche"), pc("2027-03-12", 500, "8 jours")]);
  assert.deepStrictEqual(PR.map((x) => [x.piece && x.piece.lib, x.autres]), [["proche", 1], [null, 0], [null, 0], [null, 0], [null, 0], [null, 0]], "la plus proche d'abord, jamais deux fois, ni un centime d'écart, ni le mauvais sens, ni 8 jours");
  let rep = { ok: true, actif: true, solde: 5, le: "x", comptes: [], mouvements: [] }, nbQ = 0; A.admin = async () => { nbQ++; if (rep instanceof Error) throw rep; return rep; }; A.cache = {}; A.compta.entreprise = () => ({ banque: { solde: 9, le: "2027-01-01" } });
  let Q = await A.finance.qonto("a", "b"); await A.finance.qonto("a", "b"); assert.deepStrictEqual([nbQ, A.finance.solde(Q)], [1, { solde: 5, le: "x", qonto: true }], "lu une fois, Qonto remplace le solde noté");
  rep = new Error("Action inconnue"); Q = await A.finance.qonto("a", "b", true); assert.deepStrictEqual([Q, A.finance.solde(Q).solde], [{ actif: false }, 9], "serveur pas à jour ou pas de clé : comme avant");
  rep = new Error("QONTO_INJOIGNABLE"); Q = await A.finance.qonto("a", "b"); assert.ok(!Q.actif && /pas répondu/.test(Q.erreur)); rep = new Error("MFA_REQUIRED"); await assert.rejects(A.finance.qonto("a", "b"), /MFA_REQUIRED/);
  // 26/12 (lot 3) : échéances, budget et simulateur
  const F = A.finance; assert.deepStrictEqual([F.suivante("2027-01-31", "mois"), F.suivante("2027-12-15", "mois"), F.suivante("2028-02-29", "an"), F.suivante("2027-01-31", "une"), F.suivante("", "mois")], ["2027-02-28", "2028-01-15", "2029-02-28", "", ""], "fin de mois, fin d'année, bissextile");
  assert.deepStrictEqual(F.parPoste([{ poste: "Hébergement", rythme: "mois", montant: 2700, etat: "paye" }, { poste: "Hébergement", rythme: "an", montant: 1000, etat: "prevu" }, { poste: "Hébergement", rythme: "mois", montant: 9900, etat: "arrete" }, { poste: "Formalités", rythme: "une", montant: 500, etat: "prevu", prochaine: "2028-01-01" }], "2027"), { Hébergement: 33400 }, "12 mois, arrêté ignoré, dépense d'une autre année ignorée");
  const B = F.lignesBudget({ Publicité: 10000 }, { L: [{ compte: 706, v: 20000 }, { compte: 623, poste: "Publicité", v: -3000 }, { compte: 628, poste: "Imprévu", v: -500 }], reste: 16500 }), pub = B.lignes.find((x) => x.poste === "Publicité");
  assert.deepStrictEqual([pub.prevu, pub.fait, B.lignes.find((x) => x.poste === "Imprévu").fait], [10000, 3000, 500], "prévu, dépensé, et un poste non prévu reste visible");
  A.compta.PRIX = { pro: { saison: 3999 } }; const cot = A.compta.cotisations; A.compta.cotisations = () => 856;
  const Z = F.simuler(8000, "Publicité", B); assert.strictEqual(Z.restePoste, -1000, "dépassement du poste"); A.compta.cotisations = cot;
console.log("finance : OK (grand livre sans double compte, trésorerie prévue, budget)");
})().catch((e) => { console.error(e); process.exit(1); });
