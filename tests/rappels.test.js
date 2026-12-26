/* Rappels « Pour toi » de la liste À faire (b282), sans navigateur. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} }; global.localStorage = { getItem: () => null, setItem() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-afaire.js"), "utf8"));
const A = { esc: String, MODULES: [], toast() {}, cache: {}, admin: async () => ({ data: [] }) }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const R = (auj, faits, n) => A.aFaire.rappelsDus(auj, faits, n).map((r) => [r.cle, r.s]);
assert.deepStrictEqual(R("2026-12-26", [], 17), [["rappel|smtp", 2], ["rappel|linkedin-api", 2]], "17 comptes : pas encore de rappel Resend");
assert.deepStrictEqual(R("2027-01-10", [], 420), [["rappel|smtp", 2], ["rappel|linkedin-api", 1], ["rappel|resend", 2]], "à 5 jours de la date : urgent ; à 400 comptes : Resend");
assert.deepStrictEqual(R("2027-01-10", ["rappel|smtp", "rappel|linkedin-api"], null), [], "cochés « fait » : ils ne reviennent pas ; nombre de comptes inconnu : pas de rappel Resend");
assert.ok(/en retard de 5 jours/.test(A.aFaire.rappelsDus("2027-01-20", [], 0)[1].d), "date passée : le rappel le dit");
assert.ok(A.aFaire.rappelsDus("2026-12-26", [], 0).every((r) => r.fait === true && r.mod === "Pour toi"));
console.log("rappels : OK");
