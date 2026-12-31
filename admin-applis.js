/* OTM Tracker, le rapport, le site en préparation et l'alerte sur le coût de l'IA (la vue d'ensemble de l'app est dans admin-technique.js).
   Tout est lu avec les actions qui existent déjà ; rien n'est écrit. OTM Tracker n'a pas encore de base : sa carte le dit. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, regle, bq } = A, J = 864e5;
  const sur = (p) => p.then((v) => v, (e) => { if (/AUTH_REQUIRED/.test(e.message)) throw e; return null; });
  const arbitres = async (force) => { if (force || !A.cache.arbitres) A.cache.arbitres = (await A.admin("arbitres.liste")).data || []; return A.cache.arbitres; };
  const tickets = async (force) => { if (force || !A.cache.tickets) A.cache.tickets = (await A.admin("tickets.liste")).data || []; return A.cache.tickets; };
  const services = async (force) => { if (force || !A.cache.services) A.cache.services = await A.rpcAdmin("rt_services_etat"); return A.cache.services || {}; };
  const vu = (a) => [(a.usage || {}).derniere_activite, a.derniere_connexion].filter(Boolean).sort().pop();
  const compte = (o) => Object.entries(o).sort((x, y) => y[1] - x[1]);
  const versionAdmin = () => { const s = document.querySelector('script[src^="./admin.js"]'); return s ? new URL(s.src).searchParams.get("v") || "?" : "?"; };
  const usd = (v) => (Number(v) || 0).toFixed(2).replace(".", ",") + " $";
  const ligne = (l, v) => "<div><b>" + v + "</b><span>" + esc(l) + "</span></div>";

  // Type d'officiel déduit des matchs (le serveur compte ceux dont le rôle commence par « OTM ») : « arbitre », « otm », « les-deux », ou null si le serveur ne le dit pas encore.
  A.officielDe = (a) => (a.matchs_otm == null ? null : !a.matchs_otm ? "arbitre" : a.matchs_otm >= (a.matchs || 0) ? "otm" : "les-deux");
  const officiels = (L) => { const T = L.map(A.officielDe); return { connu: T.some((x) => x !== null), otm: T.filter((x) => x === "otm").length, deux: T.filter((x) => x === "les-deux").length, matchs: L.reduce((s, a) => s + (Number(a.matchs_otm) || 0), 0) }; };
  // ---------- Site vitrine (b226) : boutique ouverte ou « en préparation » (page floutée), bandeau, pages ----------
  A.rendus.site = async function (force) {
    const el = $("sec-site"); if (!el) return;
    if (force || !A.cache.config) { el.innerHTML = '<p class="mut">Chargement…</p>'; A.cache.config = await A.admin("config.get"); }
    // La page boutique en ligne est-elle encore la page d'attente écrite en dur (avant l'installation de la vraie boutique) ?
    // Lu dans la fiche de référencement du site (seule adresse du site que l'admin a le droit de lire) : description « … ouvre bientôt ».
    // b259 — la fiche /seo-etat.json (publiée par le contrôle automatique du site) donne la liste des pages : titres, descriptions, boutique en dur ou non.
    const fiche = await fetch("https://www.referee-tracker.fr/seo-etat.json", { cache: "no-store" }).then((r) => r.json()).catch(() => null), PAGES = fiche && Array.isArray(fiche.pages) ? fiche.pages : [];
    const enDur = /ouvre bient[oô]t/i.test(((PAGES.find((p) => p.url === "/boutique/") || {}).description || ""));
    if (A.courant() !== "site") return;
    const val = (k) => ((A.cache.config.data || []).find((r) => r.cle === k) || {}).valeur || {};
    const bo = val("pub.boutique"), si = val("pub.site"), ouverte = bo.actif === true, bandeau = si.actif === true && String(si.texte || "").trim();
    const SITE = "https://www.referee-tracker.fr";
    // Le serveur a-t-il le droit d'écrire sur le site ? null = on ne sait pas (serveur ancien, lecture en panne).
    if (force || A.cache.siteCle === undefined) { const x = await A.admin("secrets.etat").catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; }); A.cache.siteCle = ((x && x.cles) || []).reduce((r, c) => (c.nom === "GITHUB_SITE_JETON" ? c.present === true : r), null); }
    if (A.courant() !== "site") return;
    // b259 (retour de Clément : « comme un mode admin du site ») — la liste des pages du site avec leur état, façon « Boutique en ligne › Pages » de Shopify.
    const chemin = (u) => String(u || "").replace(/^https?:\/\/[^/]+/i, "") || "/", prep = si.preparation || { pages: DEPART, exclues: [] };
    const voilee = (u) => voileeSelon(prep, u);
    const PL = PAGES.map((p) => ({ u: chemin(p.url), t: String(p.titre || p.url).split(/ — | : | \| /)[0], d: String(p.description || ""), pb: Array.isArray(p.problemes) ? p.problemes.length : 0 })).filter((p) => !/404/.test(p.u));
    const ligneP = (p) => "<tr><td><b>" + esc(p.t) + '</b><br><span class="mut tiny">' + esc(p.u) + "</span></td><td>" + (voilee(p.u) ? badge("voilée", "orange") : JAMAIS.includes(p.u) ? badge("toujours visible", "gray") : badge("visible", "green")) + "</td><td>" + (p.d ? (p.d.length < 70 || p.d.length > 160 ? badge("description " + p.d.length + " car.", "orange") : badge("ok", "green")) : badge("sans description", "red")) + (p.pb ? " " + badge(p.pb + " point(s)", "orange") : "") + '</td><td class="right"><a class="btn sm pri" href="#sitetxt/' + encodeURIComponent(p.u) + '">Modifier</a><a class="btn sm" target="_blank" rel="noopener" href="' + esc(SITE + p.u) + '">Ouvrir</a></td></tr>';
    const FR = PL.filter((p) => !p.u.startsWith("/en/")), EN = PL.filter((p) => p.u.startsWith("/en/"));
    A.cache.sitePL = PL.map((p) => ({ u: p.u, t: p.t }));   // b282 : la page « Modifier une page » propose les mêmes pages
    const cartePages = PL.length ? '<div class="card sans"><div class="card-head"><h3>Pages du site</h3><span class="sub">' + PL.length + " page(s) · " + PL.filter((p) => voilee(p.u)).length + ' voilée(s)</span><span class="sp"></span><a class="btn sm" href="#config/site_preparation">Voiler ou dévoiler</a><a class="btn sm" href="#seo">Référencement</a></div>' +
        '<table class="dense"><thead><tr><th>Page</th><th>État</th><th>Référencement</th><th></th></tr></thead><tbody>' + FR.map(ligneP).join("") + "</tbody></table>" +
        (EN.length ? '<details><summary class="tiny">Pages en anglais (' + EN.length + ')</summary><table class="dense"><tbody>' + EN.map(ligneP).join("") + "</tbody></table></details>" : "") + "</div>"
      : '<div class="card"><p class="mut tiny">La liste des pages n\'est pas lisible pour l\'instant (fiche du site injoignable).</p></div>';
    el.innerHTML = (A.cache.siteCle === false ? A.encadre("info", "Pour modifier tes pages, il manque une clé", "Trois étapes, une seule fois. En attendant, « Modifier » te montre la page.", '<a class="btn pri" href="#sitetxt">Voir les étapes</a>') : "") + cartePages +
      '<div class="grid-2">' +
      '<div class="card"><div class="card-head"><h3>Boutique du site</h3>' + (ouverte ? badge("ouverte : la vente est possible", "green") : badge("en préparation : page floutée", "orange")) + "</div>" +
        (enDur ? '<p class="mut tiny">La page en ligne est encore la page d\'attente fixe.</p>' : "") +
        '<div class="row"><a class="btn sm" href="#pret">' + (ouverte ? "Fermer la vente" : "Ouvrir la vente") + '</a><a class="btn sm" href="#boutique">Réglages de la boutique</a></div></div>' +
      '<div class="card"><div class="card-head"><h3>Bandeau du site</h3>' + (bandeau ? badge("affiché", "green") : badge("aucun", "gray")) + "</div>" +
        (bandeau ? '<p class="tiny"><b>' + esc(si.texte) + "</b>" + (si.lien ? ' <span class="mut">→ ' + esc(si.lien) + "</span>" : "") + "</p>" : "") +
        '<div class="row"><a class="btn sm" href="#messages/site">' + (bandeau ? "Modifier" : "Écrire un bandeau") + "</a></div></div>" +
      "</div>";
  };
  // ---------- Pages en préparation (D30, b231) : pub.site.preparation, lu par le Worker du site ----------
  // { pages: [préfixes FR et EN] | ["*"], exclues: [préfixes], titre, message, bouton_texte, bouton_lien, titre_en?, message_en?, bouton_texte_en? }
  // Un chemin qui finit par « / » couvre tout le dossier. Textes EN facultatifs : le site reprend le FR s'ils manquent.
  // Liste des pages : la fiche /seo-etat.json du site (déjà lue par l'admin), jamais une liste à tenir à jour à la main.
  const SITE_V = "https://www.referee-tracker.fr", LIEN_OK = /^(\/(?![\/\\])|https:\/\/(www\.)?referee-tracker\.fr\/)/;
  // b307 — même règle que le site (worker.js, estFloue) : tout ce qui COMMENCE par l'adresse cochée est voilé. Cocher l'accueil « / » voile donc tout le site.
  const voileeSelon = (P, u) => !JAMAIS.includes(u) && !(P.exclues || []).some((m) => u.startsWith(m)) && (P.pages || []).some((m) => m === "*" || u.startsWith(m));
  // Jamais floutables (refusées aussi par la fonction admin et par le site) : même liste partout.
  const JAMAIS = ["/mon-compte.html", "/en/my-account.html", "/supprimer-mon-compte.html", "/en/delete-account.html", "/aide.html", "/cgv.html", "/en/terms-of-sale.html", "/resiliation.html", "/en/cancel-subscription.html"];
  const DEPART = ["/tarifs.html", "/boutique/", "/en/pricing.html", "/en/shop/"];   // ce qui est flouté aujourd'hui, si rien n'est encore enregistré
  const RUBRIQUES = [["/en/", "Version anglaise"], ["/guides/", "Guides"], ["/clips/", "REF CLIPS"], ["/otm/", "OTM Tracker"], ["/boutique/", "Boutique"], ["", "Pages principales"]];
  const pagesDe = (si) => { const p = si && si.preparation; return p ? p.pages || [] : DEPART; };
  A.prep = { nombre: (si) => { const L = pagesDe(si); return L.includes("*") ? "tout le site" : L.length ? L.length + " page(s)" : ""; }, JAMAIS, DEPART, voileeSelon };
  if (A.reglages) A.reglages.ajouter({ id: "site_preparation", rub: "general", ic: "◌", coul: "#0F766E", titre: "Pages en préparation", desc: "Flouter une page du site vitrine, ou tout le site, avec un message", mots: "site vitrine flou préparation bientôt maintenance page cacher masquer",
    rendre: async (box) => {
      const c = A.cache.config || (A.cache.config = await A.admin("config.get")), cur = ((c.data || []).find((r) => r.cle === "pub.site") || {}).valeur || {}, p = cur.preparation || { pages: DEPART };
      const tout = (p.pages || []).includes("*"), coches = new Set(tout ? p.exclues || [] : p.pages || []);
      let L = await fetch(SITE_V + "/seo-etat.json", { cache: "no-store" }).then((r) => r.json()).then((d) => (d.pages || []).map((x) => ({ url: String(x.url || "").replace(/^https?:\/\/[^/]+/, "") || "/", titre: String(x.titre || x.url).split(/ — | : | \| /)[0] })), () => []);
      L = L.filter((x) => !JAMAIS.includes(x.url) && !/404/.test(x.url));
      [...coches].filter((u) => !L.some((x) => x.url === u)).forEach((u) => L.push({ url: u, titre: u }));   // chemin coché absent de la fiche (dossier entier, page retirée) : gardé
      const grp = RUBRIQUES.map(([deb, nom]) => [nom, L.filter((x) => RUBRIQUES.find((r) => !r[0] || x.url.startsWith(r[0]))[0] === deb)]).filter((g) => g[1].length);
      const v = (k, d) => esc(p[k] != null ? p[k] : d), champ = (id, l, k, d, max, long) => '<div class="rg-c"><label for="' + id + '">' + l + "</label>" + (long ? '<textarea id="' + id + '" rows="3" maxlength="' + max + '">' + v(k, d) + "</textarea>" : '<input id="' + id + '" maxlength="' + max + '" value="' + v(k, d) + '">') + "</div>";
      box.innerHTML = '<p class="rg-note">Jamais floutées, quoi qu\'on coche : Mon compte, suppression du compte, Aide, CGV et résiliation (français et anglais).</p>' +
        '<label class="chk"><input type="checkbox" id="ppTout"' + (tout ? " checked" : "") + '><span><b>Tout le site</b> en préparation</span></label>' +
        '<p class="mut tiny" id="ppSens"></p>' + (L.length ? grp.map(([nom, P]) => (nom === "Version anglaise" ? "<details" + (P.some((x) => coches.has(x.url)) ? " open" : "") + '><summary class="tiny">Pages en anglais (' + P.length + ")</summary>" : "") + '<fieldset class="rg-c rg-mod"><legend>' + esc(nom) + "</legend>" + P.map((x) => '<label class="chk"><input type="checkbox" data-pp="' + esc(x.url) + '"' + (coches.has(x.url) ? " checked" : "") + '><span>' + esc(x.titre) + ' <span class="mut tiny">' + esc(x.url) + "</span></span></label>").join("") + "</fieldset>" + (nom === "Version anglaise" ? "</details>" : "")).join("") : '<p class="err">Liste des pages illisible (fiche du site injoignable) : seul « Tout le site » est possible.</p>') +
        '<p class="mut tiny">Un chemin qui finit par « / » couvre tout le dossier (ex. /boutique/). Pense à cocher aussi la page anglaise.</p>' +
        '<section class="rg-g"><h3>Message affiché sur la page floutée</h3>' + champ("ppT", "Titre", "titre", "Page en préparation", 80) + champ("ppM", "Message", "message", "Cette page arrive très bientôt. Merci de ta patience !", 400, true) + champ("ppB", "Texte du bouton", "bouton_texte", "Retour à l'accueil", 40) +
        '<div class="rg-c"><label for="ppL">Lien du bouton</label><input id="ppL" maxlength="200" value="' + v("bouton_lien", "/") + '"><small>Une page du site : /, /tarifs.html ou https://www.referee-tracker.fr/…</small></div></section>' +
        '<section class="rg-g"><h3>En anglais (facultatif)</h3><p class="mut tiny">Vide = le texte français est repris sur les pages anglaises.</p>' + champ("ppTe", "Title", "titre_en", "", 80) + champ("ppMe", "Message", "message_en", "", 400, true) + champ("ppBe", "Button text", "bouton_texte_en", "", 40) + "</section>" +
        '<h3>Aperçu</h3><div class="pp-ap" aria-hidden="true"><div class="pp-carte"><b id="ppAT"></b><p id="ppAM"></p><span class="btn sm pri" id="ppAB"></span></div></div>' +
        '<div class="row"><button type="button" class="btn pri" id="ppOk">Enregistrer</button><button type="button" class="btn" id="ppRien">Plus rien en préparation</button></div>';
      const q = (id) => box.querySelector("#" + id);
      const maj = () => { q("ppAT").textContent = q("ppT").value; q("ppAM").textContent = q("ppM").value; q("ppAB").textContent = q("ppB").value;
        q("ppSens").textContent = q("ppTout").checked ? "Tout le site est flouté. Coche ci-dessous les pages à laisser VISIBLES (exceptions)." : "Coche les pages à flouter."; };
      q("ppTout").addEventListener("change", () => box.querySelectorAll("[data-pp]").forEach((x) => (x.checked = false)));   // le sens des cases change : on repart de zéro
      box.addEventListener("input", maj); box.addEventListener("change", maj); maj();
      const enregistrer = async (prep, quoi) => {
        if (prep.bouton_lien && !LIEN_OK.test(prep.bouton_lien)) return A.toast("Lien du bouton : une page du site seulement", "err");
        const interdites = (prep.pages || []).filter((u) => JAMAIS.includes(u)); if (interdites.length) return A.toast("Ces pages ne peuvent pas être floutées : " + interdites.join(", "), "err");
        ["titre_en", "message_en", "bouton_texte_en"].forEach((k) => { if (!prep[k]) delete prep[k]; });   // vide = repli sur le français
        const frais = (await A.admin("config.get")).data || [], base = (frais.find((r) => r.cle === "pub.site") || {}).valeur || {};   // relu juste avant : le bandeau n'est jamais écrasé
        try { await A.admin("config.set", { cle: "pub.site", valeur: Object.assign({}, base, { preparation: prep }) }); }
        catch (e) { return A.toast(/Réglage inconnu : preparation/.test(e.message) ? "Le serveur ne connaît pas encore les pages en préparation : il faut d'abord installer la nouvelle version de la fonction « admin »." : e.message, "err"); }
        A.cache.config = null; A.toast(quoi, "ok");
      };
      const textes = () => ({ titre: q("ppT").value.trim(), message: q("ppM").value.trim(), bouton_texte: q("ppB").value.trim(), bouton_lien: q("ppL").value.trim(), titre_en: q("ppTe").value.trim(), message_en: q("ppMe").value.trim(), bouton_texte_en: q("ppBe").value.trim() });
      q("ppOk").onclick = async () => { const choix = [...box.querySelectorAll("[data-pp]:checked")].map((x) => x.dataset.pp), t = q("ppTout").checked;
        if (!t && !choix.length) return A.toast("Coche au moins une page, ou « Tout le site »", "err");
        const P = { pages: t ? ["*"] : choix, exclues: t ? choix : [] }, V = L.filter((p) => voileeSelon(P, p.url));
        if (!V.length) return A.toast("Avec ces choix, aucune page ne serait voilée", "err");
        if (!(await A.confirmer("Voiler " + V.length + (V.length > 1 ? " pages" : " page"), (V.length > choix.length && !t ? "<b>C'est plus que ce que tu as coché</b> : une adresse comme l'accueil « / » entraîne tout ce qui se trouve dessous.<br><br>" : "") + "Les visiteurs ne pourront plus lire : " + esc(V.slice(0, 12).map((p) => p.titre).join(", ")) + (V.length > 12 ? " et " + (V.length - 12) + " autres" : "") + ". La version dans l'autre langue est voilée aussi.", "Voiler", true))) return;
        enregistrer(Object.assign(P, textes()), t ? "Tout le site est en préparation" + (choix.length ? " (sauf " + choix.length + " page(s))" : "") : choix.length + " page(s) en préparation"); };
      q("ppRien").onclick = async () => { if (await A.confirmer("Plus rien en préparation", "Toutes les pages du site redeviennent visibles, Tarifs et Boutique compris.", "Tout rendre visible")) enregistrer(Object.assign({ pages: [], exclues: [] }, textes()), "Toutes les pages sont visibles"); };
    } });

  // ---------- Applications ----------
  // ---------- OTM Tracker (refait le 26/12/2026 : « page très pauvre », listes qui débordent, abonnements mélangés) ----------
  // Même app que Referee Tracker aux couleurs OTM : un officiel est OTM d'après ses matchs ou le rôle déclaré dans son profil.
  // Les listes sont calculées par la base (A.serveur) ; ce que le serveur ne sait pas encore dire s'écrit « pas encore mesuré ».
  const estOtm = (a) => ["otm", "les-deux"].includes(A.officielDe(a)) || /otm|deux/i.test(String((a.profil || {}).officiel || ""));
  const nomA = (a) => A.nomDe(a.profil, a.email), age = (a) => (vu(a) ? Math.floor((Date.now() - new Date(vu(a))) / J) : null), pl = (n, un, des = un + "s") => n + " " + (n > 1 ? des : un);
  const tuile = (cl, v, l, s) => '<div class="tile ' + cl + '"><b>' + v + "</b><span>" + l + "</span>" + (s ? "<small>" + s + "</small>" : "") + "</div>";
  const ouvrirA = (a) => A.ouvrirFiche(a.id), DE_TABLE = () => ({ officiel: ["otm", "les-deux"] }), roleO = (o) => (o === "otm" ? badge("OTM seul", "blue") : badge("aussi arbitre", "gray"));
  /** Chiffres d'activité des officiels : actifs sur 7 et 30 jours, dormants (jamais vus ou plus de 30 jours), les plus anciens d'abord. */
  function otmActivite(O) {
    const D = O.filter((a) => age(a) == null || age(a) >= 30).sort((x, y) => (age(y) == null ? 1e9 : age(y)) - (age(x) == null ? 1e9 : age(x)));
    return { n: O.length, a7: O.filter((a) => age(a) != null && age(a) < 7).length, a30: O.filter((a) => age(a) != null && age(a) < 30).length, dormants: D, matchs: O.reduce((t, a) => t + (Number(a.matchs_otm) || 0), 0) };
  }
  /** Abonnements des officiels de table, chaque personne dans une seule case : seul (formule OTM payée), inclus (Referee Tracker payé), essai, lecture (accès réduit), autre. */
  function otmAbos(LA, ids) {
    const R = { seul: [], inclus: [], essai: [], lecture: [], autre: [] }, vus = new Set(), rang = (x) => ["seul", "inclus", "essai", "lecture", "autre"].indexOf(caseDe(x));
    const caseDe = (x) => { const f = String(x.formule || ""); return x.pack === "lecture_seule" ? "lecture" : x.etat === "essai" ? "essai" : !f || /clips/i.test(f) ? "autre" : /otm/i.test(f) ? "seul" : "inclus"; };
    LA.filter((x) => ids.has(x.user_id) || /otm/i.test(String(x.formule || ""))).sort((a, b) => rang(a) - rang(b)).forEach((x) => { if (vus.has(x.user_id)) return; vus.add(x.user_id); R[caseDe(x)].push(x); });
    return R;
  }
  /** Compte les valeurs d'une colonne : [{ l, v }], la plus fréquente d'abord. */
  const compterPar = (L, f) => compte(L.reduce((o, x) => { const k = f(x); if (k) o[k] = (o[k] || 0) + 1; return o; }, {})).map(([l, v]) => ({ l, v }));
  /** Ce qui marche et ce qui coince à la table, à partir de otm.analyse (totaux sans nom). Sous 10 matchs, on ne conclut rien sur les rôles. */
  function otmConstats(X) {
    const s = (X && X.saison) || {}, R = s.roles || [], E = (X && X.ecrans) || [], P = (X && X.profil) || {}, bien = [], mal = [], n = Number(s.matchs) || 0, pc = (a, b) => Math.round((a * 100) / b) + " %", dire = (L, t, d, l) => L.push({ t, d, l });
    if (n >= 10 && R[0]) dire(bien, R[0].l + " : le poste le plus tenu", pc(R[0].v, n) + " des matchs de la saison." + (R.length > 1 ? " Le moins tenu : " + R[R.length - 1].l + ", " + R[R.length - 1].v + "." : ""), "otm");
    if (n >= 10 && (s.categories || [])[0]) dire(bien, "Surtout des matchs " + s.categories[0].l, pc(s.categories[0].v, n) + " des matchs.", "otm");
    if (E[0]) dire(bien, A.libO(E[0].onglet) + " : l'écran le plus ouvert", pl(E[0].visites, "fois", "fois") + " en 30 jours." + (E.length > 2 ? " Le moins ouvert : " + A.libO(E[E.length - 1].onglet) + "." : ""), "usage");
    if (P.n && P.role < P.n) dire(mal, pl(P.n - P.role, "profil sans rôle", "profils sans rôle"), "Sans rôle déclaré, l'app garde les couleurs et les écrans des arbitres.", "otmoff");
    if (P.n && P.niveau < P.n) dire(mal, pl(P.n - P.niveau, "profil sans niveau de table", "profils sans niveau de table"), "Le niveau sert à calculer l'indemnité attendue.", "otmoff");
    if (s.sans_indemnite) dire(mal, pl(s.sans_indemnite, "match sans montant", "matchs sans montant"), "Sur " + n + " cette saison : l'argent attendu est donc sous-estimé.", "qualite");
    const jam = ((X && X.regularite) || []).find((x) => /jamais/i.test(x.l)); if (jam && jam.v) dire(mal, pl(jam.v, "officiel pas venu", "officiels pas venus") + " ce mois-ci", "Sur " + X.n + ".", "otmoff");
    return { bien, mal };
  }
  A.otm = { estOtm, otmActivite, otmAbos, compterPar, otmConstats };   // lu par tests/officiel.test.js et tests/otm.test.js

  A.SECTIONS.otm = "OTM Tracker";
  A.rendus.otm = async function (force) {
    const el = $("sec-otm"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    if (force || A.cache.otmX === undefined) A.cache.otmX = sur(A.admin("otm.analyse"));   // null : le serveur ne connaît pas encore l'action
    const [L, OS, X] = await Promise.all([arbitres(force), sur(A.admin("otm.stats")), A.cache.otmX]);
    if (A.courant() !== "otm") return;
    const O = L.filter(estOtm), S = otmActivite(O), deux = O.filter((a) => A.officielDe(a) === "les-deux" || /deux/i.test(String((a.profil || {}).officiel || ""))).length, aDire = O.filter((a) => !(a.profil || {}).officiel), t = Date.now(), VZ = A.VZ;
    const V = (OS && OS.a_venir) || null, som = (k) => (OS && OS.argent_otm ? Number(OS.argent_otm[k]) || 0 : null), eur = A.eur, OA = (OS && OS.avant) || {}, liste = (Y) => Y.slice(0, 6).map((a) => '<a href="#arbitres/' + esc(a.id) + '">' + esc(nomA(a)) + "</a>").join(", ") + (Y.length > 6 ? "…" : "");
    const neufs = (a, b) => O.filter((x) => x.cree && t - new Date(x.cree) < a * J && t - new Date(x.cree) >= b * J).length, n30 = neufs(30, 0), avant = neufs(60, 30), pct = S.n ? Math.round((S.a30 * 100) / S.n) : null, PM = OS && Array.isArray(OS.par_mois) ? OS.par_mois : null, mois = (m) => String(m).slice(5, 7) + "/" + String(m).slice(2, 4);
    const s = (X && X.saison) || {}, R = X ? s.roles : V && compterPar(V, (m) => String(m.mon_role).replace(/^otm\s*[-:·]?\s*/i, "") || "Rôle non précisé"), C = X ? s.clubs : V && compterPar(V, (m) => m.recevant), quand = X ? "cette saison" : "14 prochains jours", Q = X && otmConstats(X), P = (X && X.profil) || {}, E = (X && X.ecrans) || [], part = (Y) => Math.round((Y[0].v * 100) / Y.reduce((x, y) => x + y.v, 0)) + " %", barres = (Y, n) => (Y && Y.length ? VZ.barresH(Y.slice(0, n || 6)) : "");
    const SEM = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"].map((l, i) => ({ l, v: Number((s.jours || [])[i]) || 0 })).filter((x) => x.v).sort((a, b) => b.v - a.v), M1 = PM && PM[PM.length - 1], M0 = PM && PM[PM.length - 2];
    el.innerHTML = (!O.length ? A.encadre("info", "Aucun officiel de table pour l'instant.", "Ils apparaissent tout seuls dès leur premier match à la table.")
      : aDire.length ? A.encadre("urg", pl(aDire.length, "officiel tient", "officiels tiennent") + " des matchs à la table sans l'avoir dit dans " + (aDire.length > 1 ? "leur" : "son") + " profil.", "Coche le rôle dans la fiche pour qu'" + (aDire.length > 1 ? "ils voient" : "il voie") + " l'app aux couleurs OTM Tracker : " + liste(aDire))
      : A.encadre("ok", "OTM Tracker tourne : " + pl(S.a30, "officiel actif", "officiels actifs") + " ce mois-ci.", "Tous les rôles sont renseignés.")) +
      '<div class="tiles">' + tuile("navy", S.n, "Officiels de table", pl(S.n - deux, "OTM seul", "OTM seuls") + ", " + pl(deux, "aussi arbitre", "aussi arbitres") + ". " + pl(n30, "nouveau", "nouveaux") + " en 30 jours, " + avant + " les 30 d'avant") + tuile(pct != null && pct < 60 ? "gold" : "green", pct == null ? A.mesure(null) : pct + "\u00a0%", "Actifs sur 30 jours", S.a30 + " sur " + S.n + ", dont " + S.a7 + " cette semaine") +
        tuile("", A.mesure(OS && OS.matchs_otm_30j), "Matchs tenus", "30 derniers jours, " + esc(A.evolution(OS && OS.matchs_otm_30j, OA.matchs_otm_30j, "les 30 jours d'avant"))) + tuile("", A.mesure(V && V.length), "Matchs à venir", "14 prochains jours") + tuile(som("retard") > 0 ? "red" : "", som("attendu") == null ? A.mesure(null) : esc(eur(som("attendu"))), "Encore à recevoir", som("retard") == null ? "" : "dont " + esc(eur(som("retard"))) + " en retard, OTM seuls") + "</div>" +
      (Q && (Q.bien.length || Q.mal.length) ? '<div class="vz-g2 rp-2">' + VZ.carte("Ce qui marche", "", A.points(Q.bien, "Moins de 10 matchs cette saison : trop peu pour conclure.")) + VZ.carte("Ce qui coince", "", A.points(Q.mal, "Rien à corriger.")) + "</div>" : "") +
      A.cartes([["Matchs à la table, mois par mois", "12 mois", PM && PM.some((x) => Number(x.matchs)) ? VZ.aire([{ nom: "Matchs", v: PM.map((x) => Number(x.matchs) || 0) }], PM.map((x) => mois(x.mois))) : "", M1 ? "Ce mois-ci, en cours : <b>" + pl(Number(M1.matchs) || 0, "match", "matchs") + "</b>." + (M0 ? " Le mois dernier : " + (Number(M0.matchs) || 0) + "." : "") : ""],
        ["À quel poste", quand, barres(R), R && R.length ? "Le plus tenu : <b>" + esc(R[0].l) + "</b>, " + part(R) + " des matchs." : ""],
        ["Ce qu'ils ouvrent dans l'app", "30 jours, arbitrage compris", barres(E.map((e) => ({ l: A.libO(e.onglet), v: e.visites })), 7), E.length > 2 ? "Le moins ouvert : " + esc(A.libO(E[E.length - 1].onglet)) + "." : ""],
        ["Régularité", "jours d'utilisation sur 30", X && X.n ? VZ.barresH(X.regularite) : "", X && X.n ? "<b>" + Math.round((X.regularite[0].v * 100) / X.n) + " %</b> viennent au moins deux fois par semaine." : ""],
        ["Quels matchs", "catégorie, puis niveau", (s.categories || []).length ? VZ.barresH(s.categories.slice(0, 5).concat((s.niveaux || []).slice(0, 4))) : "", (s.categories || []).length ? "Surtout des matchs <b>" + esc(s.categories[0].l) + "</b>, " + part(s.categories) + "." : ""],
        ["Quels jours", quand, SEM.length ? VZ.barresH(SEM) : "", SEM.length ? "Le <b>" + SEM[0].l + "</b> d'abord, " + part(SEM) + " des matchs." : ""],
        ["Profils remplis", "ce qu'ils ont renseigné", P.n ? VZ.barresH([{ l: "Rôle", v: P.role }, { l: "Niveau de table", v: P.niveau }, { l: "Téléphone", v: P.telephone }, { l: "Zone", v: P.zone }], (v) => v + " sur " + P.n) : "", P.n ? (P.role + P.niveau + P.telephone + P.zone === 4 * P.n ? "Tous les profils sont complets." : "Le rôle et le niveau se règlent dans la fiche de chacun.") : ""],
        ["D'où ils viennent", "par comité", X ? barres(X.comites) : "", X && (X.comites || []).length ? "En tête : <b>" + esc(X.comites[0].l) + "</b>." : ""]]) +
      A.replier({ titre: "Clubs", resume: C && C.length ? "le plus souvent chez " + C[0].l : "pas encore mesuré", cle: "otm-clubs", corps: C && C.length ? VZ.barresH(C.slice(0, 10)) + A.dit("Matchs à la table par club recevant, " + quand + ".") : '<p class="vide">Aucun club à montrer.</p>' }) +
      '<div id="otV"></div>' +
      '<div class="row"><a class="btn sm" href="#config/pub.tarifs">Tarifs et formules</a><a class="btn sm" target="_blank" rel="noopener" href="https://www.referee-tracker.fr/otm/">Page OTM du site</a></div>';
    A.tableau(el.querySelector("#otV"), [{ t: "Match", k: (m) => String(m.date_match) + (m.heure_rdv || ""), r: (m) => "<strong>" + esc([m.recevant, m.visiteur_evenement].filter(Boolean).join(" contre ")) + '</strong><br><span class="mut tiny">' + esc(A.fmtD(m.date_match) + (m.heure_rdv ? " à " + m.heure_rdv : "") + (m.ville ? ", " + m.ville : "")) + "</span>" }, { t: "Officiel", k: (m) => A.nomDe({ prenom: m.prenom, nom_ffbb: m.nom }, ""), r: (m) => esc(A.nomDe({ prenom: m.prenom, nom_ffbb: m.nom }, "")) + '<br><span class="mut tiny">' + esc(m.mon_role) + "</span>" }], V || [],
      { titre: "Matchs à la table à venir", resume: V ? pl(V.length, "match", "matchs") + " dans les 14 jours" : "liste illisible pour l'instant", tri: "Match", texte: (m) => [m.recevant, m.visiteur_evenement, m.ville, m.prenom, m.nom, m.mon_role].join(" "), vide: "Aucun match à la table prévu dans les 14 jours.", clic: (m) => A.ouvrirFiche(m.user_id) });
  };

  // Les officiels de table : qui vient, qui ne vient plus, qui paie (30/12 : réunit « Activité » et « Abonnements », trop pauvres pour une page chacune).
  const colOff = { t: "Officiel", r: (a) => "<strong>" + esc(A.nomDe({ prenom: a.prenom, nom_ffbb: a.nom }, a.email)) + "</strong><br>" + A.etiquettes([roleO(a.officiel), a.comite ? badge(a.comite, "gray") : ""]) }, colMatchs = { t: "Matchs OTM", cl: "num", r: (a) => A.mesure(a.matchs_otm) }, colVu = { t: "Dernière activité", r: (a) => (a.derniere_activite ? esc(A.depuis(a.derniere_activite)) : '<span class="mut">jamais</span>') };
  const TRIS_O = { Officiel: "nom", "Matchs OTM": "matchs_otm", "Dernière activité": "derniere_activite" }, ABO = { seul: ["OTM seul, payant", "green"], inclus: ["Inclus avec Referee Tracker", "blue"], essai: ["En essai", "orange"], lecture: ["Accès réduit", "gray"], autre: ["Autre formule", "gray"] };
  A.SECTIONS.otmoff = "Officiels de table";
  A.rendus.otmoff = async function (force) {
    const el = $("sec-otmoff"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [L, abo] = await Promise.all([arbitres(force), sur(A.lireAbos())]); if (A.courant() !== "otmoff") return;
    const O = L.filter(estOtm), S = otmActivite(O), aDire = O.filter((a) => !(a.profil || {}).officiel).length, D = S.dormants.length, jamais = O.filter((a) => age(a) == null).length; let vals = {};
    const R = otmAbos((abo && abo.liste) || [], new Set(O.map((a) => a.id))), de = (x) => L.find((a) => a.id === x.user_id), nom = (x) => (de(x) ? nomA(de(x)) : x.email || "compte inconnu"), LA = Object.keys(ABO).flatMap((k) => R[k].map((x) => Object.assign({ k }, x))), fin = (x) => (x.etat === "essai" ? x.essai_fin : x.payee_jusqu_au);
    el.innerHTML = (D ? A.encadre("urg", pl(D, "officiel n'est pas venu", "officiels ne sont pas venus") + " depuis 30 jours.", (jamais ? "Dont " + jamais + " jamais. " : "") + (aDire ? pl(aDire, "rôle reste", "rôles restent") + " à déclarer." : ""), '<a class="btn pri" href="#suivi">À relancer</a>') : A.encadre("ok", O.length ? "Tous les officiels sont venus ce mois-ci." : "Aucun officiel de table pour l'instant.", aDire ? pl(aDire, "rôle reste", "rôles restent") + " à déclarer dans leur fiche." : "")) +
      '<div class="tiles">' + tuile("green", S.a7, "Venus cette semaine", "sur " + S.n) + tuile(S.a30 < S.n ? "gold" : "green", S.a30, "Venus ce mois-ci", S.n ? Math.round((S.a30 * 100) / S.n) + "\u00a0%" : "") + tuile("navy", S.matchs, "Matchs à la table", "depuis le début") + tuile("", abo ? R.seul.length : A.mesure(null), "Paient OTM Tracker seul", abo ? pl(R.inclus.length, "l'a", "l'ont") + " avec Referee Tracker" : "à l'ouverture de la vente") + "</div>" + '<div id="otmT"></div><div id="oaD"></div><div id="obA"></div>';
    A.tableau(el.querySelector("#otmT"), [colOff, colMatchs, colVu], [], { titre: "Tous les officiels", ouvert: true, resume: (V, n) => pl(n, "personne", "personnes"), chercher: "Trouver un officiel", tri: "Matchs OTM", sens: -1, parPage: 10, vide: "Aucun officiel de table pour l'instant : ils apparaissent dès leur premier match à la table.", clic: ouvrirA,
      cases: [{ t: "Rôle", valeurs: () => ["otm", "les-deux"], nom: (v) => (v === "otm" ? "OTM seul" : "Aussi arbitre") }, { t: "Comité", valeurs: () => vals.comite || [] }],
      serveur: A.serveur("arbitres", { tris: TRIS_O, cases: ["officiel", "comite"], filtres: DE_TABLE, recu: (j) => { vals = j.valeurs || {}; } }) });
    A.tableau(el.querySelector("#oaD"), [{ t: "Officiel", k: nomA, r: (a) => "<strong>" + esc(nomA(a)) + "</strong>" }, { t: "Dernière activité", k: (a) => vu(a) || "", r: (a) => (vu(a) ? esc(A.depuis(vu(a))) : '<span class="mut">jamais</span>') }], S.dormants, { titre: "Pas venus depuis 30 jours", resume: pl(D, "officiel", "officiels"), texte: (a) => nomA(a) + " " + a.email, vide: "Personne : tout le monde est passé ce mois-ci.", clic: ouvrirA });
    A.tableau(el.querySelector("#obA"), [{ t: "Officiel", k: nom, r: (x) => "<strong>" + esc(nom(x)) + "</strong>" }, { t: "Abonnement", k: (x) => ABO[x.k][0], r: (x) => badge(...ABO[x.k]) }, { t: "Jusqu'au", k: (x) => String(fin(x) || ""), r: (x) => (fin(x) ? esc(A.fmtD(fin(x))) : '<span class="mut">sans date</span>') }], LA,
      { titre: "Abonnements", resume: abo ? Object.keys(ABO).filter((k) => R[k].length).map((k) => R[k].length + " " + ABO[k][0].toLowerCase()).join(", ") || "aucun" : "pas encore mesuré", tri: "Abonnement", texte: (x) => nom(x) + " " + (x.email || ""), vide: abo ? "Aucun abonnement parmi les officiels." : "Les abonnements arriveront à l'ouverture de la vente.", clic: (x) => { if (de(x)) ouvrirA(de(x)); } });
  };

  // ---------- Rapport (refait le 30/12) ----------
  // Un seul calcul, rapport(), pour l'écran, l'impression, Excel et PowerPoint : cinq chiffres, ce qui monte, ce qui baisse, pourquoi quand les
  // données le disent, trois actions, et le fil rouge de la saison. Les jours sont des jours entiers (heure de Paris) ; « Jour » = hier.
  let jours = 7;
  const PERIODES = { 1: ["Jour", "du jour", "à la veille"], 7: ["Semaine", "de la semaine", "aux 7 jours d'avant"], 30: ["Mois", "du mois", "aux 30 jours d'avant"] };
  const CINQ = ["Nouveaux comptes", "Venus dans l'app", "Matchs importés", "Commandes", "Chiffre d'affaires"];
  const jourMoins = (auj, k) => new Date(Date.parse(auj + "T12:00:00Z") - k * J).toISOString().slice(0, 10);
  /** [période, période d'avant], bornes comprises. */
  const bornes = (n, auj) => (n === 1 ? [[jourMoins(auj, 1), jourMoins(auj, 1)], [jourMoins(auj, 2), jourMoins(auj, 2)]] : [[jourMoins(auj, n - 1), auj], [jourMoins(auj, 2 * n - 1), jourMoins(auj, n)]]);
  const debutSaison = (auj) => (Number(auj.slice(5, 7)) >= 8 ? auj.slice(0, 4) : Number(auj.slice(0, 4)) - 1) + "-08-01";

  async function chiffres(n, force) {
    const auj = A.docs.jourParis(new Date()), B2 = bornes(n, auj), jr = (d) => (d ? A.docs.jourParis(d) : ""), dans = (d, p) => !!d && d >= p[0] && d <= p[1], P = (f) => B2.map(f);
    const ans = [...new Set([B2[1][0], auj].map((x) => x.slice(0, 4)))];
    const [L, T, B, Pa, S, EC] = await Promise.all([arbitres(force), sur(tickets(force)), sur(bq.charger(force)), sur(A.admin("paiements.global")), !force && A.cache.appstats ? A.cache.appstats : sur(A.rpcAdmin("rt_stats_app")), sur(Promise.all(ans.map((y) => A.finance.ecritures(Number(y), force))))]);
    if (S) A.cache.appstats = S;
    const C = (B && B.commandes) || [], SAV = (B && B.sav) || [], payee = (c) => c.statut !== "remboursee", K = (S && S.kpi) || {}, JA = (S && S.jours) || null, som = (k) => (JA ? P((p) => JA.filter((x) => dans(x.jour, p)).reduce((s, x) => s + (Number(x[k]) || 0), 0)) : null);
    // Le chiffre d'affaires vient des mêmes écritures que la comptabilité et les chiffres clés : boutique et abonnements, remboursements déduits.
    const act = som("actifs"), mt = som("matchs"), V = EC && EC.flatMap((e, i) => e.E.filter((x) => (x.compte === 706 || x.compte === 707) && String(x.le).startsWith(ans[i]))), euros = (f) => V && P((p) => V.filter((x) => dans(x.le, p)).reduce((t, x) => t + f(x), 0));
    const net = euros((x) => x.v / 100), brut = euros((x) => Math.max(0, x.v) / 100), ventes = euros((x) => (x.v > 0 ? 1 : 0));
    if (mt && n === 7 && K.matchs_importes_7j != null) mt[0] = K.matchs_importes_7j;   // le même chiffre que la vue d'ensemble de l'app
    const R = [
      ["Application", "Nouveaux comptes", P((p) => L.filter((x) => dans(jr(x.cree), p)).length), { page: "inscriptions" }],
      ["Application", "Venus dans l'app", !S ? null : n === 1 ? act : [n === 7 ? K.actifs_7j : K.actifs_30j, null], { d: "arbitres différents", page: "apps" }],
      n > 1 ? ["Application", "Arbitres actifs par jour", act && act.map((x) => Math.round((x * 10) / n) / 10), { page: "apps" }] : null,
      ["Application", "Temps passé dans l'app", som("minutes"), { u: "min", page: "usage" }],
      ["Application", "Matchs importés", mt, { page: "agenda" }],
      ["Boutique", "Commandes", B ? P((p) => C.filter((c) => payee(c) && dans(jr(c.cree_le), p)).length) : null, { page: "boutique" }],
      ["Marque", "Chiffre d'affaires", net, { d: "boutique et abonnements, remboursements déduits", u: "€", page: "ca" }],
      ["Boutique", "Demandes au service client", B ? P((p) => SAV.filter((x) => dans(jr(x.cree_le), p)).length) : null, { bas: true, page: "bqsav" }],
      ["Boutique", "Demandes encore ouvertes", B ? [SAV.filter((x) => x.statut !== "resolu").length, null] : null, { page: "bqsav" }],
      ["Échanges", "Tickets reçus", T ? P((p) => T.filter((x) => dans(jr(x.created_at), p)).length) : null, { bas: true, page: "tickets" }],
      ["Échanges", "Tickets encore ouverts", T ? [T.filter((x) => x.statut !== "Fermé").length, null] : null, { page: "tickets" }],
      ["Paiements des arbitres", "Indemnités en retard (total)", Pa ? [(Pa.total || {}).retard || 0, null] : null, { u: "€", page: "paiements" }],
    ].filter(Boolean).map(([g, l, v, o]) => Object.assign({ g, l, v }, o));   // bas : une hausse est une mauvaise nouvelle
    const O = regle("admin.objectifs"), sai = debutSaison(auj), an = auj.slice(0, 4);
    const F = filRouge([["Comptes créés", S && K.comptes, O.comptes, false], ["Arbitres actifs par semaine", S && K.actifs_7j, O.actifs, false], ["Matchs dans l'app", S && K.matchs_saison, O.matchs, true], ["Commandes de la boutique", B ? C.filter((c) => payee(c) && jr(c.cree_le) >= sai).length : null, O.commandes, true],
      ["Chiffre d'affaires de " + an, V ? V.reduce((t, x) => t + (x.le.startsWith(an) ? x.v / 100 : 0), 0) : null, regle("admin.compta").objectif, true, "€", (Date.parse(auj) - Date.parse(an + "-01-01")) / (365 * J), "de l'année"]], (Date.parse(auj) - Date.parse(sai)) / (365 * J));
    return { R, F, causes: { ventes, brut, net, passages: act, minutes: som("minutes") }, bornes: B2 };
  }
  const nombre = (v, u) => (v == null ? "—" : u === "€" ? (Math.round(v * 100) / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }) : u === "min" ? Math.floor(Math.round(v) / 60) + " h " + String(Math.round(v) % 60).padStart(2, "0") : Number(v).toLocaleString("fr-FR"));
  /** Avancée vers chaque objectif fixé. cumul : le chiffre s'additionne toute la saison, on peut donc dire s'il avance assez vite. */
  function filRouge(L, part) {
    return L.filter((x) => Number(x[2]) > 0).map(([l, v, but, cumul, u, p, de]) => { const t = p == null ? part : p, pc = v == null ? null : Math.round((v * 100) / but), temps = Math.round(t * 100);
      return { l, v, but, u, pc, dit: pc == null ? "pas encore mesuré" : pc >= 100 ? "objectif atteint" : cumul ? (pc >= temps ? "dans les temps" : "en retard") + " : " + temps + " % " + (de || "de la saison") + " est passé" : "reste " + nombre(but - v, u), bien: pc != null && (pc >= 100 || !cumul || pc >= temps) }; });
  }
  /** Pourquoi : l'effet qui pèse le plus dans l'écart. null quand les données ne le disent pas. */
  function pourquoi(l, c) {
    const deux = (a) => a && a[0] != null && a[1] != null;
    if (l === "Chiffre d'affaires" && deux(c.ventes) && deux(c.brut) && deux(c.net) && c.ventes[0] && c.ventes[1]) {
      const [n1, n0] = c.ventes, p1 = c.brut[0] / n1, p0 = c.brut[1] / n0, sens = Math.sign(c.net[0] - c.net[1]);
      return [[(n1 - n0) * p0, "surtout " + pl(Math.abs(n1 - n0), "vente") + " de " + (n1 > n0 ? "plus" : "moins")], [(p1 - p0) * n1, "surtout le montant moyen, de " + nombre(p0, "€") + " à " + nombre(p1, "€")], [(c.net[0] - c.brut[0]) - (c.net[1] - c.brut[1]), sens < 0 ? "surtout les remboursements" : "surtout moins de remboursements"]].filter((x) => x[0] * sens > 0).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).map((x) => x[1])[0] || null;
    }
    if (l === "Temps passé dans l'app" && deux(c.passages) && deux(c.minutes) && c.passages[0] && c.passages[1]) {
      const [a1, a0] = c.passages, m1 = c.minutes[0] / a1, m0 = c.minutes[1] / a0, sens = Math.sign(c.minutes[0] - c.minutes[1]);
      return [[(a1 - a0) * m0, "surtout parce qu'ils sont venus " + (a1 > a0 ? "plus" : "moins") + " souvent"], [(m1 - m0) * a1, "surtout la durée de chaque visite, de " + Math.round(m0) + " à " + Math.round(m1) + " minutes par jour"]].filter((x) => x[0] * sens > 0).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).map((x) => x[1])[0] || null;
    }
    return null;
  }
  function rapport(R, causes, points, F) {
    const bouge = R.filter((x) => x.v && x.v[0] != null && x.v[1] != null && x.v[0] !== x.v[1]).map((x) => { const [a, b] = x.v, petit = x.u ? false : Math.max(a, b) < 5;
      return { l: x.l, page: x.page, bas: x.bas, hausse: a > b, pct: b > 0 ? Math.round(((a - b) * 100) / b) : null, petit, bon: a > b === !x.bas, t: x.l + " : " + nombre(a, x.u) + ", contre " + nombre(b, x.u), pourquoi: pourquoi(x.l, causes) || (petit ? "petit nombre, à ne pas prendre pour une tendance" : null) }; });
    const tri = (L) => L.sort((a, b) => a.petit - b.petit || Math.abs(b.pct == null ? 100 : b.pct) - Math.abs(a.pct == null ? 100 : a.pct)).slice(0, 4);
    return { cinq: CINQ.map((l) => R.find((x) => x.l === l)).filter(Boolean), monte: tri(bouge.filter((x) => x.hausse)), baisse: tri(bouge.filter((x) => !x.hausse)), actions: (points || []).slice().sort((a, b) => a.s - b.s).slice(0, 3).map((p) => ({ t: p.t, d: p.d || "", page: String(p.l || "").replace(/^#/, "") })), fil: F, tout: R };
  }
  A.rapport = { rapport, pourquoi, filRouge, bornes, debutSaison };   // lu par tests/rapport.test.js
  const ecartTxt = (x) => { if (!x.v || x.v[0] == null || x.v[1] == null) return ""; const d = x.v[0] - x.v[1]; return d === 0 ? "=" : (d > 0 ? "+" : "−") + nombre(Math.round(Math.abs(d) * 100) / 100, x.u); };
  const ecart = (x) => { const t = ecartTxt(x); if (!t) return ""; if (t === "=") return '<span class="mut">=</span>'; const hausse = x.v[0] > x.v[1]; return badge((hausse ? "↑ " : "↓ ") + t.slice(1), hausse === !x.bas ? "green" : "orange"); };
  A.rendus.rapports = async function (force) {
    const el = $("sec-rapports"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [D, af] = await Promise.all([chiffres(jours, force), A.aFaire ? sur(A.aFaire.lire(false)) : null]); if (A.courant() !== "rapports") return;
    const X = rapport(D.R, D.causes, af && af.points, D.F), per = PERIODES[jours], f = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }).replace(/^1 /, "1er ");
    const [deb, fin] = D.bornes[0], quand = jours === 1 ? "Hier, " + f(deb) : "Du " + f(deb) + " au " + f(fin), G = [...new Set(X.tout.map((x) => x.g))], val = (x, k) => (x.v ? nombre(x.v[k], x.u) : "—"), sg = (x) => (x.pct == null ? "nouveau" : (x.pct > 0 ? "+" : "") + x.pct + "\u00a0%");
    const liste = (L, vide) => (L.length ? '<ul class="rc-pts">' + L.map((x) => '<li><a href="#' + esc(x.page) + '"><b>' + esc(x.t) + " " + badge(sg(x), x.bon ? "green" : "orange") + "</b>" + (x.pourquoi ? "<small>" + esc(x.pourquoi.charAt(0).toUpperCase() + x.pourquoi.slice(1)) + ".</small>" : "") + "</a></li>").join("") + "</ul>" : '<p class="mut">' + vide + "</p>");
    const COUL = ["navy", "blue", "violet", "green", "gold"];
    el.innerHTML = '<div class="toolbar rp-t"><div class="seg" role="group" aria-label="Période">' + [1, 7, 30].map((n) => '<button class="btn sm' + (n === jours ? " pri" : "") + '" data-j="' + n + '">' + PERIODES[n][0] + "</button>").join("") + '</div><span class="sp"></span><button class="btn sm" id="rpXlsx">Excel</button><button class="btn sm" id="rpPptx">PowerPoint</button><button class="btn sm" id="rpImp">Imprimer</button><button class="btn sm" id="rpIa">Commenter avec l\'IA</button></div>' +
      '<p class="mut tiny">' + quand + ", comparé " + per[2] + ".</p>" +
      A.VZ.hero(X.cinq.map((x, i) => { const p = x.v && x.v[1] > 0 ? Math.round(((x.v[0] - x.v[1]) / x.v[1]) * 100) : null; return { v: val(x, 0), l: x.l, s: x.v && x.v[1] != null ? "avant : " + val(x, 1) : x.d || "", c: COUL[i], tr: !p ? "" : (p > 0 ? "+" : "") + p + "\u00a0%" }; })) +
      A.VZ.carte("Le fil rouge de la saison", "", X.fil.length ? '<div class="rp-fil">' + X.fil.map((o) => '<div class="rp-l"><span class="rp-n">' + esc(o.l) + "<small>" + esc(o.dit) + "</small></span><b>" + esc(nombre(o.v, o.u)) + " <small>sur " + esc(nombre(o.but, o.u)) + '</small></b><progress max="100" value="' + Math.min(100, o.pc || 0) + '" class="' + (o.bien ? "ok" : "urg") + '" aria-label="' + esc(o.l) + '"></progress></div>').join("") + "</div>" + A.dit("D'ici le 31 juillet, sauf le chiffre d'affaires qui compte par année.", "", '<a class="btn sm" href="#config/admin.objectifs">Changer mes objectifs</a>')
        : A.dit("Aucun objectif n'est encore fixé. Choisis-en un ou deux : le rapport te dira chaque semaine si tu es dans les temps.", "", '<a class="btn pri sm" href="#config/admin.objectifs">Fixer mes objectifs</a>')) +
      '<div class="vz-g2 rp-2">' + A.VZ.carte("Ce qui monte", "", liste(X.monte, "Rien ne monte sur cette période.")) + A.VZ.carte("Ce qui baisse", "", liste(X.baisse, "Rien ne baisse sur cette période.")) + "</div>" +
      A.VZ.carte("Les 3 choses à faire", "les plus urgentes, partout dans la console", X.actions.length ? '<ol class="rc-pts">' + X.actions.map((a) => '<li><a href="#' + esc(a.page) + '"><b>' + esc(a.t) + "</b>" + (a.d ? "<small>" + esc(a.d) + "</small>" : "") + "</a></li>").join("") + "</ol>" : '<p class="mut">' + (af ? "Rien d'urgent." : "La liste à faire n'a pas pu être lue. Réessaie avec Actualiser.") + "</p>") +
      A.replier({ titre: "Tous les chiffres", resume: pl(X.tout.length, "indicateur"), cle: "rp-tout", corps: '<div class="tbl"><table class="bd-f reste"><thead><tr><th>Indicateur</th><th class="right">Période</th><th class="right">Avant</th><th class="right">Écart</th></tr></thead>' + G.map((g) => '<tbody><tr class="bd-g"><th colspan="4" scope="rowgroup">' + esc(g) + "</th></tr>" + X.tout.filter((x) => x.g === g).map((x) => '<tr><td><a href="#' + x.page + '">' + esc(x.l) + "</a>" + (x.d ? ' <small class="mut">' + esc(x.d) + "</small>" : "") + '</td><td class="num right"><b>' + (x.v ? esc(val(x, 0)) : '<span class="mut">pas encore mesuré</span>') + '</b></td><td class="num right mut">' + (x.v && x.v[1] != null ? esc(val(x, 1)) : "—") + '</td><td class="right">' + (ecart(x) || "—") + "</td></tr>").join("") + "</tbody>").join("") + "</table></div>" });
    const nom = "rapport-" + per[0].toLowerCase() + "-" + A.jourIso(Date.now()), dec = (L) => L.map((x) => [x.t, sg(x), x.pourquoi || ""]), fil = X.fil.map((o) => [o.l, nombre(o.v, o.u), nombre(o.but, o.u), o.pc == null ? "" : o.pc + " %", o.dit]), T = ["Indicateur", "Période", "Avant", "Écart"];
    el.querySelectorAll("[data-j]").forEach((b) => (b.onclick = () => { jours = Number(b.dataset.j); A.rendus.rapports(false).catch(A.erreur); }));
    $("rpXlsx").onclick = () => { window.rtXlsx(nom, [{ nom: "Essentiel", lignes: [["Rapport " + per[1], quand + ", comparé " + per[2]], [], T].concat(X.cinq.map((x) => [x.l, val(x, 0), x.v && x.v[1] != null ? val(x, 1) : "", ecartTxt(x)]), [[], ["Ce qui monte", "Écart", "Pourquoi"]], dec(X.monte), [[], ["Ce qui baisse", "Écart", "Pourquoi"]], dec(X.baisse), [[], ["À faire", "Détail"]], X.actions.map((a) => [a.t, a.d])) }, { nom: "Fil rouge", lignes: [["Objectif", "Aujourd'hui", "À atteindre", "Avancée", "Où on en est"]].concat(fil.length ? fil : [["Aucun objectif fixé"]]) },
      { nom: "Tous les chiffres", lignes: [["Domaine", "Indicateur", "Période", "Avant", "Écart"]].concat(X.tout.map((x) => [x.g, x.l, x.v && x.v[0] != null ? x.v[0] : "", x.v && x.v[1] != null ? x.v[1] : "", x.v && x.v[0] != null && x.v[1] != null ? Math.round((x.v[0] - x.v[1]) * 100) / 100 : ""])) }]); A.toast("Rapport Excel téléchargé", "ok"); };
    $("rpPptx").onclick = () => { const sous = quand + ", comparé " + per[2]; window.rtPptx(nom, [{ titre: "Rapport " + per[1], sous: quand + " · Referee Tracker, OTM Tracker, REF CLIPS" }, { titre: "Les 5 chiffres", sous, entetes: T, lignes: X.cinq.map((x) => [x.l, val(x, 0), x.v && x.v[1] != null ? val(x, 1) : "", ecartTxt(x)]) }]
      .concat(fil.length ? [{ titre: "Le fil rouge de la saison", sous: "", entetes: ["Objectif", "Aujourd'hui", "À atteindre", "Avancée", "Où on en est"], lignes: fil }] : [], X.monte.length ? [{ titre: "Ce qui monte", sous, entetes: ["Quoi", "Écart", "Pourquoi"], lignes: dec(X.monte) }] : [], X.baisse.length ? [{ titre: "Ce qui baisse", sous, entetes: ["Quoi", "Écart", "Pourquoi"], lignes: dec(X.baisse) }] : [], X.actions.length ? [{ titre: "Les 3 choses à faire", sous: "", entetes: ["Quoi", "Détail"], lignes: X.actions.map((a) => [a.t, a.d]) }] : [])); A.toast("Rapport PowerPoint téléchargé", "ok"); };
    $("rpImp").onclick = () => window.print();
    // Des chiffres seulement : les actions peuvent porter un nom, elles ne partent pas à l'IA.
    $("rpIa").onclick = () => A.ia.demander("Voici le rapport " + per[1] + " (période, comparée " + per[2] + ") : " + X.tout.map((x) => x.l + " " + (x.v ? nombre(x.v[0], x.u) + (x.v[1] != null ? " / " + nombre(x.v[1], x.u) : "") : "illisible")).join(" ; ") + (X.fil.length ? ". Objectifs : " + X.fil.map((o) => o.l + " " + o.pc + " %").join(" ; ") : "") + ". Donne-moi 3 points au plus : ce qui compte, la cause probable en disant que c'est une supposition, et quoi faire en premier.");
  };

  // ---------- Alerte sur le coût de l'IA (même seuil que les alertes par mail, Paramètres › Alertes pour toi) ----------
  A.aFaire.ajouter({ id: "couts", nom: "Coûts", lire: async (force) => {
    const R = regle("admin.alertes"); if (R.n_ia === "non") return [];
    const S = await services(force), v = Number(S.ia_cout_mois) || 0, d = new Date(), j = d.getDate(), nj = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), prevu = j >= 5 ? (v / j) * nj : v;
    if (v >= R.ia_usd) return [{ cle: "ia|" + d.getMonth() + "|" + R.ia_usd, s: 2, t: "IA : " + usd(v) + " dépensés ce mois-ci", d: "au-dessus de ton seuil de " + usd(R.ia_usd), l: "#services" }];
    if (prevu >= R.ia_usd) return [{ cle: "ia-prevu|" + d.getMonth() + "|" + R.ia_usd, s: 3, t: "IA : environ " + usd(prevu) + " prévus ce mois-ci", d: usd(v) + " à ce jour, seuil " + usd(R.ia_usd), l: "#services" }];
    return [];
  } });
});
