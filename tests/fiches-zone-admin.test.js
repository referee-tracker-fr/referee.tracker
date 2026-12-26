const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
/* Admin : « à vérifier » suit la saison, et une zone sans répartiteur publié est signalée. */
const adm = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../admin-fiches-zone.js"), "utf8"), adm);
const A = { rendus: {} }; adm.window.RT_ADMIN_PAGES[0](A);
const { trous, debutSaison } = A.fichesZone;
assert.strictEqual(debutSaison(new Date(2026, 11, 24)), "2026-07-01");
assert.strictEqual(debutSaison(new Date(2027, 5, 30)), "2026-07-01");
assert.strictEqual(debutSaison(new Date(2027, 6, 1)), "2027-07-01");
const arb = [{ profil: { zones: { cd: "CD67", ligue: "LRGEB", cf: true } } }, { profil: { zones: { cd: "CD68", ligue: "LRGEB" } } }, { profil: null }];
const pub = (niveau, zones, publiee) => ({ genre: "contact", niveau, zones, fonction: "repartition", publiee });
const dit = l => trous(l, arb).map(t => t.niveau + " " + t.zone + " " + t.nb).sort().join(", ");
assert.strictEqual(dit([pub("comite", ["cd67"], true), pub("ligue", ["lrgeb"], false), pub("france", [], true)]), "comite cd68 1, ligue lrgeb 2", "un brouillon ne compte pas");
assert.strictEqual(dit([pub("comite", ["cd67", "cd68"], true), pub("ligue", ["lrgeb"], true), pub("france", ["lrgeb"], true)]), "");
console.log("fiches-zone-admin : ok");
