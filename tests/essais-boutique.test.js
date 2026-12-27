// Une commande payée avec une carte de test ne compte ni dans les ventes ni dans les achats à faire.
const assert = require("assert"), src = require("fs").readFileSync(__dirname + "/../admin.js", "utf8");
const estEssai = eval(src.match(/const estEssai = (.+);\n/)[1]);
for (const [c, v] of [[{ session: "cs_test_a1" }, true], [{ session: "cs_live_a1" }, false], [{ session: "cs_live_a1", note: "ESSAI de Clément" }, true], [{ session: "cs_live_a1", note: "Essaie le bleu" }, false],
  [{ session: "cs_ech_1", note: "TEST échange" }, true], [{ session: "cs_ech_1", note: "échange" }, false], [{}, false]]) assert.strictEqual(estEssai(c), v, JSON.stringify(c));
console.log("essais-boutique : OK");
