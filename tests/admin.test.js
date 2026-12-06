/* Contrôle de la page d'administration (b200) — lancé par la CI (node tests/admin.test.js) et sur le banc local
   (tests/banc-admin/syntaxe.html le charge dans le navigateur quand Node n'est pas installé).
   Vérifie que le menu, les sections de admin.html et le code de admin.js restent cohérents. */
"use strict";
(async () => {
  const enNode = typeof require === "function" && typeof process !== "undefined";
  const lire = enNode
    ? async (f) => require("fs").readFileSync(require("path").join(__dirname, "..", f), "utf8")
    : async (f) => (await fetch("/" + f + "?t=" + Date.now(), { cache: "no-store" })).text();
  const [html, js] = await Promise.all([lire("admin.html"), lire("admin.js")]);
  const erreurs = [];
  const ok = (cond, msg) => { if (!cond) erreurs.push(msg); };

  // 1. Chaque lien du menu ouvre une section qui existe, qui a un titre (SECTIONS) et un rendu (rendus.x = …).
  const liens = [...html.matchAll(/<a href="#([a-z]+)"/g)].map((m) => m[1]);
  const sections = new Set([...html.matchAll(/<section id="sec-([a-z]+)"/g)].map((m) => m[1]));
  const rendus = new Set([...js.matchAll(/rendus\.([a-z]+) = /g)].map((m) => m[1]));
  const titres = new Set();
  for (const bloc of [...js.matchAll(/const SECTIONS = \{([\s\S]*?)\};/g), ...js.matchAll(/Object\.assign\(SECTIONS, \{([\s\S]*?)\}\)/g)])
    for (const m of bloc[1].matchAll(/([a-z]+): "/g)) titres.add(m[1]);
  ok(liens.length >= 20, "menu introuvable ou presque vide (" + liens.length + " liens)");
  for (const l of liens) {
    ok(sections.has(l), "lien #" + l + " sans <section id=\"sec-" + l + "\">");
    ok(rendus.has(l), "lien #" + l + " sans rendus." + l + " dans admin.js");
    ok(titres.has(l), "lien #" + l + " sans titre dans SECTIONS");
  }
  // 2. Pas de section orpheline (ni dans le menu, ni joignable) : les anciennes pages retirées en b200 ne reviennent pas.
  for (const s of sections) ok(liens.includes(s) || s === "cockpit", "section sec-" + s + " absente du menu");
  for (const mort of ["dashboard", "pilotage", "kpiapp", "kpiarb", "stats"]) ok(!rendus.has(mort) && !titres.has(mort), "ancienne page « " + mort + " » encore présente");
  ok(!/admin-pilotage\.js/.test(html), "admin-pilotage.js encore chargé");

  // 3. Mêmes numéros de version pour la feuille de style et le script de l'admin.
  const vCss = (html.match(/admin\.css\?v=([^"]+)"/) || [])[1], vJs = (html.match(/admin\.js\?v=([^"]+)"/) || [])[1];
  ok(vCss && vJs && vCss === vJs, "versions différentes : admin.css " + vCss + " / admin.js " + vJs);

  // 4. Protections ajoutées en b200 : envoi groupé jamais en WhatsApp, nombre de destinataires demandé au serveur, recherche par page.
  ok(/if \(canal === "wa"\) return toast/.test(js), "garde WhatsApp de l'envoi groupé absente");
  ok(/message\.envoyer", Object\.assign\(\{ compter: true \}/.test(js), "comptage serveur avant l'envoi absent");
  ok(/tablesVues/.test(js), "recherche par page absente");
  ok(/data-pane="profil"/.test(js), "conteneur de l'onglet Profil de la fiche absent");
  // 4 bis. b201 — Référencement : la fiche du site est lue par le navigateur, donc son adresse doit être autorisée par la
  // règle de sécurité de la page (connect-src), sinon la rubrique affiche « injoignable » en ligne alors que le banc marche.
  const site = (js.match(/const SITE_VITRINE = "(https:\/\/[^"]+)"/) || [])[1], connect = (html.match(/connect-src ([^;"]+)/) || [])[1] || "";
  ok(site, "adresse du site vitrine (SITE_VITRINE) introuvable dans admin.js");
  ok(site && connect.split(/\s+/).includes(site), "connect-src d'admin.html n'autorise pas " + site + " (fiche de référencement bloquée)");
  ok(/admin\("seo\.google"/.test(js), "appel des chiffres Google (seo.google) absent");
  // 4 ter. b202 — Rapport automatique : la carte existe, elle demande une confirmation avant d'allumer ou d'envoyer,
  // et la page n'envoie jamais elle-même le rapport (c'est le serveur qui le fait).
  ok(/functions\/v1\/rapport-ia/.test(js) && /rapportAutoCarte\(\$\("iaAuto"\)/.test(js), "carte « Rapport automatique » absente de la page Assistant IA");
  ok(/confirmer\("Envoyer un rapport maintenant"/.test(js) && /confirmer\(v \? "Allumer le rapport automatique"/.test(js), "confirmation absente avant d'allumer ou d'envoyer le rapport");
  // 5. Aucun identifiant de section en double dans admin.html.
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]), doublons = ids.filter((x, i) => ids.indexOf(x) !== i);
  ok(!doublons.length, "identifiants en double dans admin.html : " + [...new Set(doublons)].join(", "));

  const bilan = erreurs.length ? "ÉCHEC admin.test.js :\n- " + erreurs.join("\n- ") : "OK admin.test.js (" + liens.length + " pages du menu vérifiées)";
  if (enNode) { console.log(bilan); if (erreurs.length) process.exit(1); }
  else { window.__adminTest = bilan; }
})();
