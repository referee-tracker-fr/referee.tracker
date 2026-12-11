// Test de la carte « barème de ton comité » (app.js, b204) : ce que l'arbitre d'un autre comité saisit dans Argent
// (règle de paiement : délai, jour fixe du mois suivant, ou calendrier de périodes). Lancer : node tests/bareme.test.js
// Le calcul des montants et des dates est dans le moteur (hors dépôt) ; ici on vérifie ce que l'app lui envoie.
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
// une fonction = de « function nom( » jusqu'à la déclaration suivante en début de ligne
const fn = nom => { const i = src.indexOf("\nfunction " + nom + "("); assert.ok(i >= 0, nom + " introuvable"); const reste = src.slice(i + 1), f = reste.search(/\n(async function |function |const |let |\/\*|\/\/)/); return eval("(" + reste.slice(0, f).trim() + ")"); };
const escapeHtml = s => String(s);
const bpFr_ = fn("bpFr_"), bpIso_ = fn("bpIso_"), bpLendemain_ = fn("bpLendemain_"), bpRegle_ = fn("bpRegle_"), bpPaieLire_ = fn("bpPaieLire_");

// Dates : l'écran travaille en AAAA-MM-JJ, la base et le moteur en JJ/MM/AAAA
assert.strictEqual(bpFr_("2026-09-01"), "01/09/2026");
assert.strictEqual(bpIso_("15/11/2026"), "2026-11-15");
assert.strictEqual(bpFr_("01/09/2026"), "", "une date déjà en français n'est pas retournée telle quelle");
assert.strictEqual(bpIso_("2026-09-01"), "");
assert.strictEqual(bpLendemain_("2026-10-31"), "2026-11-01", "le lendemain passe au mois suivant");
assert.strictEqual(bpLendemain_("2026-12-31"), "2027-01-01", "et à l'année suivante");
assert.strictEqual(bpLendemain_(""), "");

// Règle relue depuis la base : tout ce qui est abîmé est ignoré (on retombe sur le délai en jours)
assert.deepStrictEqual(bpRegle_({ mode: "mois", jour: 15 }), { mode: "mois", jour: 15 });
assert.strictEqual(bpRegle_({ mode: "mois", jour: 0 }), null);
assert.strictEqual(bpRegle_({ mode: "mois", jour: 32 }), null);
assert.deepStrictEqual(bpRegle_({ mode: "periodes", periodes: [["01/09/2026", "31/10/2026", "15/11/2026"], ["x", "y", "z"], null] }), { mode: "periodes", periodes: [["01/09/2026", "31/10/2026", "15/11/2026"]] });
assert.strictEqual(bpRegle_({ mode: "periodes", periodes: [] }), null);
[null, undefined, "texte", 5, [], { mode: "autre" }].forEach(x => assert.strictEqual(bpRegle_(x), null));

// Lecture du bloc « Quand … te paie ? » (faux écran : seulement ce que la fonction lit)
const ecran = (mode, o) => ({ querySelector: () => ({ dataset: { mode }, querySelector: s => ({ value: s === "[data-bp-jour]" ? (o.jour ?? "") : (o.jours ?? "") }),
  querySelectorAll: () => (o.lignes || []).map(l => ({ querySelector: s => ({ value: l[s === "[data-bp-d]" ? 0 : s === "[data-bp-f]" ? 1 : 2] }) })) }) });
assert.deepStrictEqual(bpPaieLire_({ querySelector: () => null }, "cd"), { absent: true }, "bloc absent : on ne touche pas à ce qui est enregistré");
// délai en jours
assert.deepStrictEqual(bpPaieLire_(ecran("jours", { jours: "40" }), "cd"), { delai: 40, regle: null });
assert.deepStrictEqual(bpPaieLire_(ecran("jours", { jours: "" }), "cd"), { delai: null, regle: null }, "laissé vide : accepté, sans délai");
assert.deepStrictEqual(bpPaieLire_(ecran("jours", { jours: "0" }), "cd"), { delai: 0, regle: null });
assert.ok(bpPaieLire_(ecran("jours", { jours: "400" }), "cd").erreur);
// jour fixe du mois suivant
assert.deepStrictEqual(bpPaieLire_(ecran("mois", { jour: "10" }), "cd"), { delai: null, regle: { mode: "mois", jour: 10 } });
assert.ok(bpPaieLire_(ecran("mois", { jour: "" }), "cd").erreur, "jour obligatoire");
assert.ok(bpPaieLire_(ecran("mois", { jour: "35" }), "cd").erreur);
// calendrier de périodes : remis dans l'ordre, lignes vides ignorées, dates envoyées en JJ/MM/AAAA
assert.deepStrictEqual(bpPaieLire_(ecran("periodes", { lignes: [["2026-11-01", "2026-12-31", "2027-01-15"], ["", "", ""], ["2026-09-01", "2026-10-31", "2026-11-15"]] }), "lg"),
  { delai: null, regle: { mode: "periodes", periodes: [["01/09/2026", "31/10/2026", "15/11/2026"], ["01/11/2026", "31/12/2026", "15/01/2027"]] } });
assert.ok(bpPaieLire_(ecran("periodes", { lignes: [["", "", ""]] }), "lg").erreur, "aucune période");
assert.ok(bpPaieLire_(ecran("periodes", { lignes: [["2026-09-01", "2026-10-31", ""]] }), "lg").erreur, "période incomplète");
assert.ok(bpPaieLire_(ecran("periodes", { lignes: [["2026-10-31", "2026-09-01", "2026-11-15"]] }), "lg").erreur, "fin avant le début");
assert.ok(bpPaieLire_(ecran("periodes", { lignes: [["2026-09-01", "2026-10-31", "2026-08-15"]] }), "lg").erreur, "payé avant le début");
assert.ok(bpPaieLire_(ecran("periodes", { lignes: [["2026-09-01", "2026-10-31", "2026-11-15"], ["2026-10-31", "2026-12-31", "2027-01-15"]] }), "lg").erreur, "deux périodes qui se chevauchent");
assert.strictEqual(bpPaieLire_(ecran("periodes", { lignes: Array.from({ length: 30 }, (_, i) => { const a = 2026 + i; return [a + "-01-01", a + "-06-30", a + "-07-15"]; }) }), "lg").regle.periodes.length, 24, "24 périodes au plus");
console.log("bareme : OK (dates, règle relue, délai, jour fixe du mois suivant, calendrier de périodes)");
