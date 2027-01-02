/* Offres, bascule des testeurs et parrainage (admin-offres.js, admin-parrainage.js), sans navigateur. Données inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
for (const f of ["admin-offres.js", "admin-parrainage.js"]) (0, eval)(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const A = { REGLES: { "pub.parrainage_regles": { ambassadeur_n: 3 } }, rendus: {}, cache: {}, VZ: { n: String }, esc: String, badge: String }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const G = { essentiel: { mois: 249, saison: 1999 }, pro: { mois: 499, saison: 3999 }, elite: { mois: 699, saison: 5599 } }, c = (o) => A.offres.cout(o, G);
// Coût au plus par personne, en centimes : la formule la plus chère quand l'offre n'en fixe pas.
assert.strictEqual(c({ type: "pourcent", valeur: 20, duree_mois: 3, formule: "pro", periode: "mois" }), 3 * 99, "20 % arrondi en dessous, trois mois");
assert.strictEqual(c({ type: "pourcent", valeur: 20, duree_mois: 1, formule: null, periode: null }), 1119, "sans choix : la saison Élite est le pire cas");
assert.strictEqual(c({ type: "montant", valeur: 500, duree_mois: 1, formule: "pro", periode: "saison" }), 500); assert.strictEqual(c({ type: "mois", valeur: 2, formule: null, periode: "mois" }), 1398);
// États et message.
const auj = "2027-01-20", e = (o) => A.offres.etat(Object.assign({ actif: true, utilises: [] }, o), auj)[0];
assert.deepStrictEqual([e({}), e({ actif: false }), e({ debut: "2027-01-21" }), e({ fin: "2027-01-19" }), e({ fin: auj }), e({ max_usages: 1, utilises: ["x"] })], ["En cours", "Arrêtée", "À venir", "Terminée", "En cours", "Plafond atteint"]);
let m = A.offres.message({ type: "pourcent", valeur: 20, duree_mois: 1, code: "MERCI-1", pour: [] }, "Lou"); assert.ok(/^Salut Lou, /.test(m) && /MERCI-1/.test(m), m);
m = A.offres.message({ type: "mois", valeur: 2, duree_mois: 1, code: "MERCI-1", pour: ["x"], fin: "2027-06-30" }, "Lou"); assert.ok(!/MERCI-1/.test(m) && /2 mois gratuits/.test(m) && /30\/06\/2027/.test(m), "offre personnelle : pas de code à taper");
// « Afficher sur le site » : jamais pour une offre réservée ou une formule offerte ; pas envoyé tant que personne ne l'a coché (serveur d'avant).
assert.deepStrictEqual([["pourcent", 0, true, undefined], ["pourcent", 2, true, undefined], ["formule", 0, true, undefined], ["pourcent", 0, false, undefined], ["pourcent", 0, false, true], ["pourcent", 3, true, true]].map((x) => A.offres.surSite(...x)), [true, undefined, undefined, undefined, false, false]);
// Bascule : même fin d'essai que rt_fin_essai dans la base (jour d'ouverture + 15, jusqu'à minuit).
assert.strictEqual(A.bascule.finEssai("2027-01-15"), "2027-01-30"); assert.ok(/30\/01\/2027/.test(A.bascule.message("essai", "Lou", "2027-01-15")) && /Découverte/.test(A.bascule.message("essai", "Lou", "")));
// Parrains : les validés d'abord.
const p = (parrain, etat) => ({ parrain, etat });
assert.deepStrictEqual(A.parrainage.parrains([p("a", "inscrit"), p("a", "refuse"), p("b", "valide")]).map((x) => [x.id, x.valides, x.invites, x.refuses].join()), ["b,1,1,0", "a,0,2,1"]);
console.log("offres : OK (coût, états, message, bascule, parrains)");
