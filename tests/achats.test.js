/* Bons fournisseurs (24/12/2026) : quand le bouton « Valider et envoyer au fournisseur » se montre, sans navigateur. Bons inventés. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-achats.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, bq: {}, esc: String }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const p = A.achats.peutEnvoyer, F = { mail_commande: "commandes@example.com" }, bon = (x) => Object.assign({ statut: "a_commander", envoye_le: null, fournisseurs: F }, x);
assert.strictEqual(p(bon()), true, "à commander, jamais envoyé, fournisseur avec un mail");
assert.strictEqual(p(bon({ envoye_le: "2026-12-24T10:00:00Z" })), false, "déjà envoyé : pas de second envoi depuis l'écran");
assert.strictEqual(p(bon({ envoye_le: undefined })), false, "colonne envoye_le pas installée : pas de bouton");
assert.strictEqual(p(bon({ fournisseurs: { mail_commande: null } })), false, "fournisseur sans adresse");
assert.strictEqual(p(bon({ fournisseurs: null })), false, "bon sans fournisseur");
for (const s of ["prepare", "commande", "recu_partiel", "recu", "facture", "abandonne"]) assert.strictEqual(p(bon({ statut: s })), false, s);
console.log("achats : OK (bouton d'envoi du bon au fournisseur)");
