/* Applications et rapports (b214) : les trois applications sur une page, les rapports de la semaine et du mois, et l'alerte sur le coût de l'IA.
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
    const SITE = "https://www.referee-tracker.fr", lien = (h, t) => '<a class="btn sm" target="_blank" rel="noopener" href="' + SITE + h + '">' + esc(t) + "</a>";
    // b252 — 4 chiffres Google en tête (relevé déjà lu par la page Référencement ; sinon on le demande une fois)
    if (!A.cache.seo) { try { A.cache.seo = { g: await A.admin("seo.google", {}), f: null }; } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; A.cache.seo = { g: { erreurAppel: e.message }, f: null }; } }
    const G = (A.cache.seo.g || {}).donnees || null, T = (G && G.total) || {}, P = (G && G.total_prec) || {}, ev = (a, b) => (b ? (a >= b ? "↑ " : "↓ ") + Math.abs(Math.round(((a - b) * 100) / b)) + " %" : "");
    if (A.courant() !== "site") return;
    // b259 (retour de Clément : « comme un mode admin du site ») — la liste des pages du site avec leur état, façon « Boutique en ligne › Pages » de Shopify.
    const chemin = (u) => String(u || "").replace(/^https?:\/\/[^/]+/i, "") || "/", prep = si.preparation || { pages: DEPART, exclues: [] };
    const voilee = (u) => !JAMAIS.includes(u) && ((prep.pages || []).includes("*") ? !(prep.exclues || []).some((p) => (p.endsWith("/") ? u.startsWith(p) : u === p)) : (prep.pages || []).some((p) => (p.endsWith("/") ? u.startsWith(p) : u === p)));
    const PL = PAGES.map((p) => ({ u: chemin(p.url), t: String(p.titre || p.url).split(/ — | : | \| /)[0], d: String(p.description || ""), pb: Array.isArray(p.problemes) ? p.problemes.length : 0 })).filter((p) => !/404/.test(p.u));
    const ligneP = (p) => "<tr><td><b>" + esc(p.t) + '</b><br><span class="mut tiny">' + esc(p.u) + "</span></td><td>" + (voilee(p.u) ? badge("voilée", "orange") : JAMAIS.includes(p.u) ? badge("toujours visible", "gray") : badge("visible", "green")) + "</td><td>" + (p.d ? (p.d.length < 70 || p.d.length > 160 ? badge("description " + p.d.length + " car.", "orange") : badge("ok", "green")) : badge("sans description", "red")) + (p.pb ? " " + badge(p.pb + " point(s)", "orange") : "") + '</td><td class="right"><a class="btn sm pri" href="#sitetxt" data-ed="' + esc(p.u) + '">Modifier le texte</a><a class="btn sm" target="_blank" rel="noopener" href="' + esc(SITE + p.u) + '">Ouvrir</a></td></tr>';
    const FR = PL.filter((p) => !p.u.startsWith("/en/")), EN = PL.filter((p) => p.u.startsWith("/en/"));
    A.cache.sitePL = PL.map((p) => ({ u: p.u, t: p.t }));   // b282 : la page « Modifier une page » propose les mêmes pages
    const cartePages = PL.length ? '<div class="card sans"><div class="card-head"><h3>Pages du site</h3><span class="sub">' + PL.length + " page(s) · " + PL.filter((p) => voilee(p.u)).length + ' voilée(s)</span><span class="sp"></span><a class="btn sm" href="#config/site_preparation">Voiler ou dévoiler</a><a class="btn sm" href="#seo">Référencement</a></div>' +
        '<table class="dense"><thead><tr><th>Page</th><th>État</th><th>Référencement</th><th></th></tr></thead><tbody>' + FR.map(ligneP).join("") + "</tbody></table>" +
        (EN.length ? '<details><summary class="tiny">Pages en anglais (' + EN.length + ')</summary><table class="dense"><tbody>' + EN.map(ligneP).join("") + "</tbody></table></details>" : "") + "</div>"
      : '<div class="card"><p class="mut tiny">La liste des pages n\'est pas lisible pour l\'instant (fiche du site injoignable).</p></div>';
    el.innerHTML = (G ? '<div class="tiles"><div class="tile navy"><b>' + (T.clics || 0).toLocaleString("fr-FR") + '</b><span>Clics Google (28 j)</span><small>' + ev(T.clics || 0, P.clics) + '</small></div><div class="tile"><b>' + (T.impressions || 0).toLocaleString("fr-FR") + '</b><span>Affichages</span><small>' + ev(T.impressions || 0, P.impressions) + '</small></div>' +
        '<div class="tile ' + ((T.position || 99) <= 10 ? "green" : "gold") + '"><b>' + (T.position ? T.position.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : "—") + '</b><span>Position moyenne</span><small>objectif : moins de 10</small></div><div class="tile"><b>' + (G.pages || []).length + '</b><span>Pages vues dans Google</span><small><a href="#seo">Détail ›</a></small></div></div>'
      : '<p class="mut tiny">Chiffres Google : <a href="#seo">Référencement</a>' + ((A.cache.seo.g || {}).configure === false ? " (pas encore relié à Google)" : "") + "</p>") +
      cartePages +
      '<div class="grid-2">' +
      '<div class="card"><div class="card-head"><h3>Boutique du site</h3>' + (ouverte ? badge("ouverte : la vente est possible", "green") : badge("en préparation : page floutée", "orange")) + "</div>" +
        '<p class="tiny">' + (ouverte ? "Les visiteurs voient les articles et peuvent acheter." : "Les visiteurs voient la collection floutée avec « La boutique arrive bientôt » ; rien ne s'achète.") + "</p>" +
        (enDur ? '<p class="mut tiny">Pour l\'instant, la page boutique en ligne est la page d\'attente fixe : ce bouton agira dès que la vraie boutique sera installée sur le site.</p>' : "") +
        '<div class="row"><button type="button" class="btn sm ' + (ouverte ? "" : "pri") + '" id="siBq">' + (ouverte ? "Remettre en préparation (flou)" : "Ouvrir la vente") + '</button><a class="btn sm" href="#catalogue">Fiches articles</a><a class="btn sm" href="#boutique">Réglages de la boutique</a>' + lien("/boutique/", "Voir la page") + "</div></div>" +
      '<div class="card"><div class="card-head"><h3>Bandeau du site</h3>' + (bandeau ? badge("affiché", "green") : badge("aucun", "gray")) + "</div>" +
        (bandeau ? '<p class="tiny"><b>' + esc(si.texte) + "</b>" + (si.lien ? ' <span class="mut">→ ' + esc(si.lien) + "</span>" : "") + "</p>" : '<p class="mut tiny">Une phrase en haut de toutes les pages du site : nouveauté, maintenance, boutique fermée pour les fêtes…</p>') +
        '<div class="row"><a class="btn sm pri" href="#config/pub.site">' + (bandeau ? "Modifier" : "Écrire un bandeau") + "</a></div></div>" +
      '<div class="card"><div class="card-head"><h3>Pages en préparation</h3>' + (A.prep.nombre(si) ? badge(A.prep.nombre(si), "orange") : badge("aucune", "gray")) + "</div>" +
        '<p class="mut tiny">Flouter une page du site (ou tout le site) avec un message, comme Tarifs et Boutique avant leur ouverture.</p><div class="row"><a class="btn sm pri" href="#config/site_preparation">Choisir les pages</a></div></div>' +
      '<div class="card"><div class="card-head"><h3>Pages du site</h3><span class="sub">s\'ouvrent dans un nouvel onglet</span></div><div class="row">' +
        lien("/", "Accueil") + lien("/application/", "Referee Tracker") + lien("/otm/", "OTM Tracker") + lien("/boutique/", "Boutique") + '<a class="btn sm" target="_blank" rel="noopener" href="https://clips.referee-tracker.fr/">REF CLIPS</a>' + lien("/en/", "Version anglaise") +
        '</div><div class="row"><a class="btn sm" href="#seo">Référencement (Google)</a></div></div>' +
      "</div>";
    if (!ouverte && A.pret) A.pret.garder($("siBq"), "boutique");   // b283 : pas d'ouverture tant que « Prêt à vendre » dit non pour la boutique
    $("siBq").onclick = async () => {
      if (!confirm(ouverte ? "Remettre la boutique en préparation ? Les visiteurs verront la page floutée et ne pourront plus acheter." : "Ouvrir la vente sur le site ? Les visiteurs pourront acheter tout de suite.")) return;
      try { await A.admin("boutique.config.set", { actif: !ouverte }); A.cache.config = null; A.toast(ouverte ? "Boutique remise en préparation" : "Vente ouverte"); A.rendus.site(true); }
      catch (e) { A.toast(e.message, true); }
    };
    el.querySelectorAll("[data-ed]").forEach((a) => (a.onclick = () => { A.cache.sitePageEd = a.dataset.ed; }));   // b282 : ouvre la page choisie dans « Modifier une page »
  };
  // ---------- Pages en préparation (D30, b231) : pub.site.preparation, lu par le Worker du site ----------
  // { pages: [préfixes FR et EN] | ["*"], exclues: [préfixes], titre, message, bouton_texte, bouton_lien, titre_en?, message_en?, bouton_texte_en? }
  // Un chemin qui finit par « / » couvre tout le dossier. Textes EN facultatifs : le site reprend le FR s'ils manquent.
  // Liste des pages : la fiche /seo-etat.json du site (déjà lue par l'admin), jamais une liste à tenir à jour à la main.
  const SITE_V = "https://www.referee-tracker.fr", LIEN_OK = /^(\/(?![\/\\])|https:\/\/(www\.)?referee-tracker\.fr\/)/;
  // Jamais floutables (refusées aussi par la fonction admin et par le site) : même liste partout.
  const JAMAIS = ["/mon-compte.html", "/en/my-account.html", "/supprimer-mon-compte.html", "/en/delete-account.html", "/aide.html", "/cgv.html", "/en/terms-of-sale.html", "/resiliation.html", "/en/cancel-subscription.html"];
  const DEPART = ["/tarifs.html", "/boutique/", "/en/pricing.html", "/en/shop/"];   // ce qui est flouté aujourd'hui, si rien n'est encore enregistré
  const RUBRIQUES = [["/en/", "Version anglaise"], ["/guides/", "Guides"], ["/clips/", "REF CLIPS"], ["/otm/", "OTM Tracker"], ["/boutique/", "Boutique"], ["", "Pages principales"]];
  const pagesDe = (si) => { const p = si && si.preparation; return p ? p.pages || [] : DEPART; };
  A.prep = { nombre: (si) => { const L = pagesDe(si); return L.includes("*") ? "tout le site" : L.length ? L.length + " page(s)" : ""; }, JAMAIS, DEPART };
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
      q("ppOk").onclick = () => { const choix = [...box.querySelectorAll("[data-pp]:checked")].map((x) => x.dataset.pp), t = q("ppTout").checked;
        if (!t && !choix.length) return A.toast("Coche au moins une page, ou « Tout le site »", "err");
        enregistrer(Object.assign({ pages: t ? ["*"] : choix, exclues: t ? choix : [] }, textes()), t ? "Tout le site est en préparation" + (choix.length ? " (sauf " + choix.length + " page(s))" : "") : choix.length + " page(s) en préparation"); };
      q("ppRien").onclick = async () => { if (await A.confirmer("Plus rien en préparation", "Toutes les pages du site redeviennent visibles, Tarifs et Boutique compris.", "Tout rendre visible")) enregistrer(Object.assign({ pages: [], exclues: [] }, textes()), "Toutes les pages sont visibles"); };
    } });

  // b237 — pilotage OTM : rôle DÉCLARÉ dans le profil (profils.officiel, niveau OTM) à côté du rôle déduit des matchs ;
  // officiels qui tiennent des matchs OTM sans rôle déclaré : à compléter dans leur fiche (Profil).
  function otmPilotage(S, L) {
    if (!S) return '<p class="mut tiny">Pilotage OTM détaillé : la fonction « admin » doit être mise à jour (action otm.stats).</p>';
    const o = S.officiels || {}, aCompleter = L.filter((a) => (Number(a.matchs_otm) || 0) > 0 && !(a.profil || {}).officiel);
    return '<div class="an-stock">' + ligne("déclarés OTM (profil)", (o.otm || 0) + (o["les-deux"] || 0)) + ligne("arbitres seuls (profil)", o.arbitre || 0) + ligne("sans rôle déclaré", o.sans_role || 0) + ligne("matchs OTM 30 j", S.matchs_otm_30j) + "</div>" +
      (Object.keys(S.niveaux_otm || {}).length ? '<p class="tiny">Niveaux OTM : ' + Object.entries(S.niveaux_otm).map(([k, n]) => esc(k) + " (" + n + ")").join(" · ") + "</p>" : "") +
      (aCompleter.length ? '<p class="tiny">' + badge(aCompleter.length + " officiel(s) avec des matchs OTM sans rôle déclaré", "orange") + " " + aCompleter.slice(0, 6).map((a) => '<a href="#arbitres/' + esc(a.id) + '">' + esc((a.profil || {}).prenom || a.email) + "</a>").join(", ") + "</p>" : "");
  }
  // ---------- Applications ----------
  A.rendus.apps = async function (force) {
    const el = $("sec-apps"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    // Version publiée de REF CLIPS : le fichier lu par l'app pour proposer la mise à jour (site clips).
    const [L, M, abo, rc, OS] = await Promise.all([arbitres(force), sur(A.admin("moteurs.liste")), sur(A.lireAbos()), sur(A.rpcAdmin("refclips_stats_admin", { p_depuis: A.jourIso(Date.now() - 30 * J) })), sur(A.admin("otm.stats"))]);   // b237 : pilotage OTM
    if (A.courant() !== "apps") return;
    const O = officiels(L);
    const t = Date.now(), actifs7 = L.filter((a) => vu(a) && t - new Date(vu(a)) < 7 * J).length, vMot = {};
    ((M && M.data) || []).forEach((m) => { const v = (m.etat || {}).version || "inconnue"; vMot[v] = (vMot[v] || 0) + 1; });
    const LA = (abo && abo.liste) || [], payants = LA.filter((a) => a.formule && a.etat !== "essai").length, essais = LA.filter((a) => a.etat === "essai").length;
    const clips = LA.filter((a) => a.formule === "clips" || a.option_clips).length, T = (rc && rc.totaux) || {}, vRc = compte((rc && (rc.environnements || {}).version) || {});
    const carte = (nom, coul, etat, chiffres, details, liens) => '<div class="card ap-c"><div class="card-head"><h3><span class="ap-pt" style="background:' + coul + '"></span>' + esc(nom) + "</h3>" + etat + '</div><div class="an-stock">' + chiffres + "</div>" + details + '<div class="row">' + liens + "</div></div>";
    const vers = (V) => (V.length ? '<p class="mut tiny">Versions en service : ' + V.map(([v, n]) => esc(v) + " (" + n + ")").join(" · ") + "</p>" : "");
    // b267 (retour de Clément : « la vue d'ensemble, c'est le menu le plus important ») — tout le logiciel en huit chiffres cliquables.
    const C = A.compteurs || {}, nM = ((M && M.data) || []).length, aLheure = ((M && M.data) || []).filter((m) => (m.etat || {}).sante === "ok" || m.sante === "ok").length;
    const cue = (n, l, lien, coul, on) => '<a class="cue' + (on ? " on" : "") + '" href="' + lien + '" style="--c:' + coul + '"><b>' + n + "</b><span>" + esc(l) + "</span></a>";
    el.innerHTML = '<div class="ac-act"><section><h3>Referee Tracker en un coup d\'œil</h3><div class="cues">' +
        cue(L.length, "Comptes", "#arbitres", "#257de0", true) + cue(L.length ? Math.round((actifs7 * 100) / L.length) + " %" : "—", "Actifs sur 7 jours", "#appstats", "#16A34A", true) +
        cue(abo ? payants : "—", "Abonnés payants", "#abos", "#16A34A", !!(abo && payants)) + cue(abo ? essais : "—", "En essai", "#abos", "#F2B705", !!(abo && essais)) +
        cue(Number(C.inscriptions) || 0, "Inscriptions à traiter", "#inscriptions", "#EA580C", !!Number(C.inscriptions)) + cue(Number(C.suivi) || 0, "À relancer", "#suivi", "#EA580C", !!Number(C.suivi)) +
        cue(Number(C.moteurs) || 0, "Moteurs en retard", "#moteurs", "#D92D20", !!Number(C.moteurs)) + cue(Number(C.tickets) || 0, "Tickets ouverts", "#tickets", "#7C3AED", !!Number(C.tickets)) + "</div></section></div>" +
      '<div class="ap">' +
      carte("Referee Tracker", "#2563EB", badge("version " + versionAdmin().replace(/^\d{4}-\d{2}-\d{2}-/, ""), "blue"),
        ligne("comptes", L.length) + ligne("actifs 7 j", actifs7) + ligne("moteurs", (M && M.data || []).length) + ligne("abonnés payants", abo ? payants : "—") + ligne("en essai", abo ? essais : "—"),
        vers(compte(vMot)) + (abo ? "" : '<p class="mut tiny">Abonnements : base pas encore installée, tout le monde garde l\'accès complet.</p>'),
        '<a class="btn sm" href="#arbitres">Arbitres</a><a class="btn sm" href="#moteurs">Moteurs</a><a class="btn sm" href="#abos">Abonnements</a><a class="btn sm" href="#config/pub.app">Réglages de l\'app</a>') +
      // b253 — REF CLIPS a son propre menu : ici, un simple renvoi (avant : une carte complète qui doublonnait son tableau de bord)
      '<a class="card ap-c ap-lien" href="#rcaccueil"><div class="card-head"><h3><span class="ap-pt" style="background:#E0313C"></span>REF CLIPS</h3>' + (rc ? badge((T.arbitres || 0) + " utilisateur(s) sur 30 j", "green") : badge("statistiques illisibles", "orange")) + '</div><p class="mut tiny">Licences : ' + (abo ? clips : "—") + ' · tableau de bord, versions, signalements et téléchargements dans le menu <b>REF CLIPS</b>.</p><span class="btn sm">Ouvrir ›</span></a>' +
      // b267 — OTM Tracker a son propre menu : ici, un simple renvoi (comme REF CLIPS).
      '<a class="card ap-c ap-lien" href="#otm"><div class="card-head"><h3><span class="ap-pt" style="background:#0FB5AE"></span>OTM Tracker</h3>' + (O.connu ? badge((O.otm + O.deux) + " officiel(s) de table", "green") : badge("en ligne", "green")) + '</div><p class="mut tiny">Officiels de table, matchs OTM, rôles à déclarer : dans le menu <b>OTM Tracker</b>.</p><span class="btn sm">Ouvrir ›</span></a>' +
      "</div>";
  };

  // ---------- OTM Tracker (b257, retour de Clément : « si une personne prend OTM Tracker à l'unité ? ») ----------
  // Même app que Referee Tracker aux couleurs OTM : un officiel est OTM d'après ses matchs. Cette page réunit ce qui le concerne.
  A.SECTIONS.otm = "OTM Tracker";
  A.rendus.otm = async function (force) {
    const el = $("sec-otm"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [L, abo, OS] = await Promise.all([arbitres(force), sur(A.lireAbos()), sur(A.admin("otm.stats"))]);
    if (A.courant() !== "otm") return;
    const O = officiels(L), LA = (abo && abo.liste) || [], otmAbo = LA.filter((a) => /otm/i.test(String(a.formule || ""))).length;
    const aCompleter = L.filter((a) => (Number(a.matchs_otm) || 0) > 0 && !(a.profil || {}).officiel);
    el.innerHTML = (aCompleter.length ? '<div class="ensuite"><div><b>Et maintenant : ' + aCompleter.length + " officiel(s) ont des matchs OTM sans rôle déclaré.</b><span>Ouvre leur fiche et coche le rôle : ils verront l'app aux couleurs OTM Tracker.</span></div><a class=\"btn pri\" href=\"#arbitres/otm\">Voir les OTM</a></div>"
        : '<div class="ensuite ok"><div><b>OTM Tracker tourne.</b><span>Un OTM seul voit l\'app aux couleurs OTM Tracker ; un arbitre qui est aussi OTM a la partie OTM incluse dans son abonnement.</span></div><a class="btn" href="#arbitres/otm">Voir les OTM</a></div>') +
      '<div class="tiles"><div class="tile" style="--c:#0FB5AE"><b>' + (O.connu ? O.otm : "—") + '</b><span>OTM seuls</span><small>voient l\'app OTM Tracker</small></div><div class="tile"><b>' + (O.connu ? O.deux : "—") + '</b><span>Arbitres et OTM</span><small>partie OTM incluse</small></div>' +
      '<div class="tile"><b>' + (O.connu ? O.matchs : "—") + '</b><span>Matchs OTM</span><small>cette saison</small></div><div class="tile ' + (abo ? "" : "gold") + '"><b>' + (abo ? otmAbo : "—") + '</b><span>Abonnements OTM</span><small>' + (abo ? "formule OTM à l\'unité" : "base des abonnements pas installée") + '</small></div></div>' +
      '<div class="card"><div class="card-head"><h3>Pilotage</h3><span class="sub">rôles déclarés, niveaux, officiels à compléter</span></div>' + otmPilotage(OS, L) +
      '<div class="row"><a class="btn sm" href="#arbitres/otm">Voir les OTM</a><a class="btn sm" href="#abos">Abonnements</a><a class="btn sm" href="#config/pub.tarifs">Tarifs et formules</a><a class="btn sm" target="_blank" rel="noopener" href="https://www.referee-tracker.fr/otm/">Page OTM du site</a></div></div>';
  };

  // b265 — la liste des officiels de table, comme « Arbitres et OTM » mais pour eux seuls (un clic ouvre la fiche).
  A.SECTIONS.otmoff = "Officiels de table";
  A.rendus.otmoff = async function (force) {
    const el = $("sec-otmoff"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const L = await arbitres(force); if (A.courant() !== "otmoff") return;
    const O = L.filter((a) => ["otm", "les-deux"].includes(A.officielDe(a)) || /otm|deux/i.test(String((a.profil || {}).officiel || ""))), seuls = O.filter((a) => A.officielDe(a) === "otm").length;
    const actifs = O.filter((a) => vu(a) && Date.now() - new Date(vu(a)) < 30 * J).length, pct = (n) => (O.length ? Math.round((n * 100) / O.length) + " %" : "—");
    el.innerHTML = '<div class="tiles"><div class="tile" style="--c:#0FB5AE"><b>' + O.length + '</b><span>Officiels de table</span><small>' + seuls + " OTM seuls · " + (O.length - seuls) + ' aussi arbitres</small></div><div class="tile ' + (actifs < O.length ? "gold" : "green") + '"><b>' + pct(actifs) + '</b><span>Actifs sur 30 jours</span><small>' + actifs + " sur " + O.length + '</small></div><div class="tile"><b>' + O.reduce((s, a) => s + (Number(a.matchs_otm) || 0), 0) + '</b><span>Matchs OTM</span><small>cette saison</small></div><div class="tile"><b>' + O.filter((a) => !(a.profil || {}).officiel).length + '</b><span>Rôle à déclarer</span><small>dans leur fiche</small></div></div>' +
      '<div class="card sans"><div id="otmT"></div></div>';
    A.tableau(el.querySelector("#otmT"), [
      { t: "Officiel", k: (a) => A.nomDe(a.profil, a.email), r: (a) => "<strong>" + esc(A.nomDe(a.profil, a.email)) + '</strong><br><span class="mut tiny">' + esc(a.email || "") + "</span>" },
      { t: "Rôle", k: (a) => A.officielDe(a) || "", r: (a) => badge(A.officielDe(a) === "otm" ? "OTM seul" : "arbitre et OTM", A.officielDe(a) === "otm" ? "blue" : "gray") + ((a.profil || {}).officiel ? "" : " " + badge("à déclarer", "orange")) },
      { t: "Matchs OTM", k: (a) => Number(a.matchs_otm) || 0, r: (a) => String(Number(a.matchs_otm) || 0), num: true },
      { t: "Dernière activité", k: (a) => vu(a) || "", r: (a) => (vu(a) ? esc(A.fmt(vu(a))) : '<span class="mut">jamais</span>') },
    ], O, { tri: "Matchs OTM", sens: -1, vide: "Aucun officiel de table pour l'instant : ils apparaissent dès leur premier match OTM.", clic: (a) => (A.ouvrirFiche ? A.ouvrirFiche(a.id) : (location.hash = "#arbitres/otm")) });
  };

  // ---------- b282 (retours de Clément des 24 et 26/12 : « OTM Tracker trop faible, pas assez de menus ») ----------
  // Quatre pages de plus, sur les mêmes données que Referee Tracker mais réduites aux officiels de table : activité, niveaux et rôles,
  // abonnements, tickets. Rien de nouveau côté serveur : tout vient de la liste des comptes, des abonnements, des tickets et de « otm.stats ».
  const estOtm = (a) => ["otm", "les-deux"].includes(A.officielDe(a)) || /otm|deux/i.test(String((a.profil || {}).officiel || ""));
  const nomA = (a) => A.nomDe(a.profil, a.email), age = (a) => (vu(a) ? Math.floor((Date.now() - new Date(vu(a))) / J) : null);
  const tuile = (cl, v, l, s) => '<div class="tile ' + cl + '"><b>' + v + "</b><span>" + l + "</span>" + (s ? "<small>" + s + "</small>" : "") + "</div>";
  const ouvrirA = (a) => (A.ouvrirFiche ? A.ouvrirFiche(a.id) : (location.hash = "#arbitres/otm"));
  /** Chiffres d'activité des officiels : actifs sur 7 et 30 jours, dormants (jamais vus ou plus de 30 jours), les plus actifs d'abord. */
  function otmActivite(O) {
    const D = O.filter((a) => age(a) == null || age(a) >= 30).sort((x, y) => (age(y) == null ? 1e9 : age(y)) - (age(x) == null ? 1e9 : age(x)));
    return { n: O.length, a7: O.filter((a) => age(a) != null && age(a) < 7).length, a30: O.filter((a) => age(a) != null && age(a) < 30).length, dormants: D, matchs: O.reduce((t, a) => t + (Number(a.matchs_otm) || 0), 0) };
  }
  A.otm = { estOtm, otmActivite };   // lu par tests/otm.test.js

  A.SECTIONS.otmact = "OTM Tracker : activité";
  A.rendus.otmact = async function (force) {
    const el = $("sec-otmact"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [L, OS] = await Promise.all([arbitres(force), sur(A.admin("otm.stats"))]); if (A.courant() !== "otmact") return;
    const O = L.filter(estOtm), S = otmActivite(O);
    el.innerHTML = (S.dormants.length ? '<div class="ensuite"><div><b>Et maintenant : ' + S.dormants.length + " officiel(s) sans activité depuis 30 jours.</b><span>La liste est en bas ; une relance se prépare dans « À relancer ».</span></div><a class=\"btn pri\" href=\"#suivi\">À relancer</a></div>" : '<div class="ensuite ok"><div><b>Tous les officiels sont actifs.</b><span>Personne sans activité depuis 30 jours.</span></div></div>') +
      '<div class="tiles">' + tuile("green", S.a7, "Actifs sur 7 jours", "sur " + S.n + " officiel(s)") + tuile(S.a30 < S.n ? "gold" : "green", S.a30, "Actifs sur 30 jours", S.n ? Math.round((S.a30 * 100) / S.n) + " %" : "") + tuile("", OS ? OS.matchs_otm_30j : "—", "Matchs OTM", "30 derniers jours") + tuile("navy", S.matchs, "Matchs OTM", "cette saison") + "</div>" +
      '<div class="card sans"><div class="card-head"><h3>Qui tient le plus de matchs</h3><span class="sub">cette saison</span></div><div id="oaT"></div></div>' +
      '<div class="card sans"><div class="card-head"><h3>Sans activité depuis 30 jours</h3><span class="sub">' + S.dormants.length + ' officiel(s)</span></div><div id="oaD"></div></div>';
    const colNom = { t: "Officiel", k: nomA, r: (a) => "<strong>" + esc(nomA(a)) + "</strong>" }, colVu = { t: "Dernière activité", k: (a) => vu(a) || "", r: (a) => (vu(a) ? esc(A.fmt(vu(a))) : '<span class="mut">jamais</span>') };
    A.tableau(el.querySelector("#oaT"), [colNom, { t: "Matchs OTM", k: (a) => Number(a.matchs_otm) || 0, r: (a) => String(Number(a.matchs_otm) || 0), num: true }, colVu], O.filter((a) => Number(a.matchs_otm) > 0).slice(0, 50), { tri: "Matchs OTM", sens: -1, vide: "Aucun match OTM pour l'instant.", clic: ouvrirA });
    A.tableau(el.querySelector("#oaD"), [colNom, { t: "Rôle", k: (a) => A.officielDe(a) || "", r: (a) => badge(A.officielDe(a) === "otm" ? "OTM seul" : "arbitre et OTM", A.officielDe(a) === "otm" ? "blue" : "gray") }, colVu], S.dormants, { vide: "Personne : tout le monde est passé dans l'app ce mois-ci.", clic: ouvrirA });
  };

  A.SECTIONS.otmniv = "OTM Tracker : niveaux et rôles";
  A.rendus.otmniv = async function (force) {
    const el = $("sec-otmniv"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [L, OS] = await Promise.all([arbitres(force), sur(A.admin("otm.stats"))]); if (A.courant() !== "otmniv") return;
    const o = (OS && OS.officiels) || {}, N = Object.entries((OS && OS.niveaux_otm) || {}).sort((x, y) => y[1] - x[1]), max = Math.max(1, ...N.map((x) => x[1]));
    const aCompleter = L.filter((a) => (Number(a.matchs_otm) || 0) > 0 && !(a.profil || {}).officiel);
    el.innerHTML = '<div class="tiles">' + tuile("", OS ? (o.otm || 0) + (o["les-deux"] || 0) : "—", "Rôle OTM déclaré", "dans le profil") + tuile("", OS ? o["les-deux"] || 0 : "—", "Arbitres et OTM", "les deux rôles") + tuile(aCompleter.length ? "gold" : "green", aCompleter.length, "À compléter", "des matchs OTM, pas de rôle déclaré") + tuile("", OS ? o.sans_role || 0 : "—", "Sans rôle déclaré", "tous comptes") + "</div>" +
      '<div class="card"><div class="card-head"><h3>Niveaux OTM</h3><span class="sub">déclarés dans le profil</span></div>' + (!OS ? '<p class="mut tiny">Le serveur ne donne pas encore ces chiffres (action otm.stats).</p>' : N.length ? '<div class="cp-p">' + N.map(([k, n]) => "<div><span>" + esc(k) + "</span><b>" + n + '</b><i class="cp-j"><em style="width:' + Math.round((n * 100) / max) + '%"></em></i></div>').join("") + "</div>" : '<p class="vide">Aucun niveau OTM déclaré.</p>') + "</div>" +
      '<div class="card sans"><div class="card-head"><h3>Rôle à déclarer</h3><span class="sub">ils tiennent des matchs OTM mais leur profil ne le dit pas</span></div><div id="onT"></div><p class="mut tiny">Ouvre la fiche et coche le rôle : l\'officiel verra l\'app aux couleurs OTM Tracker.</p></div>';
    A.tableau(el.querySelector("#onT"), [{ t: "Officiel", k: nomA, r: (a) => "<strong>" + esc(nomA(a)) + "</strong>" }, { t: "Matchs OTM", k: (a) => Number(a.matchs_otm) || 0, r: (a) => String(Number(a.matchs_otm) || 0), num: true }, { t: "", r: () => '<span class="btn sm">Ouvrir la fiche</span>' }], aCompleter, { tri: "Matchs OTM", sens: -1, vide: "Rien à compléter : chaque officiel a son rôle.", clic: ouvrirA });
  };

  A.SECTIONS.otmabo = "OTM Tracker : abonnements";
  A.rendus.otmabo = async function (force) {
    const el = $("sec-otmabo"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [L, abo] = await Promise.all([arbitres(force), sur(A.lireAbos())]); if (A.courant() !== "otmabo") return;
    const O = L.filter(estOtm), ids = new Set(O.map((a) => a.id)), LA = ((abo && abo.liste) || []).filter((x) => ids.has(x.user_id) || /otm/i.test(String(x.formule || ""))), de = (x) => L.find((a) => a.id === x.user_id);
    const essai = LA.filter((x) => x.etat === "essai"), payes = LA.filter((x) => x.etat !== "essai" && x.pack !== "lecture_seule"), unite = LA.filter((x) => /otm/i.test(String(x.formule || "")));
    el.innerHTML = (abo ? "" : '<div class="card au-note"><b>Base des abonnements pas installée.</b> Les chiffres arriveront à l\'ouverture de la vente.</div>') +
      '<div class="tiles">' + tuile("green", abo ? payes.length : "—", "Officiels abonnés", "une formule payée") + tuile("gold", abo ? essai.length : "—", "En essai") + tuile("", abo ? unite.length : "—", "Formule OTM à l'unité") + tuile("", abo ? O.length - LA.length : "—", "Sans ligne d'abonnement", "sur " + O.length + " officiel(s)") + "</div>" +
      '<div class="card sans"><div class="card-head"><h3>Abonnements des officiels de table</h3><a class="btn sm" href="#abos">Tous les abonnements ›</a></div><div id="obT"></div></div>';
    A.tableau(el.querySelector("#obT"), [{ t: "Officiel", k: (x) => (de(x) ? nomA(de(x)) : x.email || ""), r: (x) => "<strong>" + esc(de(x) ? nomA(de(x)) : x.email || "compte inconnu") + "</strong>" },
      { t: "Formule", k: (x) => String(x.formule || x.pack || ""), r: (x) => esc((A.PACKS || {})[x.formule] || x.formule || x.pack || "—") },
      { t: "État", k: (x) => String(x.etat || ""), r: (x) => badge(x.etat === "essai" ? "essai" : x.pack === "lecture_seule" ? "lecture seule" : "abonné", x.etat === "essai" ? "orange" : x.pack === "lecture_seule" ? "gray" : "green") },
      { t: "Jusqu'au", k: (x) => String(x.etat === "essai" ? x.essai_fin || "" : x.payee_jusqu_au || ""), r: (x) => { const d = x.etat === "essai" ? x.essai_fin : x.payee_jusqu_au; return d ? esc(A.fmtD(d)) : '<span class="mut">—</span>'; } }],
      LA, { vide: abo ? "Aucun officiel n'a encore de ligne d'abonnement." : "Pas encore de données.", clic: (x) => { const a = de(x); if (a) ouvrirA(a); } });
  };

  A.SECTIONS.otmsav = "OTM Tracker : tickets";
  A.rendus.otmsav = async function (force) {
    const el = $("sec-otmsav"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [L, T] = await Promise.all([arbitres(force), sur(force || !A.cache.tickets ? A.admin("tickets.liste").then((j) => (A.cache.tickets = j.data || [])) : Promise.resolve(A.cache.tickets))]); if (A.courant() !== "otmsav") return;
    const O = L.filter(estOtm), ids = new Set(O.map((a) => a.id)), TK = (T || []).filter((t) => ids.has(t.user_id)), ouverts = TK.filter((t) => !/ferm/i.test(String(t.statut || "")));
    el.innerHTML = '<div class="tiles">' + tuile(ouverts.length ? "gold" : "green", T ? ouverts.length : "—", "Tickets ouverts", "écrits par des officiels de table") + tuile("", T ? TK.length : "—", "Tickets au total") + tuile(ouverts.some((t) => /bloquant/i.test(String(t.gravite || ""))) ? "red" : "", T ? ouverts.filter((t) => /bloquant/i.test(String(t.gravite || ""))).length : "—", "Bloquants") + "</div>" +
      '<div class="card sans"><div class="card-head"><h3>Tickets des officiels de table</h3><a class="btn sm" href="#tickets">Tous les tickets ›</a></div><div id="osT"></div></div>';
    A.tableau(el.querySelector("#osT"), [{ t: "Date", k: (t) => String(t.created_at || ""), r: (t) => esc(A.fmtD(t.created_at)) }, { t: "Officiel", k: (t) => { const a = L.find((x) => x.id === t.user_id); return a ? nomA(a) : ""; }, r: (t) => { const a = L.find((x) => x.id === t.user_id); return esc(a ? nomA(a) : "compte inconnu"); } },
      { t: "Sujet", k: (t) => String(t.titre || ""), r: (t) => "<strong>" + esc(t.titre || "") + "</strong>" }, { t: "Gravité", k: (t) => String(t.gravite || ""), r: (t) => badge(t.gravite || "—", /bloquant/i.test(String(t.gravite || "")) ? "red" : "gray") },
      { t: "État", k: (t) => String(t.statut || ""), r: (t) => badge(t.statut || "—", /ferm/i.test(String(t.statut || "")) ? "gray" : "orange") }], TK, { tri: "Date", sens: -1, vide: T ? "Aucun ticket écrit par un officiel de table." : "Tickets illisibles pour l'instant.", clic: () => (location.hash = "#tickets") });
  };

  // Chiffre d'affaires de la boutique sur une période : ventes, moins les remboursements à leur date (sans date : date de la vente).
  // Même règle que la Comptabilité (admin-gestion.js, recettesBoutique), audit 13/12.
  const ca = (C, dans) => C.reduce((s, c) => { const R = c.remboursements || [], dit = R.reduce((t, x) => t + (Number(x.montant) || 0), 0), reel = c.statut === "remboursee" ? Number(c.total) || 0 : Math.max(Number(c.rembourse) || 0, dit);
    return s + (dans(c.cree_le) ? (Number(c.total) || 0) - (reel - dit) : 0) - R.filter((x) => dans(x.le || c.cree_le)).reduce((t, x) => t + (Number(x.montant) || 0), 0); }, 0);
  // ---------- Rapports : le jour, la semaine, le mois (b269) ----------
  // Retour du 24/12 : « un menu Rapport dans KPI : les chiffres de tous les sous-menus, et un rapport à la fin en Excel et en PowerPoint ».
  // Le coût de l'IA n'y est plus : il est sur l'abonnement personnel de Clément, ce n'est pas une charge de la marque.
  let jours = 7;
  const PERIODES = { 1: ["Jour", "du jour", "les 24 heures d'avant"], 7: ["Semaine", "de la semaine", "la semaine d'avant"], 30: ["Mois", "du mois", "le mois d'avant"] };
  async function chiffres(n, force) {
    const t = Date.now(), dans = (d, a, b) => d && t - new Date(d) < a * J && t - new Date(d) >= b * J, P = (f) => [f(n, 0), f(2 * n, n)];
    const [L, T, B, Pa, U] = await Promise.all([arbitres(force), sur(tickets(force)), sur(bq.charger(force)), sur(A.admin("paiements.global")), sur(A.admin("usage.detail", { jours: Math.max(2 * n, 2) }))]);
    const C = (B && B.commandes) || [], SAV = (B && B.sav) || [], payee = (c) => c.statut !== "remboursee", UJ = (U && U.jours) || [];
    const R = [
      ["Arbitres et officiels", "Nouveaux comptes", P((a, b) => L.filter((x) => dans(x.cree, a, b)).length)],
      ["Arbitres et officiels", "Venus dans l'app", [L.filter((x) => dans(vu(x), n, 0)).length, null]],
      n > 1 ? ["Arbitres et officiels", "Convocations reçues", [L.reduce((s, x) => s + ((x.convocations || {})[n === 7 ? "j7" : "j30"] || 0), 0), null]] : null,
      ["Application", "Temps passé dans l'app", U ? P((a, b) => UJ.filter((x) => dans(x.jour + "T12:00:00", a, b)).reduce((s, x) => s + (Number(x.minutes) || 0), 0)) : null, "", "min"],
      ["Boutique", "Commandes", B ? P((a, b) => C.filter((c) => payee(c) && dans(c.cree_le, a, b)).length) : null],
      ["Boutique", "Chiffre d'affaires", B ? P((a, b) => ca(C, (d) => dans(d, a, b)) / 100) : null, "ventes moins remboursements", "€"],
      ["Boutique", "Demandes au service client", B ? P((a, b) => SAV.filter((x) => dans(x.cree_le, a, b)).length) : null, "", "", true],
      ["Boutique", "Demandes encore ouvertes", B ? [SAV.filter((x) => x.statut !== "resolu").length, null] : null],
      ["Échanges", "Tickets reçus", T ? P((a, b) => T.filter((x) => dans(x.created_at, a, b)).length) : null, "", "", true],
      ["Échanges", "Tickets encore ouverts", T ? [T.filter((x) => x.statut !== "Fermé").length, null] : null],
      ["Paiements des arbitres", "Indemnités en retard (total)", Pa ? [(Pa.total || {}).retard || 0, null] : null, "", "€"],
    ].filter(Boolean);
    return R.map(([g, l, v, d, u, bas]) => ({ g, l, v, d, u, bas }));   // bas : une hausse est une mauvaise nouvelle
  }
  const nombre = (v, u) => (u === "€" ? (Math.round(v * 100) / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }) : u === "min" ? Math.floor(v / 60) + " h " + String(Math.round(v % 60)).padStart(2, "0") : String(v));
  const ecartTxt = (x) => { if (!x.v || x.v[1] == null) return ""; const d = x.v[0] - x.v[1]; return d === 0 ? "=" : (d > 0 ? "+" : "−") + nombre(Math.abs(d), x.u); };
  const ecart = (x) => { const t = ecartTxt(x); if (!t) return ""; if (t === "=") return '<span class="mut">=</span>'; const hausse = x.v[0] > x.v[1]; return badge((hausse ? "↑ " : "↓ ") + t.slice(1), hausse === !x.bas ? "green" : "orange"); };
  A.rendus.rapports = async function (force) {
    const el = $("sec-rapports"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const R = await chiffres(jours, force); if (A.courant() !== "rapports") return;
    const per = PERIODES[jours], fin = new Date(), debut = new Date(Date.now() - (jours - 1) * J), f = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    const quand = jours === 1 ? "Les dernières 24 heures" : "Du " + f(debut) + " au " + f(fin), G = [...new Set(R.map((x) => x.g))], val = (x, k) => (x.v && x.v[k] != null ? nombre(x.v[k], x.u) : "—");
    const tete = ["Nouveaux comptes", "Venus dans l'app", "Commandes", "Chiffre d'affaires"].map((l, k) => { const x = R.find((y) => y.l === l) || {}, p = x.v && x.v[1] > 0 ? Math.round(((x.v[0] - x.v[1]) / x.v[1]) * 100) : null;   // pas de pourcentage face à zéro ou à un montant négatif
      return { v: val(x, 0), l, s: x.v && x.v[1] != null ? "avant : " + val(x, 1) : per[0] === "Jour" ? "sur 24 heures" : "sur la période", c: ["navy", "blue", "violet", "green"][k], ic: ["＋", "◉", "▤", "€"][k], tr: p == null || !p ? "" : (p > 0 ? "+" : "") + p + " %" }; });
    el.innerHTML = '<div class="toolbar rp-t"><div class="seg" role="group" aria-label="Période">' + [1, 7, 30].map((n) => '<button class="btn sm' + (n === jours ? " pri" : "") + '" data-j="' + n + '">' + PERIODES[n][0] + "</button>").join("") + '</div><span class="mut tiny">' + quand + ", comparé à " + per[2] + '</span><span class="sp"></span><button class="btn sm pri" id="rpXlsx">⬇ Excel</button><button class="btn sm pri" id="rpPptx">⬇ PowerPoint</button><button class="btn sm" id="rpImp">Imprimer</button><button class="btn sm" id="rpIa">✦ Commenter avec l\'IA</button></div>' +
      A.VZ.hero(tete) +
      '<div class="rp-g">' + G.map((g) => '<div class="card"><div class="card-head"><h3>' + esc(g) + "</h3></div>" + R.filter((x) => x.g === g).map((x) => '<div class="rp-l"><span class="rp-n">' + esc(x.l) + (x.d ? "<small>" + esc(x.d) + "</small>" : "") + '</span><b>' + (x.v ? esc(val(x, 0)) : '<span class="mut">illisible</span>') + '</b><span class="rp-a">' + (x.v && x.v[1] != null ? "avant " + esc(val(x, 1)) : "") + "</span><span class=\"rp-e\">" + ecart(x) + "</span></div>").join("") + "</div>").join("") + "</div>";
    const nom = "rapport-" + per[0].toLowerCase() + "-" + A.jourIso(Date.now());
    el.querySelectorAll("[data-j]").forEach((b) => (b.onclick = () => { jours = Number(b.dataset.j); A.rendus.rapports(false).catch(A.erreur); }));
    $("rpXlsx").onclick = () => { window.rtXlsx(nom, [{ nom: "Rapport " + per[1], lignes: [["Domaine", "Indicateur", "Période", "Avant", "Écart"]].concat(R.map((x) => [x.g, x.l, x.v ? x.v[0] : "", x.v && x.v[1] != null ? x.v[1] : "", x.v && x.v[1] != null ? Math.round((x.v[0] - x.v[1]) * 100) / 100 : ""])) }]); A.toast("Rapport Excel téléchargé", "ok"); };
    $("rpPptx").onclick = () => { window.rtPptx(nom, [{ titre: "Rapport " + per[1], sous: quand + " · Referee Tracker, OTM Tracker, REF CLIPS" }].concat(G.map((g) => ({ titre: g, sous: quand + ", comparé à " + per[2], entetes: ["Indicateur", "Période", "Avant", "Écart"], lignes: R.filter((x) => x.g === g).map((x) => [x.l, val(x, 0), x.v && x.v[1] != null ? val(x, 1) : "", ecartTxt(x)]) })))); A.toast("Rapport PowerPoint téléchargé", "ok"); };
    $("rpImp").onclick = () => window.print();
    $("rpIa").onclick = () => A.ia.demander("Voici le rapport " + per[1] + " (période / " + per[2] + ") : " + R.map((x) => x.l + " " + (x.v ? x.v[0] + (x.v[1] != null ? " / " + x.v[1] : "") : "illisible")).join(" ; ") + ". Dis-moi en 5 lignes ce qui va bien, ce qui se dégrade et quoi faire en premier.");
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
