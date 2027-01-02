/* Écrire aux arbitres (admin-messages.js) : ce que la proposition retient d'une phrase, où en est un message daté, lecture et fusion d'un barème. node tests/messages.test.js */
"use strict";
const assert = require("node:assert"); global.window = {}; require("../admin-messages.js");
const A = { rendus: {}, SECTIONS: {}, cache: {} }; window.RT_ADMIN_PAGES[0](A); const X = A.messages;
const K = { cd: ["CD67", "CD68"], ligue: ["LRGEB"], niveau: ["Région 1"], arbitres: [{ id: "a", nom: "Zoé MARTIN" }, { id: "b", nom: "Karim DURAND" }, { id: "c", nom: "Karim DURAND" }] };
const P = (t, r) => X.proposer(t, r || null, K);

// Sans l'IA : les mots de la phrase.
let p = P("Préviens les arbitres du CD67, par notification, que la version sort lundi");
assert.deepStrictEqual([p.cible, p.cd, p.canal, p.type, p.doute], ["actifs", ["CD67"], "push", "service", []]);
assert.strictEqual(P("un mail à tout le monde").cible, "tous"); assert.strictEqual(P("dis à tous les arbitres que…").cible, "actifs", "« tous les arbitres » = les actifs, jamais les comptes éteints");
assert.strictEqual(P("Écris à zoe martin sur WhatsApp").cible, "a", "accents et majuscules ignorés"); assert.strictEqual(P("Écris à zoe martin sur WhatsApp").canal, "wa");
p = P("Écris à Karim Durand"); assert.deepStrictEqual([p.cible, p.doute.length], ["", 1], "deux homonymes : on ne choisit pas à la place de Clément");
// Avec l'IA : on ne garde que ce qui existe, et un doute n'élargit jamais l'envoi.
p = P("ceux du Bas-Rhin", { destinataires: "actifs", comites: ["cd67"], canal: "mail", type: "service", sujet: "S", texte: "T", quand: "lundi 9 h" });
assert.deepStrictEqual([p.cible, p.cd, p.canal, p.sujet, p.texte, p.quand], ["actifs", ["CD67"], "mail", "S", "T", "lundi 9 h"]);
p = P("ceux du CD99", { destinataires: "actifs", comites: ["CD99"], canal: "les2", type: "service" }); assert.deepStrictEqual([p.cible, p.cd, p.doute], ["", [], ["Comité « CD99 » inconnu"]], "comité inconnu : personne n'est choisi, surtout pas tout le monde");
assert.strictEqual(P("écris à Bob", { destinataires: "une_personne", canal: "mail", type: "service" }).cible, "");
assert.strictEqual(P("annonce la remise de 10 %", { destinataires: "actifs", canal: "mail", type: "service" }).type, "promo", "une offre reste une offre même si l'IA dit le contraire");
assert.strictEqual(P("salut", { destinataires: "actifs", canal: "pigeon", type: "service" }).canal, "les2");

// Dates d'affichage.
assert.deepStrictEqual([["", 0, 0], ["x", 0, 0], ["x", 5, 0], ["x", 0, 1], ["x", 1, 9]].map(([t, d, f]) => X.etatAffichage(t, d, f, 2)), ["aucun", "ligne", "programme", "termine", "ligne"]);
assert.strictEqual(X.etatAffichage("x", "2026-12-26", "2026-12-26", "2026-12-26"), "ligne", "le dernier jour est compris");
assert.deepStrictEqual(["/boutique/", "//pirate.fr", "/\\pirate.fr", "https://www.referee-tracker.fr/otm/", "https://referee-tracker.fr.pirate.fr/", "javascript:alert(1)"].map(X.lienSite), [true, false, false, true, false, false]);

// Bandeau du site : pages choisies (aucune ou toutes = toutes les pages ; un mot inconnu est ignoré).
assert.deepStrictEqual([undefined, [], ["tarifs", "boutique"], ["boutique", "inconnue"], ["accueil", "application", "otm", "clips", "tarifs", "boutique", "guides", "autres"]].map(X.pagesTxt), ["toutes les pages", "toutes les pages", "Tarifs, Boutique", "Boutique", "toutes les pages"]);
assert.ok(typeof X.changer === "function" && typeof X.reglage === "function", "la page Réductions s'en sert pour poser le bandeau");

