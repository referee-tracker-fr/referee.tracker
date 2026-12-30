/* REF CLIPS › Nomenclature (admin-nomenclature.js, nomenclature-clips.js) : ce qui est enregistré quand on ajoute, change, renomme ou retire un code. */
const assert = require("node:assert"), N = require("../nomenclature-clips.js"); global.window = { RT_CLIPS: N }; require("../admin-nomenclature.js");
const A = { esc: String, rendus: {} }; window.RT_ADMIN_PAGES.forEach((f) => f(A)); const { preparer } = A.nomenclature;
const lignes = (n) => Object.fromEntries(N.THEMES.map(([k]) => [k, n.categories[k].map(([l, c]) => ({ l, c, avant: c }))]));
const base = N.defaut(); assert.strictEqual(N.refus(base), null, "la liste livrée est acceptée"); assert.strictEqual(base.categories.VIOLATIONS.length, 14);
let L = lignes(base), r = preparer(base, L); assert.deepStrictEqual(r.valeur, base, "rien changé, rien de neuf");
// Ajouter, changer un code, renommer, retirer.
L.MECANIQUE.push({ l: "Rotation tardive", c: "M-ROT" }); L.FAUTES[1].c = "F-PSH"; L.VIOLATIONS[3].l = "Marcher, reprise d'appui"; L.GESTION.pop(); r = preparer(base, L);
assert.strictEqual(N.refus(r.valeur), null); assert.deepStrictEqual(r.bilan, { ajoutes: ["M-ROT"], changes: ["F-POU devient F-PSH"], renommes: ["V-MAR"], retires: ["G-HCC"] });
assert.deepStrictEqual(r.valeur.retires, [["Pousser", "F-POU", "FAUTES", "F-PSH"], ["Remise en jeu (HCC)", "G-HCC", "GESTION", null]]);
// Deuxième passage : le nouveau code change encore ou disparaît, l'ancien suit.
let L2 = lignes(r.valeur), i = L2.FAUTES.findIndex((x) => x.c === "F-PSH"); L2.FAUTES[i].c = "F-POUS"; let r2 = preparer(r.valeur, L2); assert.strictEqual(N.refus(r2.valeur), null); assert.strictEqual(r2.valeur.retires.find((t) => t[1] === "F-POU")[3], "F-POUS");
L2 = lignes(r.valeur); L2.FAUTES.splice(i, 1); r2 = preparer(r.valeur, L2); assert.strictEqual(N.refus(r2.valeur), null); assert.strictEqual(r2.valeur.retires.find((t) => t[1] === "F-POU")[3], null);
// Un code retiré puis remis n'est plus « retiré ».
L2 = lignes(r.valeur); L2.GESTION.push({ l: "Remise en jeu (HCC)", c: "G-HCC" }); assert.ok(!preparer(r.valeur, L2).valeur.retires.some((t) => t[1] === "G-HCC"));
// Refus en clair.
for (const [l, c, mot] of [["<b>x", "F-X", /nom/], ["", "F-X", /nom/], ["Slash", "F-A/B", /pas possible/], ["Double", "v-mar", /pas possible/], ["Double", "V-MAR", /deux fois/]]) { const M = lignes(base); M.FAUTES.push({ l, c }); assert.match(N.refus(preparer(base, M).valeur), mot, c); }
assert.ok(N.refus({}) && N.refus(null)); console.log("nomenclature : OK");
