// Test du rôle par match Arbitre / OTM (app.js, b190 — OTM Tracker). Données inventées. Lancer : node tests/otm.test.js
// Le moteur écrit « OTM – <fonction> » dans « Mon rôle » quand on est convoqué à la table de marque (bloc « D. OTM » de la convocation).
const fs = require("fs"), path = require("path"), assert = require("assert");
const racine = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(racine, "app.js"), "utf8");
const debut = src.indexOf("const OTM_POSTES_ = ["), fin = src.indexOf("\n/* b157 — retour de Yassine", debut);
assert.ok(debut >= 0 && fin > debut, "bloc OTM introuvable dans app.js");
const state = { allRows: [], filterRole: "" };
const formatMoney = v => v.toFixed(2) + " €";
const get = (r, k) => r[k] ?? "";
const Profil = { config: { profil: {} } }, memo = {}, localStorage = { getItem: k => memo[k] ?? null };
eval(src.slice(debut, fin).replace(/\bconst OTM_POSTES_\b/, "var OTM_POSTES_"));
const iRf = src.indexOf("\nfunction rfFonction_(");
const rfFonction_ = eval("(" + src.slice(iRf, src.indexOf("\n}\n", iRf) + 2).trim() + ")");

// 1. Famille : OTM seulement si « Mon rôle » commence par OTM.
[["OTM – Marqueur", "otm"], ["OTM - Chronométreur", "otm"], ["otm – Statisticien", "otm"], ["Crew Chief", "arbitre"], ["Arbitre n°2", "arbitre"],
 ["", "arbitre"], [null, "arbitre"], ["Umpire 1", "arbitre"], ["Arbitre (OTM absent)", "arbitre"]]
  .forEach(([role, attendu]) => assert.strictEqual(roleFamille_(role), attendu, "famille de « " + role + " »"));

// 2. Poste : les intitulés écrits par le moteur, du plus précis au plus général.
[["OTM – Marqueur", "Marqueur", "Marqueur"], ["OTM – Aide-marqueur", "Aide-marqueur", "Aide-marqueur"], ["OTM – Aide marqueur", "Aide-marqueur", "Aide-marqueur"],
 ["OTM – Chronométreur", "Chronométreur", "Chrono"], ["OTM – Chronometreur", "Chronométreur", "Chrono"],
 ["OTM – Chronométreur des tirs", "Chronométreur des tirs", "24 s"], ["OTM – Chronometreur des tirs", "Chronométreur des tirs", "24 s"],
 ["OTM – Responsable de salle", "Responsable de l’organisation", "Responsable de salle"], ["OTM – Statisticien", "", "Statisticien"],
 ["OTM – Sans fonction officiel", "", "Sans fonction"], ["OTM", "", "Sans fonction"]]
  .forEach(([role, formulaire, court]) => {
    const p = posteOtm_(role);
    assert.strictEqual(p.formulaire, formulaire, "case de rapport pour « " + role + " »");
    assert.strictEqual(p.court, court, "nom court pour « " + role + " »");
  });

// 3. Rapports officiels : un OTM coche sa case de table, un arbitre garde sa case d'arbitre.
assert.strictEqual(rfFonction_({ "Mon rôle": "OTM – Marqueur" }), "Marqueur");
assert.strictEqual(rfFonction_({ "Mon rôle": "OTM – Chronométreur des tirs" }), "Chronométreur des tirs");
assert.strictEqual(rfFonction_({ "Mon rôle": "Arbitre n°2" }), "2° Arbitre");
assert.strictEqual(rfFonction_({ "Mon rôle": "Crew Chief" }), "1° Arbitre");
// Chaque case utilisée existe dans les 4 formulaires qui demandent la fonction.
const cartes = JSON.parse(fs.readFileSync(path.join(racine, "data/formulaires-rapports.json"), "utf8"));
const avecFonction = Object.values(cartes).filter(c => (c.cases || []).some(x => x.groupe === "fonction"));
assert.ok(avecFonction.length >= 4, "formulaires avec une case « fonction »");
const utilisees = [...new Set(OTM_POSTES_.map(p => p[1]).filter(Boolean))];
avecFonction.forEach(c => utilisees.forEach(l => assert.ok(c.cases.some(x => x.groupe === "fonction" && x.label === l), c.id + " : case « " + l + " » introuvable")));

