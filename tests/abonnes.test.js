/* Nouveaux comptes et abonnements (admin-abonnes.js) : ce qui bloque, le geste proposé, les abonnements à regarder. Données inventées. node tests/abonnes.test.js */
"use strict";
const assert = require("node:assert"); global.window = {}; require("../admin-abonnes.js");
const VZ = { n: String }, A = { rendus: {}, SECTIONS: {}, cache: {}, PACKS: {}, VZ, nomDe: (p, m) => p.prenom || m, ouvrirFiche: async () => {} };
window.RT_ADMIN_PAGES[0](A);
const t = Date.parse("2026-12-20T10:00:00Z"), il = (j) => new Date(t - j * 864e5).toISOString(), B = A.comptes.blocage;
const c = (o) => Object.assign({ id: "u", statut: "moteur_pret", confirme: true, cree: il(5), derniere_activite: null, derniere_connexion: null }, o), i = (o) => Object.assign({ id: 1, user_id: "u", statut: "prete", created_at: il(5), traite_le: il(5), profil_statut: "moteur_pret" }, o);
const dit = (x) => (x ? x.t + " > " + x.act : null);
assert.equal(dit(B(i({ statut: "attente", user_id: null }), null, t)), "Attend ton accord > accepter");
assert.equal(dit(B(i({ statut: "erreur", erreur: "Mail du code de première connexion non parti : renvoie le code" }), c(), t)), "N'a pas reçu son code > code");
assert.equal(dit(B(i({ statut: "erreur", erreur: "Moteur central : délai dépassé" }), c(), t)), "Ses convocations ne sont pas encore lues > moteur");
assert.equal(dit(B(i({ statut: "recue", erreur: "route_cloudflare_manuelle" }), c(), t)), "Son adresse de réception ne marche pas > route");
assert.equal(dit(B(i({ statut: "recue", profil_statut: "inscrit" }), c({ statut: "inscrit" }), t)), "N'a pas reçu son code > gerer", "préparation restée en plan");
assert.equal(dit(B(i(), c(), t)), "N'a pas utilisé son code > code"); assert.equal(dit(B(i({ traite_le: il(20) }), c({ cree: il(20) }), t)), "Son code est périmé > code");
assert.equal(dit(B(null, c({ confirme: false, statut: "inscrit" }), t)), "N'a pas validé son e-mail > code");
// Rien à débloquer : déjà un compte, demande classée, vieille erreur corrigée, compte du jour, personne déjà entrée, compte suspendu.
for (const [q, x, y] of [["déjà inscrit", i({ statut: "erreur", erreur: "email_deja_inscrit" }), null], ["refusée", i({ statut: "erreur", erreur: "Rejetée par l'administrateur" }), null], ["erreur corrigée", i({ erreur: "route_cloudflare_manuelle" }), c({ derniere_activite: il(1) })],
  ["compte du jour", i({ created_at: il(0.2), traite_le: il(0.2) }), c({ cree: il(0.2) })], ["déjà entré", null, c({ derniere_activite: il(1) })], ["suspendu", null, c({ statut: "suspendu" })]]) assert.equal(B(x, y, t), null, q);
const N = A.comptes.nouveaux([i({ id: 2, created_at: il(1) }), i({ id: 1 }), i({ id: 3, user_id: null, statut: "attente" })], [c(), c({ id: "v" })], t);
assert.deepEqual(N.map((x) => (x.i ? x.i.id : x.c.id)), [2, 3, "v"], "une ligne par personne, sa demande la plus récente");
// Vus récemment : 5 au plus, le dernier d'abord, sans doublon.
let V = []; "abcdefc".split("").forEach((x) => (V = A.comptes.ajouterVu(V, x, x))); assert.equal(V.map((x) => x.id).join(""), "cfedb");
const P = A.comptes.podium([{ v: 3 }, { v: 0 }, { v: 9 }, {}], "v"); assert.deepEqual([P.D.map((u) => u.v), P.tot, P.part], [[9, 3], 12, 100]); assert.equal(A.comptes.podium([], "v").part, null, "inconnu, jamais 0");
// Abonnements : l'argent d'abord ; vente fermée, seul un prélèvement Stripe compte ; un compte de test n'apparaît jamais.
const a = (id, o) => Object.assign({ user_id: id, etat: "actif", formule: "pro", pack: "pro", payee_jusqu_au: il(-60) }, o), D = { paiement: { actif: true }, testeurs: ["test"], liste: [a("ok"), a("essai", { etat: "essai", formule: null, payee_jusqu_au: null, essai_fin: il(-3) }), a("loin", { etat: "essai", payee_jusqu_au: null, essai_fin: il(-12) }),
  a("refuse", { au_mois: true, payee_jusqu_au: il(2) }), a("resilie", { au_mois: true, payee_jusqu_au: il(2), resilie_le: il(9) }), a("fini", { payee_jusqu_au: il(9) }), a("ecart", { au_mois: true, etat: "essai", payee_jusqu_au: null }), a("sansfin", { payee_jusqu_au: null }), a("adecider", { etat: "a_decider", formule: null, payee_jusqu_au: null }), a("test", { payee_jusqu_au: null })] };
assert.deepEqual(A.abosAFaire(D, t).map((x) => x.a.user_id), ["refuse", "ecart", "sansfin", "essai"]);
assert.deepEqual(A.abosAFaire(Object.assign({}, D, { paiement: { actif: false } }), t).map((x) => x.a.user_id), ["refuse", "ecart"]);
console.log("OK abonnes.test.js");
