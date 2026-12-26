/* Communication (b281) : chiffres de la page Ads, sans navigateur. Chiffres inventés. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} }; global.localStorage = { getItem: () => null, setItem() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-comm.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, $: () => ({}), esc: String, badge: String, toast() {}, confirmer: async () => true };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const c = A.comm.chiffresAds([{ budget: 100, depense: 80, impressions: 4000, clics: 100, resultats: 8 }, { budget: 50, depense: "20", impressions: 1000, clics: 0, resultats: 0 }, { budget: 30 }]);
assert.deepStrictEqual([c.n, c.budget, c.depense, c.impressions, c.clics, c.resultats], [3, 180, 100, 5000, 100, 8]);
assert.strictEqual(c.ctr, 2, "taux de clic : 100 clics sur 5 000 affichages"); assert.strictEqual(c.cpc, 1, "coût par clic : 100 € pour 100 clics"); assert.strictEqual(c.cpr, 12.5, "coût par résultat");
const vide = A.comm.chiffresAds([{ budget: 30, depense: 12 }]);
assert.deepStrictEqual([vide.ctr, vide.cpc, vide.cpr], [null, null, null], "aucun affichage, clic ni résultat : pas de rapport inventé (affiché « — »)");
assert.strictEqual(A.comm.chiffresAds([{ depense: -5, clics: "abc" }]).depense, 0, "valeur négative ou illisible : comptée zéro");
assert.deepStrictEqual(Object.keys(A.rendus).sort(), ["comclubs", "comm", "commails", "compubs"], "un seul planning ; E-mails est une page à part (entonnoir, écriture, résultats)");
// b282 — entonnoir des mails automatiques : chaque mail dans UNE étape, les mails « pour toi » dehors
const G = A.comm.entonnoirMails([{ id: "a", c: "mail", a: "futur inscrit", n: "Liste d'attente" }, { id: "b", c: "mail", a: "abonnés", n: "Fin d'essai" }, { id: "c", c: "mail", a: "client", n: "Commande confirmée" },
  { id: "d", c: "mail", a: "arbitres", n: "Bilan du mois" }, { id: "e", c: "mail", a: "toi", n: "Alertes" }, { id: "f", c: "notif", a: "arbitres", n: "Rappel" }, { id: "g", c: "mail", a: "anciens essais qui acceptent les offres", n: "Relance" }], (x) => (x.id === "b" ? "on" : "off"));
assert.deepStrictEqual(G.map((g) => [g.nom, g.L.map((x) => x.n)]), [["Accueillir", ["Liste d'attente"]], ["Abonner", ["Fin d'essai", "Relance"]], ["Vendre en boutique", ["Commande confirmée"]], ["Fidéliser", ["Bilan du mois"]]]);
assert.strictEqual(G[1].L[0].k, "on");
console.log("comm : OK (chiffres des publicités, un seul planning)");
