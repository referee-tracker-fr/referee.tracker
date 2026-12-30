/* Question du trimestre : bilan de la console (admin-satisfaction.js) et règle « une seule question à la fois » de l'app (rt-auth.js), sans navigateur. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
global.window = { RT_ADMIN_PAGES: [] }; (0, eval)(lire("admin-satisfaction.js"));
const A = { SECTIONS: {}, rendus: {}, esc: String, VZ: { n: String } }; window.RT_ADMIN_PAGES.forEach((f) => f(A)); const { bilan } = A.satisfaction, t = (t, n, moyenne) => ({ t, n, moyenne, notes: Array(11).fill(0) });
let B = bilan(undefined, "2026-12-30"); assert.deepStrictEqual([B.c.t, B.c.n, B.moyenne, B.total], ["2026-T4", 0, null, 0], "rien de posé : rien d'inventé");
B = bilan([t("2026-T4", 4, 9.5)], "2026-12-30"); assert.strictEqual(B.moyenne, null, "4 réponses : trop peu pour conclure"); assert.strictEqual(B.surs.length, 0);
B = bilan([t("2026-T2", 9, 6), t("2026-T3", 6, 7), t("2026-T4", 3, 1), t("2027-T1", 5, 8.2)], "2027-01-01"); assert.deepStrictEqual([B.moyenne, B.avant.t, B.ecart, B.total], [8.2, "2026-T3", 1.2, 23], "comparé au dernier trimestre qui a assez de réponses");

// Dans l'app : le questionnaire bêta et la carte ne se montrent jamais la même semaine.
const src = lire("rt-auth.js"), i = src.indexOf("function questionLibre_"), fin = src.indexOf("\n", src.indexOf("function questionVue_")), mem = {};
global.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
const { questionLibre_, questionVue_ } = (0, eval)("(function () {" + src.slice(i, fin) + "\nreturn { questionLibre_, questionVue_ }; })()"), J = 864e5;
assert.ok(questionLibre_("satisfaction")); questionVue_("beta");
assert.ok(!questionLibre_("satisfaction"), "questionnaire bêta montré aujourd'hui"); assert.ok(questionLibre_("beta"), "la même question peut revenir"); assert.ok(!questionLibre_("satisfaction", Date.now() + 6 * J)); assert.ok(questionLibre_("satisfaction", Date.now() + 8 * J));
assert.ok(/avisBeta_\(\)\.then\(satisfaction_\)/.test(src), "le questionnaire bêta passe d'abord");
console.log("satisfaction : OK (trop peu de réponses, comparaison, une seule question à la fois)");
