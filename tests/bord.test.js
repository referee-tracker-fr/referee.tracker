// Tableau de bord (b220) : périodes comparées à durée égale, sommes par compte. Dates inventées.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global; window.RT_ADMIN_PAGES = [];
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-bord.js"), "utf8"));
const A = { esc: String, VZ: {}, bq: {}, rendus: {} }; window.RT_ADMIN_PAGES[0](A);
const P = A.bord.periodes, t = new Date(2026, 11, 13, 12).getTime();
assert.deepStrictEqual([P("mois", "avant", t).cur, P("mois", "avant", t).comp], [["2026-12-01", "2026-12-13"], ["2026-11-01", "2026-11-13"]]);
assert.deepStrictEqual(P("mois", "an", t).comp, ["2025-12-01", "2025-12-13"]);
assert.deepStrictEqual(P("trimestre", "avant", t).comp, ["2026-07-01", "2026-09-12"], "4e trimestre : 73 jours écoulés, même durée au 3e");
assert.deepStrictEqual(P("annee", "avant", t).comp, ["2025-01-01", "2025-12-13"]);
assert.deepStrictEqual(P("mois", "avant", new Date(2027, 0, 5, 12).getTime()).comp, ["2026-12-01", "2026-12-05"], "janvier face à décembre de l'année d'avant");
assert.deepStrictEqual(P("mois", "avant", new Date(2027, 2, 31, 12).getTime()).comp, ["2027-02-01", "2027-02-28"], "31 mars : février entier, jamais sur mars (audit 13/12)");
const E = [{ le: "2026-12-02", compte: 707, v: 1000 }, { le: "2026-12-14", compte: 707, v: 500 }, { le: "2026-12-03", compte: 607, v: -300 }];
assert.strictEqual(A.bord.somme(E, ["2026-12-01", "2026-12-13"], [706, 707]), 1000, "le 14 n'est pas dans la période");
assert.strictEqual(A.bord.somme(E, ["2026-12-01", "2026-12-13"], [607]), -300);
console.log("bord : OK (périodes comparées à durée égale, sommes par compte)");
