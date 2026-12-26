/* Site web › Référencement (b289) : sommes d'une période, comparaison avant / après, sens d'un mouvement. Sans navigateur. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-seo.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, cache: {}, $: () => ({}), esc: String, badge: String }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const { somme, avantApres, sens } = A.seo, jours = (du, n, f) => Array.from({ length: n }, (_, i) => ({ d: new Date(Date.parse(du + "T12:00:00Z") + i * 864e5).toISOString().slice(0, 10), clics: 1, impressions: 10, position: 5, ...(f ? f(i) : {}) }));
const J = jours("2026-11-01", 60);   // du 1er novembre au 30 décembre
assert.deepStrictEqual(somme(J, "2026-11-01", "2026-11-07"), { du: "2026-11-01", au: "2026-11-07", clics: 7, impressions: 70, ctr: 0.1, position: 5 });
assert.strictEqual(somme(J, "2026-10-31", "2026-11-07"), null, "période pas entièrement connue : pas de faux chiffre"); assert.strictEqual(somme(J, "2026-12-30", "2026-12-31"), null); assert.strictEqual(somme([], "2026-11-01", "2026-11-02"), null);
assert.strictEqual(somme(jours("2026-11-01", 2, (i) => (i ? { impressions: 30, position: 1 } : { impressions: 10, position: 9 })), "2026-11-01", "2026-11-02").position, 3, "position pondérée par les affichages");
assert.deepStrictEqual([somme(jours("2026-11-01", 1, () => ({ clics: 0, impressions: 0 })), "2026-11-01", "2026-11-01")].map((x) => [x.position, x.ctr])[0], [null, null], "sans affichage, position et taux inconnus");
// Mise à jour du 2 au 18 décembre : 12 jours publiés après → une semaine entière de chaque côté, sans les jours de la mise à jour.
const r = avantApres(J, "2026-12-02", "2026-12-18"); assert.deepStrictEqual([r.n, r.avant.du, r.avant.au, r.apres.du, r.apres.au], [7, "2026-11-25", "2026-12-01", "2026-12-19", "2026-12-25"]);
assert.deepStrictEqual(avantApres(J.slice(0, 53), "2026-12-02", "2026-12-18"), { attendre: "2026-12-28" }, "au 23 décembre : trop tôt");
// Une date simple : elle compte dans « après ».
const s = avantApres(J, "2026-11-20", "2026-11-20"); assert.deepStrictEqual([s.n, s.avant.du, s.avant.au, s.apres.du, s.apres.au], [14, "2026-11-06", "2026-11-19", "2026-11-20", "2026-12-03"], "28 jours demandés, 19 connus avant : deux semaines");
assert.strictEqual(avantApres(J, "2026-11-04", "2026-11-04"), null); assert.strictEqual(avantApres([], "2026-11-04", "2026-11-04"), null);
const x = (c, i, c0, i0) => ({ clics: c, impressions: i, av: { clics: c0, impressions: i0 } });
assert.deepStrictEqual([x(5, 1, 3, 9), x(1, 9, 3, 1), x(2, 9, 2, 1), x(2, 1, 2, 1), { clics: 3, impressions: 1 }].map(sens), ["Monte", "Baisse", "Monte", "Stable", "Stable"]);
console.log("seo : OK");
