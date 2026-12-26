/* Contrôle de la page d'administration (b200, revu en b203) — lancé par la CI (node tests/admin.test.js) et sur le banc local
   (tests/banc-admin/syntaxe.html le charge dans le navigateur quand Node n'est pas installé).
   Vérifie que le menu (liste MODULES), les sections de admin.html et le code des pages restent cohérents. */
"use strict";
(async () => {
  const enNode = typeof require === "function" && typeof process !== "undefined";
  const lire = enNode
    ? async (f) => require("fs").readFileSync(require("path").join(__dirname, "..", f), "utf8")
    : async (f) => (await fetch("/" + f + "?t=" + Date.now(), { cache: "no-store" })).text();
  const html = await lire("admin.html"), coeur = await lire("admin.js");
  // Pages écrites dans leur propre fichier : tous les admin-*.js chargés par admin.html.
  const fichiers = [...html.matchAll(/<script src="\.\/(admin-[a-z-]+\.js)\?v=/g)].map((m) => m[1]);
  const pages = await Promise.all(fichiers.map(lire)), js = [coeur].concat(pages).join("\n");
  const erreurs = [];
  const ok = (cond, msg) => { if (!cond) erreurs.push(msg); };

  // 1. Le menu : chaque page d'un module a sa section, son titre (SECTIONS) et son rendu (rendus.x = …).
  const blocModules = (coeur.match(/const MODULES = \[([\s\S]*?)\n  \];/) || [])[1] || "";
  const modules = [...blocModules.matchAll(/\{ id: "([a-z]+)", ic: "[^"]+", nom: "([^"]+)", pages: \[([^\]]*)\](?:, caches: \[([^\]]*)\])? \}/g)].map((m) => ({ id: m[1], nom: m[2], pages: [...(m[3] + (m[4] ? "," + m[4] : "")).matchAll(/"([a-z]+)"/g)].map((p) => p[1]) }));   // caches : pages ouvertes par un bouton, pas montrées dans le menu
  // Le menu Comptabilité est posé par admin-finance.js (lot du 26/12/2026) : ses pages, ses titres et ses deux sections neuves sont lus là.
  const fin = await lire("admin-finance.js"), menuC = (fin.match(/m\.pages = \[([^\]]*)\]/) || [])[1], mc = modules.find((m) => m.id === "compta");
  ok(!!menuC && !!mc, "menu Comptabilité introuvable dans admin-finance.js"); if (menuC && mc) mc.pages = [...menuC.matchAll(/"([a-z]+)"/g)].map((p) => p[1]);
  const liens = modules.flatMap((m) => m.pages);
  const sections = new Set([...html.matchAll(/<section id="sec-([a-z]+)"/g)].map((m) => m[1]));
  const rendus = new Set([...js.matchAll(/rendus\.([a-z]+) = /g)].map((m) => m[1]));
  for (const m of ((fin.match(/\[((?:"[a-z]+",? ?)+)\]\.forEach\(\(id\) => \{ if \(\$\("sec-"/) || [])[1] || "").matchAll(/"([a-z]+)"/g)) sections.add(m[1]);
  const titres = new Set([...js.matchAll(/SECTIONS\.([a-z]+) = "/g)].map((m) => m[1]));
  for (const bloc of [...coeur.matchAll(/const SECTIONS = \{([\s\S]*?)\};/g), ...coeur.matchAll(/Object\.assign\(SECTIONS, \{([\s\S]*?)\}\)/g)])
    for (const m of bloc[1].matchAll(/([a-z]+): "/g)) titres.add(m[1]);
  const onglets = new Set(); for (const [E, nom] of [[titres, "SECTIONS"], [onglets, "ONGLETS"]]) for (const m of ((fin.match(new RegExp("Object\\.assign\\(A\\." + nom + ".*?\\{ ([^}]*)\\}")) || [])[1] || "").matchAll(/([a-z]+): "/g)) E.add(m[1]);
  for (const m of ((coeur.match(/const ONGLETS = \{([\s\S]*?)\};/) || [])[1] || "").matchAll(/([a-z]+): "/g)) onglets.add(m[1]);
  ok(modules.length >= 10 && liens.length >= 20, "menu introuvable ou presque vide (" + modules.length + " modules, " + liens.length + " pages)");
  for (const m of modules) {
    ok(m.pages.length > 0, "module « " + m.nom + " » sans page");
    for (const l of m.pages) {
      ok(sections.has(l), "page #" + l + " sans <section id=\"sec-" + l + "\">");
      ok(rendus.has(l), "page #" + l + " sans rendus." + l + " dans le code");
      ok(titres.has(l), "page #" + l + " sans titre dans SECTIONS");
      ok(m.pages.length < 2 || onglets.has(l), "page #" + l + " sans nom d'onglet (ONGLETS) dans le module « " + m.nom + " »");
    }
  }
  const doublesPages = liens.filter((x, i) => liens.indexOf(x) !== i), doublesMod = modules.map((m) => m.id).filter((x, i, L) => L.indexOf(x) !== i);
  ok(!doublesPages.length, "page rangée dans deux modules : " + [...new Set(doublesPages)].join(", "));
  ok(!doublesMod.length, "module en double : " + [...new Set(doublesMod)].join(", "));
  // 2. Pas de section ni de page orpheline : tout ce qui existe est joignable par le menu ; les anciennes pages ne reviennent pas.
  for (const s of sections) ok(liens.includes(s), "section sec-" + s + " absente du menu");
  for (const r of rendus) ok(liens.includes(r), "page « " + r + " » codée mais absente du menu");
  for (const mort of ["dashboard", "pilotage", "kpiapp", "kpiarb", "stats", "sante", "otmniv", "otmsav", "rcvideos", "rcsignal"]) ok(!rendus.has(mort) && !titres.has(mort), "ancienne page « " + mort + " » encore présente");
  ok(!/admin-pilotage\.js/.test(html), "admin-pilotage.js encore chargé");
  ok(!/<a href="#[a-z]+"><i>/.test(html) && !/id="espaces"/.test(html), "ancien menu écrit en dur encore présent dans admin.html (il est dessiné par admin.js)");
  ok(/dessinerMenu\(\);/.test(coeur) && /RT_ADMIN_PAGES/.test(coeur), "le menu ou le chargement des pages séparées n'est plus appelé");

  // 3. Mêmes numéros de version pour la feuille de style et tous les scripts de l'admin ; les pages séparées sont chargées AVANT admin.js.
  const vCss = (html.match(/admin\.css\?v=([^"]+)"/) || [])[1], vJs = (html.match(/admin\.js\?v=([^"]+)"/) || [])[1];
  ok(vCss && vJs && vCss === vJs, "versions différentes : admin.css " + vCss + " / admin.js " + vJs);
  for (const m of html.matchAll(/<script src="\.\/(admin-[a-z-]+\.js)\?v=([^"]+)"/g)) ok(m[2] === vJs, "version différente : " + m[1] + " " + m[2] + " / admin.js " + vJs);
  for (const f of fichiers) ok(html.indexOf("./" + f) < html.indexOf("./admin.js?v="), f + " doit être chargé avant admin.js");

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
  ok(/confirmer\("Faire la synthèse maintenant"/.test(js) && /confirmer\(v \? "Allumer la synthèse automatique"/.test(js), "confirmation absente avant d'allumer ou de lancer la synthèse automatique");
  ok(/rapportApi\("lancer", \{ envoyer: R\.mail === true \}\)/.test(js), "la synthèse lancée à la main partirait par mail sans que ce soit demandé");   // b269 : plus de mail par défaut
  // 4 quater. b203 — Automatismes : aucun interrupteur ne bascule sans confirmation ; une tâche qui écrit aux arbitres le dit.
  const auto = pages[fichiers.indexOf("admin-automatismes.js")] || "";
  ok(/if \(!\(await confirmer\(/.test(auto) && /écrit aux arbitres/.test(auto), "page Automatismes : confirmation avant d'allumer absente");
  ok(!/\.allumer\(/.test(auto.replace(/await a\.allumer\(act === "allumer"\)/, "")), "page Automatismes : un interrupteur est basculé ailleurs qu'après la confirmation");
  ok(/tache: "rt-rappel-brief", cle: "pub\.rappel_brief"/.test(auto) && /"rappel_brief\.envoye": \["envoi"/.test(coeur), "rappel la veille d'un match absent de la page Automatismes ou du journal d'audit");
  // 4 quinquies. b205 — liste « À faire » : son fichier est chargé avant les autres pages (elles s'y inscrivent), l'accueil
  // l'affiche, et le cœur y verse au moins le moniteur des indicateurs. Un point critique ne peut pas être remis à plus tard.
  const afaire = pages[fichiers.indexOf("admin-afaire.js")] || "";
  ok(fichiers[0] === "admin-afaire.js", "admin-afaire.js doit être la première page chargée (les autres s'y inscrivent)");
  ok(/A\.aFaire = \{/.test(afaire) && /OUTILS\.aFaire\.monter\(\$\("acAFaire"\)/.test(coeur), "liste « À faire » absente de l'accueil");
  for (const src of ["moniteur", "baremes", "refclips", "site", "services"]) ok(new RegExp('aFaire\\.ajouter\\(\\{ id: "' + src + '"').test(coeur), "source « " + src + " » de la liste « À faire » absente");
  ok(/aFaire\.ajouter\(\{ id: "auto"/.test(auto), "les automatismes ne versent plus leurs échecs dans la liste « À faire »");
  ok(/p\.s === 1 \|\| !tard\[p\.cle\]/.test(afaire) && /p\.s > 1 \? '<button/.test(afaire), "un point critique pourrait être remis à plus tard");
  // 4 sexies. b205 — Paramètres : chaque réglage est rangé dans une rubrique ; un réglage spécial se dessine ou renvoie vers sa page ;
  // les seuils ne sont plus écrits en dur ; l'état des clés du serveur ne passe que par l'action « secrets.etat ».
  const clesCfg = [...((coeur.match(/const CFG = \{([\s\S]*?)\n  \};/) || [])[1] || "").matchAll(/"([a-z]+\.[a-z_]+)": \{ titre:/g)].map((m) => m[1]).concat([...coeur.matchAll(/CFG\["([a-z]+\.[a-z_]+)"\] = \{ titre:/g)].map((m) => m[1]));
  const rubCfg = (coeur.match(/const CFG_RUB = \{([^}]*)\}/) || [])[1] || "", rubriques = [...((coeur.match(/const CFG_RUBRIQUES = \[(.*)\];/) || [])[1] || "").matchAll(/\["([a-z]+)", "/g)].map((m) => m[1]);
  ok(clesCfg.length >= 9 && rubriques.length >= 6, "réglages ou rubriques introuvables (" + clesCfg.length + " réglages, " + rubriques.length + " rubriques)");
  for (const k of clesCfg) { const r = (rubCfg.match(new RegExp('"' + k.replace(".", "\\.") + '": "([a-z]+)"')) || [])[1]; ok(r && rubriques.includes(r), "réglage « " + k + " » sans rubrique dans la page Paramètres"); }
  const speciaux = ((coeur.match(/const CFG_SPECIAUX = \[([\s\S]*?)\n  \];/) || [])[1] || "").split("\n").filter((l) => /\{ id: "/.test(l));
  ok(speciaux.length >= 3, "réglages spéciaux introuvables");
  for (const l of speciaux) { const id = (l.match(/id: "([a-z]+)"/) || [])[1], r = (l.match(/rub: "([a-z]+)"/) || [])[1], lien = (l.match(/lien: "([a-z]+)"/) || [])[1];
    ok(rubriques.includes(r), "réglage spécial « " + id + " » sans rubrique connue");
    ok(/rendre: /.test(l) || (lien && liens.includes(lien)), "réglage spécial « " + id + " » : ni contenu, ni page existante où aller"); }
  ok(!/minutes <= 90|minutes > 360|battement_min < 75|battement_min < 180|j > 21;/.test(coeur), "un seuil d'alerte est de nouveau écrit en dur (utiliser SEUILS)");
  ok(/admin\("secrets\.etat"\)/.test(coeur) && !/Deno\.env|SERVICE_ROLE/.test(js), "état des clés : doit passer par l'action serveur « secrets.etat », sans rien lire d'autre");
  ok(!/[A-Z][A-Z0-9]+_(API_KEY|SECRET|SECRET_KEY|TOKEN|PASS)\b/.test(js), "un nom de clé du serveur est écrit dans les scripts publics de l'admin (les noms viennent du serveur)");
  ok(!/fondateur_restantes|places Fondateur/.test(js), "l'offre Fondateur est sans limite de places (décision du 26/12) : plus de places restantes à afficher");
  // 5. Aucun identifiant de section en double dans admin.html.
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]), doublons = ids.filter((x, i) => ids.indexOf(x) !== i);
  ok(!doublons.length, "identifiants en double dans admin.html : " + [...new Set(doublons)].join(", "));

  const bilan = erreurs.length ? "ÉCHEC admin.test.js :\n- " + erreurs.join("\n- ") : "OK admin.test.js (" + modules.length + " modules, " + liens.length + " pages vérifiées)";
  if (enNode) { console.log(bilan); if (erreurs.length) process.exit(1); }
  else { window.__adminTest = bilan; }
})();
