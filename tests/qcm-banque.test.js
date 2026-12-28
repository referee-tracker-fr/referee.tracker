// La banque chargée par le QCM : fichier officiel 2025, repris tel quel, sauf la bonne réponse de 4 questions et l'explication de 43, fausses ou dépassées dans le fichier (demandes de Clément, 28/12/2026). Lancer : node tests/qcm-banque.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const lire = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const url = /const QCM_BANQUE_URL = "\.\/([^"]+)"/.exec(lire("app.js"))[1];
assert.strictEqual(url, "data/questions.json");
const B = JSON.parse(lire(url)).questions;
assert.strictEqual(B.length, 440, "autant de questions que le fichier officiel");
assert.strictEqual(new Set(B.map(q => q.id)).size, 440, "identifiants uniques");
B.forEach(q => {
  const t = JSON.stringify(q);
  assert.ok(q.question && typeof q.explanation === "string" && q.answers.length >= 2 && q.answers.every(a => a.trim()) && q.correct.length >= 1 && q.correct.every(i => i >= 0 && i < q.answers.length), "question " + q.id + " incomplète");
  assert.strictEqual(q.multiple, q.correct.length > 1, "question " + q.id + " : une ou plusieurs réponses");
  assert.ok(!q.answers.some(a => a === "0" || a === "1"), "question " + q.id + " : VRAI / FAUX affiché 1 / 0");
  assert.ok(!/disruptiv|faute flagrante|cat[ée]gorie [12]|\bIRS\b|haut niveau/i.test(t), "question " + q.id + " : règle du haut niveau");
  assert.ok(!/3\s*[x×c]\s*3|3 contre 3/i.test(t), "question " + q.id + " : 3x3");
});
Object.entries({ 110: [0], 269: [2, 3], 394: [1], 400: [1] }).forEach(([id, bon]) => assert.deepStrictEqual(B.find(q => q.id === +id).correct, bon, "question " + id + " : réponse corrigée perdue"));
assert.ok(!B.some(q => /signal du marqueur|moins d.un mètre/.test(q.explanation)), "explications corrigées perdues");
assert.ok(!/q\.explanation[^\n]*slice\(/.test(lire("app.js")) && /qz-fb-reg"><span>Règlement<\/span> \$\{escapeHtml\(qcmExplication_\(q\)\)\}/.test(lire("app.js")), "explication toujours affichée en entier");
console.log("qcm-banque : OK (" + B.length + " questions)");