// 4. Filtre et ligne « dont OTM ».
const rows = [{ _role: "arbitre", _amount: 60 }, { _role: "otm", _amount: 30 }, { _role: "otm", _amount: 25.5 }];
state.allRows = rows;
assert.strictEqual(aDesOtm_(), true);
assert.strictEqual(rows.filter(passeRole_).length, 3, "sans filtre : tout");
state.filterRole = "otm"; assert.strictEqual(rows.filter(passeRole_).length, 2, "filtre OTM");
state.filterRole = "arbitre"; assert.strictEqual(rows.filter(passeRole_).length, 1, "filtre Arbitre");
state.filterRole = "";
assert.ok(/2 matchs · 55\.50 €/.test(dontOtm_(rows)), "ligne « dont OTM » : " + dontOtm_(rows));
assert.strictEqual(dontOtm_([rows[0]]), "", "aucun OTM : pas de ligne");
assert.strictEqual(dontOtm_(rows.slice(1)), "", "que des OTM : pas de ligne");
state.allRows = [rows[0]]; assert.strictEqual(aDesOtm_(), false, "arbitre seul : rien d'OTM à l'écran");

// 5. b191 — « Mes fonctions » : choix du profil, sinon deviné d'après les matchs.
const A = { _isActive: true, _format: "5x5", _role: "arbitre" }, O = { _isActive: true, _format: "5x5", _role: "otm" };
assert.strictEqual(officielDevine_([]), "arbitre", "aucun match : arbitre");
assert.strictEqual(officielDevine_([O, O]), "otm", "que des matchs OTM : OTM seul");
assert.strictEqual(officielDevine_([A, O]), "les-deux", "les deux");
assert.strictEqual(officielDevine_([A, Object.assign({}, O, { _isActive: false })]), "arbitre", "match OTM annulé : ignoré");
assert.strictEqual(officielChoisi_(), "", "pas de choix");
memo.rt_officiel = "otm"; assert.strictEqual(officielChoisi_(), "otm", "choix gardé sur l'appareil");
Profil.config.profil.officiel = "les-deux"; assert.strictEqual(officielChoisi_(), "les-deux", "le profil passe avant l'appareil");
Profil.config.profil.officiel = "pirate"; memo.rt_officiel = "n'importe quoi"; assert.strictEqual(officielChoisi_(), "", "valeur inconnue refusée");
assert.strictEqual(droitOutilsOtm_(), true, "outils OTM ouverts dans toutes les formules");
// 5 bis. Gamme OTM Tracker (02/01/2027) : la formule dit si un match est fermé ; sans elle, rien ne l'est.
global.window = {}; assert.strictEqual(horsGamme_(A), false, "module des formules absent : rien de fermé");
global.window = { rtAbonnement: { horsGamme: role => role !== "otm" } };
assert.deepStrictEqual([horsGamme_(A), horsGamme_(O), horsGamme_(null)], [true, false, false], "gamme OTM : le match d'arbitre est fermé, le match à la table reste ouvert");

// 6. Pages OTM Tracker de l'admin (admin-applis.js) : abonnements sans double compte, valeurs les plus fréquentes.
{ global.window = { RT_ADMIN_PAGES: [] }; (0, eval)(require("fs").readFileSync(require("path").join(__dirname, "..", "admin-applis.js"), "utf8"));
  const Z = { $: () => null, esc: String, badge: String, regle: () => ({}), bq: {}, rendus: {}, cache: {}, aFaire: { ajouter() {} }, SECTIONS: {}, ONGLETS: {} }; window.RT_ADMIN_PAGES[0](Z);
  const LA = [{ user_id: 1, formule: "otm" }, { user_id: 1, formule: "pro" }, { user_id: 2, formule: "elite" }, { user_id: 3, formule: "pro" }, { user_id: 4, formule: "pro", etat: "essai" }, { user_id: 5, formule: "otm", pack: "lecture_seule" }, { user_id: 6, formule: "clips" }, { user_id: 7, formule: "otm" }, { user_id: 8 }];
  const R = Z.otm.otmAbos(LA, new Set([1, 2, 4, 5, 6, 8])), id = (k) => R[k].map((x) => x.user_id);
  assert.deepStrictEqual([id("seul"), id("inclus"), id("essai"), id("lecture"), id("autre")], [[1, 7], [2], [4], [5], [6, 8]], "une personne = une case ; l'arbitre seul (3) n'y est pas ; REF CLIPS seul n'inclut pas la table");
  assert.deepStrictEqual(Z.otm.compterPar([{ r: "a" }, { r: "b" }, { r: "b" }, { r: "" }], (x) => x.r), [{ l: "b", v: 2 }, { l: "a", v: 1 }]); }

console.log("otm : OK (rôle par match, postes, rapports, filtre, Mes fonctions)");
