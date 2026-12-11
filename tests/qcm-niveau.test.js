// Test de la banque QCM selon le niveau (app.js + data/questions-rt.json, b199). Lancer : node tests/qcm-niveau.test.js
// FFBB 2026-2027 : faute disruptive, faute flagrante et catégories de fautes techniques = haut niveau seulement.
// Un arbitre des autres championnats ne doit jamais voir ces notions ; il garde la faute antisportive.
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const banque = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "questions-rt.json"), "utf8")).questions;
const bloc = nom => { const i = src.indexOf("\nfunction " + nom + "("); assert.ok(i >= 0, nom + " introuvable"); return src.slice(i, src.indexOf("\nfunction ", i + 1)); };
const fn = nom => eval("(" + bloc(nom).trim().replace(/\n(const|let|\/\*|\/\/)[\s\S]*$/, "") + ")");
const cst = nom => { const m = new RegExp("\\nconst " + nom + " = ([^\\n]+);").exec(src); assert.ok(m, nom + " introuvable"); return eval("(" + m[1] + ")"); };
const QCM_NIVEAU_KEY_ = cst("QCM_NIVEAU_KEY_"), QCM_HN_GRADE_RE_ = cst("QCM_HN_GRADE_RE_"), QCM_HN_COMPET_RE_ = cst("QCM_HN_COMPET_RE_");
const memoire = {}, localStorage = { getItem: k => (k in memoire ? memoire[k] : null), setItem: (k, v) => { memoire[k] = String(v); } };
const get = (r, k) => r[k] ?? "", cleanText = s => String(s || ""), codeCompetition = r => r["Code compétition"] || "", getCurrentSeason = () => "2026-2027";
let Profil = { config: { profil: { niveau: "" } } };
var state = { allRows: [], qcmBank: null };
const qcmNiveauAuto_ = fn("qcmNiveauAuto_"), qcmNiveau_ = fn("qcmNiveau_"), qcmBanque_ = fn("qcmBanque_");

// 1. La banque est valide, y compris les versions « autres championnats »
const ok = q => Array.isArray(q.answers) && q.answers.length >= 2 && Array.isArray(q.correct) && q.correct.length >= 1 && q.correct.every(i => Number.isInteger(i) && i >= 0 && i < q.answers.length);
banque.forEach(q => {
  assert.ok(ok(q), "question " + q.id + " invalide");
  assert.ok(q.niveau === undefined || q.niveau === "HN" || q.niveau === "AM", "niveau inconnu : " + q.id);
  if (q.amateur) {
    assert.ok(!q.niveau, "question " + q.id + " : version amateur sur une question réservée à un niveau");
    assert.ok(!q.amateur.answers || q.amateur.answers.length === q.answers.length, "question " + q.id + " : version amateur avec un autre nombre de réponses");
    assert.ok(!("correct" in q.amateur), "question " + q.id + " : la bonne réponse ne change pas de place");
  }
});
assert.strictEqual(new Set(banque.map(q => q.id)).size, banque.length, "identifiants uniques");

// 2. Autres championnats : aucune notion réservée au haut niveau
state.qcmBank = banque;
memoire[QCM_NIVEAU_KEY_] = "AM";
const am = qcmBanque_();
const HN_SEUL = /disruptiv|flagrante|techniques?( de| \()? ?cat[ée]gorie|techniques? cat\.|\bGD\b|\bT1\b/i;   // les « catégories » des erreurs rectifiables (Art. 45) valent pour tous
am.forEach(q => {
  const texte = [q.sheet, q.question].concat(q.answers, q.explanation || "").join(" | ");
  assert.ok(!HN_SEUL.test(texte), "question " + q.id + " vue par un arbitre hors haut niveau : « " + (texte.match(HN_SEUL) || [""])[0] + " »");
});
assert.ok(am.some(q => /antisportive/i.test(q.question + q.answers.join(" "))), "la faute antisportive est bien travaillée");
assert.ok(am.every(q => q.niveau !== "HN"), "aucune question haut niveau");
assert.strictEqual(am.find(q => q.id === 298).question.indexOf("antisportive") >= 0, true, "version amateur utilisée");
assert.strictEqual(banque.find(q => q.id === 298).question.indexOf("flagrante") >= 0, true, "la banque d'origine n'est pas modifiée");

// 3. Haut niveau : règlement 2026 complet, sans les questions « autres championnats »
memoire[QCM_NIVEAU_KEY_] = "HN";
const hn = qcmBanque_();
assert.ok(hn.every(q => q.niveau !== "AM"), "aucune question réservée aux autres championnats");
assert.ok(hn.some(q => /disruptive/.test(q.question + q.answers.join(" "))), "la faute disruptive est travaillée");
assert.strictEqual(hn.find(q => q.id === 298).question.indexOf("flagrante") >= 0, true, "texte haut niveau");
assert.strictEqual(hn.length + banque.filter(q => q.niveau === "AM").length, banque.length);
assert.strictEqual(am.length + banque.filter(q => q.niveau === "HN").length, banque.length);

// 4. Choix automatique : grade du profil, puis matchs de la saison ; le choix de l'arbitre l'emporte
delete memoire[QCM_NIVEAU_KEY_];
assert.strictEqual(qcmNiveau_(), "AM", "sans indice : autres championnats");
Profil.config.profil.niveau = "Haut niveau";
assert.strictEqual(qcmNiveau_(), "HN", "grade haut niveau");
Profil.config.profil.niveau = "REG-1";
assert.strictEqual(qcmNiveau_(), "AM", "grade régional");
const match = (code, saison) => ({ "Code compétition": code, _isActive: true, _season: saison || "2026-2027" });
state.allRows = [match("RM2"), match("PNM")];
assert.strictEqual(qcmNiveau_(), "AM", "matchs régionaux");
state.allRows = [match("RM2"), match("NM1")];
assert.strictEqual(qcmNiveau_(), "HN", "un match de NM1 cette saison");
state.allRows = [match("NM2"), match("NF1")];
assert.strictEqual(qcmNiveau_(), "AM", "NM2 / NF1 : pas haut niveau");
state.allRows = [match("NM1", "2025-2026")];
assert.strictEqual(qcmNiveau_(), "AM", "un match de NM1 la saison passée ne compte pas");
memoire[QCM_NIVEAU_KEY_] = "HN";
assert.strictEqual(qcmNiveau_(), "HN", "choix de l'arbitre");
console.log("qcm-niveau : OK (" + am.length + " questions hors haut niveau, " + hn.length + " en haut niveau)");
