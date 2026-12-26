/* Communication (b281) : chiffres de la page Ads, sans navigateur. Chiffres inventés. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} }; global.localStorage = { getItem: () => null, setItem() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-comm.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, $: () => ({}), esc: String, badge: String, toast() {}, confirmer: async () => true };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const c = A.comm.chiffresAds([{ budget: 100, depense: 80, impressions: 4000, clics: 100, resultats: 8 }, { budget: 50, depense: "20", impressions: 1000, clics: 0, resultats: 0 }, { budget: 30 }]);
assert.deepStrictEqual([c.n, c.budget, c.depense, c.impressions, c.clics, c.resultats], [3, 180, 100, 5000, 100, 8]);
assert.strictEqual(c.ctr, 2, "taux de clic : 100 clics sur 5 000 affichages"); assert.strictEqual(c.cpc, 1, "coût par clic : 100 € pour 100 clics"); assert.strictEqual(c.cpr, 12.5, "coût par résultat");
const vide = A.comm.chiffresAds([{ budget: 30, depense: 12 }]);
assert.deepStrictEqual([vide.ctr, vide.cpc, vide.cpr], [null, null, null], "aucun affichage, clic ni résultat : pas de rapport inventé (affiché « — »)");
assert.strictEqual(A.comm.chiffresAds([{ depense: -5, clics: "abc" }]).depense, 0, "valeur négative ou illisible : comptée zéro");
assert.deepStrictEqual(Object.keys(A.rendus).sort(), ["comclubs", "comm", "compubs"], "un seul planning : les pages qui n'étaient que le planning filtré sont retirées");
console.log("comm : OK (chiffres des publicités, un seul planning)");
