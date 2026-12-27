/* Fiches par zone : le répartiteur proposé doit être celui du niveau du match, jamais celui d'un autre niveau. */
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../rt-fiches-zone.js"), "utf8"), ctx);
const { choisir } = ctx.window.rtFichesZone;
const f = (niveau, fonction, telephone, email, pour) => ({ genre: "contact", niveau, fonction, telephone, email, pour: pour || "tous", titre: niveau + " " + fonction });
const F = [f("comite", "repartition", "01", "c"), f("ligue", "discipline", "09", "d"), f("ligue", "repartition", "", "l"), f("ligue", "urgence", "02", "u"), f("france", "repartition", "03", "f", "arbitre"), f("france", "repartition", "04", "o", "otm")];
const v = (n, otm) => { const x = choisir(F, n, otm); return x && [x.tel, x.mail].join("|"); };
assert.strictEqual(v("departement"), "01|c");
assert.strictEqual(v("region"), "02|l", "le téléphone d'urgence complète la fiche de répartition du même niveau");
assert.strictEqual(v("france"), "03|f");
assert.strictEqual(v("france", true), "04|o");
assert.strictEqual(choisir(F.filter(x => x.niveau !== "ligue"), "region"), null, "pas de fiche du niveau : rien, surtout pas celle du comité");
assert.strictEqual(choisir([f("ligue", "discipline", "09", "d")], "region"), null);
assert.strictEqual(choisir([f("ligue", "repartition", "", "")], "region"), null, "fiche sans moyen de contact : ignorée");
assert.strictEqual(choisir([Object.assign(f("comite", "repartition", "", "c"), { genre: "procedure" })], "departement"), null, "une procédure n'est pas un contact");
assert.strictEqual(choisir(null, "region"), null);

console.log("fiches-zone : ok");

// b291 — le contact du répartiteur se saisit dans « Je ne peux pas venir », plus dans Mon profil ; un choix imposé par le niveau n'est plus un interrupteur.
{
  const lire = f => require("fs").readFileSync(require("path").join(__dirname, "..", f), "utf8"), app = lire("app.js"), auth = lire("rt-auth.js");
  const vrai = (c, m) => { if (!c) { console.error("ÉCHEC : " + m); process.exit(1); } };
  vrai(!/pfRepTel|pfRepMail/.test(auth), "Mon profil ne demande plus le répartiteur");
  vrai(!/repartiteur_(tel|email): *val/.test(auth), "enregistrer le profil n'efface pas le répartiteur");
  vrai(/data-rep-form/.test(app) && /rpc\/rt_profil_repartiteur/.test(app), "saisie du répartiteur dans le dossier de match");
  vrai(/lo\.closest\("label"\)\.style\.display = rang >= 2/.test(auth), "interrupteur imposé caché");
}
