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
  /** 24/12/2026 — réassort : pour chaque variante d'un article tenu en stock passée sous le seuil, de quoi remonter à 2 × le seuil, moins ce qui
      attend déjà sur un bon ouvert (à commander, commandé). Un groupe par fournisseur ; sans fournisseur = listé à part, dans aucun bon.
      Le serveur porte la même règle (action erp.reassort.preparer) : tests/reassort.test.js passe les mêmes cas aux deux. */
  A.reassort = (variantes, bons) => {
    const N = (x) => Number(x) || 0, attendu = new Map(), parF = new Map(), sans = [];
    (bons || []).filter((b) => b.statut === "a_commander" || b.statut === "commande").forEach((b) => (b.erp_bon_lignes || []).forEach((l) => attendu.set(l.variante_id, (attendu.get(l.variante_id) || 0) + Math.max(0, N(l.qte) - N(l.recu)))));
    (variantes || []).forEach((v) => {
      const a = v.erp_articles || {}, qte = N(v.qte), en_commande = attendu.get(v.id) || 0;
      if (a.a_la_commande || a.seuil == null || qte >= a.seuil) return;
      const a_commander = 2 * a.seuil - qte - en_commande;
      if (a_commander <= 0) return;
      const l = { variante_id: v.id, article: a.nom || v.article_id, variante: [v.couleur_fournisseur || v.couleur, v.taille].filter(Boolean).join(" · "), qte, seuil: a.seuil, en_commande, a_commander };
      if (a.fournisseur_id == null) { sans.push(l); return; }
      const g = parF.get(a.fournisseur_id) || { fournisseur_id: a.fournisseur_id, fournisseur: (a.fournisseurs || {}).nom || "", lignes: [] };
      g.lignes.push(l); parF.set(a.fournisseur_id, g);
    });
    return { bons: [...parF.values()], sans_fournisseur: sans };
  };
  const pasPret = (el, x) => { el.innerHTML = '<div class="card"><p class="mut">' + esc(absent(x) ? "Le stock ERP n'est pas encore installé sur le serveur (erp-modele.sql et fonction « admin »)." : x.message) + "</p></div>"; };

  // ---------- Stock > Articles et variantes ----------
  A.SECTIONS.articles = "Articles et variantes";
  A.rendus.articles = async function (force) {
    const el = $("sec-articles"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let L; try { L = await charger(force); } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; return pasPret(el, x); }
    // b261 — stock dormant : en stock, sans mouvement depuis 90 jours. shortcut: lu sur les 300 derniers mouvements, demander le calcul au serveur quand le journal dépassera ce volume
    const MV = await A.admin("erp.mouvements.liste", { limite: 300 }).then((r) => r.data || [], () => []);
    const REA = A.reassort(L, A.achats ? await A.achats.charger(false).catch(() => []) : []), nRea = REA.bons.reduce((t, g) => t + g.lignes.length, 0) + REA.sans_fournisseur.length;
    if (A.courant() !== "articles") return;
    const bouge = new Set(MV.filter((m) => Date.now() - Date.parse(m.le) < 90 * 864e5).flatMap((m) => [m.variante_id, (m.erp_variantes || {}).code])), dormant = L.filter((v) => (Number(v.qte) || 0) > 0 && !bouge.has(v.id) && !bouge.has(v.code));
    const parA = new Map(); L.forEach((v) => { const a = v.erp_articles || { id: v.article_id }; const g = parA.get(a.id) || { a, v: [] }; g.v.push(v); parA.set(a.id, g); });
    // b271 — « tient encore N jours » (jours de stock restants, comme Shopify et Business Central) : stock ÷ sorties par jour des 90 derniers jours.
    // Les corrections d'inventaire ne comptent pas comme des sorties. shortcut: lu sur les 300 derniers mouvements, comme le stock dormant ci-dessus.
    const recents = MV.filter((m) => Date.now() - Date.parse(m.le) < 90 * 864e5), fenetre = Math.max(7, Math.min(90, Math.ceil((Date.now() - Math.min(Date.now(), ...MV.map((m) => Date.parse(m.le)))) / 864e5)));
    const sortiesDe = (g) => recents.filter((m) => m.qte < 0 && !/inventaire|correction/.test(m.type || "") && g.v.some((v) => v.id === m.variante_id || v.code === (m.erp_variantes || {}).code)).reduce((t, m) => t - m.qte, 0);
    const tient = (g) => { const so = sortiesDe(g), tot = g.v.reduce((t, v) => t + (Number(v.qte) || 0), 0); return so > 0 ? Math.round(tot / (so / fenetre)) : null; };
    const cible = (location.hash.split("/")[1] || "").toUpperCase(), filtre = { q: "", t: "" };
    const bas = [...parA.values()].filter((g) => g.a.seuil != null && g.v.reduce((t, v) => t + (Number(v.qte) || 0), 0) < g.a.seuil);
    // b250 (D39, retours de Clément) — Inventaire lisible d'un coup : 4 tuiles, pastilles de filtre, un tableau. Textes courts.
    const G = [...parA.values()], stockTot = G.reduce((t, g) => t + g.v.reduce((u, v) => u + (Number(v.qte) || 0), 0), 0), valeur = G.reduce((t, g) => t + g.v.reduce((u, v) => u + (Number(v.qte) || 0) * (Number(v.cmp) || 0), 0), 0);
    el.innerHTML = (bas.length ? '<div class="ensuite urg"><div><b>Et maintenant : ' + bas.length + " article(s) sous le seuil.</b><span>" + esc(bas.map((g) => g.a.nom).join(", ")) + '</span></div><a class="btn pri" href="#bons">Commander ›</a></div>'
        : '<div class="ensuite ok"><div><b>Tout le stock est au-dessus des seuils.</b><span>Le textile est acheté à la commande ; seuls sifflets, cordons et consommables ont un stock.</span></div></div>') +
      '<div class="tiles"><div class="tile navy"><b>' + G.length + '</b><span>Articles suivis</span><small>' + L.length + ' variante(s)</small></div><div class="tile ' + (bas.length ? "red" : "green") + '"><b>' + bas.length + '</b><span>Sous le seuil</span></div><div class="tile gold"><b>' + stockTot + '</b><span>Pièces en stock</span></div><div class="tile"><b>' + esc(e(valeur)) + '</b><span>Valeur du stock</span><small>au coût moyen</small></div><div class="tile ' + (dormant.length ? "orange" : "green") + '"><b>' + dormant.length + '</b><span>Sans mouvement depuis 90 j</span><small>' + esc(e(dormant.reduce((t, v) => t + (Number(v.qte) || 0) * (Number(v.cmp) || 0), 0))) + ' immobilisés</small></div></div>' +
      '<div class="barre-liste"><div class="filtres"><button type="button" class="on" data-t="">Tout</button>' + Object.entries(TYPES).map(([k, t]) => '<button type="button" data-t="' + k + '">' + esc(t) + "</button>").join("") + '</div><input id="stQ" type="search" class="filtre-txt" placeholder="Chercher un article ou un code ART-…" aria-label="Chercher">' + (nRea ? '<button class="btn pri" id="stRea">Préparer le réassort (' + nRea + ")</button>" : "") + '<button class="btn" id="stEt" disabled>Étiquettes (0)</button><a class="btn" href="#station">Scanner</a></div>' +
      '<div class="card sans"><table class="dense"><thead><tr><th><input type="checkbox" id="stTout" aria-label="Tout cocher"></th><th>Article</th><th>Type</th><th>Fournisseur</th><th class="num right">Stock</th><th class="num right">Tient encore</th><th class="num right">Seuil</th><th></th></tr></thead><tbody id="stB"></tbody></table></div>';
    const tb = el.querySelector("#stB"), coches = new Set();
    const dessiner = () => {
      const q = filtre.q.toLowerCase();
      tb.innerHTML = [...parA.values()].filter((g) => (!filtre.t || g.a.type === filtre.t) && (!q || (g.a.nom || "").toLowerCase().includes(q) || g.v.some((v) => (v.code || "").toLowerCase().includes(q)))).map((g) => {
        const tot = g.v.reduce((t, v) => t + (Number(v.qte) || 0), 0), ouvert = g.ouvert || g.v.some((v) => v.code === cible);
        return '<tr class="clic st-a" data-a="' + esc(g.a.id) + '"><td></td><td><b>' + esc(g.a.nom || g.a.id) + '</b> <span class="mut tiny">' + g.v.length + " variante(s)</span></td><td>" + esc(TYPES[g.a.type] || "—") + (g.a.a_la_commande ? ' <span class="mut tiny">à la commande</span>' : "") + "</td><td>" + esc(((g.a.fournisseurs || {}).nom) || "à rattacher") +
          '</td><td class="num right">' + tot + '</td><td class="num right">' + (() => { const j = tient(g); return j == null ? '<span class="mut" title="Aucune sortie sur ' + fenetre + ' jours">—</span>' : j < 14 ? badge(j + " j", "red") : j < 30 ? badge(j + " j", "orange") : (j > 365 ? "plus d'un an" : j + " j"); })() + '</td><td class="num right">' + (g.a.seuil == null ? "—" : g.a.seuil + (tot < g.a.seuil ? " " + badge("bas", "red") : "")) + '</td><td><button class="btn sm" data-reg="' + esc(g.a.id) + '">Réglages</button></td></tr>' +
          (ouvert ? g.v.map((v) => '<tr class="st-v' + (v.code === cible ? " st-cible" : "") + '"><td><input type="checkbox" data-c="' + v.id + '"' + (coches.has(v.id) ? " checked" : "") + ' aria-label="Choisir ' + esc(v.code) + '"></td><td>' + esc([v.couleur_fournisseur || v.couleur, v.taille].filter(Boolean).join(" · ") || "taille unique") +
            ' <span class="code">' + esc(v.code || "") + '</span></td><td colspan="2" class="mut tiny">coût moyen ' + esc(e(v.cmp)) + '</td><td class="num right">' + v.qte + '</td><td></td><td></td><td><button class="btn sm" data-aj="' + v.id + '">Corriger</button></td></tr>').join("") : "");
      }).join("") || '<tr><td colspan="8" class="mut">Aucun article.</td></tr>';
      el.querySelector("#stEt").textContent = "Étiquettes (" + coches.size + ")"; el.querySelector("#stEt").disabled = !coches.size;
    };
    dessiner();
    el.querySelectorAll(".filtres [data-t]").forEach((b) => (b.onclick = () => { filtre.t = b.dataset.t; el.querySelectorAll(".filtres [data-t]").forEach((x) => x.classList.toggle("on", x === b)); dessiner(); }));
    const cibleTr = tb.querySelector(".st-cible"); if (cibleTr) cibleTr.scrollIntoView({ block: "center" });
    el.querySelector("#stQ").oninput = (ev) => { filtre.q = ev.target.value.trim(); dessiner(); };
    el.querySelector("#stTout").onchange = (ev) => { [...parA.values()].forEach((g) => { g.ouvert = ev.target.checked || g.ouvert; g.v.forEach((v) => (ev.target.checked ? coches.add(v.id) : coches.delete(v.id))); }); dessiner(); };
    tb.onclick = (ev) => {
      const t = ev.target;
      if (t.dataset.c) { t.checked ? coches.add(Number(t.dataset.c)) : coches.delete(Number(t.dataset.c)); el.querySelector("#stEt").textContent = "Étiquettes (" + coches.size + ")"; el.querySelector("#stEt").disabled = !coches.size; return; }
      if (t.dataset.aj) return corriger(L.find((v) => v.id === Number(t.dataset.aj)));
      if (t.dataset.reg) return reglages(parA.get(t.dataset.reg).a);
      const tr = t.closest("tr.st-a"); if (tr) { const g = parA.get(tr.dataset.a); g.ouvert = !g.ouvert; dessiner(); }
    };
    if (nRea) el.querySelector("#stRea").onclick = reassortir;
    el.querySelector("#stEt").onclick = () => choisirPlanche(L.filter((v) => coches.has(v.id)).map((v) => ({ code: v.code, l1: (v.erp_articles || {}).nom || v.article_id, l2: [v.couleur, v.taille].filter(Boolean).join(" ") })));
  };
  // 24/12/2026 — réassort : le serveur calcule la proposition, l'écran la montre ; les bons ne naissent qu'après confirmation. Rien ne part au fournisseur.
  async function reassortir() {
    let p; try { p = await A.admin("erp.reassort.preparer"); } catch (x) { return toast(absent(x) ? "Le réassort n'est pas encore installé sur le serveur (fonction « admin »)." : x.message, "err"); }
    const bons = p.bons || [], sans = p.sans_fournisseur || [], n = bons.reduce((t, g) => t + g.lignes.length, 0);
    const lig = (l, f) => "<tr><td>" + esc(l.article) + "</td><td>" + esc(l.variante || "taille unique") + '</td><td class="num right">' + l.qte + '</td><td class="num right">' + l.seuil + '</td><td class="num right"><b>' + l.a_commander + "</b>" + (l.en_commande ? ' <span class="mut tiny">(' + l.en_commande + " déjà en commande)</span>" : "") + "</td><td>" + esc(f) + "</td></tr>";
    const tableau = '<div class="tbl"><table class="dense"><thead><tr><th>Article</th><th>Variante</th><th class="num right">En stock</th><th class="num right">Seuil</th><th class="num right">À commander</th><th>Fournisseur</th></tr></thead><tbody>' +
      bons.map((g) => g.lignes.map((l) => lig(l, g.fournisseur)).join("")).join("") + sans.map((l) => lig(l, "sans fournisseur")).join("") + "</tbody></table></div>" +
      (sans.length ? '<p class="tiny">' + sans.length + " ligne(s) sans fournisseur : elles n'entrent dans aucun bon. Choisis le fournisseur sur la fiche produit, puis reviens ici.</p>" : "");
    if (!n && !sans.length) { toast("Rien à réassortir : tout est déjà sur un bon ouvert", "ok"); if (A.achats) await A.achats.charger(true).catch(() => null); return A.rendus.articles(true); }
    if (!n) return A.dialogue("Réassort : aucun bon à créer", tableau);
    if (!(await A.confirmer("Préparer le réassort", "Un bon « à commander » par fournisseur, pour remonter à deux fois le seuil. Rien ne part au fournisseur : tu commandes toi-même depuis le bon." + tableau, "Créer " + bons.length + " bon(s)"))) return;
    try {
      const C = (await A.admin("erp.reassort.preparer", { creer: true })).crees || [];
      if (A.achats) await A.achats.charger(true).catch(() => null);
      A.rendus.articles(false);
      A.dialogue("Réassort préparé", "<p>" + (C.length ? "Bon(s) créé(s) : <b>" + esc(C.map((c) => c.numero + " (" + c.fournisseur + ")").join(", ")) + "</b>. Rien n'est parti au fournisseur." : "Rien à créer : tout est déjà sur un bon ouvert.") +
        '</p><div class="dlg-actions"><a class="btn pri" id="reaV" href="#bons' + (C.length === 1 ? "/" + C[0].id : "") + '">Voir les bons</a></div>', (z) => { z.querySelector("#reaV").onclick = A.fermerDlg; });
    } catch (x) { toast(x.message, "err"); }
  }
  function corriger(v) {
    A.dialogue("Corriger le stock : " + v.code, '<form class="dlg-f" id="mvF"><p>' + esc(nomV(v)) + " · en stock : <b>" + v.qte + '</b></p><label>Mouvement <select name="t"><option value="inventaire">Inventaire (comptage)</option><option value="ajustement">Ajustement</option><option value="rebut">Rebut (pièce perdue ou abîmée)</option><option value="retour_client">Retour client remis en stock</option></select></label>' +
      '<label>Quantité (+ entrée, − sortie) <input name="q" type="number" required step="1" min="-10000" max="10000"></label><label>Pourquoi (gardé dans le journal) <input name="n" required maxlength="300"></label><p class="mut tiny">Le journal ne s\'efface pas : une erreur se corrige par un nouveau mouvement.</p><div class="row"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
      const f = z.querySelector("#mvF");
      f.onsubmit = async (ev) => { ev.preventDefault(); const q = Number(f.q.value);
        if (!Number.isInteger(q) || !q) return toast("Quantité : un nombre entier, positif ou négatif", "err");
        try { await A.admin("erp.mouvement.ajouter", { variante_id: v.id, qte: q, type: f.t.value, note: f.n.value.trim() }); A.fermerDlg(); toast("Stock corrigé ✓", "ok"); await charger(true); A.rendus[A.courant()](false); } catch (x) { toast(x.message, "err"); } };
    });
  }
  function reglages(a) {
    A.dialogue("Réglages : " + (a.nom || a.id), '<form class="dlg-f" id="arF"><label>Type <select name="t">' + Object.entries(TYPES).map(([k, t]) => '<option value="' + k + '"' + (a.type === k ? " selected" : "") + ">" + esc(t) + "</option>").join("") + "</select></label>" +
      '<label class="chk"><input type="checkbox" name="c"' + (a.a_la_commande ? " checked" : "") + '><span>Acheté à la commande (pas de stock)</span></label><label>Seuil de stock tampon (vide = pas d\'alerte) <input name="s" type="number" min="0" max="10000" value="' + (a.seuil ?? "") + '"></label>' +
      '<p class="mut tiny">Textile : à la commande (L1). Sifflets, cordons, consommables : un petit stock avec un seuil.</p><div class="row"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
      const f = z.querySelector("#arF");
      f.onsubmit = async (ev) => { ev.preventDefault();
        try { await A.admin("erp.article.maj", { id: a.id, type: f.t.value, a_la_commande: f.c.checked, seuil: f.s.value === "" ? null : Number(f.s.value) }); A.fermerDlg(); toast("Article enregistré ✓", "ok"); await charger(true); A.rendus.articles(false); } catch (x) { toast(x.message, "err"); } };
    });
  }

  // ---------- Stock > Mouvements ----------
  A.SECTIONS.mouvements = "Mouvements de stock";
  const TYPEM = { reception: "Réception", fabrication: "Fabrication", expedition: "Expédition", retour_client: "Retour client", retour_fournisseur: "Retour fournisseur", rebut: "Rebut", inventaire: "Inventaire", ajustement: "Ajustement", reprise: "Reprise" };
  A.rendus.mouvements = async function () {
    const el = $("sec-mouvements"); el.innerHTML = '<p class="mut">Chargement…</p>';
    let M; try { M = (await A.admin("erp.mouvements.liste", { limite: 300 })).data || []; } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; return pasPret(el, x); }
    if (A.courant() !== "mouvements") return;
    const lig = (m) => [A.fmtD(m.le), (m.erp_variantes || {}).code || "", nomV(m.erp_variantes || {}), m.qte, TYPEM[m.type] || m.type, m.doc || "", m.note || ""];
    el.innerHTML = '<div class="toolbar"><span class="mut tiny">Les 300 derniers · chaque entrée et sortie, qui ne s\'efface pas (L12)</span><span class="sp"></span><button class="btn sm" id="mvCsv">Exporter CSV</button></div><div class="tbl"><table><thead><tr><th>Date</th><th>Code</th><th>Article</th><th class="num right">Qté</th><th>Type</th><th>Document</th><th>Note</th></tr></thead><tbody>' +
      (M.length ? M.map((m) => { const x = lig(m); return "<tr><td>" + esc(x[0]) + '</td><td><span class="code">' + esc(x[1]) + "</span></td><td>" + esc(x[2]) + '</td><td class="num right"><b style="color:' + (m.qte > 0 ? "var(--green)" : "var(--danger)") + '">' + (m.qte > 0 ? "+" : "") + m.qte + "</b></td><td>" + esc(x[4]) + "</td><td>" + esc(x[5]) + '</td><td class="tiny">' + esc(x[6]) + "</td></tr>"; }).join("")
        : '<tr><td colspan="7" class="mut">Aucun mouvement pour l\'instant.</td></tr>') + "</tbody></table></div>";
    el.querySelector("#mvCsv").onclick = () => A.csv([["Date", "Code", "Article", "Quantité", "Type", "Document", "Note"]].concat(M.map(lig)), "mouvements-stock-" + A.jourIso() + ".csv");
  };

  // ---------- Stock bas dans « À faire » ----------
  if (A.aFaire) A.aFaire.ajouter({ id: "stockbas", nom: "Stock tampon", lire: async (force) => {
    let L; try { L = await charger(force); } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; return []; }
    const t = new Map(); L.forEach((v) => { const a = v.erp_articles || {}; if (a.seuil == null) return; const g = t.get(a.id) || { a, n: 0 }; g.n += v.qte; t.set(a.id, g); });
    return [...t.values()].filter((g) => g.n < g.a.seuil).map((g) => ({ cle: "stockbas|" + g.a.id + "|" + g.n, s: 2, t: (g.a.nom || g.a.id) + " : " + g.n + " en stock (seuil " + g.a.seuil + ")", d: "à ajouter au prochain bon fournisseur", l: "#articles" }));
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
  A.stock = { charger, nomV };

  // ---------- Un code ERP lu hors station : ouvrir la bonne fiche ----------
  A.ouvrirCode = async (code) => {
    const p = code.split("-")[0];
    if (p === "ART") location.hash = "#articles/" + code;
    else if (p === "ACH" && A.achats) { const b = (await A.achats.charger(false).catch(() => [])).find((x) => x.numero === code) || (await A.achats.charger(true).catch(() => [])).find((x) => x.numero === code); if (b) location.hash = "#bons/" + b.id; else toast(code + " : bon inconnu", "err"); }
    else if (S.modes[{ OF: "flocage", COL: "colis" }[p]]) { S.attente = code; location.hash = "#station/" + { OF: "flocage", COL: "colis" }[p]; }
    else toast(code + " : ce type de code s'ouvrira avec la suite du module (Production, Expédition).", "err");
  };
});
