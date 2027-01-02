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
ctx.officielUtilisateur_ = () => "arbitre";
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
// Gamme OTM Tracker (02/01/2027) — Table = droits d'Essentiel, Table Pro = droits de Pro, pour les seuls matchs à la table.
assert.deepStrictEqual(ouvertes("otm_table"), ouvertes("essentiel")); assert.deepStrictEqual(ouvertes("otm_table_pro"), ouvertes("pro"));
assert.ok(/^Table Pro, au mois\./.test(A._resume({ pack: "otm_table_pro", formule: "otm_table_pro", gamme: "otm", periode: "mois", payee_jusqu_au: "2027-02-01" })));
A._poser({ pack: "otm_table", gamme: "otm" }); assert.deepStrictEqual(["otm", "arbitre", undefined].map(A.horsGamme), [false, true, true], "gamme OTM : seul le match à la table est ouvert");
assert.ok(/<p>Ce match d'arbitre n'est pas compris dans OTM Tracker\. Passe à une formule Referee Tracker pour le suivre\.<\/p>/.test(A.verrouMatch()) && /\?gamme=arbitre#choisir"[^>]*>Voir les formules</.test(A.verrouMatch()));
A._poser({ pack: "pro" }); assert.strictEqual(A.horsGamme("arbitre"), false, "gamme absente = arbitre : rien de fermé");
A._poser({ pack: "pro", gamme: "arbitre" }); assert.strictEqual(A.horsGamme("arbitre"), false);
A._poser({ pack: "complet", gamme: "otm" }); assert.strictEqual(A.horsGamme("arbitre"), false, "vente fermée : rien de fermé");
// Gamme montrée : celle du profil. Arbitre (ou les deux) : Essentiel, Pro, Élite ; OTM seul : Table, Table Pro. Une ligne mène à l'autre gamme.
let h = A.verrouFonction("rapport", "x");
assert.ok(/\?gamme=arbitre#choisir/.test(h) && /\?gamme=otm#choisir"[^>]*>Tu es seulement à la table \? Voir les formules OTM Tracker</.test(h), h);
ctx.officielUtilisateur_ = () => "otm"; h = A.verrouFonction("rapport", "x");
assert.ok(/à partir de la formule Table Pro\./.test(h) && /\?gamme=otm#choisir/.test(h) && /\?gamme=arbitre#choisir"[^>]*>Tu arbitres aussi \? Voir les formules Referee Tracker</.test(h), h);
assert.ok(/formule Élite de Referee Tracker\./.test(A.verrouFonction("coach", "x")), "pas d'Élite à la table");
assert.ok(/formule Table Pro\.$/.test(A.refusServeur("pro")) && /formule Table\.$/.test(A.refusServeur("otm_table")) && /formule Table Pro\.$/.test(A.refusServeur("otm_table_pro")));
A._poser({ pack: "decouverte" }, { reduits: [], essai: [] });
assert.ok(/Inclus dans Table et Table Pro\./.test(D.page("alertes")) && />Table Pro</.test(D.page("stats")) && /Inclus dans Table Pro\./.test(D.page("stats")) && !/Essentiel|Élite/.test(D.page("stats")));
ctx.officielUtilisateur_ = () => "les-deux";
assert.ok(/Inclus dans Pro et Élite\./.test(D.page("stats")) && />Pro</.test(D.page("stats")) && /formule Pro\.$/.test(A.refusServeur("pro")), "arbitre et OTM : formules d'arbitre");
doc.documentElement.classList.contains = (c) => c === "rt-store";
assert.ok(!/href|referee-tracker\.fr|Passe à/.test(A.verrouMatch() + A.verrouFonction("rapport", "x")), "app des stores : ni lien ni invitation"); doc.documentElement.classList.contains = () => false;
// Essai (02/01/2027) — plus d'essai à l'inscription : il commence avec une formule choisie et une carte, et cette formule prend la suite.
const essai = (o) => A._resume(Object.assign({ pack: "elite", essai: true, essai_fin: "2027-01-17T10:00:00+01:00", paiement_actif: true }, o));
assert.strictEqual(essai(), "Essai gratuit, toutes les fonctions ouvertes, jusqu'au 17 janvier 2027.", "ancien essai sans carte : inchangé");
assert.strictEqual(essai({ formule: "otm_table", gamme: "otm" }), "Essai gratuit, toutes les fonctions ouvertes, jusqu'au 17 janvier 2027. Ensuite, ta formule Table commence et ta carte est débitée.");
assert.ok(/Tu as résilié : rien ne sera prélevé\.$/.test(essai({ formule: "pro", resilie_le: "2027-01-05" })));
assert.strictEqual(A._aChoisir({ paiement_actif: true, essai: true, formule: "otm_table" }), false, "essai avec carte : la formule est déjà choisie");
// Compte neuf en Découverte : aucun écran « Ton essai est terminé ». Essai ou abonnement réellement terminé : l'écran reste.
assert.deepStrictEqual([{}, { etat: "essai", essai_fin: null }, { etat: "essai" }, { etat: "essai", essai_fin: "2026-12-01" }, { etat: "resilie" }, { etat: "actif", payee_jusqu_au: "2026-12-01" }].map(A._aFini), [false, false, true, true, true, true]);
console.log("abonnement : OK (" + pages.length + " pages, 8 formules)");
