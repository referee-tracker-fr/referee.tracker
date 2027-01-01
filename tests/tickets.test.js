/* Page Tickets (admin-tickets.js) : trois sources réunies, chaque message rangé dans un seul produit et un seul état. node tests/tickets.test.js */
"use strict";
const assert = require("node:assert"); global.window = {}; require("../admin-tickets.js");
const A = { rendus: {}, SECTIONS: {}, cache: { arbitres: [{ id: "a", profil: { prenom: "Alex" } }, { id: "o", profil: { prenom: "Lou" }, otm: true }] }, nomDe: (p) => p.prenom, badge: (t) => t, etiquettes: (L) => L.join(""), officielDe: (a) => (a.otm ? "otm" : "arbitre"), regle: (k) => (k === "admin.suivi" ? { ticket_h: 48 } : { sav_h: 24 }) };
window.RT_ADMIN_PAGES[0](A);
const le = "2026-12-20T10:00:00Z", L = A.tickets.reunir(
  [{ id: 1, user_id: "a", categorie: "Bug", gravite: "Bloquant", created_at: le }, { id: 2, user_id: "o", categorie: "Question", statut: "En cours", created_at: le }, { id: 3, user_id: "a", categorie: "Mon abonnement", statut: "Fermé", created_at: le }, { id: 4, user_id: "disparu", created_at: le }],
  [{ id: 9, statut: "nouveau", type: "idee", cree_le: le }, { id: 10, statut: "regle", cree_le: le }], [{ id: 5, statut: "attente_retour", cree_le: le }]);
assert.equal(L.length, 7, "aucun message perdu"); assert.equal(new Set(L.map((x) => x.cle)).size, 7, "aucun doublon");
assert.deepEqual(L.map((x) => x.produit), ["rt", "otm", "abo", "rt", "clips", "clips", "boutique"]);
assert.deepEqual(L.map((x) => x.etat), ["ouvert", "cours", "ferme", "ouvert", "ouvert", "ferme", "cours"]);
assert.equal(L[0].limite - Date.parse(le), 24 * 36e5); assert.equal(L[1].limite - Date.parse(le), 48 * 36e5); assert.equal(L[3].qui, "compte supprimé");
assert.equal(A.tickets.reunir(null, undefined, null).length, 0, "source absente = pas de plantage");
// Prochain match : à délai égal, celui qui siffle demain passe devant ; un ancien serveur (sans le champ) ne change rien.
const jour = (n) => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }, now = new Date().toISOString();
const M = A.tickets.reunir([{ id: 1, user_id: "a", created_at: now, prochain_match: jour(21) }, { id: 2, user_id: "o", created_at: now, prochain_match: jour(1) }, { id: 3, user_id: "a", created_at: now }, { id: 4, user_id: "a", created_at: now, prochain_match: jour(0), statut: "Fermé" }]);
assert.equal(M.slice(0, 3).sort((x, y) => A.tickets.urgence(x) - A.tickets.urgence(y))[0].cle, "app2"); assert.equal(A.tickets.urgence(M[0]), M[0].limite); assert.equal(A.tickets.urgence(M[2]), M[2].limite);
assert.deepEqual(M.map((x) => A.tickets.badgeMatch(x)), ["", "match demain", "", ""]);
console.log("OK tickets.test.js");
