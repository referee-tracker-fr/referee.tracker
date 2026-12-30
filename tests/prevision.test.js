/* Prévision des ventes (admin-prevision.js), sans navigateur. Commandes inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-prevision.js"), "utf8"));
const jr = (d) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const A = { esc: String, badge: String, bq: {}, VZ: {}, argent: { ventesBoutique: (C, _s, du, au) => { const P = {}; C.filter((c) => c.statut !== "remboursee" && jr(c.cree_le) >= du && jr(c.cree_le) <= au).forEach((c) => c.lignes.forEach((l) => { (P[l.id] = P[l.id] || { id: l.id, qte: 0 }).qte += l.qte; })); return { produits: Object.values(P) }; } } };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const calc = (o) => A.prevision.calculer(Object.assign({ commandes: [], fiches, stock: [], R, auj: "2026-12-30" }, o)), rayon = (P, c) => P.rayons.find((r) => r.cat === c);
const R = { m1: 60, m2: 90, m3: 80, m4: 100, m5: 110, m6: 90, m7: 50, m8: 120, m9: 170, m10: 130, m11: 80, m12: 120, r_equip: 30 }, fiches = { sifflet: { cat: "equip" }, cordon: { cat: "equip" }, tee: { cat: "sport" }, cache: { cat: "equip", visible: false } };
const vente = (jour, id, qte, plus) => Object.assign({ cree_le: jour + "T10:00:00Z", session: "cs_live_1", statut: "livree", lignes: [{ id, qte }] }, plus);

// Aujourd'hui : aucune vente. Rien d'inventé, tout est marqué hypothèse.
let P = calc({ R: Object.assign({}, R, { r_equip: 0 }) }); assert.ok(P.vide, "aucune estimation, aucune vente : aucun nombre de pièces"); assert.strictEqual(P.profil.mesure, false);
P = calc({}); assert.deepStrictEqual(P.mois, ["2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06"]); assert.deepStrictEqual(rayon(P, "equip").qte, [18, 27, 24, 30, 33, 27]); assert.strictEqual(rayon(P, "equip").mesure, false); assert.strictEqual(rayon(P, "sport").base, null, "rayon sans estimation : inconnu, pas zéro");

// Stock : la date limite retire le délai du fournisseur ; délai inconnu, tout est dit ; article à la commande, rien à acheter d'avance.
const s = (id, position, dMoy, plus) => ({ v: { article_id: id }, a: Object.assign({ nom: id }, plus), position, dMoy, securite: 2 });
P = calc({ stock: [s("sifflet", 14, 10), s("cordon", 14, null), s("tee", 0, 3, { a_la_commande: true }), s("cache", 5, 3)] }); const a = (id) => P.articles.find((x) => x.id === id);
assert.strictEqual(a("sifflet").etat, "avant"); assert.strictEqual(a("sifflet").rupture, "2027-02-06", "15 pièces par mois normal : 0,6 le 31 décembre, 9 en janvier, puis 0,48 par jour ; sous 2 le 6 février"); assert.strictEqual(a("sifflet").le, "2027-01-27"); assert.strictEqual(a("sifflet").manque, 69);
assert.strictEqual(a("cordon").etat, "delai"); assert.ok(!a("tee")); assert.strictEqual(a("cache").etat, "tient", "article masqué : aucune vente prévue");
P = calc({ stock: [s("sifflet", 14, 60)] }); assert.strictEqual(a("sifflet").etat, "maintenant");
P = calc({ stock: [s("sifflet", 500, 10)] }); assert.strictEqual(a("sifflet").etat, "tient");

// Assez de vraies ventes : le niveau est mesuré, et ramené à un mois normal.
const auto = []; for (let j = 1; j <= 30; j++) auto.push(vente("2026-09-" + String(j).padStart(2, "0"), "sifflet", 1)); for (let j = 1; j <= 26; j++) auto.push(vente("2026-10-" + String(j).padStart(2, "0"), "sifflet", 1));
P = calc({ commandes: auto, auj: "2026-10-31" }); assert.ok(rayon(P, "equip").mesure); assert.strictEqual(Math.round(rayon(P, "equip").base * 100) / 100, Math.round((56 / 3) * 100) / 100, "56 pièces pour 1,7 + 1,3 mois normaux"); assert.strictEqual(P.profil.mesure, false, "deux mois ne disent rien de l'année");
P = calc({ commandes: auto.slice(0, 19), auj: "2026-12-30" }); assert.strictEqual(rayon(P, "equip").mesure, false, "19 pièces : encore l'hypothèse");
P = calc({ commandes: auto.map((c) => Object.assign({}, c, { statut: "remboursee" })), auj: "2026-12-30" }); assert.strictEqual(rayon(P, "equip").mesure, false, "remboursées : pas des ventes");

// Douze mois pleins : la forme de l'année est mesurée.
const an = Array.from({ length: 13 }, (_, i) => vente(new Date(Date.UTC(2025, 10 + i, 1)).toISOString().slice(0, 10), "sifflet", i === 10 ? 20 : 5));
P = calc({ commandes: an, auj: "2026-12-30" }); assert.ok(P.profil.mesure); assert.strictEqual(P.profil.v.indexOf(Math.max(...P.profil.v)), 8, "le plus fort : septembre");
console.log("prevision : OK (hypothèse et mesure séparées, date de rachat, délai inconnu, forme de l'année)");
