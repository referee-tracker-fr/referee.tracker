/* « Prêt à vendre » (b283) : ce que la page lit dans la réponse du serveur. Sans navigateur. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-pret.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, $: () => ({}), esc: String, badge: String }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const c = (cle, etat, bloquant, ventes) => ({ cle, etat, bloquant, texte: "T " + cle, aide: "", ventes });
const V = (L) => L.V.map((x) => [x.v, x.pret, x.reste, x.surveille]);
let L = A.pret.lecture({ ok: true, pret: false, ventes: { abonnements: false, boutique: true }, controles: [c("a", "vert", true), c("b", "rouge", true, ["abonnements"]), c("c", "orange", false), c("d", "vert", true, ["boutique"]), c("e", "bizarre", true, ["abonnements"])] });
assert.deepStrictEqual(V(L), [["abonnements", false, 2, 1], ["boutique", true, 0, 1]], "chaque vente a son verdict ; un contrôle sans liste vaut pour les deux ; un état inconnu bloquant compte comme pas prêt");
{ const O = A.pret.lecture({ ok: true, pret: true, ventes: { abonnements: true, boutique: true }, controles: [c("a", "vert", true), c("o", "orange", true)] });
  assert.deepStrictEqual(V(O), [["abonnements", true, 0, 1], ["boutique", true, 0, 1]], "un orange sur un contrôle bloquant avertit sans bloquer, comme sur le serveur"); }
assert.strictEqual(L.pret, false); assert.deepStrictEqual(L.V[0].raisons, ["T b", "T e"]);
assert.deepStrictEqual(L.C.map((x) => x.cle), ["b", "e", "c", "a", "d"], "le plus grave d'abord, les bloquants avant les autres");
L = A.pret.lecture({ ok: true, pret: true, ventes: { abonnements: true, boutique: true }, controles: [c("a", "vert", true), c("c", "orange", false)] });
assert.deepStrictEqual([L.pret, V(L)], [true, [["abonnements", true, 0, 1], ["boutique", true, 0, 1]]], "tout ce qui bloque est vert et le serveur dit prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: true, ventes: { abonnements: true, boutique: true }, controles: [c("a", "rouge", true, ["boutique"])] }).V[1].pret, false, "le serveur dit prêt mais un bloquant est rouge : la page ne dit pas prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: false, ventes: { abonnements: false, boutique: false }, controles: [c("a", "vert", true)] }).V[0].pret, false, "tout vert mais le serveur ne dit pas prêt : la page ne dit pas prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: true, controles: [c("a", "vert", true)] }).pret, false, "pas de verdict par vente dans la réponse : jamais prêt");
assert.strictEqual(A.pret.lecture({ ok: true, pret: true, ventes: { abonnements: true, boutique: true }, controles: [] }).pret, false, "aucun contrôle rendu : jamais prêt");
assert.strictEqual(A.pret.lecture(null).pret, false);

// L'interrupteur : flou, mails et vente changés ensemble, et seulement ce qui change vraiment.
const P = A.pret, DEP = { pages: ["/tarifs.html", "/boutique/", "/en/pricing.html", "/en/shop/"], exclues: [], titre: "Bientôt" }, BQ = ["/boutique/", "/en/shop/"];
assert.deepStrictEqual(P.flouter(DEP, BQ, false).prep, { pages: ["/tarifs.html", "/en/pricing.html"], exclues: [], titre: "Bientôt" }, "dévoiler la boutique ne touche ni aux tarifs ni au message");
assert.deepStrictEqual(P.flouter({ pages: ["*"], exclues: ["/aide.html"] }, BQ, false).prep.exclues, ["/aide.html", "/boutique/", "/en/shop/"], "tout le site flouté : la boutique passe dans les exceptions");
assert.deepStrictEqual(P.flouter({ pages: ["*"], exclues: BQ }, BQ, true).prep.exclues, [], "et elle en ressort");
assert.deepStrictEqual(P.flouter({ pages: ["/boutique/maillot.html"] }, BQ, true).prep.pages, ["/boutique/maillot.html", "/boutique/", "/en/shop/"]);
assert.deepStrictEqual(P.flouter({ pages: ["/en/", "/boutique/"] }, BQ, false), { bloque: "/en/" }, "une rubrique plus large cache encore la page : on refuse au lieu de dévoiler tout l'anglais");
const ferme = { vente: false, prep: DEP, auto: { recap: true } }, noms = (L) => L.map((x) => x.k);
let O = P.plan("boutique", true, ferme, null);
assert.deepStrictEqual([noms(O), O[1].cles.length, O[1].cles.includes("recap"), O[2].urls], [["vente", "mails", "flou"], 12, false, BQ], "la vente d'abord ; un mail déjà allumé n'est pas dans la liste");
assert.ok(!P.plan("boutique", true, ferme, null)[1].cles.some((k) => /transporteur|etiquette/.test(k)), "les étiquettes ne s'achètent jamais toutes seules à cause de l'ouverture");
const auto = Object.fromEntries(O[1].cles.concat("recap").map((k) => [k, true])), ouvert = { vente: true, prep: P.flouter(DEP, BQ, false).prep, auto };
assert.deepStrictEqual([P.etatDe("boutique", ferme), P.etatDe("boutique", ouvert), P.etatDe("boutique", { ...ouvert, auto: {} }), P.etatDe("boutique", { ...ferme, vente: null })], ["fermee", "ouverte", "partie", "inconnu"]);
let F = P.plan("boutique", false, ouvert, { voilees: BQ, mails: ["recap"] });
assert.deepStrictEqual([noms(F), F[2].cles.length, F[2].cles.includes("recap")], [["vente", "flou", "mails"], 12, false], "fermer remet comme avant : le mail allumé avant l'ouverture le reste");
F = P.plan("boutique", false, ouvert, { voilees: ["/boutique/"], mails: [] }); assert.deepStrictEqual(F[1].urls, ["/boutique/"], "une page déjà visible avant l'ouverture le reste");
assert.strictEqual(P.plan("boutique", false, ouvert, null)[2].cles.length, 13, "sans l'état d'avant : tous les mails s'éteignent");
assert.deepStrictEqual(noms(P.plan("abonnements", true, { ...ferme, auto: {} }, null)), ["vente", "flou"], "tarifs : les mails suivent la vente, rien à allumer");
assert.deepStrictEqual(noms(P.plan("boutique", false, { vente: true, prep: null, auto: null }, null)), ["vente"], "état illisible : on ferme la vente, on ne touche pas au reste");
(async () => {
  const faits = [], r = await P.executer(O, async (x) => { if (x.k === "mails") throw new Error("coupure"); faits.push(x.k); });
  assert.deepStrictEqual([faits, noms(r.passe), r.echec.k, r.erreur, noms(r.reste)], [["vente"], ["vente"], "mails", "coupure", ["flou"]], "échec au milieu : on s'arrête, on sait ce qui est passé et ce qui ne l'est pas");
  await assert.rejects(P.executer(O, async () => { throw new Error("AUTH_REQUIRED"); }), /AUTH_REQUIRED/);
  console.log("pret : OK");
})().catch((e) => { console.error(e); process.exit(1); });
