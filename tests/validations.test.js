// Validation renforcée (b219) : les seuils déclenchent au bon moment, 0 = jamais.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global; window.RT_ADMIN_PAGES = [];
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-validations.js"), "utf8"));
const R = { rb_eur: 50, envoi_n: 5, prix_pct: 20, motif: true, delai_s: 5 }, A = { esc: String, regle: () => R }; window.RT_ADMIN_PAGES[0](A);
const S = A.seuils;
assert.strictEqual(S.rembourse(4999), false); assert.strictEqual(S.rembourse(5000), true, "50 € pile : validation");
assert.strictEqual(S.envoi(4), false); assert.strictEqual(S.envoi(5), true);
assert.strictEqual(S.prix(2500, 2000), true, "−20 %"); assert.strictEqual(S.prix(2500, 2100), false, "−16 %"); assert.strictEqual(S.prix(2500, 3000), false, "hausse"); assert.strictEqual(S.prix(0, 1000), false, "nouveau prix sans ancien");
R.rb_eur = 0; R.envoi_n = 0; R.prix_pct = 0; assert.ok(!S.rembourse(1e6) && !S.envoi(500) && !S.prix(5000, 1), "0 = jamais");
console.log("validations : OK (seuils de remboursement, d'envoi et de baisse de prix)");
