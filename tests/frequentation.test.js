/* Fréquentation du site (admin-frequentation.js), sans navigateur : jours sans visite remis à zéro, provenances regroupées, phrases sans division par zéro. Chiffres inventés. node tests/frequentation.test.js */
"use strict";
const assert = require("node:assert"); global.window = {}; require("../admin-frequentation.js");
const A = { rendus: {}, SECTIONS: {}, cache: {}, VZ: { n: String } }; window.RT_ADMIN_PAGES[0](A); const { modele, nomSource } = A.frequentation;
assert.deepStrictEqual(["direct", "", "www.google.fr", "google.com", "l.instagram.com", "m.facebook.com", "t.co", "www.basket.exemple.test", "bing.com", "youtu.be"].map(nomSource),
  ["Accès direct", "Accès direct", "Google", "Google", "Instagram", "Facebook", "X (Twitter)", "basket.exemple.test", "Bing", "YouTube"]);
const R = { du: "2027-01-01", au: "2027-01-05", total: 300, jours: [{ jour: "2027-01-02", vues: 100 }, { jour: "2027-01-04", vues: 200 }], pages: [{ chemin: "/", vues: 120 }, { chemin: "/tarifs.html", vues: 50 }],
  sources: [{ source: "google.com", vues: 90 }, { source: "direct", vues: 151 }, { source: "google.fr", vues: 60 }], appareils: { telephone: 200, ordinateur: 90, tablette: 10 },
  entonnoir: { tarifs: 50, panier: 10, inscription: 5 }, abonnements: { inscriptions: 2 }, boutique: { visite: 40, vue: 80, ajout: 10, panier: 6, paiement: 4, commandes: 2 } };
let m = modele(R);
assert.deepStrictEqual(m.jours.map((x) => x.vues), [0, 100, 0, 200, 0], "un jour sans visite vaut zéro, il ne disparaît pas"); assert.deepStrictEqual([m.total, m.moyenne, m.meilleur.jour, m.tel], [300, 60, "2027-01-04", 67]);
assert.deepStrictEqual(m.sources, [{ l: "Accès direct", v: 151 }, { l: "Google", v: 150 }], "google.com et google.fr : une seule ligne"); assert.strictEqual(m.pages[0].l, "/ (accueil)");
assert.deepStrictEqual(m.abo.map((x) => x.v), [50, 10, 5, 2]); assert.match(m.ditAbo, /Sur 100 pages Tarifs vues, 20 vont jusqu'au panier et 10 jusqu'à l'inscription\. 2 comptes ouverts/);
assert.deepStrictEqual(m.boutique.map((x) => x.v), [40, 80, 10, 6, 4, 2]); assert.match(m.ditBq, /25 ajoutent un article, 10 lancent le paiement et 5 paient/);
// Rien de mesuré : aucune division par zéro, aucun chiffre inventé.
m = modele({ du: "2027-01-01", au: "2027-01-02", total: 0, jours: [], pages: [], sources: [], appareils: {}, entonnoir: {}, abonnements: null, boutique: null });
assert.deepStrictEqual([m.total, m.moyenne, m.tel, m.boutique, m.abo.length], [0, 0, null, null, 3]); assert.match(m.ditAbo, /Personne n'a vu/); assert.match(m.ditBq, /pas encore posés/);
assert.match(modele(Object.assign({}, R, { boutique: { visite: 0 } })).ditBq, /Aucune visite de la boutique/);
console.log("OK frequentation.test.js");
