/* Site web › Modifier une page (b289) : adresse → fichier, contrôle des valeurs, changements en attente et leur envoi. Sans navigateur. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} }; global.addEventListener = () => {}; global.innerWidth = 1280;
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-sitepages.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, cache: {}, $: () => ({}), esc: String, badge: String, toast() {} }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const S = A.site;
assert.deepStrictEqual(["/", "", "/tarifs.html", "/en/", "/en/pricing.html", "/boutique/"].map(S.fichier), ["index.html", "index.html", "tarifs.html", "en/index.html", "en/pricing.html", "boutique/index.html"]);
const ok = (q, v) => S.defaut(q, v) === "";
assert.deepStrictEqual(["/tarifs.html", "#prix", "https://clips.referee-tracker.fr/", "mailto:contact@referee-tracker.fr", "//mal.test", "http://x.test", "javascript:alert(1)", "https://a@b.test", '/x"y', ""].map((v) => ok("lien", v)), [true, true, true, true, false, false, false, false, false, false]);
assert.deepStrictEqual([ok("texte", ""), ok("texte", "Arbitres FFBB"), ok("texte", "Bonjour"), ok("alt", ""), ok("alt", "Logo F.F.B.B.")], [false, false, true, true, false], "le site reste neutre ; un texte vide ne part pas, une description vide si");
const P = { morceaux: [{ i: 4, texte: "Bonjour" }, { i: 9, texte: "Prix : 5 €", lien: 8 }, { i: 12, texte: "Double" }, { i: 15, texte: "Double" }], liens: [{ i: 8, href: "tarifs.html" }], images: [{ i: 20, src: "/img/a.webp", alt: "" }] };
let M = new Map();
S.changer(P, M, "texte", 4, "  Bonsoir  \n à tous "); S.changer(P, M, "texte", 9, " Prix : 5 € "); S.changer(P, M, "lien", 8, "/panier.html"); S.changer(P, M, "image", 20, "(photo.jpg)", { fichier: "AAAA", vue: "data:x", l: 10, h: 20, nom: "photo.jpg" }); S.changer(P, M, "texte", 12, "Autre"); S.changer(P, M, "texte", 99, "x");
assert.deepStrictEqual(S.envoi(M), [{ quoi: "texte", i: 4, avant: "Bonjour", apres: "Bonsoir à tous" }, { quoi: "lien", i: 8, avant: "tarifs.html", apres: "/panier.html" }, { quoi: "image", i: 20, avant: "/img/a.webp", fichier: "AAAA", l: 10, h: 20 }, { quoi: "texte", i: 12, avant: "Double", apres: "Autre" }], "seul ce qui change vraiment part, sans le nom du fichier");
S.changer(P, M, "lien", 8, "tarifs.html"); assert.strictEqual(M.size, 3, "revenir à la valeur de la page enlève le changement");
// La page a changé en ligne : une ligne ajoutée au début décale tout, « Double » existe deux fois ailleurs → à refaire.
const N = { morceaux: [{ i: 4, texte: "Nouveau" }, { i: 7, texte: "Bonjour" }, { i: 16, texte: "Double" }, { i: 19, texte: "Double" }], liens: [], images: [{ i: 23, src: "/img/a.webp", alt: "" }] }, r = S.reposer(N, M);
assert.deepStrictEqual([[...r.M.keys()], r.perdus.map((x) => x.avant)], [["texte:7", "image:23"], ["Double"]]);
console.log("sitepages : OK");
