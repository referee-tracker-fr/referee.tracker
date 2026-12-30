// Argent (30/12/2026) : période comparée, ventes de la boutique, trimestres, fichier pour la compta, paiements d'essai. Chiffres inventés, sans navigateur.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
global.window = global; window.RT_ADMIN_PAGES = []; (0, eval)(lire("admin-argent.js"));
const A = { esc: String, bq: { eurC: String }, rendus: {}, etatStripe: { essai: false }, docs: { jourParis: (d) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }) } };
window.RT_ADMIN_PAGES[0](A); const { avant, ecart, essai, ventesBoutique, trimestres, lignesCsv } = A.argent;

// Même durée : un mois en cours face au même nombre de jours, un mois fini face au mois entier, une année face à l'an dernier
const an = { du: "2027-01-01", au: "2027-12-31", mois: Array(12) }, mois = (m, der) => ({ du: m + "-01", au: m + "-" + der, mois: [m] }), bornes = (x) => [x.du, x.au];
assert.deepStrictEqual(bornes(avant(an, "2027-03-10")), ["2026-01-01", "2026-03-10"]);
assert.deepStrictEqual(bornes(avant(an, "2028-02-01")), ["2026-01-01", "2026-12-31"]);
assert.deepStrictEqual(bornes(avant(mois("2027-01", 31), "2027-01-15")), ["2026-12-01", "2026-12-15"]);
assert.deepStrictEqual(bornes(avant(mois("2027-02", 28), "2027-03-05")), ["2027-01-01", "2027-01-31"], "mois fini : le mois d'avant en entier");
assert.deepStrictEqual(bornes(avant(mois("2027-03", 31), "2027-03-30")), ["2027-02-01", "2027-02-28"], "jamais de 30 février");
assert.strictEqual(avant(an, "2026-12-31"), null, "période pas commencée");
const m1 = { nom: "le mois d'avant" };
assert.strictEqual(ecart(150, 100, m1), "↑ 50 % (le mois d'avant)"); assert.strictEqual(ecart(50, 100, m1), "↓ 50 % (le mois d'avant)");
assert.strictEqual(ecart(150, 0, m1), "rien le mois d'avant", "jamais de division par zéro"); assert.strictEqual(ecart(150, null, m1), ""); assert.strictEqual(ecart(0, 0, m1), "");

// Boutique : remboursement total, partiel, échange de taille, client fidèle, minuit à Paris
const c = (session, cree_le, email, total, plus) => Object.assign({ session, cree_le, email, total, rembourse: 0, statut: "livree", livraison: "relais", port: 399, lignes: [{ id: "tee", nom: "Tee", taille: "M", couleur: "noir", qte: 2, prix: 2200 }] }, plus);
const C = [c("cs_live_1", "2026-12-31T23:30:00Z", "a@example.com", 4799), c("cs_live_2", "2027-01-10T10:00:00Z", "A@example.com", 4799, { rembourse: 1000, statut: "remboursee_partiel", expediee_le: "2027-01-14T10:00:00Z", promo: "ESSAI10", remise: 480 }),
  c("cs_live_3", "2027-01-12T10:00:00Z", "b@example.com", 4799, { rembourse: 4799, statut: "remboursee", livraison: "domicile" }), c("cs_ech_4", "2027-01-15T10:00:00Z", "a@example.com", 0), c("cs_live_5", "2026-12-20T10:00:00Z", "b@example.com", 4799)];
const V = ventesBoutique(C, [{ motif: "defaut", cree_le: "2027-01-16T10:00:00Z" }, { motif: "question", cree_le: "2027-01-16T10:00:00Z" }], "2027-01-01", "2027-01-31");
assert.deepStrictEqual([V.n, V.brut, V.rembourse, V.net, V.panier], [3, 14397, 5799, 8598, 4799], "00 h 30 à Paris le 1er janvier compte en janvier ; l'échange ne compte pas");
assert.deepStrictEqual([V.articles, V.produits[0].qte, V.produits[0].ventes], [4, 4, 8800], "la commande remboursée en entier sort des produits");
assert.deepStrictEqual([V.clients, V.fideles, V.relais, V.domicile, V.delai], [2, 2, 2, 1, 4]);
assert.deepStrictEqual([V.codes.ESSAI10, V.motifs, V.mois], [{ n: 1, remise: 480 }, { defaut: 1 }, { "2027-01": 8598 }]);
const rien = ventesBoutique([], [], "2027-01-01", "2027-01-31"); assert.deepStrictEqual([rien.n, rien.net, rien.panier, rien.delai], [0, 0, null, null], "aucune commande : pas de panier moyen inventé");

// Trimestres et fichier : activités séparées, dépenses en positif, marque sur chaque ligne
const O = [{ le: "2027-03-31", compte: 706, v: 799, lib: "Paiement X", genre: "Abonnement", piece: "RT-1" }, { le: "2027-04-01", compte: 707, v: 4799, lib: "Paiement Y", genre: "Boutique" }, { le: "2027-04-02", compte: 707, v: -1000, lib: "Remboursement Y", genre: "Boutique remboursé" },
  { le: "2027-04-03", compte: 651, v: -2700, lib: "Outil", genre: "Outils", d: { id: 1 }, facture: false }, { le: "2026-12-31", compte: 706, v: 99999, lib: "Hors année", genre: "Abonnement" }];
const T = trimestres(O, "2027"); assert.deepStrictEqual(T.map((x) => [x.m, x.s, x.d]), [[0, 799, 0], [3799, 0, 2700], [0, 0, 0], [0, 0, 0]]);
const L = lignesCsv(O); assert.ok(L.every((x) => x.length === L[0].length));
assert.deepStrictEqual(L[1], ["31/03/2027", "Entrée", "Paiement X", "Abonnement", "Prestation de services", "Referee Tracker", 706, "RT-1", "facture Stripe", "7,99", "non"]);
assert.deepStrictEqual([L[3][1], L[3][4], L[3][9], L[4][4], L[4][8]], ["Sortie", "Vente de marchandises", "-10,00", "", "manquant"]);

// Clé de test posée : le livre rendu à toutes les pages est vide, et la page le dit ; vraie clé ou contrôle illisible : rien n'est caché
assert.strictEqual(essai(), ""); A.etatStripe.essai = true; assert.match(essai(), /mode essai/);
const src = lire("admin.js"), bloc = src.slice(src.indexOf("  const paiementFn = "), src.indexOf("  const livreRecettes = "));
const livre = async (pret) => { const f = async (u, o) => { const a = JSON.parse(o.body).action, j = a === "pret" ? pret : { ok: true, csv: "tete\nligne", detail: [1], lignes: 1, total: 5 }; return { ok: j.ok === true, status: 200, json: async () => j }; };
  return new Function("fetch", "SB_URL", "SB_KEY", "jeton", bloc + "; return livreJson('a','b');")(f, "", "", async () => ""); };
const cle = (texte) => ({ ok: true, controles: [{ cle: "stripe_cle", texte }] });
(async () => { const t = await livre(cle("La clé de Stripe est une clé de test.")); assert.deepStrictEqual([t.csv, t.detail, t.total, t.essai], ["tete", [], 0, true]);
  for (const p of [cle("Clé réelle de Stripe posée."), { ok: false }]) assert.strictEqual((await livre(p)).total, 5);
  console.log("OK argent.test.js"); })().catch((e) => { console.error(e); process.exit(1); });
