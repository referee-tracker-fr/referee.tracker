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
// Remplissage : une fiche compte si elle est publiée et utilisable ; un brouillon n'est pas à recréer ; « tout le pays » vaut pour chaque secteur.
const { couverture, lesZones } = A.fichesZone, f = (genre, niveau, zones, fonction, o) => Object.assign({ genre, niveau, zones, fonction, publiee: true, telephone: "", email: "", lien: "", contenu: "" }, o);
let c = couverture([f("contact", "comite", ["cd67"], "repartition", { email: "a@example.com" }), f("contact", "comite", ["cd67"], "administratif", { publiee: false }), f("procedure", "comite", ["cd68"], "urgence", { contenu: "Appeler." })], "comite", ["cd67"]);
assert.strictEqual([c.ok, c.total, c.manque.length, c.aCreer.length].join(), "1,5,4,3");
c = couverture([f("contact", "france", [], "repartition", { email: "a@example.com" })], "france", ["lrgeb"]); assert.strictEqual(c.ok, 1);
const Z = lesZones([f("contact", "france", ["lrgeb", "lrbfc"], "repartition", { email: "a@example.com" })], arb).map(z => z.niveau + " " + z.zones.join("+") + " " + z.arbitres).sort().join(", ");
assert.strictEqual(Z, "comite cd67 1, comite cd68 1, france lrgeb+lrbfc 1, ligue lrgeb 2", "l'arbitre de championnat de France va dans le secteur qui contient sa ligue");
console.log("fiches-zone-admin : ok");
