/* Page « Site web › Référencement » (b289, revue de Clément du 26/12/2026 : « des chiffres, pas du texte »).
   Google (action « seo.google », relevé gardé une journée), Bing (« seo.bing »), contrôle du site (/seo-etat.json) et pubs du planning (lecture seule).
   Chaque chiffre est comparé à la période d'avant de même longueur. Google publie avec 2 à 3 jours de retard : tout s'arrête au dernier jour publié. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, VZ, dit, replier, encadre, evolution, mesure } = A, SITE = "https://www.referee-tracker.fr", AUTH = /AUTH_REQUIRED|MFA_REQUIRED/;
  // Grandes mises à jour du classement de Google en 2026, début et fin lus sur status.search.google.com (celle de décembre : sortie le 2, finie le 18).
  // shortcut: liste tenue à la main, Google n'a pas d'accès automatique pour cela ; ajouter une ligne à chaque mise à jour finie.
  const MAJ = [["2026-12-02", "2026-12-18", "Décembre 2026"], ["2026-11-10", "2026-11-24", "Novembre 2026"], ["2026-05-21", "2026-06-02", "Mai 2026"], ["2026-03-27", "2026-04-08", "Mars 2026"]];
  const n1 = (v) => Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 1 }), pct = (v) => n1(v * 100) + " %", jj = (d) => d.slice(8) + "/" + d.slice(5, 7), s = (n) => (n > 1 ? "s" : "");
  const moins = (d, n) => new Date(Date.parse(d + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10), ecartJ = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

  /** Total du jour « du » au jour « au » compris, ou null si le relevé ne couvre pas toute la période (jamais un faux zéro). */
  function somme(jours, du, au) {
    if (!jours || !jours.length || du < jours[0].d || au > jours[jours.length - 1].d || du > au) return null;
    const L = jours.filter((x) => x.d >= du && x.d <= au), t = (k) => L.reduce((a, x) => a + (Number(x[k]) || 0), 0), clics = t("clics"), impressions = t("impressions");
    return { du, au, clics, impressions, ctr: impressions ? clics / impressions : null, position: impressions ? L.reduce((a, x) => a + (Number(x.position) || 0) * (Number(x.impressions) || 0), 0) / impressions : null };
  }
  /** Avant / après une date (du = au) ou une mise à jour (du → au) : même nombre de jours des deux côtés, en semaines entières (7 à 28), pour comparer les mêmes jours de la semaine.
      { n, avant, apres }, ou { attendre: date du premier résultat } si la semaine d'après n'est pas encore publiée, ou null si l'avant n'est pas connu. */
  function avantApres(jours, du, au) {
    if (!jours || !jours.length) return null;
    const debut = du === au ? du : moins(au, -1), fin = jours[jours.length - 1].d, n = Math.floor(Math.min(28, ecartJ(debut, fin) + 1) / 7) * 7;
    if (n < 7) return { attendre: moins(debut, -9) };   // 7 jours, puis 2 à 3 jours de retard de publication
    for (let k = n; k >= 7; k -= 7) { const avant = somme(jours, moins(du, k), moins(du, 1)); if (avant) return { n: k, avant, apres: somme(jours, debut, moins(debut, 1 - k)) }; }
    return null;
  }
  const sens = (x) => { const d = x.av ? x.clics - x.av.clics || x.impressions - x.av.impressions : 0; return d > 0 ? "Monte" : d < 0 ? "Baisse" : "Stable"; };
  A.seo = { somme, avantApres, sens };   // lu par tests/seo.test.js

  let periode = 28, repere = "0", dateLibre = "", forcer = false;
  const chemin = (u) => String(u || "").replace(/^https?:\/\/[^/]+/i, "") || "/", lien = (u) => { const c = chemin(u); return /^\/[^\s"<>]*$/.test(c) ? '<a href="' + esc(SITE + c) + '" target="_blank" rel="noopener">' + esc(c === "/" ? "/ (accueil)" : c) + "</a>" : esc(c); };
  const placeEvo = (p, av, quoi) => { if (p == null || av == null) return "pas encore de comparaison"; const g = Math.round((av - p) * 10) / 10; return g === 0 ? "comme " + quoi : n1(Math.abs(g)) + " place" + (Math.abs(g) >= 2 ? "s" : "") + (g > 0 ? " de mieux que " : " de moins bien que ") + quoi; };
  const ptEvo = (c, av, quoi) => { if (c == null || av == null) return "pas encore de comparaison"; const g = Math.round((c - av) * 1000) / 10; return g === 0 ? "comme " + quoi : n1(Math.abs(g)) + " point" + (Math.abs(g) >= 2 ? "s" : "") + (g > 0 ? " de plus que " : " de moins que ") + quoi; };
  const tuile = (v, l, sous, cl) => '<div class="tile ' + (cl || "") + '"><b>' + v + "</b><span>" + esc(l) + "</span><small>" + esc(sous) + "</small></div>";
  /** Bandes grises des mises à jour de Google sur la courbe de VZ.aire (mêmes repères : dessin de 400 × 200, marges de 30, première valeur à 38). */
  const bandes = (svg, J) => { const x = (i) => 38 + (i * 332) / Math.max(1, J.length - 1); let g = "";
    MAJ.forEach(([a, b, nom]) => { const i = J.findIndex((d) => d.d >= a && d.d <= b), k = J.findLastIndex((d) => d.d >= a && d.d <= b); if (i >= 0) g += '<rect x="' + x(i).toFixed(1) + '" y="30" width="' + Math.max(3, x(k) - x(i)).toFixed(1) + '" height="140" fill="var(--muted)" opacity=".18"><title>' + esc("Mise à jour de Google : " + nom) + "</title></rect>"; });
    return { svg: svg.replace("</defs>", "</defs>" + g), n: g ? g.split("<rect").length - 1 : 0 }; };

  async function lire(force) {
    if (!force && A.cache.seo && A.cache.seo.f && A.cache.seo.bg) return;
    const f0 = forcer ? { forcer: true } : {}; forcer = false;
    const sur = (e) => { if (AUTH.test(e.message)) throw e; return { erreurAppel: e.message }; };
    const fiche = fetch(SITE + "/seo-etat.json?t=" + Date.now(), { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => (j && Array.isArray(j.pages) ? { s: j } : { err: 1 })).catch(() => ({ err: 1 }));
    const [g, f, bg, c] = await Promise.all([A.admin("seo.google", f0).catch(sur), fiche, A.admin("seo.bing", f0).catch(sur), force || !A.cache.config ? A.admin("config.get").catch(sur) : A.cache.config]);
    A.cache.seo = { g, f, bg }; if (!c.erreurAppel) A.cache.config = c;
  }

  A.rendus.seo = async function (force) {
    const el = $("sec-seo");
    if (force || !A.cache.seo || !A.cache.seo.f) el.innerHTML = '<p class="mut">Chargement…</p>';
    await lire(force); if (A.courant() !== "seo") return;
    const { g, f, bg } = A.cache.seo, D = g.donnees || null, J = (D && D.jours) || [], fin = J.length ? J[J.length - 1].d : "";
    const quoi = "les " + periode + " jours d'avant", T = fin ? somme(J, moins(fin, periode - 1), fin) : null, P = fin ? somme(J, moins(fin, 2 * periode - 1), moins(fin, periode)) : null, av = (k) => (P ? P[k] : null);
    const err = g.erreurAppel || g.erreur;
    el.innerHTML = (err ? '<p class="err">' + (/Action inconnue/i.test(err) ? "Les chiffres Google ne sont pas encore en service côté serveur." : "Google : " + esc(err)) + (D ? " Voici les derniers chiffres connus." : "") + "</p>" : "") +
      (T ? '<div class="toolbar" role="group" aria-label="Période">' + [7, 28, 90].map((n) => '<button type="button" class="pill' + (n === periode ? " on" : "") + '" data-per="' + n + '" aria-pressed="' + (n === periode) + '">' + n + " jours</button>").join("") + '<span class="sp"></span><span class="mut tiny">Google, jusqu\'au ' + esc(A.fmtD(fin)) + '</span><button type="button" class="btn sm" id="seoRelire">Actualiser</button></div>' + resultat(T, P, quoi) +
        '<div class="tiles">' + tuile(VZ.n(T.clics), "Clics", evolution(T.clics, av("clics"), quoi, VZ.n), "green") + tuile(VZ.n(T.impressions), "Affichages", evolution(T.impressions, av("impressions"), quoi, VZ.n)) +
          tuile(mesure(T.position, n1), "Position moyenne", placeEvo(T.position, av("position"), quoi), "gold") + tuile(mesure(T.ctr, pct), "Taux de clic", ptEvo(T.ctr, av("ctr"), quoi)) + "</div>" +
        '<div class="vz-g2">' + courbe(J.slice(-periode), T, P, quoi) + ia(D, fin, T) + "</div>" + comparaison() + '<div id="seoPages"></div><div id="seoReq"></div>'
        : !err || g.configure === false ? (g.configure === false ? guide() : encadre("info", "Google n'a encore rien mesuré", "Le site vient d'être ajouté : les premiers chiffres arrivent en quelques jours.")) : "") +
      pubs() + bing(bg) + appareils(D) + '<div id="seoTech"></div>';
    el.querySelectorAll("[data-per]").forEach((b) => (b.onclick = () => { periode = Number(b.dataset.per); A.rendus.seo(false).catch(A.erreur); }));
    if ($("seoRelire")) $("seoRelire").onclick = (e) => { e.currentTarget.disabled = true; forcer = true; A.rendus.seo(true).catch(A.erreur); };
    if (T) { brancherComparaison(J); mouvements(D); }
    if ($("seoBingT")) A.tableau($("seoBingT"), colonnes("Recherche dans Bing", (x) => esc(x.k), false), bg.donnees.requetes || [], { tri: "Clics", sens: -1, texte: (x) => x.k, vide: "Aucune recherche mesurée" });
    technique(f);
  };

  function resultat(T, P, quoi) {
    if (!P) return encadre("info", VZ.n(T.clics) + " clic" + s(T.clics) + " depuis Google en " + periode + " jours", "Pas encore assez de jours pour comparer à la période d'avant.");
    const d = T.clics - P.clics;
    return encadre(d >= 0 ? "ok" : "info", d > 0 ? "Plus de visites depuis Google" : d < 0 ? "Moins de visites depuis Google" : "Autant de visites depuis Google", VZ.n(T.clics) + " clic" + s(T.clics) + " en " + periode + " jours : " + evolution(T.clics, P.clics, quoi, VZ.n) + ".");
  }
  function courbe(J, T, P, quoi) {
    const b = bandes(VZ.aire([{ nom: "Clics", v: J.map((x) => x.clics), c: "#16A34A" }], J.map((x) => jj(x.d))), J), top = J.reduce((a, x) => (x.clics > a.clics ? x : a), J[0]);
    return VZ.carte("Clics par jour", periode + " jours", b.svg + dit("En moyenne " + n1(T.clics / periode) + " clic" + s(T.clics / periode) + " par jour" + (P ? ", contre " + n1(P.clics / periode) + " sur " + quoi : "") + (top.clics ? ". Meilleur jour : le " + jj(top.d) + " (" + VZ.n(top.clics) + ")." : ".") + (b.n ? " Bande grise : mise à jour de Google." : ""), P && T.clics !== P.clics ? (T.clics > P.clics ? "bien" : "mal") : ""));
  }
  // Google compte déjà ces clics dans le total. Les affichages existent depuis le 18/05/2026 ; Google montre les clics depuis le 01/12/2026, sans dire s'il a rempli les jours d'avant : pas de comparaison sur les clics.
  function ia(D, fin, T) {
    const vide = (t) => VZ.carte("Réponses IA de Google", "", '<p class="mut">Pas encore mesuré.</p>' + dit(t));
    if (!D.ia) return vide(D.format === 2 ? "Google n'a pas donné ces chiffres au dernier relevé." : "Ces chiffres arrivent avec la mise à jour du serveur.");
    const M = new Map(D.ia.jours.map((x) => [x.d, x])), J = []; for (let d = D.ia.depuis; d <= fin; d = moins(d, -1)) J.push(M.get(d) || { d, clics: 0, impressions: 0 });
    const t = somme(J, moins(fin, periode - 1), fin), p = somme(J, moins(fin, 2 * periode - 1), moins(fin, periode)); if (!t) return vide("La période demandée commence avant les premiers chiffres de Google.");
    return VZ.carte("Réponses IA de Google", periode + " jours", VZ.aire([{ nom: "Affichages", v: J.slice(-periode).map((x) => x.impressions), c: "#7C3AED" }], J.slice(-periode).map((x) => jj(x.d))) +
      dit("<b>" + VZ.n(t.clics) + " clic" + s(t.clics) + "</b> et " + VZ.n(t.impressions) + " affichage" + s(t.impressions) + " dans les réponses IA" + (T.clics ? ", soit " + pct(t.clics / T.clics) + " de tes clics Google (déjà comptés dans le total)" : "") + ". Affichages : " + evolution(t.impressions, p && p.impressions, "la période d'avant", VZ.n) + "."));
  }
  const comparaison = () => '<div class="card"><div class="card-head"><h2>Avant et après</h2></div><div class="toolbar"><label class="f">Comparer autour de<select id="seoRep">' + MAJ.map((m, i) => '<option value="' + i + '"' + (repere === String(i) ? " selected" : "") + ">Mise à jour de Google, " + m[2].toLowerCase() + "</option>").join("") + '<option value="x"' + (repere === "x" ? " selected" : "") + '>Une date de mon choix</option></select></label><input type="date" id="seoDate" aria-label="Date à comparer" value="' + esc(dateLibre) + '"' + (repere === "x" ? "" : " hidden") + '></div><div id="seoAA"></div></div>';
  function brancherComparaison(J) {
    const fin = J[J.length - 1].d, champ = $("seoDate"); champ.min = J[0].d; champ.max = fin;
    const peindre = () => {
      const libre = repere === "x", m = libre ? [dateLibre, dateLibre] : MAJ[Number(repere)], z = $("seoAA"); champ.hidden = !libre;
      if (libre && !/^\d{4}-\d{2}-\d{2}$/.test(dateLibre)) { z.innerHTML = dit("Choisis une date : le jour où tu as changé une page, lancé une pub ou publié un article."); return; }
      const r = avantApres(J, m[0], m[1]);
      if (!r) { z.innerHTML = dit("Pas encore mesuré : le relevé ne remonte pas assez loin avant cette date."); return; }
      if (r.attendre) { z.innerHTML = dit("Trop tôt pour conclure : il faut une semaine complète après. Reviens le " + esc(A.fmtD(r.attendre)) + "."); return; }
      const a = r.avant, b = r.apres, li = (nom, x, y, fmt, evo) => '<tr><td data-l="Chiffre"><b>' + nom + '</b></td><td class="num right" data-l="Avant">' + mesure(x, fmt) + '</td><td class="num right" data-l="Après"><b>' + mesure(y, fmt) + '</b></td><td data-l="Écart">' + esc(evo.replace(" que avant", " qu'avant")) + "</td></tr>";
      z.innerHTML = '<div class="tbl tab-f"><table><thead><tr><th></th><th class="right">Avant</th><th class="right">Après</th><th>Ce qui change</th></tr></thead><tbody>' +
        li("Clics", a.clics, b.clics, VZ.n, evolution(b.clics, a.clics, "avant", VZ.n)) + li("Affichages", a.impressions, b.impressions, VZ.n, evolution(b.impressions, a.impressions, "avant", VZ.n)) + li("Position moyenne", a.position, b.position, n1, placeEvo(b.position, a.position, "avant")) + li("Taux de clic", a.ctr, b.ctr, pct, ptEvo(b.ctr, a.ctr, "avant")) + "</tbody></table></div>" +
        dit("Du " + jj(a.du) + " au " + jj(a.au) + ", puis du " + jj(b.du) + " au " + jj(b.au) + ". " + (b.clics > a.clics ? "Le site a gagné des clics" : b.clics < a.clics ? "Le site a perdu des clics" : "Rien n'a bougé") + (libre ? " depuis le " + esc(A.fmtD(m[0])) : " après cette mise à jour") + ", sur " + r.n + " jours comparés aux " + r.n + " d'avant." + (a.clics + b.clics < 30 ? " Peu de clics : l'écart peut venir du hasard." : ""), b.clics > a.clics ? "bien" : b.clics < a.clics ? "mal" : "");
    };
    $("seoRep").onchange = (e) => { repere = e.target.value; peindre(); }; champ.onchange = () => { dateLibre = champ.value; peindre(); }; peindre();
  }
  const colonnes = (t, r, compare) => [{ t, k: "k", r }, { t: "Clics", k: "clics", cl: "num right", r: (x) => VZ.n(x.clics) }].concat(compare ? [{ t: "Avant", k: (x) => (x.av ? x.av.clics : null), cl: "num right", r: (x) => mesure(x.av && x.av.clics, VZ.n) },
    { t: "Sens", k: (x) => (x.av ? x.clics - x.av.clics : null), r: (x) => (x.av ? badge(sens(x) === "Stable" ? "stable" : (x.clics !== x.av.clics ? (x.clics > x.av.clics ? "+" : "−") + VZ.n(Math.abs(x.clics - x.av.clics)) + " clic" + s(Math.abs(x.clics - x.av.clics)) : (x.impressions > x.av.impressions ? "+" : "−") + VZ.n(Math.abs(x.impressions - x.av.impressions)) + " affichage" + s(Math.abs(x.impressions - x.av.impressions))), { Monte: "green", Baisse: "red" }[sens(x)] || "gray") : "") }] : [],
    [{ t: "Affichages", k: "impressions", cl: "num right", r: (x) => VZ.n(x.impressions) }, { t: "Position", k: "position", cl: "num right", r: (x) => mesure(x.position || null, n1) }]);
  function mouvements(D) {
    const M = (D.mouvements || {})[periode], L = M || { pages: D.pages || [], requetes: D.requetes || [] };
    [["seoPages", "Pages qui montent et qui baissent", "Page du site", L.pages, (x) => lien(x.k)], ["seoReq", "Recherches qui montent et qui baissent", "Recherche dans Google", L.requetes, (x) => esc(x.k)]].forEach(([id, titre, t, R, r]) => {
      const n = (k) => R.filter((x) => sens(x) === k).length;
      A.tableau($(id), colonnes(t, r, !!M), R, { titre, resume: !R.length ? "aucune sur la période" : M ? n("Monte") + (n("Monte") > 1 ? " montent, " : " monte, ") + n("Baisse") + (n("Baisse") > 1 ? " baissent" : " baisse") + " sur " + periode + " jours" : R.length + " sur 28 jours", tri: M ? "Sens" : "Clics", sens: -1, texte: (x) => chemin(x.k), vide: "Rien sur la période (Google cache les recherches trop rares)" });
    });
  }
  function pubs() {
    const v = (((A.cache.config || {}).data || []).find((r) => r.cle === "admin.communication") || {}).valeur, auj = A.jourIso(Date.now()), K = ((v && v.liste) || []).filter((x) => x && /^pub_/.test(x.canal) && x.date > moins(auj, periode) && x.date <= auj), lien = '<a class="btn sm" href="#compubs">Voir les pubs</a>';
    if (!K.length) return '<div class="card"><div class="card-head"><h2>Pubs</h2></div>' + dit("Aucune pub lancée sur les " + periode + " derniers jours.", "", lien) + "</div>";
    const t = (k) => K.reduce((a, x) => a + Math.max(0, Number(x[k]) || 0), 0), su = K.filter((x) => Number(x.depense) || Number(x.impressions)), eur = (x) => x.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
    return '<div class="card"><div class="card-head"><h2>Pubs</h2><span class="sub">lancées sur les ' + periode + " derniers jours</span></div>" + dit("<b>" + K.length + " campagne" + s(K.length) + "</b> : " + (su.length ? eur(t("depense")) + " dépensés, " + VZ.n(t("clics")) + " clic" + s(t("clics")) + ", " + VZ.n(t("resultats")) + " résultat" + s(t("resultats")) + (t("clics") ? ", " + eur(t("depense") / t("clics")) + " par clic" : "") + "." : "résultats pas encore mesurés.") + (su.length && su.length < K.length ? " " + (K.length - su.length) + " sans résultats notés." : ""), "", lien) + "</div>";
  }
  function bing(b) {
    const D = b.donnees, portail = '<a class="btn sm" href="https://www.bing.com/webmasters" target="_blank" rel="noopener">Ouvrir Bing</a>';
    if (!D) return dit(b.configure === false || /Action inconnue/i.test(b.erreurAppel || "") ? "Bing : pas encore mesuré. Il manque la clé <span class=\"mono\">BING_WEBMASTER_CLE</span> (Bing › Paramètres › Accès à l'API, à coller dans les secrets de Supabase)." : "Bing : " + esc(b.erreur || b.erreurAppel || "pas encore mesuré"), "", portail) + "<br>";
    const J = (D.jours || []).map((x) => Object.assign({ d: x.jour }, x)), t = (L) => L.reduce((a, x) => a + (Number(x.clics) || 0), 0), a = t(J.slice(-periode)), p = J.length >= 2 * periode ? t(J.slice(-2 * periode, -periode)) : null;
    return replier({ titre: "Bing", resume: VZ.n(a) + " clic" + s(a) + " en " + periode + " jours, " + evolution(a, p, "la période d'avant", VZ.n), corps: (b.erreur ? '<p class="err">' + esc(b.erreur) + "</p>" : "") + VZ.aire([{ nom: "Clics", v: J.slice(-periode).map((x) => Number(x.clics) || 0) }], J.slice(-periode).map((x) => jj(x.d))) + dit(VZ.n(a) + " clic" + s(a) + " venus de Bing : " + evolution(a, p, "la période d'avant", VZ.n) + ".", "", portail) + '<div id="seoBingT"></div>' });
  }
  function appareils(D) {
    const N = { MOBILE: ["Téléphone", "#2563EB"], DESKTOP: ["Ordinateur", "#F2B705"], TABLET: ["Tablette", "#16A34A"] }, L = ((D && D.appareils) || []).map((x) => { const n = N[String(x.k).toUpperCase()] || [x.k]; return { l: n[0], c: n[1], v: x.impressions || 0 }; }), tot = L.reduce((a, x) => a + x.v, 0); if (!tot) return "";
    const top = L.reduce((a, x) => (x.v > a.v ? x : a)); return replier({ titre: "Appareils", resume: Math.round((top.v * 100) / tot) + " % des affichages sur " + top.l.toLowerCase() + ", en 28 jours", corps: VZ.anneau(L, VZ.n(tot), "affichages") });
  }
  function technique(f) {
    const z = $("seoTech"), S = f.s; if (!S) { z.innerHTML = dit("Contrôle des pages du site : pas lisible pour l'instant."); return; }
    const pbs = (p) => (Array.isArray(p.problemes) ? p.problemes : []), G = S.problemes_site || [], n = G.length + S.pages.reduce((t, p) => t + pbs(p).length, 0), long = (t) => [...String(t || "")].length, on = (v) => (v == null ? "" : badge(v ? "oui" : "non", v ? "green" : "gray"));
    z.innerHTML = (G.length ? '<div class="card"><b>À corriger sur tout le site</b><ul class="seo-pb">' + G.map((m) => "<li>" + esc(m) + "</li>").join("") + "</ul></div>" : "") + '<div id="seoTechT"></div>';
    A.tableau($("seoTechT"), [{ t: "Page", k: (p) => chemin(p.url), r: (p) => lien(p.url) }, { t: "Langue", k: "langue", r: (p) => esc(String(p.langue || "—").toUpperCase()) }, { t: "Titre", k: "titre", r: (p) => esc(p.titre || "sans titre") + ' <span class="mut tiny">(' + long(p.titre) + ")</span>" },
      { t: "Description", k: "description", r: (p) => '<span class="ellip seo-desc" title="' + esc(p.description || "") + '">' + esc(p.description || "aucune") + '</span> <span class="mut tiny">(' + long(p.description) + ")</span>" },
      { t: "Dans Google", k: (p) => (p.indexable === false ? 0 : 1), r: (p) => on(p.indexable) }, { t: "Plan du site", k: (p) => (p.dans_plan === false ? 0 : 1), r: (p) => on(p.dans_plan) },
      { t: "État", k: (p) => pbs(p).length, r: (p) => (pbs(p).length ? badge(pbs(p).length + " problème" + s(pbs(p).length), "red") + '<ul class="seo-pb">' + pbs(p).map((m) => "<li>" + esc(m) + "</li>").join("") + "</ul>" : badge("bon", "green")) }],
      S.pages, { titre: "Contrôle des pages du site", resume: S.pages.length + " pages, " + (n ? n + " problème" + s(n) : "aucun problème") + (S.controle ? ", vérifié " + A.depuis(S.controle) : ""), tri: "État", sens: -1, texte: (p) => [chemin(p.url), p.titre, p.description, pbs(p).join(" ")].join(" "), vide: "Aucune page" });
  }
  const guide = () => encadre("info", "Pas encore relié à Google", "Une fois relié, tu verras ici les clics, les affichages, la position et ce qui monte ou baisse.") + replier({ titre: "Relier Google, une seule fois", resume: "cinq étapes, à faire toi-même", corps: '<div class="seo-guide"><ol>' +
    '<li>Ouvre la <a href="https://search.google.com/search-console" target="_blank" rel="noopener">Search Console</a> avec le compte Google du projet. S\'il n\'y a aucune propriété, ajoute « Domaine » <b>referee-tracker.fr</b> (Google donne un enregistrement à poser chez Cloudflare).</li>' +
    '<li>Dans <a href="https://console.cloud.google.com" target="_blank" rel="noopener">Google Cloud</a>, même compte : crée un projet gratuit, active « Google Search Console API », crée un <b>compte de service</b> sans rôle, puis une <b>clé JSON</b>.</li>' +
    '<li>Dans la Search Console : Paramètres › Utilisateurs et autorisations › ajoute l\'adresse du compte de service (elle finit par <span class="mono">iam.gserviceaccount.com</span>), autorisation <b>Restreint</b>.</li>' +
    '<li>Dans Supabase › Edge Functions › Secrets : ajoute <span class="mono">GSC_COMPTE_SERVICE</span> et colle tout le fichier JSON. Range le fichier sur la clé USB « CLEMENT », puis supprime-le de l\'ordinateur. Jamais dans le chat ni sur GitHub.</li>' +
    "<li>Reviens ici : les chiffres s'affichent.</li></ol></div>" });
});
