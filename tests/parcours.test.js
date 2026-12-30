/* Parcours des commandes (lot 2, 26/12/2026) : l'étape d'une commande d'après ses pièces et les bons ouverts. Données inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-parcours.js"), "utf8"));
const A = { esc: String, SECTIONS: {}, rendus: {}, bq: {} };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const etape = A.parcoursEtape, c = { session: "cs_test_1" };
const P = (o) => Object.assign({ a: null, s: false, r: false, m: false, x: false }, o);
const aucun = () => null, bon = { id: 7, numero: "ACH-0007", statut: "a_commander" }, couvert = (s, i) => (i === 0 ? bon : null);
assert.deepStrictEqual(etape(c, [P(), P()], aucun), { k: "commander", pieces: [0, 1] }, "payée, rien de fait : tout est à commander");
assert.deepStrictEqual(etape(c, [P(), P()], couvert), { k: "commander", pieces: [1] }, "une pièce sur un bon : seule l'autre reste à commander");
assert.deepStrictEqual(etape(c, [P(), P({ s: true, r: true })], couvert), { k: "attente", bons: [7] }, "bon pour l'une, stock pour l'autre : en attente du fournisseur");
assert.deepStrictEqual(etape(c, [P({ a: 3 }), P({ r: true })], aucun), { k: "attente", bons: [] }, "ancien achat de l'Atelier : en attente aussi");
assert.deepStrictEqual(etape(c, [P({ r: true }), P({ r: true, m: true })], aucun), { k: "floquer", pieces: [0] }, "tout reçu : à floquer ce qui ne l'est pas");
assert.deepStrictEqual(etape(c, [P({ r: true, m: true }), P({ x: true })], aucun), { k: "expedier" }, "pièce retirée ignorée : à expédier");
assert.strictEqual(etape(c, [P({ x: true })], aucun), null, "tout retiré : pas de carte");
assert.deepStrictEqual(etape(c, [P({ b: 9 }), P({ r: true })], aucun), { k: "attente", bons: [] }, "pièce marquée b (bon commandé, bon refermé ou hors liste) : en attente");
// Équipement : pris dans le stock tant qu'il y en a, sinon racheté chez son fournisseur
A.bq.fiche = () => ({ cat: "equip", fabrique: false, fournisseur: { nom: "A" } });
const X = [1, 2, 3].map((n) => ({ c: { session: "cs_" + n, lignes: [{ id: "sifflet", couleur: "noir", qte: 1 }] }, e: { k: "commander", pieces: [0] } })), tri = (m) => { const b = A.parcoursBesoins(X, m); return [b.stock.length, b.fournisseurs.reduce((t, f) => t + f.qte, 0)]; };
assert.deepStrictEqual([tri(new Map([["sifflet|noir|", 2]])), tri(new Map()), tri(null)], [[2, 1], [0, 3], [3, 0]], "2 en stock pour 3 commandes ; aucun ; inventaire pas lu");
A.bq.ENCOURS = ["payee"]; A.bq.lignesAt = (c) => c.l;
assert.strictEqual(A.parcoursLibre([{ article_id: "sifflet", couleur: "noir", taille: "", qte: 3 }], [{ statut: "payee", lignes: [{ id: "sifflet", couleur: "noir", qte: 2 }], l: [P({ r: true })] }, { statut: "expediee", lignes: [{ id: "sifflet", couleur: "noir", qte: 1 }], l: [P({ r: true })] }]).get("sifflet|noir|"), 1, "2 pièces reçues pour un client ne sont pas libres");
console.log("parcours : OK");
// Retours à traiter : Reçue → Acceptée → Colis en route → Contrôlé → Remboursé ou échangé
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-retours.js"), "utf8"));
window.RT_ADMIN_PAGES.slice(-1).forEach((f) => f(A));
const r = (statut, note) => A.retoursEtape({ statut, note })[0];
assert.deepStrictEqual([r("ouvert"), r("en_cours"), r("attente_retour"), r("attente_retour", "Contrôlé le 27/12/2026"), r("resolu")], ["recue", "acceptee", "route", "controle", "fini"]);
assert.strictEqual(A.retoursEtape({ statut: "attente_retour", note: "Contrôlé le 27/12/2026" })[4], "resolu", "après le contrôle : clore");
console.log("retours : OK");
