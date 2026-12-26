/* « Prêt à vendre » (b283) : ce que la page lit dans la réponse du serveur. Sans navigateur. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-pret.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, $: () => ({}), esc: String, badge: String }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const c = (cle, etat, bloquant) => ({ cle, etat, bloquant, texte: "T " + cle, aide: "" });
let L = A.pret.lecture({ ok: true, pret: false, controles: [c("a", "vert", true), c("b", "rouge", true), c("c", "orange", false), c("d", "orange", true), c("e", "bizarre", true)] });
assert.deepStrictEqual([L.pret, L.reste, L.surveille], [false, 3, 1], "bloquants pas verts : rouge, orange bloquant, état inconnu ; l'orange non bloquant est seulement à surveiller");
assert.deepStrictEqual(L.C.map((x) => x.cle), ["b", "e", "d", "c", "a"], "le plus grave d'abord, les bloquants avant les autres");
L = A.pret.lecture({ ok: true, pret: true, controles: [c("a", "vert", true), c("c", "orange", false)] });
assert.deepStrictEqual([L.pret, L.reste, L.surveille], [true, 0, 1], "tout ce qui bloque est vert et le serveur dit prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: true, controles: [c("a", "rouge", true)] }).pret, false, "le serveur dit prêt mais un bloquant est rouge : la page ne dit pas prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: false, controles: [c("a", "vert", true)] }).pret, false, "tout vert mais le serveur ne dit pas prêt : la page ne dit pas prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: true, controles: [] }).pret, false, "aucun contrôle rendu : jamais prêt");
assert.strictEqual(A.pret.lecture(null).pret, false);
console.log("pret : OK");
