/* Pages techniques (admin-technique.js) : alertes, comparaisons, journal en phrases, versions de REF CLIPS. node tests/technique.test.js */
"use strict";
const assert = require("node:assert"); global.window = {}; require("../admin-technique.js");
const A = { rendus: {}, cache: {}, SEUILS: { moteur_marche_min: 90, moteur_critique_min: 360, moteur_retard_min: 75, moteur_arrete_min: 180, sans_convoc_jours: 21 }, VZ: { n: (v) => String(Number(v) || 0), pal: [] }, moteurCentral: { est: () => false },
  bq: { refCmd: (s) => "TT-" + s, statutTxt: (s) => s }, fmtD: (d) => String(d).slice(0, 10), jourIso: (d) => new Date(d || Date.now()).toISOString().slice(0, 10), reglages: { liste: () => [{ id: "pub.app", titre: "Application des arbitres" }] } };
window.RT_ADMIN_PAGES[0](A); const T = A.technique;
["moteurs", "qualite", "tech", "journal", "cockpit", "analyses", "apps", "usage", "rctech"].forEach((p) => assert.equal(typeof A.rendus[p], "function", p));

// Alertes : l'Accueil et la liste « À faire » s'en servent.
assert.deepEqual(T.alertes({}), [], "aucune donnée = aucune alerte, pas de plantage");
const m = (minutes, version, prenom) => ({ minutes, version, prenom }), dit = (C) => T.alertes(C).map((a) => a.s + " " + a.m);
assert.deepEqual(dit({ moteurs: [m(10, "b290", "Lou"), m(100, "b290", "Zoé"), m(400, "b290", "Sam"), m(null, "b290", "Kim")] }), ["1 Moteur sans nouvelles depuis 6 h 40", "1 Moteur sans nouvelles depuis toujours", "2 Moteur sans nouvelles depuis 1 h 40"]);
assert.deepEqual(dit({ moteurs: [m(1, "central b237", "Lou"), m(1, "2026-12-01-b98", "Zoé"), m(1, "2026-12-20-b184", "Sam")] }), ["3 1 moteur pas à jour (dernière version : b184)"], "le moteur central n'est jamais « ancien », et b184 est plus récent que b98");
assert.equal(T.alertes({ moteurs: Array.from({ length: 300 }, () => m(500, "", "X")) }).length, 1, "300 moteurs muets = une seule ligne");
assert.deepEqual(dit({ file: { tickets_bloquants: 1, tickets_ouverts: 4, warnings: 2, paiements_retard_30j: 3, paiements_retard: 5 } }).map((x) => x[0]), ["1", "2", "4"], "les tickets bloquants remplacent les tickets ouverts ; la plus grave d'abord");
assert.equal(T.alertes({ stock: [] })[0].s, 1); assert.equal(T.alertes({ stock: [{ statut: "libre" }] })[0].s, 2); assert.equal(T.alertes({ stock: [{ statut: "libre" }, { statut: "libre" }] }).length, 0); assert.equal(T.alertes({ stock: null }).length, 0, "réserve illisible = pas d'alerte");
assert.ok(T.alertes({ file: { tickets_ouverts: 1, a_verifier: 1, sans_km: 1, push_echecs: 1, commandes_attente: 9 } }).every((a) => /^#[a-z]+$/.test(a.l)));

// Comparaisons.
const S = Array.from({ length: 15 }, (_, i) => ({ jour: "2026-12-" + String(i + 1).padStart(2, "0"), n: i < 7 ? 1 : 2 }));
assert.deepEqual(T.semaines(S, "n", false, "2026-12-15"), { v: 14, avant: 7 }, "la journée en cours est écartée"); assert.equal(T.semaines(S.slice(0, 9), "n", false, "x").avant, null, "moins de deux semaines = pas de comparaison"); assert.deepEqual(T.semaines([], "n"), { v: null, avant: null });
assert.equal(T.semaines([{ jour: "a", n: 0 }, { jour: "b", n: 10 }], "n", true, "x").v, 10, "un temps à 0 n'est pas une mesure");
assert.deepEqual(T.changements([{ nom: "a", v: 105, avant: 100, sens: 1 }, { nom: "b", v: 50, avant: 100, sens: 1 }, { nom: "c", v: 3, avant: 1, sens: -1 }, { nom: "d", v: 4, avant: null }, { nom: "e", v: 2, avant: 0, sens: 0 }]).map((x) => x.nom + ":" + x.ton), ["c:mal", "e:", "b:mal"]);
assert.equal(T.mediane([null, 9, 1, 5]), 5); assert.equal(T.mediane([]), null); assert.equal(T.noteQualite([]), null); assert.equal(T.noteQualite([{ pct: 0 }, { pct: 40 }]), 80);
assert.deepEqual(T.rythme([{ sem: "2026-11-30", n: 2 }, { sem: "2026-11-02", n: 5 }, { sem: "2026-12-21", n: 9 }], "2026-12-21"), { v: 2, avant: 5 }, "la semaine en cours ne compte pas");

// Journal : une phrase pour chaque action, jamais de texte technique.
const nom = (id) => ({ c: "Clément", z: "Zoé", x: "Alex" }[id] || ""), ph = (action, details, cible, admin) => T.phrase({ action, details, cible_user: cible, admin_id: admin === undefined ? "c" : admin }, nom);
assert.equal(ph("boutique.rembourser", { session: "12", montant: 2550, motif: "taille" }).texte.replace(/[\u202f\u00a0]/g, " "), "Clément a remboursé la commande TT-12 de 25,50 €, motif : taille");
assert.equal(ph("paiement.admin_rembourser", { montant: 4900 }, "x").texte.replace(/[\u202f\u00a0]/g, " "), "Clément a remboursé 49 € à Alex");
assert.equal(ph("arbitre.fiche", {}, "x").texte, "Clément a ouvert la fiche d'Alex"); assert.equal(ph("ticket.repondre", { ticket: 4, statut: "Fermé" }, "z").texte, "Clément a répondu au ticket 4 de Zoé (fermé)");
assert.equal(ph("config.set", { cle: "pub.app" }).texte, "Clément a changé le réglage « Application des arbitres »"); assert.equal(ph("bilan.envoye", { envoyes: 40, echecs: ["Sam"] }, null, null).texte, "Le serveur a envoyé le bilan mensuel à 40 arbitres, 1 échec");
assert.equal(ph("compte.supprimer_soi", { email: "a@b.fr" }, null, "z").texte, "a@b.fr a supprimé son propre compte", "fait par l'arbitre, pas par Clément");
assert.equal(ph("truc.nouveau_machin", {}, "z").texte, "Clément a fait « truc nouveau machin » (Zoé)"); assert.equal(ph("truc.nouveau_machin", {}).type, "autre"); assert.equal(ph("truc.liste", {}).type, "voir");
for (const a of Object.keys(T.JOURNAL)) for (const d of [undefined, {}, { session: "s", montant: 1, email: "e", formule: "pro", jusqu_au: "2027-01-01", envoyes: 1, echecs: 0, objet: "o", texte: "<b>t</b>", quand: "2026-12-26T18:00:00" }]) for (const c of [null, "z"]) { const p = ph(a, d, c);
  assert.ok(!/undefined|null|NaN|\[object|<b>/.test(p.texte), a + " : " + p.texte); assert.ok(p.texte.length > 12 && !/ $/.test(p.texte), a); assert.ok(["voir", "tech", "envoi", "modif"].includes(p.type), a); }
assert.equal(ph("site.page.publier", { site_page: "tarifs.html", changements: 2 }).quoi, "a mis en ligne la page tarifs.html (2 changements)", "« qui » a sa colonne ; le serveur note « changements »");
assert.equal(ph("contacts.enregistrer", { fiches: 12, refus: 1 }).quoi, "a enregistré 12 fiches de club, comité ou ligue, 1 sur la liste d'opposition");
assert.equal(T.quand("2026-12-26T18:00:00"), "26/12 à 18 h"); assert.equal(T.quand("2026-12-26T18:05:00"), "26/12 à 18 h 05");

// REF CLIPS.
assert.ok(T.versionCmp("2.0.10", "2.0.9") > 0 && T.versionCmp("2.0", "2.0.0") === 0 && T.versionCmp("1.9.9", "2") < 0);
const R = [{ nom: "a", version: "2.0.1", os: "mac" }, { nom: "b", version: "2.0.0", os: "windows" }, { nom: "c", version: null, os: "mac" }];
let V = T.versionsClips(R, "2.0.2"); assert.deepEqual([V.ref, V.aJour, V.connus], ["2.0.2", 0, 2]); V = T.versionsClips(R, null); assert.deepEqual([V.ref, V.aJour, V.etat(R[1]), V.etat(R[2])], ["2.0.1", 1, "À mettre à jour", "Inconnue"]); assert.equal(T.versionsClips([], null).ref, "");
assert.deepEqual(T.touches({ version: "2.0.0", os: "windows" }, R).map((x) => x.nom), ["b"]);

// Fréquentation : parcours, plus gros arrêt, régularité, qui décroche, ce qui ne sert jamais.
{ const il = (j) => new Date(Date.now() - j * 864e5 - 36e5).toISOString(), u = (o) => Object.assign({ statut: "actif", matchs_saison: 1, jours_actifs_30j: 9, derniere_activite: il(1) }, o);
  const S = { kpi: { comptes: 10, jamais_connectes: 1, accueil_termine: 8, actifs_30j: 5 }, onglets: [{ onglet: "matchs", visites: 3 }, { onglet: "qcm", visites: 0 }], actions: [{ action: "virement", nombre: 2 }] };
  const F = T.frequentation(S, [u({}), u({ prenom: "Lou", nom: "TEST", derniere_activite: il(12), jours_actifs_30j: 2 }), u({ derniere_activite: il(80), jours_actifs_30j: 0, matchs_saison: 0 }), u({ statut: "bloque", derniere_activite: il(15), jours_actifs_30j: 1 })]);
  assert.deepEqual(F.chemin.map((x) => x.v), [10, 9, 8, 3, 5, 1]); assert.deepEqual([F.perte.a, F.perte.d], ["Ont reçu une convocation", 5]);
  assert.deepEqual(F.glissent.map((x) => [x.nom, x.j]), [["Lou TEST", 12]], "ni les comptes bloqués, ni ceux partis depuis plus de 60 jours");
  assert.deepEqual(F.regularite.map((x) => x.v), [0, 1, 0, 2, 1]); assert.ok(F.ecrans.includes("qcm") && !F.ecrans.includes("matchs")); assert.ok(!F.actions.includes("virement") && F.actions.includes("import_historique"));
  const V = T.frequentation(null, null); assert.deepEqual([V.chemin, V.perte, V.regularite, V.ecrans, V.actions, V.glissent], [[], null, null, null, null, []], "rien de lu : rien d'inventé"); }
console.log("OK technique.test.js");
