/* Automatismes de l'admin : état d'une ligne (allumé, éteint, en panne) et cohérence du catalogue, sans navigateur. Données inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-automatismes.js"), "utf8"));
const A = { esc: String, fmt: String, depuis: () => "il y a 3 j", SECTIONS: {}, rendus: {}, cache: {}, REGLES: { "admin.alertes": { mail: true, push: false } } };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const { CATALOGUE, PRODUITS, ALLUMER, etatDe } = A.autos, now = Date.parse("2027-01-20T12:00:00Z"), il = (j) => new Date(now - j * 864e5).toISOString();
const de = (id) => CATALOGUE.find((a) => a.id === id), tache = (nom, o) => Object.assign({ nom, actif: true, dernier: il(0.1), statut: "succeeded" }, o);
const E = (o) => Object.assign({ complet: true, taches: [], journal: {}, reglages: {}, moteurs: [] }, o), k = (id, e) => etatDe(de(id), e, now).k;

// Catalogue : identifiants uniques, produits et canaux connus, interrupteurs branchés.
assert.strictEqual(new Set(CATALOGUE.map((a) => a.id)).size, CATALOGUE.length, "identifiant en double");
const P = PRODUITS.map((x) => x[0]);
for (const a of CATALOGUE) {
  assert.ok(a.n && a.q && a.p.length && a.p.every((x) => P.includes(x)) && ["mail", "notif", "tache"].includes(a.c), "entrée incomplète : " + a.id);
  assert.ok(!a.sw || ALLUMER[a.sw], "interrupteur sans action : " + a.id);
  assert.ok(!a.sw || a.cle || a.reg || a.bq, "interrupteur sans réglage : " + a.id);
}
for (const p of P) assert.ok(CATALOGUE.some((a) => a.p.includes(p)), "produit sans automatisme : " + p);

// Interrupteur + minuteur.
const brief = { taches: [tache("rt-rappel-brief")], journal: { "rappel_brief.envoye": { at: il(0.5), details: { envoyes: 5, echecs: 0 } } } };
assert.strictEqual(k("rappel_brief", E(Object.assign({ reglages: { "pub.rappel_brief": { actif: true } } }, brief))), "on");
assert.strictEqual(k("rappel_brief", E(brief)), "off", "sans réglage : éteint");
assert.strictEqual(k("rappel_brief", E({ reglages: { "pub.rappel_brief": { actif: true } } })), "panne", "allumé sans minuteur");
assert.strictEqual(k("rappel_brief", E({ reglages: { "pub.rappel_brief": { actif: true } }, taches: [tache("rt-rappel-brief", { statut: "failed" })] })), "panne", "minuteur en erreur");
assert.strictEqual(k("rappel_brief", E({ reglages: { "pub.rappel_brief": { actif: true } }, taches: brief.taches, journal: { "rappel_brief.envoye": { at: il(5), details: {} } } })), "panne", "plus de trace depuis 5 jours");
assert.strictEqual(k("rappel_brief", E({ complet: false, reglages: { "pub.rappel_brief": { actif: true } } })), "inconnu");
// Journal en échec.
assert.strictEqual(k("rapport_ia", E({ reglages: { "admin.rapport_ia": { actif: true } }, taches: [tache("rt-rapport-ia")], journal: { "rapport_ia.echec": { at: il(0.2), details: { erreur: "x" } } } })), "panne");
assert.strictEqual(etatDe(de("rapport_ia"), E({}), now).pq, "pas installé");
// Réglage de Paramètres, boutique, vente.
assert.strictEqual(k("t_alertes", E({ taches: [tache("rt-surveillance")] })), "on");
assert.strictEqual(k("t_tel", E({ taches: [tache("rt-surveillance")] })), "off");
assert.strictEqual(k("bq_recap", E({ reglages: { "pub.boutique": { auto: { recap: true } } } })), "panne", "récap allumé sans tâche du matin");
assert.strictEqual(k("bq_lancee", E({ reglages: { "pub.boutique": { auto: { lancee: true } } } })), "on");
assert.strictEqual(k("bq_confirmee", E({})), "off", "boutique fermée");
assert.strictEqual(k("a_essai", E({})), "off", "vente fermée");
assert.strictEqual(k("a_essai", E({ reglages: { "pub.paiement": { actif: true } } })), "on");
assert.strictEqual(k("bq_matin", E({})), "attente");
// Moteurs : un moteur d'écart toléré, pas deux.
const M = (n) => Array.from({ length: 5 }, (_, i) => (i < n ? ["testMailInstant"] : []));
assert.strictEqual(k("m_lecture", E({ moteurs: M(5) })), "on");
assert.strictEqual(k("m_lecture", E({ moteurs: M(4) })), "on");
assert.strictEqual(k("m_lecture", E({ moteurs: M(3) })), "panne");
assert.strictEqual(k("m_lecture", E({ moteurs: null })), "inconnu");
// b285 — moteur central : un arbitre basculé n'a pas de déclencheur ; il ne compte plus comme « absent »
assert.strictEqual(k("m_lecture", E({ moteurs: [], centraux: 17 })), "on", "tout le monde sur le moteur central : fait par lui");
assert.match(etatDe(de("m_lecture"), E({ moteurs: [], centraux: 17 }), now).d.t, /moteur central pour 17 arbitres/);
assert.strictEqual(k("m_sauvegarde", E({ moteurs: [], centraux: 17 })), "off", "sauvegarde du classeur : sans objet");
assert.match(etatDe(de("t_audit"), E({ moteurs: [], centraux: 3 }), now).pq, /pas repris/);
assert.match(etatDe(de("m_lecture"), E({ moteurs: M(5), centraux: 2 }), now).d.t, /Google sur 5 · 2 sur le moteur central/);
assert.strictEqual(k("m_lecture", E({ moteurs: [], centraux: 0 })), "inconnu", "aucun moteur du tout");
{ const T = [{ nom: "mc-taches", actif: true, statut: "succeeded", dernier: new Date(now - 6e5).toISOString() }];
  assert.strictEqual(k("mc", E({ taches: T, centraux: 0 })), "attente", "personne n'a basculé");
  assert.strictEqual(k("mc", E({ taches: T, centraux: 1 })), "on");
  assert.strictEqual(k("mc", E({ taches: [], centraux: 1 })), "attente", "minuteur pas installé"); }
// Robot des factures, états notés à la main.
assert.strictEqual(k("t_compta", E({})), "attente");
assert.strictEqual(k("t_compta", E({ reglages: { "admin.compta_robot": { passage: il(0.01) } } })), "on");
assert.strictEqual(k("t_compta", E({ reglages: { "admin.compta_robot": { passage: il(3) } } })), "panne");
assert.strictEqual(k("x_panier", E({})), "creer");
assert.strictEqual(k("c_mdp", E({})), "on");
// 26/12 — un réglage du serveur (pas seulement de Paramètres) : le mail « un an » suit pub.aide_inscription.un_an ; l'aide suit son interrupteur et son minuteur.
{ const T = [tache("rt-aide-inscription")], r = (v) => E({ taches: T, reglages: { "pub.aide_inscription": v } });
  assert.strictEqual(k("c_un_an", r({ actif: true, un_an: true })), "on"); assert.strictEqual(k("c_un_an", r({ actif: true })), "off");
  assert.strictEqual(k("c_aide", r({ actif: true })), "on"); assert.strictEqual(k("c_aide", r({ actif: false })), "off"); assert.strictEqual(k("c_aide", E({ reglages: { "pub.aide_inscription": { actif: true } } })), "panne", "allumé sans minuteur");
  assert.strictEqual(k("c_parrain", E({})), "attente"); assert.ok(!de("t_ticket_ia"), "doublon retiré"); }
// 26/12 — chaque ligne éteinte dit pourquoi ; ce qui suit l'ouverture de la vente renvoie à #pret, les étiquettes non.
{ const pq = (id, e) => A.autos.pourquoi(de(id), etatDe(de(id), e, now), e), vide = E({}), ouvert = E({ reglages: { "pub.boutique": { actif: true, auto: {} } } });
  for (const a of CATALOGUE) for (const e of [vide, ouvert, E({ centraux: 3 })]) { const s = etatDe(a, e, now); if (["off", "attente", "creer"].includes(s.k)) assert.ok((A.autos.pourquoi(a, s, e) || {}).t, "éteint sans raison : " + a.id); if (s.k === "on" || s.k === "panne") assert.strictEqual(A.autos.pourquoi(a, s, e), null); }
  for (const id of ["a_essai", "bq_confirmee", "bq_avis", "bq_recap"]) assert.strictEqual(pq(id, vide).l, "pret", id); assert.strictEqual(pq("bq_etiquette", vide).l, undefined); assert.match(pq("bq_lancee", ouvert).t, /par choix/); assert.match(pq("bq_transporteur", ouvert).t, /transporteur/); }
console.log("automatismes : OK (" + CATALOGUE.length + " automatismes, états allumé / éteint / en panne)");
