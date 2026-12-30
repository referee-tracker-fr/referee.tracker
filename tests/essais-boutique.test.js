// Une commande payée avec une carte de test ne compte ni dans les ventes ni dans les achats à faire.
const assert = require("assert"), src = require("fs").readFileSync(__dirname + "/../admin.js", "utf8");
const estEssai = eval(src.match(/const estEssai = (.+);\n/)[1]);
for (const [c, v] of [[{ session: "cs_test_a1" }, true], [{ session: "cs_live_a1" }, false], [{ session: "cs_live_a1", note: "ESSAI de Clément" }, true], [{ session: "cs_live_a1", note: "Essaie le bleu" }, false],
  [{ session: "cs_ech_1", note: "TEST échange" }, true], [{ session: "cs_ech_1", note: "échange" }, false], [{}, false]]) assert.strictEqual(estEssai(c), v, JSON.stringify(c));
const trierEssais = eval("(" + src.match(/function trierEssais\(d\) \{.+\}\n/)[0].trim() + ")");
const d = trierEssais({ commandes: [{ session: "cs_test_a" }, { session: "cs_live_b" }], sav: [{ id: 1, session: "cs_test_a" }, { id: 2, session: "cs_live_b" }, { id: 3, session: null }] });
assert.deepStrictEqual([d.commandes.length, d.essais, d.sav.map((x) => x.id)], [1, 1, [2, 3]], "ni la commande d'essai ni son SAV ne comptent");
console.log("essais-boutique : OK");
