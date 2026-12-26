/* Arbitres à relancer (admin) : raisons et « déjà relancé », sans navigateur. Données inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.localStorage = { getItem: () => JSON.stringify({ vieux: 1 }), setItem() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-suivi.js"), "utf8"));
const R = { jamais_venu: true, sans_connexion_j: 21, sans_convoc_j: 30, repos_j: 14, ete: true };
const A = { $: () => null, esc: String, badge: String, toast() {}, confirmer: async () => false, regle: () => R, cache: {}, rendus: {}, aFaire: { ajouter() {} }, compter() {} };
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
const src = fs.readFileSync(path.join(__dirname, "..", "admin-suivi.js"), "utf8");
assert.ok(/suTous[\s\S]{0,400}await confirmer\([^)]*écrit aux arbitres/.test(src), "l'envoi groupé passe par une confirmation qui dit qu'il écrit aux arbitres");
console.log("suivi : OK (raisons, sans téléphone, déjà relancé sur le serveur, envoi groupé confirmé)");
