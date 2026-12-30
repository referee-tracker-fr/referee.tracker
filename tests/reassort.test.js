/* Stock (30/12/2026) : réservé, disponible, en commande, stock de sécurité, point de commande et quantité conseillée, sans navigateur. Données inventées.
   La règle n'existe plus qu'une fois : A.approvisionner (admin-stock.js) ; le bon se crée avec les quantités de l'écran (erp.bon.preparer). */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
for (const f of ["admin-stock.js", "admin-achats.js"]) (0, eval)(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const A = { esc: String, SECTIONS: {}, rendus: {}, cache: {}, bq: {} };
window.RT_ADMIN_PAGES.forEach((f) => { try { f(A); } catch (e) { /* le reste de la page a besoin du navigateur */ } });
const auj = "2027-06-30", F = [{ id: 1, nom: "A", delai_j: 4 }, { id: 2, nom: "B", delai_j: null }];
const v = (id, qte, a, plus) => Object.assign({ id, code: "ART-0000" + id, article_id: "s" + id, couleur: "noir", taille: "", qte, erp_articles: Object.assign({ nom: "Sifflet", a_la_commande: false, seuil: 5, fournisseur_id: 1, fournisseurs: { nom: "A" } }, a) }, plus);
const faire = (o) => A.approvisionner(Object.assign({ bons: [], mouvements: [], commandes: [], fournisseurs: F, auj }, o));
const un = (variante, o) => faire(Object.assign({ variantes: [variante] }, o))[0];
const sorties = (id, L, debut) => [{ le: debut || "2027-05-01T10:00:00Z", qte: 50, type: "reprise", erp_variantes: { code: "ART-0000" + id } }].concat(L.map(([le, n, type]) => ({ le: le + "T10:00:00Z", qte: -n, type: type || "expedition", erp_variantes: { code: "ART-0000" + id } })));

// ---- pas d'historique : la valeur choisie à la main sert de point de commande
let x = un(v(1, 9)); assert.deepStrictEqual([x.point, x.securite, x.calcule, x.conseil], [5, 5, false, 0], "au-dessus : rien à racheter");
assert.match(x.manque, /0 sortie\(s\) en 0 jour/, "l'écran dit ce qui manque");
assert.strictEqual(un(v(1, 5)).conseil, 5, "au point de commande : on rachète pour remonter à deux fois le point");
assert.strictEqual(un(v(1, 2)).conseil, 8); assert.strictEqual(un(v(1, 1, { seuil: null })).point, null, "aucune valeur choisie : pas de point de commande, rien d'inventé"); assert.strictEqual(un(v(1, 1, { seuil: null })).conseil, 0);
assert.strictEqual(un(v(1, 2, {}, { seuil: 1 })).conseil, 0, "la valeur de la variante passe avant celle de l'article");
assert.strictEqual(un(v(1, 0, { seuil: 0 })).conseil, 0, "seuil 0 : pas d'alerte");

// ---- réservé, disponible, en commande
const L = (o) => Object.assign({ a: null, s: false, r: false, m: false }, o), cmd = (...l) => [{ lignes: l.map(() => ({ id: "s1", couleur: "noir", qte: 2 })), l }];
x = un(v(1, 10), { commandes: cmd(L(), L({ r: true }), L({ s: true, r: true }), L({ r: true, m: true }), L({ x: true })) });
assert.deepStrictEqual([x.reserve, x.dispo, x.conseil], [4, 6, 0], "prises en stock, floquées, retirées : plus réservées");
const bon = (statut, qte, recu) => [{ statut, fournisseur_id: 1, erp_bon_lignes: [{ variante_id: 1, qte, recu }] }];
for (const s of ["prepare", "a_commander", "commande", "recu_partiel"]) assert.deepStrictEqual([un(v(1, 2), { bons: bon(s, 8, 1) }).enCommande, un(v(1, 2), { bons: bon(s, 8, 1) }).conseil], [7, 0], s + " : déduit, jamais commandé deux fois");
for (const s of ["recu", "facture", "abandonne"]) assert.strictEqual(un(v(1, 2), { bons: bon(s, 8, 0) }).conseil, 8, s + " : n'arrive plus");
assert.strictEqual(un(v(1, 2), { bons: bon("a_commander", 8, 0) }).conseil, 0, "un second clic ne recrée rien");
x = un(v(1, 0, { a_la_commande: true, seuil: 5 }), { commandes: cmd(L()) }); assert.deepStrictEqual([x.dispo, x.point, x.conseil], [-2, null, 2], "à la commande : seulement ce qui manque aux clients");

// ---- assez d'historique : la formule. 60 jours, 30 sorties (0,5 par jour), au plus 4 en un jour ; livraisons en 2 et 6 jours (moyenne 4)
const J = ["2027-05-03", "2027-05-10", "2027-05-17", "2027-05-24", "2027-06-01", "2027-06-08", "2027-06-15"].map((d) => [d, 4]).concat([["2027-06-20", 1], ["2027-06-20", 1]]);
const bons = [["2027-05-01", "2027-05-03"], ["2027-05-10", "2027-05-16"]].map(([c, r]) => ({ statut: "recu", fournisseur_id: 1, commande_le: c + "T08:00:00Z", recu_le: r + "T18:00:00Z", erp_bon_lignes: [] }));
x = un(v(1, 24), { mouvements: sorties(1, J), bons });
assert.deepStrictEqual([x.calcule, x.moy, x.dMoy, x.securite, x.point], [true, 0.5, 4, 22, 24], "sécurité = 4 × 6 − 0,5 × 4 = 22 ; point = 0,5 × 4 + 22 = 24");
assert.strictEqual(x.conseil, 24, "à 24, on rachète 24"); assert.strictEqual(x.tient, 48, "24 pièces ÷ 0,5 par jour");
assert.deepStrictEqual([un(v(1, 24), { mouvements: sorties(1, J) }).point], [16], "aucune livraison : délai annoncé (4 jours) pour la moyenne et le maximum");
x = un(v(1, 24, { fournisseur_id: 2 }), { mouvements: sorties(1, J) }); assert.deepStrictEqual([x.calcule, x.manque, x.point], [false, "délai du fournisseur inconnu", 5], "sans délai : la valeur choisie");
assert.strictEqual(un(v(1, 24), { mouvements: sorties(1, J.map(([d, n]) => [d, n, "inventaire"])) }).calcule, false, "une correction d'inventaire n'est pas une vente");
assert.strictEqual(un(v(1, 24), { mouvements: sorties(1, [["2027-06-20", 9]], "2027-06-15T10:00:00Z") }).calcule, false, "15 jours d'historique : trop court");
assert.deepStrictEqual(faire({ variantes: [] }), []);

// ---- liste à copier
assert.strictEqual(A.achats.listeTxt([{ qte: 1, ref: "K1", article: "Tee", taille: "M" }, { qte: 2, ref: "K1", article: "Tee", taille: "M" }, { qte: 1, ref: "", article: "Sac" }]), "3\tK1\tTee\tM\n1\tSac", "mêmes pièces additionnées");
console.log("stock : OK (réservé, disponible, sécurité, point de commande, quantité conseillée, liste)");
