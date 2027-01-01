/* Stock (b242, D38) : articles et variantes (codes ART-), mouvements journalisés, étiquettes sur planches A4 (L2),
   et la STATION douchette plein écran (réception d'un bon ACH-, puis flocage et colis avec b243/b244).
   Tout marche aussi au clavier : un code tapé puis Entrée vaut un scan. Données : fonction admin, actions erp.*. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, bq } = A;
  const e = (c) => (c == null ? "—" : bq.eurC(c));
  const ERP = /^(ART|ACH|REC|OF|COL|EMP)-[A-Z0-9-]{3,20}$/;
  A.CODE_ERP = ERP;

  // ---------- Code 128 (jeu B) : 6 largeurs par symbole (barre, espace…), somme 11 ; arrêt 2331112 ----------
  const C128 = ("212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 " +
    "221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 " +
    "231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 " +
    "314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 " +
    "111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 " +
    "114131 311141 411131 211412 211214 211232").split(" ");
  const ARRET = "2331112";
  /** Symboles d'un texte en Code 128 B : départ (104), données, clé ((104 + Σ rang × valeur) mod 103), arrêt. */
  const symboles128 = (t) => { const v = [...t].map((c) => c.charCodeAt(0) - 32); return [104, ...v, v.reduce((s, x, i) => s + x * (i + 1), 104) % 103]; };
  A.code128 = function (texte, hautMm) {
    const t = String(texte || ""); if (!/^[ -~]{1,40}$/.test(t)) return "";
    let x = 10, r = "";
    for (const w of symboles128(t).map((k) => C128[k]).concat(ARRET)) [...w].forEach((n, i) => { if (i % 2 === 0) r += '<rect x="' + x + '" y="0" width="' + n + '" height="40"/>'; x += Number(n); });
    const W = x + 10;   // zone blanche de 10 modules de chaque côté
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' 40" width="' + Math.min(62, W * 0.33).toFixed(1) + 'mm" height="' + (hautMm || 12) + 'mm" preserveAspectRatio="none" role="img" aria-label="' + esc(t) + '"><rect width="' + W + '" height="40" fill="#fff"/><g fill="#000">' + r + "</g></svg>";
  };
  A.code128.symboles = symboles128; A.code128.motifs = C128;

  // ---------- Étiquettes sur planche A4 autocollante (imprimante normale) ----------
  const GABARITS = { "3x8": { c: 3, r: 8, w: 70, h: 37, nom: "3 × 8 (70 × 37 mm)" }, "2x7": { c: 2, r: 7, w: 105, h: 42.3, nom: "2 × 7 (105 × 42,3 mm)" } };
  /** etiquettes : [{ code, l1, l2 }] ; debut : n° de la 1re case libre sur la planche (planche déjà entamée). */
  A.etiquettesA4 = function (etiquettes, gabarit, debut) {
    const G = GABARITS[gabarit] || GABARITS["3x8"], par = G.c * G.r, vides = Math.max(0, Math.min(par - 1, (Number(debut) || 1) - 1));
    const cases = Array(vides).fill(null).concat(etiquettes), pages = [];
    for (let i = 0; i < cases.length; i += par) pages.push(cases.slice(i, i + par));
    A.imprimer("Étiquettes", "<style>@page{size:A4;margin:0}body{margin:0}.pl{width:210mm;height:297mm;display:grid;grid-template-columns:repeat(" + G.c + "," + G.w + "mm);grid-auto-rows:" + G.h + "mm;align-content:center;justify-content:center;page-break-after:always}" +
      ".et{box-sizing:border-box;padding:2.5mm 3mm;overflow:hidden;font:9pt system-ui,sans-serif;display:flex;flex-direction:column;justify-content:center;gap:1mm}.et b{font-size:10pt;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.et small{font-size:8pt}</style>" +
      pages.map((p) => '<div class="pl">' + p.map((x) => '<div class="et">' + (x ? "<b>" + esc(x.l1 || "") + "</b>" + A.code128(x.code, G.h > 40 ? 14 : 11) + "<small>" + esc(x.code) + (x.l2 ? " · " + esc(x.l2) : "") + "</small>" : "") + "</div>").join("") + "</div>").join(""));
  };
  A.etiquettesA4.GABARITS = GABARITS;
  const choisirPlanche = (etiquettes) => A.dialogue("Imprimer " + etiquettes.length + " étiquette(s)", '<form class="dlg-f" id="etF"><label>Planche <select name="g">' + Object.entries(GABARITS).map(([k, g]) => '<option value="' + k + '">' + esc(g.nom) + "</option>").join("") + "</select></label>" +
    '<label>Commencer à la case n° <input name="d" type="number" min="1" max="24" value="1"></label><p class="mut tiny">Planche déjà entamée : indique la première case libre (en lisant de gauche à droite).</p><div class="row"><button class="btn pri">Imprimer</button></div></form>', (z) => {
    const f = z.querySelector("#etF"); f.onsubmit = (ev) => { ev.preventDefault(); A.fermerDlg(); A.etiquettesA4(etiquettes, f.g.value, f.d.value); };
  });

  // ---------- Données ----------
  let V = null;
  const charger = async (force) => { if (force || !V) V = (await A.admin("erp.stock.liste")).data || []; return V; };
  const nomV = (v) => [(v.erp_articles || {}).nom || v.article_id, [v.couleur_fournisseur || v.couleur, v.taille].filter(Boolean).join(" · ")].filter(Boolean).join(" — ");
  const TYPES = { textile: "Textile vierge", consommable: "Consommable", fini: "Produit fini", accessoire: "Sifflet, accessoire" };
  const absent = (x) => /Action inconnue|pas encore installé/.test(x.message);
  /** 30/12/2026 — approvisionnement, une ligne par variante (principe classique de gestion de stock) :
      - réservé : pièces des commandes en cours, pas encore sorties du stock ; disponible = en stock − réservé ;
      - en commande : ce qui reste à recevoir sur les bons ouverts ; position = disponible + en commande ;
      - stock de sécurité = conso max × délai max − conso moyenne × délai moyen ; point de commande = conso moyenne × délai moyen + sécurité.
      Pas assez d'historique (30 jours, 5 sorties, un délai) : la valeur choisie à la main (seuil) sert de sécurité et de point de commande.
      Position arrivée au point de commande : on conseille de remonter à deux fois ce point. Article acheté à la commande : seulement ce qui
      manque aux clients (il part de la page Commandes, avec le nom des clients). Testé par tests/reassort.test.js. */
  const HISTO = { jours: 30, sorties: 5 }, OUVERTS = ["prepare", "a_commander", "commande", "recu_partiel"];
  A.approvisionner = ({ variantes, bons, mouvements, commandes, fournisseurs, auj }) => {
    const N = (x) => Number(x) || 0, jr = (d) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), ecart = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
    const plus = (m, k, n) => m.set(k, (m.get(k) || 0) + n), haut = (x) => Math.ceil(Math.round(x * 1e6) / 1e6);
    const attendu = new Map(), delais = new Map(), reserve = new Map(), sorties = new Map(), debut = new Map();
    (bons || []).forEach((b) => {
      if (OUVERTS.includes(b.statut)) (b.erp_bon_lignes || []).forEach((l) => plus(attendu, l.variante_id, Math.max(0, N(l.qte) - N(l.recu))));
      if (b.commande_le && b.recu_le) { const j = ecart(jr(b.commande_le), jr(b.recu_le)); if (j >= 0) delais.set(b.fournisseur_id, (delais.get(b.fournisseur_id) || []).concat(Math.max(1, j))); }
    });
    // Déjà sorti du stock : pièce prise en stock (s) ou floquée (m). Retirée (x) : elle ne compte plus.
    (commandes || []).forEach((c) => c.l.forEach((x, i) => { const l = (c.lignes || [])[i]; if (l && !x.x && !x.s && !x.m) plus(reserve, [l.id, l.couleur || "", l.taille || ""].join("|"), N(l.qte) || 1); }));
    (mouvements || []).forEach((m) => { const k = (m.erp_variantes || {}).code, d = jr(m.le); if (!k) return;
      if (!debut.has(k) || d < debut.get(k)) debut.set(k, d);
      if (m.qte < 0 && ["fabrication", "expedition"].includes(m.type) && ecart(d, auj) < 90) { const S = sorties.get(k) || new Map(); plus(S, d, -m.qte); sorties.set(k, S); } });
    return (variantes || []).map((v) => {
      const a = v.erp_articles || {}, stock = N(v.qte), res = reserve.get([v.article_id, v.couleur || "", v.taille || ""].join("|")) || 0, dispo = stock - res, enCommande = attendu.get(v.id) || 0, position = dispo + enCommande;
      const S = [...(sorties.get(v.code) || new Map()).values()], total = S.reduce((t, n) => t + n, 0), jours = debut.has(v.code) ? Math.min(90, Math.max(1, ecart(debut.get(v.code), auj))) : 0;
      const f = (fournisseurs || []).find((x) => x.id === a.fournisseur_id) || {}, D = delais.get(a.fournisseur_id) || (f.delai_j > 0 ? [f.delai_j] : []), moy = jours ? total / jours : 0;
      const dMoy = D.length ? D.reduce((t, n) => t + n, 0) / D.length : null, choisi = v.seuil ?? a.seuil ?? null;
      const manque = a.a_la_commande ? "" : jours < HISTO.jours || total < HISTO.sorties ? total + " sortie(s) en " + jours + " jour(s) : il en faut " + HISTO.sorties + " sur " + HISTO.jours + " jours" : dMoy == null ? "délai du fournisseur inconnu" : "";
      const calcule = !a.a_la_commande && !manque, brut = calcule ? Math.max(...S) * Math.max(...D) - moy * dMoy : null;
      const securite = a.a_la_commande ? null : calcule ? haut(brut) : choisi, point = a.a_la_commande ? null : calcule ? haut(moy * dMoy + brut) : choisi;
      const conseil = a.a_la_commande ? Math.max(0, -position) : point > 0 && position <= point ? 2 * point - position : Math.max(0, -position);
      return { v, a, stock, reserve: res, dispo, enCommande, position, moy, dMoy, tient: total > 0 && jours >= HISTO.jours ? Math.round(stock / moy) : null, securite, point, calcule, manque, conseil };
    });
  };
  /** Tout ce qu'il faut pour l'approvisionnement, lu une fois. shortcut: consommation lue sur les 1000 derniers mouvements ; la faire calculer par le serveur quand 90 jours en feront plus. */
  let AP = null;
  async function approvisionnement(force) {
    if (AP && !force) return AP;
    const sauf = (d) => (x) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; return d; };
    const [variantes, r, bons, fournisseurs, d] = await Promise.all([charger(force), A.admin("erp.mouvements.liste", { limite: 1000 }).catch(sauf({})), A.achats ? A.achats.charger(force).catch(sauf([])) : [], A.fournisseurs ? A.fournisseurs.charger(force) : [], bq.charger(false).catch(sauf({}))]);
    // Fournisseur, coût et référence se choisissent sur la fiche produit : l'inventaire garde ceux du jour de sa création (aucune recopie en base).
    await bq.catalogue().catch(sauf(null));
    const aJour = (v) => { const p = bq.fiche(v.article_id), a = v.erp_articles || {}; if (!p) return v; const f = A.fournisseurs.parNom((p.fournisseur || {}).nom);
      return Object.assign({}, v, { erp_articles: Object.assign({}, a, { fournisseur_id: f ? f.id : null, fournisseurs: f ? { nom: f.nom } : null, cout: (p.atelier || {}).cout ?? a.cout, ref_fournisseur: (p.fournisseur || {}).ref || a.ref_fournisseur }) }); };
    const mouvements = r.data || [], commandes = (d.commandes || []).filter((c) => bq.ENCOURS.includes(c.statut)).map((c) => ({ lignes: c.lignes, l: bq.lignesAt(c) }));
    return (AP = { L: A.approvisionner({ variantes: variantes.map(aJour), bons, mouvements, commandes, fournisseurs, auj: A.jourIso() }), mouvements });
  }
  /** Ce qu'il faut racheter pour le stock, par fournisseur : ce que demande A.achats.commander. Sans fournisseur : à part. */
  const aRacheter = (L) => { const parF = new Map(), sans = []; L.filter((x) => x.conseil > 0 && !x.a.a_la_commande).forEach((x) => { const nom = (x.a.fournisseurs || {}).nom; if (!nom) return sans.push(x);
      const l = { article: x.v.article_id, couleur: x.v.couleur || "", taille: x.v.taille || "", qte: x.conseil, prix: x.a.cout ?? null, nom: nomV(x.v), ref: x.a.ref_fournisseur || "", coloris: x.v.couleur_fournisseur || x.v.couleur || "", items: [] };
      if (!parF.has(nom)) parF.set(nom, { nom, lignes: [] }); parF.get(nom).lignes.push(l); });
    return { groupes: [...parF.values()], sans }; };
  const pasPret = (el, x) => { el.innerHTML = '<div class="card"><p class="mut">' + esc(absent(x) ? "Le stock ERP n'est pas encore installé sur le serveur (erp-modele.sql et fonction « admin »)." : x.message) + "</p></div>"; };

  // ---------- Stock > Articles et variantes ----------
  A.SECTIONS.articles = "Articles et variantes";
  const VUES = [["racheter", "À racheter", (g) => !g.a.a_la_commande && g.x.some((x) => x.conseil > 0)], ["stock", "Tenus en stock", (g) => !g.a.a_la_commande], ["commande", "Achetés à la commande", (g) => g.a.a_la_commande], ["", "Tout", () => true]];
  const ouverts = new Set(); let vue = "stock";
  A.rendus.articles = async function (force) {
    const el = $("sec-articles"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let T; try { T = await approvisionnement(true); } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; return pasPret(el, x); }
    if (A.courant() !== "articles") return;
    const L = T.L, parA = new Map(), som = (X, k) => X.reduce((t, x) => t + (Number(x[k]) || 0), 0), cible = (location.hash.split("/")[1] || "").toUpperCase();
    L.forEach((x) => { const id = x.v.article_id; if (!parA.has(id)) parA.set(id, { a: x.a, id, x: [] }); parA.get(id).x.push(x); });
    const G = [...parA.values()], R = aRacheter(L), nR = R.groupes.reduce((t, g) => t + g.lignes.length, 0) + R.sans.length, tenus = L.filter((x) => !x.a.a_la_commande), regler = tenus.filter((x) => x.point == null).length;
    // b261 — stock dormant : en stock, sans mouvement depuis 90 jours.
    const bouge = new Set(T.mouvements.filter((m) => Date.now() - Date.parse(m.le) < 90 * 864e5).map((m) => (m.erp_variantes || {}).code)), dormant = L.filter((x) => x.stock > 0 && !bouge.has(x.v.code)), valeur = (X) => X.reduce((t, x) => t + x.stock * (Number(x.v.cmp) || 0), 0);
    if (cible) { const x = L.find((y) => y.v.code === cible); if (x) { vue = ""; ouverts.add(x.v.article_id); } }
    const tuile = (v, t, s, c) => '<div class="tile ' + (c || "") + '"><b>' + esc(v) + "</b><span>" + esc(t) + "</span>" + (s ? "<small>" + esc(s) + "</small>" : "") + "</div>";
    el.innerHTML = (nR ? A.encadre("urg", nR + (nR > 1 ? " références sont arrivées" : " référence est arrivée") + " au point de commande", esc(R.groupes.map((g) => g.nom).concat(R.sans.length ? "fournisseur à choisir" : []).join(", ")), '<button class="btn pri" id="stRea">Préparer la commande</button>')
        : regler ? A.encadre("info", regler + (regler > 1 ? " références tenues en stock n'ont" : " référence tenue en stock n'a") + " pas de stock de sécurité", "Choisis-le dans « Réglages » de l'article : sans lui, rien ne te prévient quand le stock baisse.") : A.encadre("ok", "Rien à racheter pour le stock", "")) +
      '<div class="tiles">' + tuile(som(L, "stock"), "Pièces en stock", e(valeur(L)) + " au coût moyen") + tuile(som(L, "reserve"), "Réservées", "commandes en cours") + tuile(som(L, "enCommande"), "En commande", "chez les fournisseurs") + tuile(dormant.length, "Sans mouvement depuis 90 j", e(valeur(dormant)) + " immobilisés", dormant.length ? "orange" : "green") + "</div>" +
      '<div class="barre-liste"><div class="filtres">' + VUES.map(([k, t, f]) => '<button type="button" data-t="' + k + '">' + esc(t) + " (" + G.filter(f).length + ")</button>").join("") + '</div><input id="stQ" type="search" class="filtre-txt" placeholder="Chercher un article ou un code ART-…" aria-label="Chercher"><button class="btn" id="stEt" disabled>Étiquettes (0)</button><a class="btn" href="#station">Scanner</a></div>' +
      '<div class="card sans"><table class="dense"><thead><tr><th><input type="checkbox" id="stTout" aria-label="Tout cocher"></th><th>Article</th><th>Fournisseur</th><th class="num right">En stock</th><th class="num right">Réservé</th><th class="num right">Disponible</th><th class="num right">En commande</th><th class="num right">Sécurité</th><th class="num right">Point de commande</th><th class="num right">À racheter</th><th></th></tr></thead><tbody id="stB"></tbody></table></div>' +
      A.replier({ titre: "Comprendre ces chiffres", resume: "disponible, stock de sécurité, point de commande", cle: "st-aide", corps: '<dl class="st-dl"><dt>Disponible</dt><dd>En stock, moins ce qui est réservé aux commandes en cours.</dd><dt>Stock de sécurité</dt><dd>La réserve pour tenir si tu vends plus que prévu ou si le fournisseur tarde : (vente la plus forte × délai le plus long) − (vente moyenne × délai moyen).</dd>' +
        '<dt>Point de commande</dt><dd>Le niveau où il faut racheter : vente moyenne par jour × délai du fournisseur + stock de sécurité.</dd><dt>À racheter</dt><dd>De quoi remonter à deux fois le point de commande, moins ce qui arrive déjà.</dd><dt>« À la main »</dt><dd>Sous ' + HISTO.sorties + " sorties en " + HISTO.jours + " jours, le calcul n'a pas de sens : c'est ta valeur (Réglages) qui sert. Il prendra le relais tout seul.</dd></dl>" });
    const tb = el.querySelector("#stB"), coches = new Set(); let q = "";
    const etiq = () => { el.querySelector("#stEt").textContent = "Étiquettes (" + coches.size + ")"; el.querySelector("#stEt").disabled = !coches.size; };
    const rien = '<span class="mut">—</span>', cel = (h) => '<td class="num right">' + h + "</td>", conseil = (n) => (n > 0 ? "<b>" + n + "</b>" : rien);
    const dispo = (n) => (n < 0 ? badge(n, "red") : n);
    const seuils = (X) => { const x = X[0], pareil = X.every((y) => y.point === x.point && y.securite === x.securite); return x.a.a_la_commande ? cel(rien) + cel(rien) : !pareil ? '<td class="num right mut" colspan="2">selon la variante</td>' : x.point == null ? '<td class="num right" colspan="2">' + badge("à régler", "orange") + "</td>" : cel(x.securite) + cel(x.point + '<br><span class="mut tiny">' + (X.every((y) => y.calcule) ? "calculé" : "à la main") + "</span>"); };
    const dessiner = () => {
      const garde = (VUES.find((w) => w[0] === vue) || VUES[3])[2];
      el.querySelectorAll(".filtres [data-t]").forEach((b) => b.classList.toggle("on", b.dataset.t === vue));
      tb.innerHTML = G.filter((g) => garde(g) && (!q || (g.a.nom || g.id).toLowerCase().includes(q) || g.x.some((x) => (x.v.code || "").toLowerCase().includes(q)))).map((g) => {
        const t = g.x.map((x) => x.tient).filter((j) => j != null), j = t.length ? Math.min(...t) : null;
        return '<tr class="clic st-a" data-a="' + esc(g.id) + '"><td></td><td><b>' + esc(g.a.nom || g.id) + '</b><br><span class="mut tiny">' + (g.a.a_la_commande ? "à la commande · " : "") + g.x.length + " variante(s)</span></td><td>" + esc((g.a.fournisseurs || {}).nom || "à rattacher") + "</td>" +
          cel(som(g.x, "stock") + (j == null ? "" : '<br><span class="mut tiny">tient ' + (j > 365 ? "plus d'un an" : j + " j") + "</span>")) + cel(som(g.x, "reserve") || rien) + cel(dispo(som(g.x, "dispo"))) + cel(som(g.x, "enCommande") || rien) + seuils(g.x) + cel(conseil(som(g.x, "conseil"))) + '<td><button class="btn sm" data-reg="' + esc(g.id) + '">Réglages</button></td></tr>' +
          (ouverts.has(g.id) ? g.x.map((x) => '<tr class="st-v' + (x.v.code === cible ? " st-cible" : "") + '"><td><input type="checkbox" data-c="' + x.v.id + '"' + (coches.has(x.v.id) ? " checked" : "") + ' aria-label="Choisir ' + esc(x.v.code) + '"></td><td>' + esc([x.v.couleur_fournisseur || x.v.couleur, x.v.taille].filter(Boolean).join(" · ") || "taille unique") + '<br><span class="code">' + esc(x.v.code || "") + '</span></td><td class="mut tiny large" data-l="">' +
            esc(x.a.a_la_commande ? "coût moyen " + e(x.v.cmp) : x.calcule ? "vente moyenne " + (Math.round(x.moy * 100) / 100).toLocaleString("fr-FR") + " par jour, délai " + Math.round(x.dMoy) + " j" : x.manque) + "</td>" + cel(x.stock) + cel(x.reserve || rien) + cel(dispo(x.dispo)) + cel(x.enCommande || rien) + seuils([x]) + cel(conseil(x.conseil)) + '<td><button class="btn sm" data-aj="' + x.v.id + '">Corriger</button></td></tr>').join("") : "");
      }).join("") || '<tr><td colspan="11" class="mut">Aucun article ici.</td></tr>';
      etiq();
    };
    dessiner();
    el.querySelectorAll(".filtres [data-t]").forEach((b) => (b.onclick = () => { vue = b.dataset.t; dessiner(); }));
    const cibleTr = tb.querySelector(".st-cible"); if (cibleTr) cibleTr.scrollIntoView({ block: "center" });
    el.querySelector("#stQ").oninput = (ev) => { q = ev.target.value.trim().toLowerCase(); dessiner(); };
    el.querySelector("#stTout").onchange = (ev) => { G.forEach((g) => { if (ev.target.checked) ouverts.add(g.id); g.x.forEach((x) => (ev.target.checked ? coches.add(x.v.id) : coches.delete(x.v.id))); }); dessiner(); };
    tb.onclick = (ev) => {
      const t = ev.target;
      if (t.dataset.c) { t.checked ? coches.add(Number(t.dataset.c)) : coches.delete(Number(t.dataset.c)); return etiq(); }
      if (t.dataset.aj) return corriger(L.find((x) => x.v.id === Number(t.dataset.aj)).v);
      if (t.dataset.reg) return reglages(parA.get(t.dataset.reg));
      const tr = t.closest("tr.st-a"); if (tr) { if (!ouverts.delete(tr.dataset.a)) ouverts.add(tr.dataset.a); dessiner(); }
    };
    if (nR) el.querySelector("#stRea").onclick = () => A.achats.commander(R.groupes, () => A.rendus.articles(true), R.sans.map((x) => nomV(x.v)));
    el.querySelector("#stEt").onclick = () => choisirPlanche(L.filter((x) => coches.has(x.v.id)).map((x) => ({ code: x.v.code, l1: x.a.nom || x.v.article_id, l2: [x.v.couleur, x.v.taille].filter(Boolean).join(" ") })));
  };
  function corriger(v) {
    A.dialogue("Corriger le stock : " + v.code, '<form class="dlg-f" id="mvF"><p>' + esc(nomV(v)) + " · en stock : <b>" + v.qte + '</b></p><label>Ce que tu fais <select name="t"><option value="inventaire">J\'ai compté mes pièces</option><option value="ajustement">J\'ajoute ou j\'enlève</option><option value="rebut">Pièce perdue ou abîmée (− sortie)</option><option value="retour_client">Retour client remis en stock (+ entrée)</option></select></label>' +
      '<label><span id="mvL">Combien tu en as vraiment</span> <input name="q" type="number" required step="1" min="-10000" max="10000"></label><label>Pourquoi (gardé dans le journal) <input name="n" required maxlength="300" value="Comptage"></label><p class="mut tiny">Le journal ne s\'efface pas : une erreur se corrige par un nouveau mouvement.</p><div class="row"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
      const f = z.querySelector("#mvF"), compte = () => f.t.value === "inventaire";
      f.t.onchange = () => { z.querySelector("#mvL").textContent = compte() ? "Combien tu en as vraiment" : "Quantité (+ entrée, − sortie)"; if (f.n.value === "Comptage" || !f.n.value) f.n.value = compte() ? "Comptage" : ""; };
      f.onsubmit = async (ev) => { ev.preventDefault(); const saisi = Number(f.q.value), q = compte() ? saisi - v.qte : saisi;
        if (!Number.isInteger(saisi) || (compte() && saisi < 0)) return toast("Quantité : un nombre entier" + (compte() ? ", zéro ou plus" : ", positif ou négatif"), "err");
        if (!q) return toast(compte() ? "Le stock est déjà à " + v.qte : "Quantité : un nombre différent de zéro", "err");
        try { await A.admin("erp.mouvement.ajouter", { variante_id: v.id, qte: q, type: f.t.value, note: f.n.value.trim() }); A.fermerDlg(); toast("Stock corrigé ✓", "ok"); A.rendus[A.courant()](false); } catch (x) { toast(x.message, "err"); } };
    });
  }
  function reglages(g) {
    const a = g.a, parV = !a.a_la_commande && g.x.length > 1 && g.x.every((x) => "seuil" in x.v);   // stock de sécurité par variante : seulement si le serveur le donne
    A.dialogue("Réglages : " + (a.nom || g.id), '<form class="dlg-f" id="arF"><label>Type <select name="t">' + Object.entries(TYPES).map(([k, t]) => '<option value="' + k + '"' + (a.type === k ? " selected" : "") + ">" + esc(t) + "</option>").join("") + "</select></label>" +
      '<label class="chk"><input type="checkbox" name="c"' + (a.a_la_commande ? " checked" : "") + '><span>Acheté à la commande (pas de stock)</span></label><label>Stock de sécurité, pour chaque variante (vide = pas d\'alerte) <input name="s" type="number" min="0" max="10000" value="' + (a.seuil ?? "") + '"></label>' +
      (parV ? '<details><summary>Une valeur différente par variante</summary><div class="dlg-f st-sv">' + g.x.map((x) => "<label>" + esc(nomV(x.v).split(" — ").pop()) + ' <input type="number" min="0" max="10000" data-sv="' + x.v.id + '" value="' + (x.v.seuil ?? "") + '" placeholder="celle de l\'article"></label>').join("") + "</div></details>" : "") +
      '<p class="mut tiny">Cette valeur sert de point de commande tant que l\'historique est trop court pour le calcul.</p><div class="row"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
      const f = z.querySelector("#arF"), n = (x) => (x.value === "" ? null : Number(x.value));
      f.onsubmit = async (ev) => { ev.preventDefault();
        try { await A.admin("erp.article.maj", { id: g.id, type: f.t.value, a_la_commande: f.c.checked, seuil: n(f.s) });
          for (const x of f.querySelectorAll("[data-sv]")) if (n(x) !== (g.x.find((y) => y.v.id === Number(x.dataset.sv)).v.seuil ?? null)) await A.admin("erp.variante.maj", { id: Number(x.dataset.sv), seuil: n(x) });
          A.fermerDlg(); toast("Article enregistré ✓", "ok"); A.rendus.articles(false); } catch (x) { toast(x.message, "err"); } };
    });
  }

  // ---------- Stock > Mouvements ----------
  A.SECTIONS.mouvements = "Mouvements de stock";
  const TYPEM = { reception: "Réception", fabrication: "Fabrication", expedition: "Expédition", retour_client: "Retour client", retour_fournisseur: "Retour fournisseur", rebut: "Rebut", inventaire: "Inventaire", ajustement: "Ajustement", reprise: "Reprise" };
  A.rendus.mouvements = async function () {
    const el = $("sec-mouvements"); el.innerHTML = '<p class="mut">Chargement…</p>';
    let M; try { M = (await A.admin("erp.mouvements.liste", { limite: 1000 })).data || []; } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; return pasPret(el, x); }
    if (A.courant() !== "mouvements") return;
    const lig = (m) => [A.fmtD(m.le), (m.erp_variantes || {}).code || "", nomV(m.erp_variantes || {}), m.qte, TYPEM[m.type] || m.type, m.doc || "", m.note || ""], col = (t, i, r) => ({ t, k: (m) => lig(m)[i], r: r || ((m) => esc(lig(m)[i])) });
    el.innerHTML = '<div class="toolbar"><span class="mut tiny">' + (M.length < 1000 ? "Toutes les entrées et sorties" : "Les 1 000 dernières entrées et sorties") + ". Une ligne ne s'efface pas.</span><span class=\"sp\"></span><button class=\"btn sm\" id=\"mvCsv\">Exporter CSV</button></div><div id=\"mvT\"></div>";
    A.tableau(el.querySelector("#mvT"), [{ t: "Date", k: "le", r: (m) => esc(A.fmtD(m.le)) }, col("Code", 1, (m) => '<span class="code">' + esc(lig(m)[1]) + "</span>"), col("Article", 2), { t: "Quantité", k: "qte", cl: "num right", r: (m) => '<b style="color:' + (m.qte > 0 ? "var(--green)" : "var(--danger)") + '">' + (m.qte > 0 ? "+" : "") + m.qte + "</b>" }, col("Type", 4), col("Document", 5), col("Note", 6)], M,
      { chercher: "Trouver un article, un code ou un document", texte: (m) => lig(m).join(" "), tri: "Date", sens: -1, vide: "Aucun mouvement pour l'instant." });
    el.querySelector("#mvCsv").onclick = () => A.csv([["Date", "Code", "Article", "Quantité", "Type", "Document", "Note"]].concat(M.map(lig)), "mouvements-stock-" + A.jourIso() + ".csv");
  };

  // ---------- Point de commande atteint : dans « À faire » ----------
  if (A.aFaire) A.aFaire.ajouter({ id: "stockbas", nom: "Stock à racheter", lire: async (force) => {
    let L; try { L = (await approvisionnement(force)).L; } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; return []; }
    return L.filter((x) => x.conseil > 0 && !x.a.a_la_commande).map((x) => ({ cle: "stockbas|" + x.v.id + "|" + x.position, s: 2, t: nomV(x.v) + " : " + x.dispo + " disponible(s)" + (x.point ? ", point de commande " + x.point : ""), d: "racheter " + x.conseil, l: "#articles" }));
  } });

  // =====================================================================
  // STATION douchette (plein écran, sombre, gros boutons, clavier seul). Mode Réception ici ; Flocage et Colis : b243, b244.
  // =====================================================================
  A.SECTIONS.station = "Scanner";
  const S = { modes: {}, mode: null, actif: false };
  A.station = S;
  let audio = null;
  const son = (ok) => { try { audio = audio || new AudioContext(); const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = ok ? 1400 : 260; g.gain.value = 0.1; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + (ok ? 0.08 : 0.3)); } catch (x) { /* pas de son */ } };
  S.son = son;
  const quitter = () => { document.body.classList.remove("st-on"); S.actif = false; if (S.camStop) S.camStop(); };   // b256 : quitter la page éteint l'appareil photo
  window.addEventListener("hashchange", () => { if (!/^#station/.test(location.hash)) quitter(); });
  // Un code lu par la douchette pendant la station : c'est elle qui le traite.
  A.scanIntercept = (code) => (A.courant() === "materiel" && A.testScan ? (A.testScan(code), true) : S.actif && S.mode && S.modes[S.mode] ? (S.modes[S.mode].scan(code), true) : false);   // b245 : essai dans Paramètres > Matériel
  A.rendus.station = async function () {
    const el = $("sec-station");
    const m = (location.hash.split("/")[1] || "").toLowerCase();
    S.mode = S.modes[m] ? m : null;
    if (!S.mode) {
      // b250 (D39, retours de Clément) — un seul écran court : un champ de scan qui comprend n'importe quelle étiquette, 4 choix, et c'est tout.
      // Le plein écran sombre (station) ne s'ouvre qu'une fois un travail choisi, pour l'atelier.
      quitter(); S.actif = true; S.mode = "accueil";
      const ic = (k) => (A.icone ? A.icone(k) : ""), ICO = { reception: ic("stock"), flocage: ic("tickets"), colis: ic("expedition") };
      el.innerHTML = '<div class="ensuite"><div><b>Scanne n\'importe quelle étiquette : l\'admin ouvre la bonne page.</b><span>Bon ACH- → réception · pièce TT-…-n ou OF- → flocage · commande TT- ou COL- → colis · ART- → article · EMP- → emplacement.</span></div></div>' +
        '<div class="scan grand"><span aria-hidden="true">▮▮▯▮</span><input id="scTout" aria-label="Code à scanner" autocomplete="off" placeholder="Scanne ici (douchette), ou tape le code puis Entrée">' +
        ("BarcodeDetector" in window && navigator.mediaDevices ? '<button type="button" class="btn" id="scCam">Appareil photo</button>' : "") + "</div>" +
        '<div class="cam" hidden><video autoplay playsinline muted></video><p>Vise le code-barres</p><button type="button" class="btn" id="camStop">Fermer</button></div>' +
        '<div class="choix">' + Object.entries(S.modes).filter(([, x]) => !x.cache).map(([k, x]) => '<a href="#station/' + k + '"><span class="choix-i" aria-hidden="true">' + (ICO[k] || ic("commandes")) + "</span><b>" + esc(x.nom) + "</b><span>" + esc(x.aide) + "</span></a>").join("") +
        '<a href="#articles"><span class="choix-i" aria-hidden="true">' + ic("table") + '</span><b>Étiquettes</b><span>imprimer des codes-barres sur planche A4 : articles, pièces, ordres, colis</span></a></div>' +
        '<p class="mut tiny">Douchette USB ou Bluetooth : elle tape le code comme un clavier, rien à installer. Réglage et planche d\'essai : <a href="#materiel">Matériel</a>.</p>';
      const i = el.querySelector("#scTout"); i.focus({ preventScroll: true });
      i.onkeydown = (ev) => { if (ev.key !== "Enter") return; ev.preventDefault(); const c = i.value.trim().toUpperCase(); i.value = ""; if (c) S.modes.accueil.scan(c); };
      // b254 (D39) — scan par l'appareil photo du téléphone, sans rien installer.
      // shortcut: lecteur natif du navigateur (BarcodeDetector : Chrome, Android) ; le bouton n'apparaît pas là où il manque (Safari) ; passer à une bibliothèque si Clément scanne depuis un iPhone.
      const cam = el.querySelector("#scCam"); if (cam) cam.onclick = async () => {
        const z = el.querySelector(".cam"), v = z.querySelector("video"); let flux = null, fin = false;
        const stop = () => { fin = true; (flux ? flux.getTracks() : []).forEach((t) => t.stop()); z.hidden = true; S.camStop = null; };
        try { flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); } catch (e) { toast("Appareil photo refusé ou indisponible", "err"); return; }
        v.srcObject = flux; z.hidden = false; S.camStop = stop; z.querySelector("#camStop").onclick = stop;
        const det = new BarcodeDetector({ formats: ["code_128"] });
        const lire = async () => { if (fin) return; try { const r = await det.detect(v); if (r.length) { stop(); S.modes.accueil.scan(String(r[0].rawValue).trim().toUpperCase()); return; } } catch (e) { /* image pas encore prête */ } setTimeout(lire, 300); };
        v.onloadedmetadata = lire;
      };
      return;
    }
    document.body.classList.add("st-on"); S.actif = true;
    await S.modes[S.mode].ouvrir(el);
  };
  S.modes.accueil = { nom: "", aide: "", cache: true, scan: (code) => { const p = code.split("-")[0]; const k = { ACH: "reception", OF: "flocage", COL: "colis" }[p] || (/^TT-[A-Z0-9]{6}-\d{1,2}$/.test(code) ? "flocage" : /^TT-[A-Z0-9]{6}$/.test(code) ? "colis" : null);
    if (k && S.modes[k]) { S.attente = code; location.hash = "#station/" + k; } else if (p === "ART" || p === "EMP") location.hash = "#articles/" + code; else { son(false); toast(code + " : étiquette inconnue (ACH-, OF-, COL-, TT-, ART-, EMP-)", "err"); } }, ouvrir() {} };
  // Touches de commande (A, Z, Entrée…) : une douchette tape un code en rafale (moins de 90 ms entre deux touches), lettres et Entrée
  // comprises ; une touche n'est donc une commande que si rien ne la suit ni ne la précède de près (120 ms).
  let derniereTouche = 0, enAttente = null;
  document.addEventListener("keydown", (ev) => { if (!S.actif) return; const t = ev.target, maintenant = performance.now(), rafale = maintenant - derniereTouche < 120; derniereTouche = maintenant;
    if (enAttente) { clearTimeout(enAttente); enAttente = null; }
    if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName) && ev.key !== "Escape") return;
    if (rafale || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const cle = ev.key, x = S.modes[S.mode];
    if (cle === "Escape") { ev.preventDefault(); if (S.mode && S.mode !== "accueil") location.hash = "#station"; return; }
    if (!x || !x.touche || !(cle.length === 1 || cle === "Enter")) return;
    ev.preventDefault(); enAttente = setTimeout(() => { enAttente = null; if (S.actif) x.touche({ key: cle }); }, 120); });
  /** Champ de saisie à la main (sans douchette) : un code + Entrée = un scan. */
  S.champ = (el, aide) => { const i = el.querySelector(".st-scan input"); if (!i) return; i.placeholder = aide; i.onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); const c = i.value.trim().toUpperCase(); i.value = ""; if (c) A.scanIntercept(c) || null; } }; };
  S.resultat = (el, ok, titre, texte) => { const r = el.querySelector(".st-res"); if (!r) return; r.className = "st-res " + (ok ? "ok" : "err"); r.innerHTML = '<div class="gros">' + (ok ? "✓" : "✕") + "</div><b>" + esc(titre) + "</b><span>" + esc(texte || "") + "</span>"; son(ok); };

  // ---------- Mode Réception d'un bon fournisseur ----------
  S.modes.reception = { nom: "Réception", aide: "un colis fournisseur arrive : scanne son bon ACH-, puis chaque article" };
  (function () {
    const R = S.modes.reception; let bon = null, cpt = {}, dernier = null, finir = 0;
    const reste = (l) => l.qte - (l.recu || 0);
    R.ouvrir = async (el) => {
      bon = null; cpt = {}; dernier = null;
      el.innerHTML = '<div class="st"><div class="st-top"><div><div class="mode">Station · Réception</div><h1 id="stTitre">Scanne le bon ACH- du colis</h1></div><span class="sp"></span><a class="btn" href="#station">Changer de travail (Échap)</a></div>' +
        '<div class="st-scan"><span class="curseur"></span><input aria-label="Code" autocomplete="off"></div><div class="st-res"><div class="gros">…</div><b>En attente</b><span>Choisis le bon ci-dessous, ou scanne-le.</span></div><div class="st-liste" id="stL"></div>' +
        '<div class="st-bas"><button data-k="a">Abîmé (le dernier)<kbd>touche A</kbd></button><button data-k="z">Annuler le dernier<kbd>touche Z</kbd></button><button data-k="q" class="dg">Changer de travail<kbd>Échap</kbd></button><button data-k="f" class="go">Terminer la réception<kbd>Entrée deux fois</kbd></button></div></div>';
      S.champ(el, "Scanne un article ART-… ou un bon ACH-…, ou tape-le puis Entrée");
      el.querySelectorAll(".st-bas [data-k]").forEach((b) => (b.onclick = () => action(el, b.dataset.k)));
      let L; try { L = A.achats ? await A.achats.charger(true) : []; } catch (x) { return S.resultat(el, false, "Bons illisibles", x.message); }
      const attendus = L.filter((x) => ["commande", "recu_partiel"].includes(x.statut));
      el.querySelector("#stL").innerHTML = attendus.length ? attendus.map((x) => '<div class="l clic" data-b="' + x.id + '"><div>' + esc(x.numero) + "<small>" + esc((x.fournisseurs || {}).nom || "") + (x.ref_fournisseur ? " · n° " + esc(x.ref_fournisseur) : "") + '</small></div><span class="q">' + (x.erp_bon_lignes || []).reduce((t, l) => t + reste(l), 0) + "</span><span>pièce(s) attendue(s)</span></div>").join("")
        : '<div class="l"><div>Aucun bon n\'attend de livraison.<small>Un bon passe ici après « J\'ai commandé ».</small></div></div>';
      el.querySelectorAll("#stL [data-b]").forEach((d) => (d.onclick = () => choisir(el, L.find((x) => x.id === Number(d.dataset.b)))));
      R._el = el; R._L = L;
      if (S.attente) { const c = S.attente; S.attente = null; R.scan(c); }
    };
    const choisir = (el, b) => { bon = b; cpt = {}; dernier = null; finir = 0; el.querySelector("#stTitre").textContent = "Bon " + b.numero + " · " + ((b.fournisseurs || {}).nom || ""); dessiner(el); S.resultat(el, true, "Bon " + b.numero + " ouvert", "Scanne chaque article en le sortant du carton."); };
    const dessiner = (el) => {
      el.querySelector("#stL").innerHTML = (bon.erp_bon_lignes || []).map((l) => { const c = cpt[l.id] || { ok: 0, abime: 0 }, n = (l.recu || 0) + c.ok, v = l.erp_variantes || {};
        return '<div class="l' + (n >= l.qte ? " fini" : "") + '"><div>' + esc(nomV(v)) + "<small>" + esc(v.code || "") + (c.abime ? " · " + c.abime + " abîmé(s)" : "") + '</small></div><span class="q">' + n + " / " + l.qte + '</span><div class="barre"><i style="width:' + Math.min(100, Math.round((n / l.qte) * 100)) + '%"></i></div></div>'; }).join("");
    };
    R.scan = (code) => {
      const el = R._el; if (!el) return;
      if (/^ACH-/.test(code)) { const b = (R._L || []).find((x) => x.numero === code); if (!b) return S.resultat(el, false, code + " inconnu", "Ce bon n'existe pas."); if (!["commande", "recu_partiel"].includes(b.statut)) return S.resultat(el, false, code + " n'attend pas de livraison", "Étape : " + b.statut); return choisir(el, b); }
      if (!bon) return S.resultat(el, false, "Scanne d'abord le bon ACH-", "Il est sur le bon de commande imprimé, ou choisis-le dans la liste.");
      const l = (bon.erp_bon_lignes || []).find((x) => (x.erp_variantes || {}).code === code);
      if (!l) return S.resultat(el, false, code + " n'est pas dans ce bon", "Mets-le de côté : erreur du fournisseur (à signaler).");
      const c = cpt[l.id] = cpt[l.id] || { ok: 0, abime: 0 };
      if ((l.recu || 0) + c.ok + c.abime >= l.qte) return S.resultat(el, false, "Déjà tout reçu pour cet article", nomV(l.erp_variantes || {}) + " : " + l.qte + " attendu(s).");
      c.ok++; dernier = l.id; finir = 0; dessiner(el);
      S.resultat(el, true, nomV(l.erp_variantes || {}), ((l.recu || 0) + c.ok) + " sur " + l.qte + " reçus" + ((bq.refCmd && (l.items || [])[0]) ? " · pour " + bq.refCmd(l.items[0].session) : " · stock"));
    };
    const action = async (el, k) => {
      if (k === "q") { location.hash = "#station"; return; }
      if (!bon) return S.resultat(el, false, "Aucun bon ouvert", "Scanne d'abord le bon ACH-.");
      if (k === "a" || k === "z") { const c = dernier && cpt[dernier]; if (!c || !c.ok) return S.resultat(el, false, "Rien à corriger", "Scanne un article d'abord.");
        c.ok--; if (k === "a") c.abime++; dessiner(el); return S.resultat(el, k !== "a", k === "a" ? "Noté abîmé" : "Dernier scan annulé", k === "a" ? "Mets la pièce de côté : retour fournisseur." : ""); }
      if (k === "f") {
        const lignes = (bon.erp_bon_lignes || []).map((l) => { const c = cpt[l.id] || { ok: 0, abime: 0 }; return { ligne_id: l.id, ok: c.ok, abime: c.abime, erreur: 0, manquant: Math.max(0, reste(l) - c.ok - c.abime) }; });
        const recus = lignes.reduce((t, x) => t + x.ok, 0), manq = lignes.reduce((t, x) => t + x.manquant, 0), ab = lignes.reduce((t, x) => t + x.abime, 0);
        if (!recus && !ab) return S.resultat(el, false, "Rien de scanné", "Scanne les articles, ou Échap pour quitter.");
        if (finir++ === 0) return S.resultat(el, !manq && !ab, "Terminer ? " + recus + " reçu(s)" + (manq ? ", " + manq + " manquant(s)" : "") + (ab ? ", " + ab + " abîmé(s)" : ""), "Appuie encore sur Entrée (ou le bouton) pour enregistrer." + (manq ? " Le bon restera « reçu en partie »." : ""));
        try {
          const r = await A.admin("erp.reception.enregistrer", { bon_id: bon.id, lignes });
          // Les pièces des commandes clients passent « reçues » dans l'Atelier (même chemin qu'avant), dans l'ordre des pièces.
          for (const l of bon.erp_bon_lignes || []) { const x = lignes.find((y) => y.ligne_id === l.id); for (const it of (l.items || []).slice(l.recu || 0, (l.recu || 0) + x.ok)) await A.admin("boutique.ligne", Object.assign({ op: "recu", v: true }, it)).catch(() => null); }
          if (bq.oublier) bq.oublier(); V = null;
          S.resultat(el, true, "Réception " + r.numero + " enregistrée", (r.complet ? "Bon complet." : "Bon reçu en partie.") + (r.ecarts ? " " + r.ecarts + " écart(s) notés." : "") + " Le stock est à jour.");
          bon = null; setTimeout(() => { if (S.mode === "reception") R.ouvrir(el); }, 2500);
        } catch (x) { S.resultat(el, false, "Réception non enregistrée", x.message); finir = 0; }
      }
    };
    R.touche = (ev) => { const k = { a: "a", A: "a", z: "z", Z: "z" }[ev.key]; if (k) { action(R._el, k); return true; } if (ev.key === "Enter" && bon) { action(R._el, "f"); return true; } return false; };
  })();
  A.stock = { charger, nomV, approvisionnement, aRacheter };

  // ---------- Un code ERP lu hors station : ouvrir la bonne fiche ----------
  A.ouvrirCode = async (code) => {
    const p = code.split("-")[0];
    if (p === "ART") location.hash = "#articles/" + code;
    else if (p === "ACH" && A.achats) { const b = (await A.achats.charger(false).catch(() => [])).find((x) => x.numero === code) || (await A.achats.charger(true).catch(() => [])).find((x) => x.numero === code); if (b) location.hash = "#bons/" + b.id; else toast(code + " : bon inconnu", "err"); }
    else if (S.modes[{ OF: "flocage", COL: "colis" }[p]]) { S.attente = code; location.hash = "#station/" + { OF: "flocage", COL: "colis" }[p]; }
    else toast(code + " : ce type de code s'ouvrira avec la suite du module (Production, Expédition).", "err");
  };
});
