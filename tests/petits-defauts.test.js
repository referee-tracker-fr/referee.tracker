// b283 — petits défauts de l'audit : durées, franchise, noms d'exports, paiements partiels. Lancer : node tests/petits-defauts.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const bloc = nom => { const i = src.indexOf("\nfunction " + nom + "("); assert.ok(i >= 0, nom + " introuvable"); return src.slice(i, src.indexOf("\n}\n", i) + 3); };
const ligne = debut => { const i = src.indexOf(debut); assert.ok(i >= 0, debut); return src.slice(i, src.indexOf("\n", i)); };
const lib = new Function(`const window = {}, state = { allRows: [] }, EXPORT_TOUTES = "Toutes les saisons";
  const round2 = x => Math.round(x * 100) / 100, formatMoney = v => v.toFixed(2), get = (r, k) => r[k] ?? "", cleanText = s => String(s || ""), BENEVOLE = "Bénévole", parseFrDate = () => null, ymd_ = d => d.toDateString(), realFuelCostClient = () => 0;
  ${ligne("const PASS_ANNUEL_")}\n${["formatHeures", "renderFranchise_", "exportSuffixe_", "normalizeSeason", "hotelWeekend_"].map(bloc).join("")}
  return { state, formatHeures, renderFranchise_, exportSuffixe_, normalizeSeason, hotelWeekend_ };`)();
// Durées : jamais « 1 h 60 ».
assert.strictEqual(lib.formatHeures(1.999), "2 h"); assert.strictEqual(lib.formatHeures(0.999), "1 h"); assert.strictEqual(lib.formatHeures(1.5), "1 h 30"); assert.strictEqual(lib.formatHeures(0.5), "30 min");
// Franchise : 14,5 % du plafond de l'année demandée.
[[2022, "5964.72"], [2023, "6378.84"], [2026, "6968.70"], [2027, "7090.50"]].forEach(([a, p]) => assert.ok(lib.renderFranchise_(a, 100).includes(p), "plafond " + a));
assert.ok(/2027 \(celui de 2031/.test(lib.renderFranchise_(2031, 100)), "année inconnue : dite clairement");
// Nom des fichiers exportés.
Object.assign(lib.state, { exportSeason: "2026/2027", exportMode: "season" }); assert.strictEqual(lib.exportSuffixe_(), "2026-2027");
Object.assign(lib.state, { exportMode: "year", exportYear: 2025, exportMonth: "2026-09" }); assert.strictEqual(lib.exportSuffixe_(), "annee-2025");
Object.assign(lib.state, { exportMode: "range", exportFrom: "2026-09-01", exportTo: "" }); assert.strictEqual(lib.exportSuffixe_(), "2026-09-01_fin");
// Observations : bascule au 30 juillet.
assert.strictEqual(lib.normalizeSeason("", new Date(2026, 6, 10)), "2025/2026"); assert.strictEqual(lib.normalizeSeason("", new Date(2026, 6, 30)), "2026/2027");
// Deux nuits d'hôtel de suite : le match du milieu compté une fois.
lib.state.allRows = [13, 14, 15].map(j => ({ UID: "m" + j, _isActive: true, _format: "5x5", _date: new Date(2026, 10, j), _amount: 50, _kmEff: 0 }));
{ const vus = new Set(); assert.strictEqual(lib.hotelWeekend_(new Date(2026, 10, 13), vus).brut + lib.hotelWeekend_(new Date(2026, 10, 14), vus).brut, 150); }
// Analyse : un paiement partiel se partage entre « reçu » et « en attente ».
assert.ok(/m\.recu \+= r\._encaisse \|\| 0; m\.du \+= r\._reste \|\| 0;/.test(src)); assert.ok(!/m\.recu \+= r\._brut/.test(src));
// « Tout marquer traité » : une réponse en retard ou en panne n'efface aucune alerte déjà traitée.
(async () => {
  const serveur = {}, erreurs = []; let n = 0;
  const jsonp = (a, p) => new Promise((ok, ko) => { const rang = n++; setTimeout(() => { if (p.id === "b") return ko(new Error("panne")); serveur[p.id] = p.sig; ok({ success: true, data: { ...serveur } }); }, 20 - rang * 5); });
  const al = new Function("jsonp", "setStatus", `const localStorage = { getItem: () => null, setItem() {} }, ALERTES_TRAITEES_KEY = "k", renderTabBadges_ = null; let ALERTES_MEM_ = {};
    const alertesTraitees_ = () => ALERTES_MEM_; ${ligne("let ALERTES_FILE_")}\n${bloc("alertesSetTraitee_")}\nreturn { alertesSetTraitee_, mem: () => ALERTES_MEM_, reste: () => ALERTES_ENVOIS_ };`)(jsonp, m => erreurs.push(m));
  ["a", "b", "c", "d"].forEach(id => al.alertesSetTraitee_(id, "s"));
  await new Promise(r => setTimeout(r, 150));
  assert.deepStrictEqual(al.mem(), { a: "s", c: "s", d: "s" }); assert.strictEqual(al.reste(), 0); assert.strictEqual(erreurs.length, 1);
  console.log("petits défauts : OK");
})().catch(e => { console.error(e); process.exit(1); });
