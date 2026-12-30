/* Pages ouvertes selon la formule (b173). Lancé par les contrôles automatiques : node tests/abonnement.test.js */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const el = () => ({ setAttribute() {}, remove() {}, prepend() {} });
const doc = { querySelectorAll: () => [], getElementById: () => null, querySelector: () => null, addEventListener: () => {}, createElement: el, body: el() };
doc.documentElement = { classList: { toggle() {}, contains: () => false } };
const ctx = { window: {}, document: doc, location: { search: "" }, setTimeout };
vm.createContext(ctx);
["rt-decouverte.js", "rt-abonnement.js"].forEach((f) => { vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx); Object.assign(ctx, ctx.window); });
const A = ctx.window.rtAbonnement;
const pages = ["accueil", "matchs", "troisx3", "paiements", "alertes", "export", "stats", "estimation", "hotel", "monespace", "contacts", "elicence", "qcm", "reglement", "progression", "rapports", "equipement"];
const ouvertes = (pack) => { A._poser({ pack }); return pages.filter((p) => A.permis(p)); };
// Vente fermée (aujourd'hui) : tout reste ouvert, aucune écriture bloquée.
assert.deepStrictEqual(ouvertes("complet"), pages); assert.strictEqual(A.lectureSeule(), false);
assert.deepStrictEqual(ouvertes("elite"), pages);
assert.deepStrictEqual(ouvertes("essentiel"), ["accueil", "matchs", "troisx3", "paiements", "alertes", "monespace", "contacts", "elicence"], "b239 : Mon espace ouvert dès Découverte, donc aussi en Essentiel");
assert.deepStrictEqual(ouvertes("decouverte"), ["accueil", "matchs", "monespace", "contacts", "elicence"]);
assert.deepStrictEqual(ouvertes("pro"), ["accueil", "matchs", "troisx3", "paiements", "alertes", "export", "stats", "estimation", "hotel", "monespace", "contacts", "elicence", "qcm", "reglement", "rapports", "equipement"]);   // b200 : Règlement, Rapports, Équipement en Pro ; Progression (coach) reste Élite
assert.deepStrictEqual(ouvertes("lecture_seule"), ["accueil", "matchs", "troisx3", "paiements", "export"]); assert.strictEqual(A.lectureSeule(), true);
assert.deepStrictEqual(ouvertes("inconnu"), [], "pack inattendu : rien d'ouvert par erreur côté Élite");
// Toute page de la barre d'onglets doit avoir une règle connue (sinon elle tombe en Élite sans qu'on l'ait décidé).
const onglets = [...fs.readFileSync(path.join(__dirname, "../index.html"), "utf8").matchAll(/data-tab="([a-z0-9]+)"/g)].map((m) => m[1]);
onglets.forEach((t) => assert.ok(pages.includes(t), "onglet sans règle de formule : " + t));
// b286 — formule suivante : au mois, elle commence au prochain prélèvement ; à la saison, à la saison suivante.
const suite = (periode) => A._resume({ pack: "elite", formule: "elite", periode, formule_suivante: "pro", payee_jusqu_au: "2027-01-31" });
assert.ok(/Au prochain prélèvement : Pro\./.test(suite("mois")) && !/saison prochaine/.test(suite("mois")), suite("mois"));
assert.ok(/À la saison prochaine : Pro\./.test(suite("saison")) && !/prochain prélèvement/.test(suite("saison")), suite("saison"));
// b307 — fin d'essai : jour du calendrier de Paris et heure exacte (« demain » s'affichait pour une fin le jour même).
const finE = (fin, le = "2026-12-30T09:00:00+01:00") => A._finEssai(fin, Date.parse(le)).dit;
assert.strictEqual(finE("2026-12-30T17:00:00+01:00"), "aujourd'hui, mercredi 30 décembre à 17 h 00");
assert.strictEqual(finE("2026-12-31T20:00:00+01:00"), "demain, jeudi 31 décembre à 20 h 00");
assert.strictEqual(finE("2027-01-03T19:00:00+01:00"), "dans 4 jours, dimanche 3 janvier à 19 h 00");
assert.strictEqual(finE("2026-12-31T00:00:00+01:00"), "aujourd'hui, mercredi 30 décembre à minuit", "minuit appartient au jour qui s'achève");
assert.strictEqual(finE("2026-12-31T23:59:59+01:00"), "demain, jeudi 31 décembre à minuit");
assert.strictEqual(finE("2027-03-29T10:00:00+02:00", "2027-03-27T23:30:00+01:00"), "dans 2 jours, lundi 29 mars à 10 h 00", "changement d'heure");
// b230 (D25, D26) — badges et bouton « Choisir ma formule ».
assert.strictEqual(A._badges({ formule: "pro" }), "", "pas de badge sans Fondateur ni Soutien");
assert.ok(/Fondateur/.test(A._badges({ formule: "fondateur" })) && !/Soutien/.test(A._badges({ formule: "fondateur" })));
assert.ok(/Soutien/.test(A._badges({ formule: "elite", soutien: 3 })) && !/Soutien/.test(A._badges({ formule: "elite", soutien: 0 })));
assert.strictEqual(A._aChoisir({ paiement_actif: false, essai: true }), false, "vente fermée : rien de visible");
assert.strictEqual(A._aChoisir({ paiement_actif: true, essai: true }), true);
assert.strictEqual(A._aChoisir({ paiement_actif: true, pack: "lecture_seule" }), true);
assert.strictEqual(A._aChoisir({ paiement_actif: true, pack: "pro", formule: "pro" }), false, "abonné : « Gérer mon abonnement »");
// b239 — Découverte : ce qui reste modifiable, et une page d'exemple pour chaque page fermée.
A._poser({ pack: "decouverte" }, { reduits: [], essai: ["VU"] });
["addContact", "elicence.set", "emarque.set", "settings.profil", "ticket.add"].forEach((a) => assert.strictEqual(A.refusEcriture(a), "", a));
["payment.update", "match.modifier", "match.ajouter", "addHotel", "addQcmSession", "rapport.add"].forEach((a) => assert.ok(A.refusEcriture(a), a));
ctx.officielUtilisateur_ = () => "otm"; assert.strictEqual(A.refusEcriture("match.ajouter"), "", "OTM : match de club à la main"); assert.ok(A.refusEcriture("match.modifier"));
const D = ctx.rtDecouverte;
pages.filter((p) => !A.permis(p) && !["estimation", "paiements"].includes(p)).forEach((p) => { const h = D.page(p); assert.ok(h.length > 100, "page d'exemple absente : " + p); assert.ok(!/\d,\d\d ?€ ?(\/|par)|referee-tracker\.fr/.test(h), "ni prix de formule ni lien : " + p); });
assert.strictEqual(D.reduite("VU"), false, "reçu pendant l'essai : en entier"); assert.strictEqual(D.reduite("X"), true);
A._poser({ pack: "essentiel" }); assert.strictEqual(A.refusEcriture("payment.update"), ""); assert.strictEqual(D.reduite("X"), false); assert.strictEqual(D.ensuite(), "");
A._poser({ pack: "lecture_seule" }); assert.ok(A.refusEcriture("addContact"));
assert.strictEqual(A._aChoisir({ paiement_actif: true, pack: "decouverte" }), true);
// b290 — refus venu du serveur : la raison en clair, et l'encadré commun avec la bonne formule.
assert.ok(/à partir de la formule Pro\./.test(A.refusServeur("pro")) && /formule Élite\./.test(A.refusServeur("elite")) && /pas comprise dans ta formule/.test(A.refusServeur()));
assert.ok(/à partir de la formule Pro\./.test(A.verrouFonction("rapport", "x")) && /Voir les formules/.test(A.verrouFonction("rapport", "x")) && /formule Élite\./.test(A.verrouFonction("coach", "x")));
doc.documentElement.classList.contains = (c) => c === "rt-store";
assert.ok(!/href|referee-tracker\.fr/.test(A.verrouFonction("rapport", "x")), "app des stores : aucun lien"); doc.documentElement.classList.contains = () => false;
console.log("abonnement : OK (" + pages.length + " pages, 6 formules)");
