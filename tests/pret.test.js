/* « Prêt à vendre » (b283) : ce que la page lit dans la réponse du serveur. Sans navigateur. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-pret.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, $: () => ({}), esc: String, badge: String }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const c = (cle, etat, bloquant, ventes) => ({ cle, etat, bloquant, texte: "T " + cle, aide: "", ventes });
const V = (L) => L.V.map((x) => [x.v, x.pret, x.reste, x.surveille]);
let L = A.pret.lecture({ ok: true, pret: false, ventes: { abonnements: false, boutique: true }, controles: [c("a", "vert", true), c("b", "rouge", true, ["abonnements"]), c("c", "orange", false), c("d", "vert", true, ["boutique"]), c("e", "bizarre", true, ["abonnements"])] });
assert.deepStrictEqual(V(L), [["abonnements", false, 2, 1], ["boutique", true, 0, 1]], "chaque vente a son verdict ; un contrôle sans liste vaut pour les deux ; un état inconnu bloquant compte comme pas prêt");
{ const O = A.pret.lecture({ ok: true, pret: true, ventes: { abonnements: true, boutique: true }, controles: [c("a", "vert", true), c("o", "orange", true)] });
  assert.deepStrictEqual(V(O), [["abonnements", true, 0, 1], ["boutique", true, 0, 1]], "un orange sur un contrôle bloquant avertit sans bloquer, comme sur le serveur"); }
assert.strictEqual(L.pret, false); assert.deepStrictEqual(L.V[0].raisons, ["T b", "T e"]);
assert.deepStrictEqual(L.C.map((x) => x.cle), ["b", "e", "c", "a", "d"], "le plus grave d'abord, les bloquants avant les autres");
L = A.pret.lecture({ ok: true, pret: true, ventes: { abonnements: true, boutique: true }, controles: [c("a", "vert", true), c("c", "orange", false)] });
assert.deepStrictEqual([L.pret, V(L)], [true, [["abonnements", true, 0, 1], ["boutique", true, 0, 1]]], "tout ce qui bloque est vert et le serveur dit prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: true, ventes: { abonnements: true, boutique: true }, controles: [c("a", "rouge", true, ["boutique"])] }).V[1].pret, false, "le serveur dit prêt mais un bloquant est rouge : la page ne dit pas prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: false, ventes: { abonnements: false, boutique: false }, controles: [c("a", "vert", true)] }).V[0].pret, false, "tout vert mais le serveur ne dit pas prêt : la page ne dit pas prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: true, controles: [c("a", "vert", true)] }).pret, false, "pas de verdict par vente dans la réponse : jamais prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: true, ventes: { abonnements: true, boutique: true }, controles: [] }).pret, false, "aucun contrôle rendu : jamais prêt");
assert.strictEqual(A.pret.lecture(null).pret, false);
console.log("pret : OK");
