// Adresse du moteur acceptée par l'app (b211, changement C-1 du moteur central). Lancer : node tests/moteur-adresse.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "rt-auth.js"), "utf8");
const RT_API_RE_ = eval(src.match(/const RT_API_RE_ = (\/.*\/);/)[1]);
const RT_MOTEUR_CENTRAL_URL_ = src.match(/RT_MOTEUR_CENTRAL_URL_ = "([^"]+)"/)[1];
const rtApiOk_ = eval("(" + src.match(/function rtApiOk_[^\n]*/)[0] + ")");
const cas = [
  ["https://script.google.com/macros/s/EXEMPLE_FAUX_MOTEUR_TEST_000/exec", true, "moteur Google"],
  [RT_MOTEUR_CENTRAL_URL_, true, "moteur central, adresse exacte"],
  [RT_MOTEUR_CENTRAL_URL_ + "?x=1", false, "adresse avec un ajout"],
  ["https://jlstedchnmdteazuqbly.supabase.co/functions/v1/compte", false, "autre fonction du projet"],
  ["https://autre.example/functions/v1/mc-api", false, "autre site"],
  ["", false, "vide"], [null, false, "absente"]];
cas.forEach(([u, attendu, nom]) => assert.strictEqual(rtApiOk_(u), attendu, nom));
console.log("moteur-adresse : OK (" + cas.length + " cas)");
