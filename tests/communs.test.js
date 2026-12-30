/* Pièces communes de l'admin (admin-communs.js) : recherche tolérante, comparaisons, étiquettes. node tests/communs.test.js */
"use strict";
const assert = require("node:assert"); global.window = {}; require("../admin-communs.js");
const { correspond, fautes, evolution, mesure, etiquettes, replier } = window.RT_COMMUNS;
assert.equal(fautes("rebholz", "rehbolz", 2), 1);   // deux lettres inversées = une faute
for (const q of ["rebholz", "Rehbolz", "rebolz", "REBHO", "clément reb", "clemnt"]) assert.ok(correspond("Clément Rebholz clement@example.com", q), q);
for (const q of ["dupont", "xyz", "clément dupont"]) assert.ok(!correspond("Clément Rebholz clement@example.com", q), q);
assert.ok(!correspond("TT-A1B2 67000", "67100"), "un numéro ne tolère pas de faute"); assert.ok(correspond("n'importe quoi", ""));
assert.equal(evolution(60, 50, "le mois d'avant"), "10 de plus que le mois d'avant (+20 %)");
assert.equal(evolution(40, 50, "le mois d'avant"), "10 de moins que le mois d'avant (−20 %)");
assert.equal(evolution(3, 0, "hier"), "3 de plus que hier"); assert.equal(evolution(3, null, "hier"), "pas encore de comparaison");
assert.match(mesure(null), /pas encore mesuré/); assert.equal(mesure(0), "0");
assert.equal(etiquettes(["<b>a</b>", "", null, "<b>b</b>"]), '<span class="etqs"><b>a</b><b>b</b></span>');
assert.ok(!/<details[^>]* open/.test(replier({ titre: "Arbitres", resume: "17", corps: "" })), "replié par défaut");
assert.ok(replier({ titre: "<x>", corps: "" }).includes("&lt;x&gt;"));
console.log("OK communs.test.js");
{ const h = window.RT_COMMUNS.etapes("essai", ["Un", "Deux", "Trois"]), m = h.match(/<div class="et-1"[^>]*>/g); assert.equal(m.length, 3); assert.equal(m.filter((x) => /hidden/.test(x)).length, 2, "un guide montre une seule étape à la fois"); assert.match(h, /Étape 1 sur 3/); }
// b307 — une seule date de fin de saison pour toute la console : dès juillet, c'est la saison qui vient.
{ const f = window.RT_COMMUNS.finSaison; assert.deepEqual([f(new Date(2027, 5, 30)), f(new Date(2027, 6, 1)), f(new Date(2027, 7, 31)), f(new Date(2027, 11, 31))], ["2027-08-31", "2028-08-31", "2028-08-31", "2028-08-31"]);
  const fs = require("fs"), path = require("path"); for (const n of ["admin.js", "admin-offres.js", "admin-abonnes.js"]) assert.ok(!/"-08-31"/.test(fs.readFileSync(path.join(__dirname, "..", n), "utf8")), n + " : la fin de saison se calcule dans admin-communs.js"); }
