/* Réassort (admin) : quantité à commander pour remonter à deux fois le seuil, sans navigateur. Données inventées.
   La règle existe deux fois (écran : A.reassort ; serveur : action erp.reassort.preparer). Quand la fonction serveur est sur ce poste
   (elle n'est jamais dans le dépôt), les mêmes cas lui sont passés pour vérifier que les deux copies disent la même chose. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-stock.js"), "utf8"));
const A = { esc: String, SECTIONS: {}, rendus: {}, cache: {} };
window.RT_ADMIN_PAGES.forEach((f) => { try { f(A); } catch (e) { /* le reste de la page a besoin du navigateur */ } });
assert.strictEqual(typeof A.reassort, "function", "A.reassort introuvable");
const art = (o) => Object.assign({ nom: "Sifflet", a_la_commande: false, seuil: 5, fournisseur_id: 1, fournisseurs: { nom: "Fournisseur A" } }, o);
const v = (id, qte, a, plus) => Object.assign({ id, qte, couleur: "noir", taille: "", article_id: "s", erp_articles: art(a) }, plus);
const V = [v(1, 2), v(2, 5), v(3, 9), v(4, 0, { a_la_commande: true }), v(5, 1, { seuil: null }), v(6, 1, { fournisseur_id: null, fournisseurs: null }), v(7, 3, { fournisseur_id: 2, fournisseurs: { nom: "Fournisseur B" }, seuil: 4 }), v(8, 1), v(9, 0)];
const B = [{ statut: "a_commander", erp_bon_lignes: [{ variante_id: 8, qte: 9, recu: 0 }] }, { statut: "commande", erp_bon_lignes: [{ variante_id: 9, qte: 6, recu: 2 }] },
  { statut: "recu", erp_bon_lignes: [{ variante_id: 1, qte: 50, recu: 50 }] }, { statut: "abandonne", erp_bon_lignes: [{ variante_id: 1, qte: 50, recu: 0 }] }];
function controler(reassort, qui) {
  const r = reassort(V, B), par = Object.fromEntries(r.bons.map((g) => [g.fournisseur, Object.fromEntries(g.lignes.map((l) => [l.variante_id, l.a_commander]))]));
  assert.deepStrictEqual(par, { "Fournisseur A": { 1: 8, 9: 6 }, "Fournisseur B": { 7: 5 } }, qui + " : sous le seuil = 2 × seuil − stock − déjà en commande ; au seuil, au-dessus, à la commande, sans seuil : rien");
  assert.deepStrictEqual(r.sans_fournisseur.map((l) => [l.variante_id, l.a_commander]), [[6, 9]], qui + " : sans fournisseur, listé à part");
  assert.ok(!par["Fournisseur A"][8], qui + " : déjà assez en commande (9 attendus), rien de plus");
  assert.ok(r.bons.every((g) => g.lignes.every((l) => l.a_commander > 0)), qui + " : jamais de quantité nulle ou négative");
  // Second clic : une fois ces bons créés, plus rien à proposer.
  const apres = B.concat(r.bons.map((g) => ({ statut: "a_commander", erp_bon_lignes: g.lignes.map((l) => ({ variante_id: l.variante_id, qte: l.a_commander, recu: 0 })) })));
  assert.deepStrictEqual(reassort(V, apres).bons, [], qui + " : un second clic ne recrée rien");
  assert.deepStrictEqual(reassort([], []), { bons: [], sans_fournisseur: [] });
}
controler(A.reassort, "écran");
const serveur = path.join(__dirname, "..", "..", "..", "..", "..", "SUPABASE", "edge", "admin", "index.ts");
let deux = false;
if (fs.existsSync(serveur)) { const m = /\/\/ >>> reassort[^\n]*\n([\s\S]*?)\/\/ <<< reassort/.exec(fs.readFileSync(serveur, "utf8"));
  assert.ok(m, "bloc « reassort » introuvable dans la fonction admin");
  controler((0, eval)("(() => {" + require("node:module").stripTypeScriptTypes(m[1]) + "; return reassort; })()"), "serveur"); deux = true; }
console.log("reassort : OK (règle du réassort" + (deux ? ", écran et serveur identiques" : ", écran seul : fonction serveur absente de ce poste") + ")");
