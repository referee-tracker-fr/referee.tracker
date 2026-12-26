// node tests/arret.test.js — page de confirmation des liens « ne plus recevoir ces mails » : rien n'est repris tel quel de l'adresse.
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const code = fs.readFileSync(path.join(__dirname, "..", "arret.js"), "utf8");
function ouvrir(search) {
  const el = () => ({ textContent: "", hidden: true, disabled: false, action: "", addEventListener() {} }), E = { titre: el(), texte: el(), f: el(), note: el(), ok: el() };
  vm.runInNewContext(code, { location: { search }, URLSearchParams, document: { getElementById: (id) => E[id] }, setTimeout });
  return E;
}
const uid = "00000000-0000-4000-8000-00000000000a", jeton = uid + ".Abc_def-0123456789";
let E = ouvrir("?f=bilan-mensuel&p=b&v=" + encodeURIComponent(jeton));
assert.strictEqual(E.f.hidden, false); assert.strictEqual(E.f.action, "https://jlstedchnmdteazuqbly.supabase.co/functions/v1/bilan-mensuel?b=" + encodeURIComponent(jeton));
assert.match(E.texte.textContent, /bilan du mois/);
for (const mauvais of ["", "?f=admin&p=b&v=" + jeton, "?f=bilan-mensuel&p=bb&v=" + jeton, "?f=bilan-mensuel&p=b&v=pas-un-jeton", "?f=../x&p=b&v=" + jeton, "?f=bilan-mensuel&p=b&v=" + jeton + "%26x%3D1", "?f=constructor&p=b&v=" + jeton]) {
  E = ouvrir(mauvais); assert.strictEqual(E.f.hidden, true, "refusé : " + mauvais); assert.strictEqual(E.f.action, ""); assert.strictEqual(E.titre.textContent, "Lien invalide");
}
const html = fs.readFileSync(path.join(__dirname, "..", "arret.html"), "utf8");
assert.ok(/form-action https:\/\/jlstedchnmdteazuqbly\.supabase\.co;/.test(html) && /script-src 'self'/.test(html) && /method="post"/.test(html), "envoi POST, vers le serveur seulement, sans script en ligne");
console.log("arret : OK (1 lien valable, 7 refus, règles de la page)");
