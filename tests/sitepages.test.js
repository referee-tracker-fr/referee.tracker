/* Site web › Modifier une page (b282) : adresse → fichier, et les modifications envoyées au serveur. Sans navigateur. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-sitepages.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, cache: {}, $: () => ({}), esc: String, badge: String, toast() {} }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
assert.deepStrictEqual(["/", "", "/tarifs.html", "/en/", "/en/pricing.html", "/boutique/"].map(A.site.fichier), ["index.html", "index.html", "tarifs.html", "en/index.html", "en/pricing.html", "boutique/index.html"]);
const M = [{ i: 4, texte: "Bonjour" }, { i: 9, texte: "Prix : 5 €" }, { i: 12, texte: "Inchangé" }, { i: 15, texte: "Vidé" }];
assert.deepStrictEqual(A.site.modifsDe(M, { 4: "  Bonsoir  \n à tous ", 9: "Prix : 5 €", 15: "   " }), [{ i: 4, avant: "Bonjour", apres: "Bonsoir à tous" }], "seuls les textes vraiment changés partent ; un texte vidé ne part pas");
assert.deepStrictEqual(A.site.modifsDe(M, {}), []);
console.log("sitepages : OK");
