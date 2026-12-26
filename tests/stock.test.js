/* Stock (b242) : Code 128 des étiquettes (motifs, clé de contrôle, relecture des barres), sans navigateur. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [], addEventListener() {} }; global.document = { addEventListener() {}, body: { classList: { add() {}, remove() {} } } };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-stock.js"), "utf8"));
const A = { esc: (s) => String(s), bq: {}, SECTIONS: {}, rendus: {} }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const M = A.code128.motifs;
assert.strictEqual(M.length, 106, "106 motifs (0 à 105)");
M.forEach((m, i) => assert.strictEqual([...m].reduce((t, x) => t + Number(x), 0), 11, "motif " + i + " : 11 modules"));
assert.strictEqual(new Set(M).size, 106, "motifs tous différents");
// Clé : (104 + Σ rang × valeur) mod 103 — exemple calculé à la main : « PJJ123C » → 879 mod 103 = 55.
assert.deepStrictEqual(A.code128.symboles("PJJ123C"), [104, 48, 42, 42, 17, 18, 19, 35, 55]);
// Relecture : les barres dessinées redonnent les symboles (départ B, données, clé) puis l'arrêt.
for (const code of ["ART-00042", "ACH-2026-0007", "OF-2026-0001", "COL-2026-0012"]) {
  const svg = A.code128(code), xs = [...svg.matchAll(/<rect x="(\d+)" y="0" width="(\d)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const larg = []; for (let i = 0; i < xs.length; i++) { larg.push(xs[i][1]); if (i + 1 < xs.length) larg.push(xs[i + 1][0] - xs[i][0] - xs[i][1]); }
  const s = larg.join(""), lus = []; for (let i = 0; i + 6 <= s.length - 7; i += 6) lus.push(M.indexOf(s.slice(i, i + 6)));
  assert.strictEqual(s.slice(-7), "2331112", code + " : arrêt");
  assert.deepStrictEqual(lus, A.code128.symboles(code), code + " : relecture");
  assert.strictEqual(String.fromCharCode(...lus.slice(1, -1).map((v) => v + 32)), code);
}
assert.strictEqual(A.code128("é"), "", "caractère hors jeu B refusé");
console.log("stock : OK (Code 128 : motifs, clé, relecture)");
