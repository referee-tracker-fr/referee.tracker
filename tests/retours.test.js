// Retours du terrain (b205). Lancer : node tests/retours.test.js
// 1) Étiquette des matchs de coupe : « CPE » seul ne dit pas le niveau → « CPE U15M », « CPE SM »… (app.js)
// 2) Témoin de fermeture anormale : ce que l'app signale au démarrage suivant (rt-auth.js)
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const auth = fs.readFileSync(path.join(__dirname, "..", "rt-auth.js"), "utf8");
// une fonction = de « function nom( » jusqu'à la déclaration suivante en début de ligne
const fnDe = (texte, nom) => { const i = texte.indexOf("\nfunction " + nom + "("); assert.ok(i >= 0, nom + " introuvable"); const reste = texte.slice(i + 1), f = reste.search(/\n(async function |function |const |let |\/\*|\/\/)/); return reste.slice(0, f).trim(); };

/* ---------- 1. Étiquette de coupe ---------- */
const cleanText = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
const get = (r, k) => r[k] ?? "";
const codeCompetition = r => r._code;
const RE_CODE_COUPE_ = eval(src.match(/const RE_CODE_COUPE_ = (\/[^;]+);/)[1]);
const categorieCoupe_ = eval("(" + fnDe(src, "categorieCoupe_") + ")");
const codeAffiche_ = eval("(" + fnDe(src, "codeAffiche_") + ")");
const etiquette = (libelle, code) => codeAffiche_({ _code: code || "CPE", "Libellé compétition": libelle });

// Les 28 libellés de coupe réellement présents dans la base au 09/12/2026 (tous avec le code « CPE »)
const REELS = {
  "CPE CMUT. SM -": "CPE SM", "CPE CMUT. SF -": "CPE SF", "CPE CMUT. SM - 1er": "CPE SM", "CPE CMUT. SM - 1/8è": "CPE SM",
  "CPE ENCOU. SF -": "CPE SF", "CPE ENCOU. SM -": "CPE SM", "CPE ENCOU. SM - 1er": "CPE SM",
  "CPE CMUT. - U13M -": "CPE U13M", "CPE CMUT. - U15M -": "CPE U15M", "CPE CMUT. - U15F -": "CPE U15F",
  "CPE U13F T1": "CPE U13F", "CPE U13F T3 1/4": "CPE U13F", "CPE U13M T1": "CPE U13M", "CPE U13M T3 1/4": "CPE U13M", "CPE_U13M_T2_1/8": "CPE U13M",
  "CPE U15F T1": "CPE U15F", "CPE U15F T2 1/4": "CPE U15F", "CPE U15F T3 1/2": "CPE U15F",
  "CPE U15M T1 1/8ème": "CPE U15M", "CPE U15M T2 1/8ème": "CPE U15M", "CPE U15M T5 FINALE": "CPE U15M",
  "CPE U18F T1 PRE": "CPE U18F", "CPE U18F T2 1/8ème": "CPE U18F",
  "CPE U18M T1": "CPE U18M", "CPE U18M T1 P1": "CPE U18M", "CPE U18M T4 1/2": "CPE U18M",
  "CPE-SF-FIN (Poule A)": "CPE SF"
};
Object.keys(REELS).forEach(l => assert.strictEqual(etiquette(l), REELS[l], "libellé réel « " + l + " »"));
assert.strictEqual(Object.keys(REELS).length, 27, "27 libellés distincts (l'un des 28 existe à deux niveaux)");

