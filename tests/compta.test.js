/* Compta (30/12/2026) : LUMIVEL et la marque ensemble, charges sans double compte, conclusions, points forts et faibles, parcours d'achat, trésorerie. Chiffres inventés. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} }; const LS = {}; global.localStorage = { getItem: (k) => LS[k] ?? null, setItem: (k, v) => (LS[k] = v), removeItem: (k) => delete LS[k] };
for (const f of ["admin-gestion.js", "admin-documents.js", "admin-finance.js", "admin-ca.js", "admin-argent.js", "admin-caventes.js"]) (0, eval)(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const C0 = { taux_m: 12.4, taux_s: 21.4, acre: false, acre_pct: 25, liberatoire: false, rythme: "trimestre", creation: "", pl_micro: 203100, pl_services: 83600, pl_tva: 85000, pl_tva_s: 37500, pl_tva_maj: 93500, pl_tva_maj_s: 41250 };
let CFG = [], connue = true, offres = null, livre = {};
const eurC = (c) => (c / 100).toFixed(2) + " €", A = { SECTIONS: {}, rendus: {}, cache: {}, VZ: {}, esc: String, badge: String, bq: { eurC, charger: async () => livre.boutique }, aFaire: { ajouter() {} }, jourIso: () => "2027-06-15", regle: () => C0, mesure: (v) => (v == null ? "pas encore mesuré" : v),
  admin: async (a, b) => { if (a === "config.get") return { data: CFG }; if (a === "config.set") { if (!connue) throw new Error("Clé de configuration inconnue"); CFG = [{ cle: b.cle, valeur: b.valeur }]; return {}; } if (a === "offres.bilan") { if (!offres) throw new Error("Action inconnue"); return { data: offres }; } if (a === "erp.bons.liste") return { data: livre.bons }; if (a === "compta.depenses.liste") return { data: livre.dep }; throw new Error("Action inconnue"); } };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const K = A.compta;
(async () => {
  // LUMIVEL : rien de saisi ne vaut pas zéro ; la nature range le montant ; une seule déclaration pour les deux activités.
  await K.lireEntreprise(); assert.strictEqual(K.lumiMois("2027-04"), undefined); assert.deepStrictEqual(K.autres(2027), { m: 0, s: 0, l: 0 });
  assert.strictEqual(await K.ecrireEntreprise({ lumivel: { nature: "l", mois: { "2027-04": 100000, "2027-05": 0, "2026-12": 500 } } }), true);
  assert.deepStrictEqual(K.autres(2027), { m: 0, s: 0, l: 100000 }); assert.strictEqual(K.lumiMois("2027-05"), 0);
  const T = [{ cle: "2027-04", nom: "Avril", m: 1000, s: 2000 }, { cle: "2027-05", nom: "Mai", m: 0, s: 0 }], TE = K.avecLumivel(T); assert.deepStrictEqual(TE.map((x) => [x.m, x.s, x.l]), [[1000, 2000, 100000], [0, 0, 0]]); assert.strictEqual(T[0].l, undefined, "les mois de la marque ne bougent pas");
  assert.strictEqual(K.cotisations({ m: 0, s: 0, l: 100000 }), 25800, "libéral : 25,6 % + 0,2 % de formation"); assert.strictEqual(K.cotisations({ m: 10000, s: 10000 }), 3380, "sans libéral : inchangé");
  const pl = Object.fromEntries(K.plafonds(2027).map((x) => [x[0], x[2]({ m: 10, s: 20, l: 5 })])); assert.strictEqual(pl["Plafond micro, total"], 35); assert.strictEqual(pl["Plafond micro, services"], 25, "le libéral compte dans le plafond des services");
  connue = false; assert.strictEqual(await K.ecrireEntreprise({ banque: { solde: 5000, le: "2027-06-14" } }), false, "serveur pas à jour : gardé sur l'appareil, et on le dit"); assert.ok(LS.rt_admin_entreprise); assert.strictEqual(K.entreprise().lumivel.nature, "l", "le solde n'efface pas LUMIVEL"); connue = true;
  CFG = [{ cle: "admin.entreprise", valeur: { lumivel: { nature: "autre", mois: {} } } }]; A.cache.config = null; await K.lireEntreprise(); assert.strictEqual(K.entreprise().lumivel.nature, "", "nature inconnue : jamais supposée");

  // Charges : une commande fournisseur compte une fois, sa facture jamais en plus.
  const bon = (id, statut, x) => Object.assign({ id, numero: "BC-" + id, statut, fournisseurs: { nom: "F" }, commande_le: "2027-03-0" + id, factures: [] }, x);
  livre = { boutique: { commandes: [], achats: [{ id: 1, statut: "recu", cout: 1500, cree_le: "2027-02-01" }, { id: 2, statut: "commande", cout: null, cree_le: "2027-02-02" }, { id: 3, statut: "annule", cout: 900, cree_le: "2027-02-03" }, { id: 4, statut: "recu", cout: null, cree_le: "2027-02-04" }] },
    bons: [bon(5, "commande", { total: 7000 }), bon(6, "a_commander", { total: 9999 }), bon(7, "recu", { total: 1500, ancien_achat_id: 1 }), bon(8, "recu", { total: null, factures: [{ id: 13 }] })],
    dep: [{ id: 10, le: "2027-02-05", montant: 1500, achat_id: 1, statut: "ok" }, { id: 11, le: "2027-02-06", montant: 800, achat_id: 2, statut: "ok", justificatif: true }, { id: 12, le: "2027-02-07", montant: 900, achat_id: 3, statut: "ok" }, { id: 13, le: "2027-03-09", montant: 400, statut: "ok" }, { id: 14, le: "2027-03-10", montant: 1299, statut: "ok", cat: "Hébergement" }, { id: 15, le: "2027-03-11", montant: 50, statut: "ok", justificatif: true, cat: "Achats boutique (justificatif)" }] };
  const Ch = await K.charges(true);
  assert.deepStrictEqual(Ch.achats.map((a) => [a.id, a.cout, a.facture]), [[1, 1500, true], [2, 800, true], [4, null, false], ["b5", 7000, false], ["b8", 400, true]], "payé, sinon facture ; bon du stock compté ; bon lié à un achat, à commander ou annulé : pas compté");
  assert.deepStrictEqual(Ch.dep.filter(K.compte).map((d) => d.id), [12, 14], "facture d'une commande : jamais en plus ; celle d'un achat annulé compte, elle a été payée");
  assert.deepStrictEqual(Ch.dep.filter(K.orpheline).map((d) => d.id), [15], "facture d'achat rattachée à rien : signalée");
  assert.strictEqual(K.listeCharges(Ch).filter((d) => d.auto).length, 5); assert.deepStrictEqual(K.listeCharges(Ch).filter((d) => d.auto && K.sansPiece(d)).map((d) => d.id), ["ab5"], "commande sans facture : réclamée ; sans montant : à vérifier, pas deux fois");

  // Conclusions du tableau de bord : trois au plus, aucune comparaison inventée.
  const D = { entre: 12000, sorti: 3000, coti: 2000, avant: 10000, avNom: "le mois d'avant", src: [["Abonnements", 9000], ["Boutique", 3000]], poste: ["Hébergement", 2000] }, c = A.ca.conclusions(D);
  assert.strictEqual(c.length, 3); assert.match(c[0].t, /20.% de plus/); assert.match(c[1].t, /75.% de tes ventes, devant Boutique/); assert.match(c[2].t, /<b>58.€<\/b>/);
  assert.ok(!A.ca.conclusions(Object.assign({}, D, { avant: null })).some((x) => /plus<|moins</.test(x.t))); assert.match(A.ca.conclusions(Object.assign({}, D, { sorti: 20000 }))[2].t, /il manque <b>100.00 €/);
  assert.deepStrictEqual(A.ca.conclusions({ entre: 0, sorti: 0, coti: 0, avant: null, src: [], poste: null }), []);

  // Parcours d'achat : une étape pas comptée reste « pas mesurée » ; sous 20 gestes, aucune conclusion.
  const { entonnoir, forces } = A.caventes; assert.strictEqual(entonnoir(null), null); assert.strictEqual(entonnoir({ depuis_le: null }), null);
  let e = entonnoir({ depuis_le: "2027-05-01", maintenant: { visite: 500, panier: 60, paiement: 20 }, commandes: 15 }); assert.strictEqual(e.blocage.a, "Paiements commencés"); assert.strictEqual(e.blocage.pct, 33); assert.strictEqual(e.abandon, 75);
  e = entonnoir({ depuis_le: "2027-05-01", maintenant: { ajout: 10, paiement: 4 }, commandes: 3 }); assert.strictEqual(e.etapes[0].v, null); assert.strictEqual(e.etapes[1].pct, null); assert.strictEqual(e.blocage, null); assert.strictEqual(e.abandon, null);
  // Points forts et faibles : rien sans preuve.
  assert.deepStrictEqual(forces({ src: [], avant: null, V: null, invendus: [], ent: null, abo: null }), { forts: [], faibles: [] });
  const V = { produits: [{ nom: "Sweat", qte: 6 }, { nom: "Sifflet", qte: 2 }], articles: 8, clients: 6, fideles: 2, n: 8, motifs: { echange: 2 }, delai: 8 }, f = forces({ src: [["Boutique", 9000], ["Abonnements", 1000]], avant: { Boutique: 5000, Abonnements: 2000 }, V, invendus: [{ nom: "Tasse", vues: 40 }], ent: null, abo: null });
  assert.deepStrictEqual(f.forts.map((x) => x.t), ["Boutique rapporte le plus", "Boutique progresse", "Sweat part le mieux", "Des clients reviennent"]); assert.match(f.faibles[0].t, /Abonnements recule/); assert.match(f.faibles[1].p, /regardé mais pas acheté/); assert.match(f.faibles[2].p, /guide des tailles/);

  // Argent non touché : serveur muet = « pas encore mesuré », sauf les remises de la boutique, déjà connues.
  let N = await A.argent.nonTouche({ du: "2027-01-01", au: "2027-01-31" }, { remises: 700 }); assert.deepStrictEqual([N.total, N.manque], [700, 3]); offres = { remises_boutique: 700, remises_abonnements: 0, mois_offerts: 1500, parrainage: "x" };
  N = await A.argent.nonTouche({ du: "2027-01-01", au: "2027-01-31" }, null, true); assert.deepStrictEqual(N.L.map((x) => x.v), [700, 0, 1500, null]); assert.strictEqual(N.total, 2200);

  // Trésorerie : le solde avance de mois en mois, les cotisations tombent à l'échéance ; sans solde, rien n'est inventé.
  CFG = []; A.cache.config = null; for (const k in LS) delete LS[k]; await K.lireEntreprise();
  const E = ["2027-03-10", "2027-04-10", "2027-05-10"].map((le) => ({ le, compte: 706, v: 30000 })), jour = Date.parse("2027-06-15T10:00:00Z"), P = A.finance.prevision(E, jour, { n: 6, solde: 100000, periodes: K.periodes });
  assert.strictEqual(P.length, 6); assert.deepStrictEqual(P.map((x) => x.coti), [0, 19260, 0, 0, 19260, 0], "juillet : avril, mai et juin ; octobre : juillet à septembre"); assert.strictEqual(P[5].fin, 100000 + 6 * 30000 - 38520); assert.strictEqual(A.finance.prevision(E, jour, { n: 6 })[0].fin, null);
  assert.strictEqual(A.finance.aGarder([{ cle: "2027-02", m: 0, s: 10000, l: 0 }, { cle: "2027-04", m: 0, s: 10000, l: 0 }], [{ quoi: "T1", mois: ["2027-01", "2027-02", "2027-03"] }, { quoi: "T2", mois: ["2027-04", "2027-05", "2027-06"] }], ["T1"]), 2140, "le trimestre déjà déclaré n'est plus à garder");
  const al = A.finance.alerteTreso; assert.strictEqual(al({ dispo: 100, garder: 500 })[0], "urg"); assert.strictEqual(al({ dispo: 900, garder: 500, P: [{ mois: "août", fin: -10 }] })[0], "urg"); assert.strictEqual(al({ dispo: 900, garder: 500, P: null })[0], "ok"); assert.strictEqual(al({ dispo: null, garder: 0 })[0], "info");
  assert.strictEqual(A.finance.compteDe("Achats boutique"), 607); assert.deepStrictEqual(A.finance.resumeServices([{ etat: "paye", rythme: "mois", montant: 1000, prochaine: "2027-07-01", nom: "a" }, { etat: "paye", rythme: "an", montant: 1200, prochaine: "2027-06-20", nom: "b" }, { etat: "prevu", rythme: "mois", montant: 500 }], "2027-06-15").paye, 1100);
  console.log("OK compta.test.js");
})().catch((x) => { console.error(x); process.exit(1); });
