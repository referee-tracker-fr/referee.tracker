/* Fournisseurs (b237) : franco d'un bon de commande et écart facture ↔ achat, sans navigateur. Chiffres inventés. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} };
for (const f of ["admin-fournisseurs.js", "admin-gestion.js", "admin-achats.js"]) (0, eval)(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const A = { SECTIONS: {}, rendus: {}, bq: { eurC: (c) => (c / 100).toFixed(2).replace(".", ",") + " €" }, aFaire: { ajouter() {} }, esc: String, jourIso: () => "2027-06-15", regle: () => ({}),
  admin: async () => ({ data: [{ id: 1, nom: "TopTex", franco: 15000 }, { id: 2, nom: "VK Gravure", franco: null }] }) };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
(async () => {
  const F = A.fournisseurs; await F.charger();
  assert.strictEqual(F.parNom("TopTex (Kariban)").id, 1, "marque entre parenthèses = même fournisseur");
  assert.strictEqual(F.parNom(" toptex ").id, 1, "casse et espaces ignorés");
  assert.strictEqual(F.parNom("À trouver"), null);
  assert.match(F.franco("TopTex", 15000, 0).csv, /^franco atteint/, "franco pile = atteint");
  assert.match(F.franco("TopTex", 3300, 2).csv, /NON atteint.*il manque 117,00 €.*2 pièce\(s\) sans coût/);
  assert.match(F.franco("VK Gravure", 1000, 0).texte, /non renseigné/); assert.match(F.franco("Inconnu", 1000, 0).texte, /non renseigné/);
  const ec = A.compta.ecartAchat;
  assert.strictEqual(ec({ montant: 8040 }, { cout: 5240 }), 2800); assert.strictEqual(ec({ montant: 5240 }, { cout: 5240 }), 0);
  assert.strictEqual(ec({ montant: null }, { cout: 5240 }), null); assert.strictEqual(ec({ montant: 100 }, { cout: null }), null); assert.strictEqual(ec({ montant: 100 }, undefined), null);
  // b241 : rapprochement à 3 voies d'un bon (lignes, payé, factures)
  const tr = A.achats.trois, L2 = [{ qte: 2, prix_unitaire: 1290 }, { qte: 1, prix_unitaire: null }];
  assert.deepStrictEqual(tr({ erp_bon_lignes: L2, factures: [] }), { bon: 2580, paye: undefined, fac: null, ecart: null });
  assert.strictEqual(tr({ erp_bon_lignes: L2, total: 3000, factures: [{ montant: 3000 }] }).ecart, 0, "facture = payé");
  assert.strictEqual(tr({ erp_bon_lignes: L2, achat: { cout: 5240 }, factures: [{ montant: 5000 }, { montant: 3040 }] }).ecart, 2800, "payé lu sur l'achat de l'Atelier");
  assert.strictEqual(tr({ erp_bon_lignes: L2, factures: [{ montant: 2580 }] }).ecart, 0, "sans montant payé : comparé au bon");
  console.log("fournisseurs : OK (franco, facture ↔ achat, rapprochement des bons)");
})().catch((e) => { console.error(e); process.exit(1); });
