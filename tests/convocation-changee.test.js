// « Ce qui a changé » sur une convocation et enchaînement serré (app.js, b307). Données inventées. Lancer : node tests/convocation-changee.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const d = src.indexOf('const CONV_CLE_ = "rt_conv_vues"'), f = src.indexOf("function convLire_()", d);
assert.ok(d > 0 && f > d, "bloc introuvable dans app.js");
const { convComparer_, convNorm_ } = new Function(src.slice(d, f) + "\nreturn { convComparer_, convNorm_ };")();
const v = (heure, salle, col) => ({ date: "03/01/2027", heure, salle, ville: "Obernai", col }), m = (vv, x) => [{ uid: "a", v: vv, x: x || "" }];
let o = convComparer_({}, m(v("18h00", "Gymnase A", "")));
assert.ok(!o.a.c, "première lecture : rien à signaler");
o = convComparer_(o, m(v("20h30", "Gymnase A", ""))); assert.deepStrictEqual(o.a.c, { heure: "18h00" });
o = convComparer_(o, m(v("20h30", "Gymnase A", ""))); assert.deepStrictEqual(o.a.c, { heure: "18h00" }, "reste affiché tant que ce n'est pas vu");
o = convComparer_(o, m(v("21h00", "Gymnase B", ""))); assert.deepStrictEqual(o.a.c, { heure: "18h00", salle: "Gymnase A" }, "on garde la toute première valeur vue");
o = convComparer_(o, m(v("18h00", "GYMNASE  a", ""))); assert.ok(!o.a.c, "revenu à la valeur d'origine : plus rien à dire, ni pour une majuscule");
o = convComparer_(o, m(v("18h00", "Gymnase A", "DUPONT Sam"))); assert.ok(!o.a.c, "information ajoutée, rien n'a été remplacé");
o = convComparer_(o, m(v("19h00", "Gymnase A", "DUPONT Sam"), '{"Heure/RDV":"19:00"}')); assert.ok(!o.a.c, "correction faite par l'arbitre lui-même");
assert.deepStrictEqual(convComparer_(o, []), {}, "un match passé sort de la mémoire");
assert.strictEqual(convNorm_("Élan-Sport"), "ELAN SPORT");

const i = src.indexOf("function enchainementSerre_("), fn = src.slice(i, src.indexOf("\n}\n", i) + 2);
const serre = new Function("convNorm_", "DUREE_MATCH_MIN_", fn + "\nreturn enchainementSerre_;"), get = (r, k) => r[k] || "";
Object.assign(globalThis, { get, cleanText: s => String(s || ""), parseHeure: h => h, heureDe_: r => r.h, startDT_: r => new Date(2027, 0, 3, r.h, 0), rdvMinutes_: () => 45 });
const E = serre(convNorm_, 120), r = (h, Salle) => ({ h, Salle, Ville: "Obernai" });
assert.strictEqual(E(r(14, "A"), r(18, "B")), "", "4 h entre deux matchs : rien");
assert.ok(/environ 15 min/.test(E(r(14, "A"), r(17, "B"))));
assert.ok(/aucune marge/.test(E(r(14, "A"), r(16, "B"))));
assert.strictEqual(E(r(14, "A"), r(16, "A")), "", "même salle : pas de trajet");
console.log("convocation changée : OK");
