// rt-natif.js : éteint dans le navigateur ; dans l'app des stores, écran « Mets à jour l'app » et partage d'un message.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const code = fs.readFileSync(path.join(__dirname, "..", "rt-natif.js"), "utf8");

function charger(Capacitor, reglage) {
  const ajoutes = [];
  const noeud = () => ({ classList: { add() {} }, setAttribute() {}, addEventListener() {}, appendChild(x) { this.enfants.push(x); }, enfants: [], get firstChild() { return this._b = this._b || noeud(); } });
  const document = { documentElement: noeud(), addEventListener() {}, createElement: noeud, getElementById: id => ajoutes.find(x => x.id === id) || null, body: { appendChild: x => ajoutes.push(x) } };
  const window = { Capacitor, RT_VERSION: "2026-12-09-b209" };
  vm.runInNewContext(code, { window, document, location: new URL("https://app.referee-tracker.fr/"), URL, SB: { get: async () => (reglage ? [{ valeur: reglage }] : []) }, setTimeout, console });
  return { N: window.RT_NATIF, ajoutes };
}
const tel = (plateforme, Plugins = {}) => ({ isNativePlatform: () => true, getPlatform: () => plateforme, Plugins });

(async () => {
  assert.strictEqual(charger(undefined).N.actif, false, "navigateur : rien ne s'allume");

  const { N } = charger(tel("android"));
  assert.strictEqual(N.tropVieille("2026-12-09-b209", 210), true);
  assert.strictEqual(N.tropVieille("2026-12-09-b210", 210), false);
  assert.strictEqual(N.tropVieille("2026-12-09-b99", 210), true, "comparaison en nombre, pas en texte");
  assert.strictEqual(N.tropVieille("2026-12-09-b209", undefined), false, "sans réglage, personne n'est bloqué");
  assert.strictEqual(N.tropVieille("x", 210), false);

  for (const [reglage, ecrans] of [[null, 0], [{ min_build: 209 }, 0], [{ min_build: 210 }, 1]]) {
    const r = charger(tel("android"), reglage); await r.N.verifierVersion();
    assert.strictEqual(r.ajoutes.length, ecrans, "écran attendu pour " + JSON.stringify(reglage));
  }
  const bon = charger(tel("ios"), { min_build: 210, lien_ios: "https://apps.apple.com/fr/app/id1" }); await bon.N.verifierVersion(); await bon.N.versionRefusee();
  assert.strictEqual(bon.ajoutes.length, 1, "un seul écran");
  assert.strictEqual(bon.ajoutes[0].firstChild.enfants.length, 1, "bouton vers le store");
  const faux = charger(tel("ios"), { min_build: 210, lien_ios: "https://exemple.com/" }); await faux.N.verifierVersion();
  assert.strictEqual(faux.ajoutes[0].firstChild.enfants.length, 0, "jamais de lien ailleurs que vers les stores");

  const partages = []; const p = charger(tel("ios", { Share: { share: async o => { partages.push(o.text); } } }));
  assert.strictEqual(p.N.texte("bonjour"), true); assert.deepStrictEqual(partages, ["bonjour"]);
  assert.strictEqual(N.texte("bonjour"), false, "sans l'extension, le code habituel continue");
  // Rappels du téléphone : seulement si l'arbitre a autorisé les notifications, reprogrammés sans doublon.
  const journal = [], LN = { perm: "granted", en: [], checkPermissions: async () => ({ display: LN.perm }), getPending: async () => ({ notifications: LN.en }),
    cancel: async o => { journal.push("cancel:" + o.notifications.length); LN.en = []; }, schedule: async o => { journal.push("schedule:" + o.notifications.length); LN.en = o.notifications; }, addListener() {} };
  const rp = charger(tel("ios", { LocalNotifications: LN }));
  const dans = h => new Date(Date.now() + h * 3600000);
  const L = [{ cle: "M1:veille", quand: dans(5), titre: "Demain : A – B", texte: "Début à 20h00" }, { cle: "M1:rdv", quand: dans(20), titre: "Dans 2 h : A – B", texte: "RDV 19h15" }];
  assert.strictEqual(await rp.N.rappels(L), true); assert.deepStrictEqual(journal, ["schedule:2"]);
  await rp.N.rappels(L); assert.deepStrictEqual(journal, ["schedule:2"], "même liste : rien de refait");
  await rp.N.rappels(L.slice(0, 1)); assert.deepStrictEqual(journal, ["schedule:2", "cancel:2", "schedule:1"]);
  LN.perm = "denied"; assert.strictEqual(await rp.N.rappels(L), false, "notifications refusées : rien de programmé");
  assert.strictEqual(LN.en.length, 1);
  assert.strictEqual(await rp.N.push.etat().then(e => e.refuse), true);
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.ok(!/"pointerdown"[^\n]*addEventListener\(ev, geste/.test(app), "rt-geste posé avant le clic : WebKit annule le clic (boutons muets sur iPhone)");
  // Inscription ouverte depuis l'app des stores : toujours la page sans prix, jamais l'adresse nue.
  const auth = fs.readFileSync(path.join(__dirname, "..", "rt-auth.js"), "utf8");
  const url = new Function("document", auth.match(/const rtInscriptionUrl_ = .*/)[0] + " return rtInscriptionUrl_();");
  const page = store => ({ documentElement: { classList: { contains: () => store } } });
  assert.ok(url(page(true)).endsWith("/inscription.html?app=1")); assert.ok(url(page(false)).endsWith("/inscription.html"));
  assert.strictEqual(auth.split("referee-tracker.fr/inscription.html\"").length, 2, "un bouton d'inscription contourne rtInscriptionUrl_");
  console.log("natif : OK (navigateur inchangé, versions trop anciennes, partage, rappels du téléphone)");
})().catch(e => { console.error(e); process.exit(1); });