// Formes pas encore vues, mais plausibles ailleurs
assert.strictEqual(etiquette("CPE U17 T1"), "CPE U17", "catégorie sans M ni F");
assert.strictEqual(etiquette("CPE U15 FINALE"), "CPE U15", "« FINALE » n'est pas pris pour « F »");
assert.strictEqual(etiquette("CPE U11 G - 1/4"), "CPE U11M", "G (garçons) = M");
assert.strictEqual(etiquette("cpe u20f t2"), "CPE U20F", "minuscules");
assert.strictEqual(etiquette("CPE SENIORS M 1/4"), "CPE SM");
assert.strictEqual(etiquette("CPE SÉNIOR F"), "CPE SF");
assert.strictEqual(etiquette("COUPE SENIORS"), "CPE Séniors", "séniors sans M ni F");
// Pas de catégorie lisible : le code seul, comme avant, et jamais une catégorie inventée
["", "CPE", "CPE T1 1/8", "CPE SEMI FINALE", "CPE DEMI-FINALE", "CPE SERIE F", "CPE MATCH 12", null, undefined].forEach(l => assert.strictEqual(etiquette(l), "CPE", "sans catégorie : « " + l + " »"));
// Les autres codes de coupe connus du projet
assert.strictEqual(etiquette("CMUT. SM 1/8", "CMUT"), "CMUT SM");
assert.strictEqual(etiquette("ENCOU U15F", "ENCOU"), "ENCOU U15F");
// Les championnats ne changent pas
[["DM3", "DM3 (Poule A)"], ["NMU15", "NMU15 ELITE"], ["RF2", "RF2 (Poule C)"], ["PNM", "PNM U18M"], ["3X3", "JUNIOR LEAGUE 3x3 U18M"], ["", "AMICAL U15M"]].forEach(([c, l]) => assert.strictEqual(codeAffiche_({ _code: c, "Libellé compétition": l }), c, "code inchangé : " + c));
assert.strictEqual(categorieCoupe_("  CPE   U18M   T1  "), "U18M", "espaces en trop");

/* ---------- 2. Témoin de fermeture anormale ---------- */
const SEANCE_MAX_MS_ = eval(auth.match(/SEANCE_MAX_MS_ = ([^;]+);/)[1]);
const rtSeanceAnormale_ = eval("(" + fnDe(auth, "rtSeanceAnormale_") + ")");
const T = 1800000000000, MIN = 60000;
assert.deepStrictEqual(rtSeanceAnormale_({ t: T - 10 * MIN, o: "matchs", p: 0 }, T, "telephone"), { message: "Fermeture anormale (app à l'écran)", source: "tel-matchs" });
assert.strictEqual(rtSeanceAnormale_({ t: T - 10 * MIN, o: "matchs", p: 1 }, T, "telephone"), null, "séance fermée proprement ou mise en arrière-plan : rien");
assert.strictEqual(rtSeanceAnormale_(null, T, "telephone"), null, "première ouverture : rien");
assert.strictEqual(rtSeanceAnormale_({ t: T - 7 * 60 * MIN, o: "matchs", p: 0 }, T, "telephone"), null, "plus de 6 h : rien (téléphone éteint, app oubliée)");
assert.strictEqual(rtSeanceAnormale_({ t: T + 5 * MIN, o: "matchs", p: 0 }, T, "telephone"), null, "heure dans le futur : rien");
assert.deepStrictEqual(rtSeanceAnormale_({ t: T - 1000, o: "paiements", p: 0 }, T, "ordinateur").source, "pc-paiements", "rechargement immédiat après un plantage : signalé");
assert.strictEqual(rtSeanceAnormale_({ t: T - MIN, o: "monespace", p: 0 }, T, "tablette").source, "tab-monespace");
assert.strictEqual(rtSeanceAnormale_({ t: T - MIN, p: 0 }, T, "telephone").source, "tel-inconnu", "onglet absent");
assert.strictEqual(rtSeanceAnormale_({ t: T - MIN, o: "<img src=x>alex@example.com 0600000000", p: 0 }, T, "telephone").source, "tel-imgsrcxalexexampleco", "onglet nettoyé et coupé à 20 caractères");
["texte", 12, [], { t: "hier", p: 0 }, { t: 0, p: 0 }, { p: 0 }].forEach(x => assert.strictEqual(rtSeanceAnormale_(x, T, "telephone"), null, "témoin abîmé : rien"));
assert.strictEqual(SEANCE_MAX_MS_, 6 * 3600 * 1000);
console.log("retours : OK (étiquette de coupe sur les 27 libellés réels et les formes voisines, témoin de fermeture anormale)");
