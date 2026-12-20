/* Essais — match de club OTM saisi à la main (app.js, b237). Données inventées, stockage simulé.
   Le vrai bloc OTM_CLUB_ d'app.js est exécuté tel quel : forme des lignes, ajout, retrait, bornes. */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const racine = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(racine, "app.js"), "utf8");

const debut = src.indexOf("const OTM_CLUB_POSTES_ = ["), fin = src.indexOf("\nfunction otmClubEstLocal_", debut);
assert.ok(debut >= 0 && fin > debut, "bloc OTM_CLUB_ introuvable dans app.js");
const memo = {};
const localStorage = { getItem: k => memo[k] ?? null, setItem: (k, v) => { memo[k] = String(v); }, removeItem: k => { delete memo[k]; } };
eval(src.slice(debut, fin).replace(/\bconst OTM_CLUB_POSTES_\b/, "var OTM_CLUB_POSTES_").replace(/\bconst OTM_CLUB_\b/, "var OTM_CLUB_"));
const iLoc = src.indexOf("function otmClubEstLocal_(");
const otmClubEstLocal_ = eval("(" + src.slice(iLoc, src.indexOf("}", iLoc) + 1) + ")");
const iRole = src.indexOf("function roleFamille_(");
const roleFamille_ = eval("(" + src.slice(iRole, src.indexOf("}", iRole) + 1) + ")");

// 1. Vide au départ, et robuste à un stockage abîmé.
assert.deepStrictEqual(OTM_CLUB_.lire(), [], "vide au départ");
memo.rt_otm_club = "{pas du json";
assert.deepStrictEqual(OTM_CLUB_.lire(), [], "stockage abîmé = liste vide, pas d'erreur");
delete memo.rt_otm_club;

// 2. Ajout : la ligne a la forme attendue par l'app (rôle OTM, 0 €, Bénévole, pas d'argent).
OTM_CLUB_.ajouter({ date: "2026-12-21", heure: "20:00", poste: "Chronométreur des tirs", recevant: "GEISPOLSHEIM BC", visiteur: "LINGOLSHEIM BC", competition: "DM3", salle: "Gymnase", ville: "Geispolsheim", emarque: "AB12CD" });
const l = OTM_CLUB_.lignes();
assert.strictEqual(l.length, 1, "une ligne");
const r = l[0];
assert.ok(otmClubEstLocal_(r.UID), "UID local CLUB-");
assert.strictEqual(r["Mon rôle"], "OTM – Chronométreur des tirs", "rôle = OTM – poste");
assert.strictEqual(roleFamille_(r["Mon rôle"]), "otm", "famille otm (badge, filtre, dont OTM)");
assert.strictEqual(r["Statut paiement"], "Bénévole", "Bénévole = 0 € de recette, pas de relance");
assert.strictEqual(r["Indemnité totale"], 0, "0 €");
assert.strictEqual(r["Heure/RDV"], "20:00", "heure du match (colonne lue par heureDe_)");
assert.strictEqual(r["Niveau administratif"], "Match de club", "niveau affiché");
assert.strictEqual(r["Code e-Marque"], "AB12CD", "code e-Marque gardé");

// 3. Poste inconnu (valeur trafiquée) : ramené à Marqueur, jamais injecté tel quel.
OTM_CLUB_.ajouter({ date: "2026-12-22", poste: "<script>alert(1)</script>", recevant: "X" });
assert.strictEqual(OTM_CLUB_.lignes()[1]["Mon rôle"], "OTM – Marqueur", "poste inconnu = Marqueur");

// 4. Retrait : seule la ligne visée part.
const uid0 = OTM_CLUB_.lire()[0].uid;
OTM_CLUB_.retirer(uid0);
assert.strictEqual(OTM_CLUB_.lire().length, 1, "une ligne retirée");
assert.notStrictEqual(OTM_CLUB_.lire()[0].uid, uid0, "la bonne");

console.log("otm-club : OK (forme des lignes, Bénévole 0 €, poste borné, ajout/retrait, stockage abîmé)");