// Barème et échéancier.
assert.deepStrictEqual([X.saisonDe("2026-07-29"), X.saisonDe("2026-07-30"), X.saisonDe("2027-01-05")], ["2025/2026", "2026/2027", "2026/2027"]);
let D = X.lireBareme({ zone: "CD 67", montants: [{ groupe: "designe", categorie: "U13", montant: 20.5 }, { groupe: "designe", categorie: "U15", montant: 9000 }, { groupe: "autre", categorie: "U17", montant: 3 }, { groupe: "designe", categorie: "U13", montant: 21 }], periodes: [{ debut: "2027-02-30", fin: "2027-03-01", paiement: "2027-03-10" }] });
assert.deepStrictEqual([D.zone, D.montants.length, D.rejets.length], ["cd67", 1, 4], "montant absurde, groupe inconnu, doublon et date impossible sont signalés, pas enregistrés");
assert.ok(X.lireBareme({ zone: "LRGEB", montants: [{ groupe: "designe", categorie: "U13", montant: 20 }] }).rejets.length, "une ligue n'a pas de part fixe");
assert.ok(X.lireBareme({ zone: "CD67", periodes: [{ debut: "2026-09-01", fin: "2026-09-30", paiement: "2026-10-10" }, { debut: "2026-09-15", fin: "2026-10-30", paiement: "2026-11-10" }] }).rejets.some((r) => /chevauchent/.test(r)));
const B = { indemnite_km: 0.4, cd67: { designe: { U13: 18, U20: 30 }, jour_mois: 10 }, cd68: { designe: { U13: 1 } } }, avant = JSON.stringify(B);
D = X.lireBareme({ zone: "CD67", montants: [{ groupe: "designe", categorie: "U13", montant: "20.5" }], delai_jours: "30" }); assert.deepStrictEqual(D.rejets, []);
let F = X.fusionner(B, {}, D);
assert.deepStrictEqual([F.baremes.cd67.designe, F.baremes.cd67.delai_jours, "jour_mois" in F.baremes.cd67, F.baremes.cd68, F.baremes.indemnite_km, F.periodes], [{ U13: 20.5, U20: 30 }, 30, false, { designe: { U13: 1 } }, 0.4, null], "le reste du réglage n'est pas touché");
assert.strictEqual(F.dits[0], "CD67, U13 (officiel désigné) : 18 € → 20,5 €"); assert.strictEqual(JSON.stringify(B), avant, "l'original n'est pas modifié");
D = X.lireBareme({ zone: "LRGEB", periodes: [{ debut: "2026-10-01", fin: "2026-10-31", paiement: "2026-11-15" }, { debut: "2026-09-01", fin: "2026-09-30", paiement: "2026-10-15" }] });
F = X.fusionner(B, { "2026/2027": { cd67: [["a", "b", "c"]] } }, D);
assert.deepStrictEqual(F.periodes, { "2026/2027": { cd67: [["a", "b", "c"]], lrgeb: [["01/09/2026", "30/09/2026", "15/10/2026"], ["01/10/2026", "31/10/2026", "15/11/2026"]], lrgeb_marge_jours: 7 } }); assert.strictEqual(F.baremes, null);
assert.deepStrictEqual(X.fusionner(B, F.periodes, D).dits, [], "deux fois le même document : rien à changer");
F = X.fusionner({ delais: { lidf: 20 }, jours_mois: { lrgeb: 5 } }, {}, X.lireBareme({ zone: "LRGEB", delai_jours: 45 })); assert.deepStrictEqual(F.baremes, { delais: { lidf: 20, lrgeb: 45 }, jours_mois: {} });
assert.strictEqual(X.lireBareme({}).zone, ""); assert.ok(X.lireBareme(null).rejets.length);
console.log("OK messages.test.js");
