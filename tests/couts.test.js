/* Coût réel d'une pièce (A.coutPiece, admin-gestion.js, et admin-couts.js), sans navigateur. Chiffres inventés. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} };
for (const f of ["admin-gestion.js", "admin-couts.js"]) (0, eval)(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const R = { stripe_pct: 1.5, stripe_fixe: 0.25, emballage_cout: 0.4, marge_pack: 30, stock_bas: 2, taux_m: 12.4, taux_s: 21.4, acre: false };
const A = { SECTIONS: {}, rendus: {}, bq: { eurC: (c) => (c / 100).toFixed(2) + " €" }, aFaire: { ajouter() {} }, esc: String, jourIso: () => "2027-06-15", regle: () => R };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const tee = { id: "tee", prix: 2500, atelier: { cout: 900, cout_marquage: 400 } }, v = (k, c) => k.lignes.find((l) => l.k === c).v;

let k = A.coutPiece(tee);
assert.strictEqual(k.net, 787, "2500 − 63 Stripe − 310 cotisations − 1340"); assert.strictEqual(k.net, A.prixD20(tee).net, "même chiffre que la règle de prix");
assert.deepStrictEqual(k.manque, ["port", "rates"], "ce qui n'est pas mesuré est dit, jamais compté zéro en silence");
k = A.coutPiece(tee, { cmp: 1000, port: 120, rates: 0.1 });
assert.deepStrictEqual([v(k, "textile"), v(k, "port"), v(k, "rates"), k.manque.length], [1000, 120, 140, 0]); assert.strictEqual(k.net, 787 - 100 - 120 - 140); assert.strictEqual(k.pct, 17.1);
k = A.coutPiece({ id: "tee", prix: 2500, atelier: { cout: 900 } }); assert.ok(k.manque.includes("marquage"), "flocage inconnu sur un vêtement : à remplir");
k = A.coutPiece({ id: "sifflet", prix: 990, fabrique: false, atelier: { cout: 480 } }, { rates: 0.5 }); assert.deepStrictEqual(k.manque, ["port"]); assert.ok(!k.lignes.some((l) => l.k === "marquage" || l.k === "rates"), "rien n'est floqué : ni flocage ni ratés");
assert.strictEqual(A.coutPiece({ id: "x", prix: 2500, atelier: {} }).net, null, "sans prix d'achat, aucun reste affiché"); assert.strictEqual(A.coutPiece({ id: "x", atelier: { cout: 10 } }).net, null, "sans prix de vente non plus");

const of = (statut, n, s) => Array.from({ length: n }, () => ({ statut, session: s || "cs_live_1" }));
let M = A.couts.mesures({ commandes: [{ session: "cs_live_1", cout_envoi: 500, port: 449, lignes: [{ qte: 1 }] }, { session: "cs_live_2", cout_envoi: 900, port: 0, lignes: [{ qte: 2 }, { qte: 1 }] }, { session: "cs_live_3", cout_envoi: null, port: 449, lignes: [{ qte: 5 }] }, { session: "cs_ech_4", cout_envoi: 900, lignes: [{ qte: 1 }] }],
  variantes: [{ article_id: "tee", qte: 3, cmp: 1000 }, { article_id: "tee", qte: 1, cmp: 600 }, { article_id: "tee", qte: 0, cmp: 9999 }], ofs: of("fini", 9).concat(of("rebut", 1), of("rebut", 30, "cs_test_9"), of("en_cours", 4)), essais: ["cs_test_9"] });
assert.strictEqual(M.port, Math.round((1400 - 449 * (1 - 0.015 - 0.124)) / 4), "étiquettes moins le port reçu des clients, par pièce ; sans étiquette notée, la commande ne compte pas"); assert.strictEqual(M.cmp.tee, 900, "coût moyen pondéré par les quantités en stock");
assert.strictEqual(M.rates, 0.1, "un raté sur dix, commandes d'essai exclues");
M = A.couts.mesures({ commandes: [{ session: "cs_live_1", cout_envoi: 300, port: 449, lignes: [{ qte: 1 }] }], ofs: of("fini", 9) }); assert.strictEqual(M.port, 0, "le client a tout payé"); assert.strictEqual(M.rates, null, "moins de dix pièces : pas mesuré");
assert.strictEqual(A.couts.mesures({}).port, null);
console.log("couts : OK (une seule formule, port, ratés, coût moyen, inconnues jamais à zéro)");
