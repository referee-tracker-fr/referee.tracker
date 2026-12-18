// Assistant de l'admin (b213) : aucun nom, e-mail ni téléphone ne part vers l'IA ; les noms reviennent à l'affichage. Personnes inventées.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global; window.RT_ADMIN_PAGES = []; global.document = { getElementById: () => null };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-assistant.js"), "utf8"));
const arb = (id, prenom, nom) => ({ id, email: prenom.toLowerCase() + "@example.com", profil: { prenom, nom_ffbb: nom } });
const A = { cache: { arbitres: [arb("a", "Anne", "PÉTIT"), arb("b", "Léo", "DURAND"), arb("c", "Léo", "MARTIN")] }, rendus: {}, SECTIONS: {}, nomDe: (p, d) => [p.prenom, p.nom_ffbb].filter(Boolean).join(" ") || d, esc: String, regle: () => ({}), bq: {}, aFaire: {} };
window.RT_ADMIN_PAGES[0](A);
const c = A.ia.cacher;
assert.strictEqual(c("Anne PÉTIT a écrit"), "ARB-1 a écrit");
assert.strictEqual(c("anne petit, Anne et Durand"), "ARB-1, ARB-1 et ARB-2", "sans accent ni majuscule, prénom seul, nom seul");
assert.strictEqual(c("Léo est là"), "ARB-2 ou ARB-3 est là", "prénom porté par deux arbitres");
assert.strictEqual(c("Année, Annecy, Martinique"), "Année, Annecy, Martinique", "pas de remplacement au milieu d'un mot");
assert.strictEqual(c("anne@example.com ou autre@example.org"), "ARB-1 ou [e-mail]");
["", " ", ".", "-"].flatMap((x) => [["06", "00", "00", "00", "00"].join(x), "+33 6" + (x + "00").repeat(4)]).forEach((t) => assert.strictEqual(c("au " + t + " merci"), "au [téléphone] merci", t));
assert.strictEqual(c("le 2026-12-11, 120.50 €"), "le 2026-12-11, 120.50 €", "dates et montants intacts");
assert.strictEqual(A.ia.montrer("ARB-1 et ARB-9"), "Anne PÉTIT et ARB-9"); assert.strictEqual(A.ia.montrer("Salut ARB-2", true), "Salut Léo");
console.log("assistant : OK (noms, e-mails et téléphones masqués avant l'IA)");
