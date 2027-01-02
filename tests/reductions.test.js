/* Réductions de la boutique (admin-reductions.js), sans navigateur : état, refus (mêmes bornes que le serveur), bandeau du site posé avec la réduction, code promo sans plafond. node tests/reductions.test.js */
"use strict";
const assert = require("node:assert"); global.window = {}; require("../admin-reductions.js");
const A = { rendus: {}, SECTIONS: {}, cache: {} }; window.RT_ADMIN_PAGES[0](A); const X = A.bqReduc;
const T = Date.parse("2027-01-10T08:00:00Z"), J = 864e5, iso = (j) => new Date(T + j * J).toISOString(), r = (o) => Object.assign({ nom: "Soldes", pct: 20, debut: null, fin: T + 7 * J, articles: [] }, o);

// État : la fin n'est pas comprise (arrêtée « maintenant » = terminée).
assert.deepStrictEqual([{ debut: iso(1), fin: iso(2) }, { debut: iso(-1), fin: iso(2) }, { debut: iso(-2), fin: iso(0) }].map((x) => X.etat(x, T)[0]), ["À venir", "En cours", "Terminée"]);

// Refus : rien à dire quand tout est bon, sinon la première chose qui bloque.
assert.strictEqual(X.refus(r({}), [], T), ""); assert.strictEqual(X.refus(r({ debut: T - J, fin: T + 90 * J }), [], T), "", "un début passé compte comme maintenant : 90 jours pile");
for (const o of [{ nom: " x " }, { nom: "x".repeat(61) }, { pct: 4 }, { pct: 71 }, { pct: 12.5 }, { fin: null }, { fin: T - 1 }, { debut: T + 8 * J }, { fin: T + 91 * J }, { articles: "tee" }]) assert.ok(X.refus(r(o), [], T), JSON.stringify(o));
const hiver = { nom: "Hiver", debut: iso(-2), fin: iso(3), articles: ["hoodie"] };
assert.match(X.refus(r({}), [hiver], T), /Hiver/, "toute la boutique touche aussi le hoodie"); assert.match(X.refus(r({ articles: ["hoodie", "tee"] }), [hiver], T), /Hiver/);
assert.strictEqual(X.refus(r({ articles: ["tee"] }), [hiver], T), ""); assert.strictEqual(X.refus(r({ debut: T + 3 * J, articles: ["hoodie"] }), [hiver], T), "", "l'une finit quand l'autre commence");

// Bandeau du site : mêmes jours en heure de Paris ; une fin à minuit pile ne déborde pas sur le jour d'après.
let b = X.bandeau(r({ debut: Date.parse("2027-01-15T23:30:00Z"), fin: Date.parse("2027-01-31T23:00:00Z") }), T);
assert.deepStrictEqual([b.actif, b.ton, b.lien, b.pages, b.debut, b.fin, b.texte, b.texte_en], [true, "promo", "/boutique/", [], "2027-01-16", "2027-01-31", "−20 % sur toute la boutique", "20% off the whole shop"]);
b = X.bandeau(r({ articles: ["tee"], pct: 15 }), T); assert.deepStrictEqual([b.debut, b.fin, b.texte], ["2027-01-10", "2027-01-17", "−15 % sur une sélection d'articles"]);

// Code promo : même règle que le serveur (boutique.ts, refusPromoSansPlafond).
assert.deepStrictEqual([["pourcent", 99, ""], ["pourcent", 100, "50"], ["montant", 2000, ""], ["montant", 5000, "1"]].map((x) => X.refusPromo(...x)), ["", "", "", ""]);
assert.ok(X.refusPromo("pourcent", 100, "")); assert.ok(X.refusPromo("montant", 2001, null));
console.log("OK reductions.test.js");
