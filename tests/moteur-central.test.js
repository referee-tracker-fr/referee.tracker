// Admin et moteur central (b285) : adresse acceptée, arbitre reconnu « central », lignes de la carte. Lancer : node tests/moteur-central.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), adm = lire("admin.js");
const SB_URL = adm.match(/const SB_URL = "([^"]+)"/)[1], API_RE = eval(adm.match(/const API_RE = (\/.*\/);/)[1]);
const MC_URL = SB_URL + "/functions/v1/mc-api", apiOk = (u) => API_RE.test(u) || u === MC_URL;
assert.ok(/const MC_URL = SB_URL \+ "\/functions\/v1\/mc-api", apiOk = \(u\) => API_RE\.test\(u\) \|\| u === MC_URL;/.test(adm), "la règle de l'admin a changé : reprendre cet essai");
assert.strictEqual(MC_URL, lire("rt-auth.js").match(/RT_MOTEUR_CENTRAL_URL_ = "([^"]+)"/)[1], "même adresse que celle acceptée par l'app");
assert.ok(apiOk(MC_URL)); assert.ok(apiOk("https://script.google.com/macros/s/EXEMPLE_FAUX_MOTEUR_TEST_000/exec"));
assert.ok(!apiOk(MC_URL + "?x=1")); assert.ok(!apiOk(SB_URL + "/functions/v1/compte")); assert.ok(!apiOk("https://autre.example/functions/v1/mc-api"));

const estCentral = eval("(" + adm.match(/const estCentral = (\(x\) => \{[^\n]*\});/)[1] + ")");
assert.ok(estCentral({ etat: { moteur: "central" } }), "moteur de la liste, état publié");
assert.ok(estCentral({ central: true, etat: {} }), "basculé, état pas encore publié");
assert.ok(estCentral({ api_url: MC_URL }), "profil"); assert.ok(estCentral({ profil: { api_url: MC_URL } }), "compte");
assert.ok(estCentral({ profil: { moteur_etat: { moteur: "central" } } }));
assert.ok(!estCentral({ etat: { version: "b237" } })); assert.ok(!estCentral({ profil: { api_url: "https://script.google.com/macros/s/EXEMPLE_FAUX_MOTEUR_TEST_000/exec" } })); assert.ok(!estCentral(null));

const esc = (x) => String(x), badge = (t) => t;
const centralLignes = eval("(" + adm.match(/function centralLignes\(j\) \{[\s\S]*?\n  \}/)[0] + ")");
let L = centralLignes({ modes: { reel: 0, ombre: 1 }, bilan: { recus: 3, traites: 3 }, taches: null, agenda: null });
assert.deepStrictEqual(L.map((x) => x[2]), ["gray", "", "green"], "personne en réel, rien de bloqué, sources absentes sautées");
assert.match(L[0][1], /^0 · 1 en mode ombre/);
L = centralLignes({ modes: { reel: 17 }, bilan: { recus: 40, traites: 38, en_attente: 1, bloques: 1, abandonnes: 0, mis_de_cote: 2 }, taches: { en_file: 0, abandonnees: 1 }, agenda: { en_attente: 3 } });
assert.deepStrictEqual(L.map((x) => x[2]), ["green", "", "red", "orange", "red", "orange"]);
assert.match(L[1][1], /40 reçu\(s\) · 38 traité\(s\) · 1 en attente/); assert.match(L[2][1], /1 bloqué\(s\) · 0 abandonné\(s\)/); assert.match(L[4][1], /1 abandonnée/);
L = centralLignes({ modes: { reel: 2 }, bilan: { recus: 5, traites: 5 }, taches: { en_file: 4, abandonnees: 0 }, agenda: { en_attente: 0 } });
assert.deepStrictEqual(L.map((x) => [x[1], x[2]]).slice(2), [["aucun", "green"], ["4 en file", "green"], ["à jour", "green"]]);
console.log("moteur-central : OK (adresse, arbitre reconnu, lignes de la carte)");
