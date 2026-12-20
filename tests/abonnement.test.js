/* Pages ouvertes selon la formule (b173). Lancé par les contrôles automatiques : node tests/abonnement.test.js */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const el = () => ({ setAttribute() {}, remove() {}, prepend() {} });
const doc = { querySelectorAll: () => [], getElementById: () => null, querySelector: () => null, addEventListener: () => {}, createElement: el, body: el() };
const ctx = { window: {}, document: doc, location: { search: "" }, setTimeout };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../rt-abonnement.js"), "utf8"), ctx);
const A = ctx.window.rtAbonnement;
const pages = ["accueil", "matchs", "troisx3", "paiements", "alertes", "export", "stats", "estimation", "hotel", "monespace", "contacts", "elicence", "qcm", "reglement", "progression", "rapports", "equipement"];
const ouvertes = (pack) => { A._poser({ pack }); return pages.filter((p) => A.permis(p)); };
// Vente fermée (aujourd'hui) : tout reste ouvert, aucune écriture bloquée.
assert.deepStrictEqual(ouvertes("complet"), pages); assert.strictEqual(A.lectureSeule(), false);
assert.deepStrictEqual(ouvertes("elite"), pages);
assert.deepStrictEqual(ouvertes("essentiel"), ["accueil", "matchs", "troisx3", "paiements", "alertes"]);
assert.deepStrictEqual(ouvertes("pro"), ["accueil", "matchs", "troisx3", "paiements", "alertes", "export", "stats", "estimation", "hotel", "monespace", "contacts", "elicence", "qcm", "reglement", "rapports", "equipement"]);   // b200 : Règlement, Rapports, Équipement en Pro ; Progression (coach) reste Élite
assert.deepStrictEqual(ouvertes("lecture_seule"), ["accueil", "matchs", "troisx3", "paiements", "export"]); assert.strictEqual(A.lectureSeule(), true);
assert.deepStrictEqual(ouvertes("inconnu"), [], "pack inattendu : rien d'ouvert par erreur côté Élite");
// Toute page de la barre d'onglets doit avoir une règle connue (sinon elle tombe en Élite sans qu'on l'ait décidé).
const onglets = [...fs.readFileSync(path.join(__dirname, "../index.html"), "utf8").matchAll(/data-tab="([a-z0-9]+)"/g)].map((m) => m[1]);
onglets.forEach((t) => assert.ok(pages.includes(t), "onglet sans règle de formule : " + t));
// b230 (D25, D26) — badges et bouton « Choisir ma formule ».
assert.strictEqual(A._badges({ formule: "pro" }), "", "pas de badge sans Fondateur ni Soutien");
assert.ok(/Fondateur/.test(A._badges({ formule: "fondateur" })) && !/Soutien/.test(A._badges({ formule: "fondateur" })));
assert.ok(/Soutien/.test(A._badges({ formule: "elite", soutien: 3 })) && !/Soutien/.test(A._badges({ formule: "elite", soutien: 0 })));
assert.strictEqual(A._aChoisir({ paiement_actif: false, essai: true }), false, "vente fermée : rien de visible");
assert.strictEqual(A._aChoisir({ paiement_actif: true, essai: true }), true);
assert.strictEqual(A._aChoisir({ paiement_actif: true, pack: "lecture_seule" }), true);
assert.strictEqual(A._aChoisir({ paiement_actif: true, pack: "pro", formule: "pro" }), false, "abonné : « Gérer mon abonnement »");
console.log("abonnement : OK (" + pages.length + " pages, 5 formules)");
