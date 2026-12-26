/* Rapports, visiteurs de la boutique : phrases calculées, jamais de division par zéro ni de comparaison avec une période non mesurée. */
const assert = require("node:assert"); global.window = {}; global.document = {};
require("../admin-bqstats.js"); const A = { esc: String, $: () => null, rendus: { rapports: async () => {} } }; window.RT_ADMIN_PAGES[0](A); const f = A.bqStats.phrases;
assert.equal(f(null), null); assert.equal(f({ jours: 7, depuis_le: null }), null);
const s = { jours: 7, depuis_le: "2020-01-01", maintenant: { panier: 10, paiement: 4 }, avant: { panier: 5 }, commandes: 3, paires: [["hoodie|sifflet", 2]], retours: { defaut: 1 } }, r = f(s);
assert.match(r.dits[0], /Sur 100 paniers ouverts, 30 /); assert.match(r.dits[1], /6 paniers .* 60 %/); assert.match(r.dits[2], /hoodie et sifflet/); assert.equal(r.chiffres[3].avant, 5);
assert.equal(f(Object.assign({}, s, { depuis_le: new Date().toISOString().slice(0, 10) })).chiffres[3].avant, null);
assert.match(f({ jours: 7, depuis_le: "2020-01-01", commandes: 0 }).dits[0], /pas encore mesuré/);
console.log("OK bqstats.test.js");
