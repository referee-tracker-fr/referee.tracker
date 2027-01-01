/* b307 — « Pages en préparation » : la console annonce exactement ce que le site voilera (tout ce qui commence par l'adresse cochée). */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-applis.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, cache: {}, esc: String, aFaire: { ajouter() {} }, reglages: { ajouter() {} } }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const v = A.prep.voileeSelon, pages = ["/", "/tarifs.html", "/boutique/", "/boutique/polo.html", "/en/", "/cgv.html"], quoi = (P) => pages.filter((u) => v(P, u));
assert.deepStrictEqual(quoi({ pages: ["/boutique/"] }), ["/boutique/", "/boutique/polo.html"]);
assert.deepStrictEqual(quoi({ pages: ["/"] }), pages.filter((u) => u !== "/cgv.html"), "cocher l'accueil voile tout, sauf les pages obligatoires");
assert.deepStrictEqual(quoi({ pages: ["*"], exclues: ["/tarifs.html"] }), ["/", "/boutique/", "/boutique/polo.html", "/en/"]);
assert.deepStrictEqual(quoi({ pages: [] }), []);
console.log("site en préparation : OK");
