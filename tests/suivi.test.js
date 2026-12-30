/* À relancer, matchs, paiements, convocations mal lues (admin-suivi.js), sans navigateur. Données inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.localStorage = { getItem: () => JSON.stringify({ vieux: 1 }), setItem() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-suivi.js"), "utf8"));
const R = { jamais_venu: true, sans_connexion_j: 21, sans_convoc_j: 30, repos_j: 14, ete: true };
const A = { $: () => null, esc: String, badge: String, toast() {}, regle: () => R, nomDe: (p, m) => p.prenom || m, VZ: { n: String }, eur: (v) => v + " €", evolution: () => "+50 %", SECTIONS: {}, cache: {}, rendus: {}, aFaire: { ajouter() {} }, compter() {} };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const t = Date.parse("2027-01-20T10:00:00Z"), il = (j) => new Date(t - j * 864e5).toISOString();
const a = (id, o) => Object.assign({ id, cree: il(100), profil: { statut: "actif", prenom: id }, usage: { derniere_activite: il(1) }, dernier_match: il(2), appareils: 1 }, o);
const L = [a("ok"), a("jamais", { usage: {}, derniere_connexion: null }), a("absent", { usage: { derniere_activite: il(40) } }), a("convoc", { dernier_match: il(45) }), a("sansapp", { appareils: 0 }),
  a("absent_sans_app", { usage: { derniere_activite: il(40) }, appareils: 0 }), a("suspendu", { appareils: 0, profil: { statut: "suspendu" } }), a("inconnu", { appareils: undefined })];
let r = A.suivi.liste(L, t);
assert.deepStrictEqual(r.L.map((x) => x.a.id + ":" + x.r.k), ["jamais:jamais", "absent:absent", "absent_sans_app:absent", "convoc:convoc", "sansapp:sansapp"], "une raison par arbitre, la plus bloquante d'abord ; sans téléphone en dernier");
assert.ok(!r.L.some((x) => x.a.id === "inconnu"), "nombre d'appareils inconnu : pas signalé");
// « Déjà relancé » : le serveur compte, pas seulement cet appareil ; au-delà du repos, l'arbitre revient dans la liste.
A.cache.relances = { sansapp: t - 3 * 864e5, convoc: t - 20 * 864e5 }; r = A.suivi.liste(L, t);
assert.deepStrictEqual(r.vus.map((x) => x.a.id), ["sansapp"], "relancé il y a 3 jours (noté sur le serveur) : au repos");
assert.ok(r.L.some((x) => x.a.id === "convoc"), "relancé il y a 20 jours : revient");
assert.strictEqual(A.suivi.liste(L, Date.parse("2027-07-10T10:00:00Z")).pause, true, "pause d'été");
// « Tout préparer » : un message par arbitre gardé, prénom rempli, salut retiré (le serveur écrit déjà « Bonjour Prénom, »).
A.cache.relances = {}; r = A.suivi.liste(L, t); const g = (texte, o) => Object.assign({ on: true, texte, sans: new Set() }, o);
const E = A.suivi.envois(r.L, { jamais: g("Salut {prenom}, ton compte est prêt, {prenom}."), absent: g("On ne te voit plus.", { sans: new Set(["absent"]) }), convoc: g("Rien reçu ?", { on: false }), sansapp: g("Salut {prenom}, ") });
assert.deepStrictEqual(E.map((e) => e.x.a.id + ":" + e.texte), ["jamais:ton compte est prêt, jamais.", "absent_sans_app:On ne te voit plus."], "retirés, groupe éteint et message vide : aucun envoi");
// Message personnel : le fait vrai après la première phrase, rien d'inventé sans donnée. WhatsApp : un numéro ET son accord.
const perso = (k, o, msg) => { R["msg_" + k] = msg || "Salut {prenom}, première phrase. Une question ?"; return A.suivi.personnel({ a: Object.assign({ cree: il(100), profil: { prenom: "Lou" } }, o), r: { k } }); };
assert.strictEqual(perso("absent", { convocations: { j30: 3 } }), "Salut Lou, première phrase. Depuis un mois, 3 convocations sont arrivées pour toi. Une question ?");
assert.strictEqual(perso("absent", {}), "Salut Lou, première phrase. Une question ?"); assert.ok(/La dernière date du 5 janvier/.test(perso("convoc", { dernier_match: "2027-01-05T10:00:00Z" }))); assert.ok(/12 matchs t'attendent/.test(perso("jamais", { matchs: 12 })));
A.waNum = (t) => t || ""; const wa = (whatsapp, telephone) => A.suivi.parWa({ profil: { telephone, communications: { whatsapp } } }); assert.deepStrictEqual([wa(true, "336"), wa(false, "336"), wa(undefined, "336"), wa(true, "")], ["336", "", "", ""]);
// Matchs : les jours vides comptent zéro. Paiements : le mois en cours n'est pas comparé.
assert.deepStrictEqual(A.suivi.chaqueJour([{ jour: "2027-01-02", n: 3 }], "2027-01-01", 2).map((x) => x.n), [0, 3, 0]);
const phrase = A.suivi.direMois([{ mois: "2026-11", recu: 100, delai: 20 }, { mois: "2026-12", recu: 150, delai: 12 }, { mois: "2027-01", recu: 5, delai: 1 }], "2027-01");
assert.ok(/décembre 2026/.test(phrase) && /150/.test(phrase) && /12 jours \(20 le mois d'avant\)/.test(phrase), phrase); assert.ok(/Pas encore/.test(A.suivi.direMois([], "2027-01")));
// Convocations mal lues : un point par arbitre, un match à venir passe devant, ce qui ne se corrige pas n'apparaît pas.
const al = (user_id, uid, date, alertes, section) => ({ user_id, uid, date, alertes, section: section || "regler", prenom: user_id });
const M = A.suivi.malLues([al("u1", 1, "2027-01-10", ["Indemnité manquante | Kilométrage manquant"]), al("u1", 2, "2027-02-01", ["Indemnité manquante"]), al("u2", 3, "2027-02-01", ["Match annulé"]), al("u3", 4, "2027-02-01", ["Ce n'est pas ta convocation (PDF)"]), al("u4", 5, "2027-02-01", ["PDF illisible"], "infos"), al("u5", 6, "2027-01-02", ["PDF illisible"])], "2027-01-20");
assert.deepStrictEqual(M.map((x) => [x.l, x.s]), [["#arbitres/u1", 2], ["#arbitres/u5", 3]]); assert.ok(/indemnité, kilométrage \(2 matchs\)/.test(M[0].d));
const src = fs.readFileSync(path.join(__dirname, "..", "admin-suivi.js"), "utf8");
assert.ok(/A\.seuils\.envoi[\s\S]{0,200}écrit aux arbitres/.test(src), "un gros envoi demande un accord qui dit qu'il écrit aux arbitres");
console.log("suivi : OK (raisons, déjà relancé, envoi groupé, jours, mois, convocations mal lues)");
