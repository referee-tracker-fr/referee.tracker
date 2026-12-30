/* REF CLIPS dans l'admin (admin-refclips.js) : anciens codes ramenés à la grille, codes jamais posés, parcours, constats, téléchargements. node tests/refclips.test.js */
"use strict";
const assert = require("node:assert"); global.window = { RT_CLIPS: require("../nomenclature-clips.js") }; require("../admin-refclips.js");
const A = { rendus: {}, cache: {}, VZ: { n: (v) => String(Number(v) || 0) } }; window.RT_ADMIN_PAGES[0](A); const R = A.refclips;
["rcaccueil", "rcusage", "rcarbitres", "rccodes"].forEach((p) => assert.equal(typeof A.rendus[p], "function", p));

// Grille : tout ancien code pointe vers un code qui existe, ou vers rien.
const actuels = Object.values(R.GRILLE).flatMap((o) => Object.keys(o)); assert.equal(actuels.length, 58); assert.equal(new Set(actuels).size, 58);
Object.entries(R.ANCIENS).forEach(([a, n]) => { assert.ok(!actuels.includes(a), a + " est encore dans la grille"); assert.ok(n === null || actuels.includes(n), a + " → " + n); });

// Liste changée dans Nomenclature : le code ajouté apparaît, l'ancien compte pour le nouveau, un code retiré est gardé à part ; puis retour à l'origine.
const neuve = window.RT_CLIPS.defaut(); neuve.categories.FAUTES[1][1] = "F-PSH"; neuve.categories.GESTION.pop(); neuve.categories.MECANIQUE.push(["Rotation tardive", "M-ROT"]);
neuve.retires = [["Pousser", "F-POU", "FAUTES", "F-PSH"], ["Remise en jeu (HCC)", "G-HCC", "GESTION", null]]; assert.equal(window.RT_CLIPS.refus(neuve), null); R.poserListe(neuve);
const N = R.codes({ compteurs: { "code:F-POU": 2, "code:F-DEF-POU": 1, "code:F-PSH": 1, "code:M-ROT": 1, "code:G-HCC": 5 } });
assert.deepEqual(N.L.map((x) => x.k + x.v), ["F-PSH4", "M-ROT1"]); assert.deepEqual(N.perdus, [{ k: "G-HCC", v: 5 }]); assert.equal(N.total, 58);
R.poserListe({ categories: "abîmé" }); assert.equal(Object.keys(R.GRILLE.FAUTES)[1], "F-POU"); R.poserListe();

const C = R.codes({ compteurs: { "code:F-AOS": 2, "code:F-DEF-AOS": 3, "code:G-TIR_BUZZ": 1, "code:M-AT-BON": 4, "cat:FAUTES": 9 } });
assert.deepEqual(C.L.map((x) => x.k + x.v), ["F-AOS5", "G-TIR BUZZ1"], "l'ancien code compte pour le nouveau, l'espace revient"); assert.deepEqual(C.perdus, [{ k: "M-AT-BON", v: 4 }], "sans remplaçant : gardé à part, jamais jeté");
assert.equal(Object.values(C.jamais).flat().length, 56); assert.ok(!C.jamais.FAUTES.includes("F-AOS")); assert.equal(R.codes({}).L.length, 0, "aucune donnée = pas de plantage");

assert.deepEqual(R.parcours({ arbitres: [{ matchs: 2, clips: 5, exports: 1 }, { matchs: 1, clips: 0 }, {}] }).map((x) => x.v), [3, 2, 1, 1]);

// Constats : rien d'inventé quand il y a trop peu de clips.
const peu = R.conclusions({ totaux: { clips: 5, matchs: 1, exports: 1, clips_exportes: 5 }, compteurs: { "cat:FAUTES": 5, "code:F-AOS": 5 } }); assert.equal(peu.assez, false); assert.deepEqual(peu.bien.map((x) => x.t), ["Aucun export raté"]); assert.equal(peu.mal.length, 0);
const Q = R.conclusions({ totaux: { clips: 100, matchs: 4, exports: 0 }, compteurs: { "cat:FAUTES": 80, "cat:GESTION": 20, "code:F-AOS": 100, "methode:tuile": 100, "modif:duree": 30, "modif:note": 50, "prefixe:aucun": 90 } });
assert.match(Q.bien[0].d, /80 % des clips. Le moins marqué : (violations|mécanique), 0 %/); assert.deepEqual(Q.mal.map((x) => x.t), ["57 codes sur 58 jamais posés", "30 % de reprises de durée", "90 % des clips sans valeur", "Aucun export"], "une note n'est pas une reprise de durée");
assert.deepEqual(R.conclusions({}), { bien: [], mal: [], assez: false });

const D = R.telecharges([{ version: "2.4.0", fichiers: [{ nom: "a-mac.dmg", n: 5 }, { nom: "a.AppImage", n: 4 }, { nom: "latest.yml", n: 900 }] }, { version: "2.0.1", fichiers: [{ nom: "a-windows.exe", n: 7 }] }]);
assert.deepEqual([D.total, D.par.mac, D.par.windows, D.par.linux, D.versions[0].n], [16, 5, 7, 4, 9], "les fichiers de mise à jour ne sont pas des téléchargements");
assert.equal(R.reglageLib("after_8"), "Secondes après l'action : 8"); assert.equal(R.reglageLib("durees_par_theme_true"), "Durées par thème : oui"); assert.equal(R.reglageLib("autre_x"), "autre x");
console.log("refclips : tout est bon");
