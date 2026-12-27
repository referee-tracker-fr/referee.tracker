/* Pièces communes de l'admin (b289, revue de Clément du 26/12/2026) : tout ce que plusieurs pages dessinent pareil est ici, une seule fois.
   Chargé avant admin.js, qui les redonne aux pages dans A (A.tableau, A.replier, A.etiquettes, A.encadre, A.dit, A.evolution, A.mesure, A.correspond).
   Règles : un grand tableau est replié sous un titre qui donne déjà le résultat ; 25 lignes par page ; la recherche accepte les fautes ;
   un graphique a une phrase de conclusion ; un chiffre inconnu s'écrit « pas encore mesuré », jamais 0. */
"use strict";
window.RT_COMMUNS = (function () {
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const net = (t) => String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  // ---------- recherche qui accepte les fautes ----------
  /** Nombre de fautes entre a et b (lettre en trop, oubliée, changée, ou deux lettres inversées), arrêté dès que max est dépassé. */
  function fautes(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let av = null, p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const l = [i]; let min = i;
      for (let j = 1; j <= b.length; j++) {
        l[j] = Math.min(p[j] + 1, l[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (av && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) l[j] = Math.min(l[j], av[j - 2] + 1);
        if (l[j] < min) min = l[j];
      }
      if (min > max) return max + 1;
      av = p; p = l;
    }
    return p[b.length];
  }
  /** Vrai si chaque mot cherché est dans le texte, à une faute près dès 4 lettres, deux dès 8 (début de mot compris : « rehbo » trouve « Rebholz »). */
  function correspond(texte, q) {
    const t = net(texte), mots = net(q).split(/\s+/).filter(Boolean); let M = null;
    return mots.every((m) => { if (t.includes(m)) return true; if (m.length < 4 || /^\d+$/.test(m)) return false;
      const max = m.length >= 8 ? 2 : 1; M = M || t.split(/[^a-z0-9]+/).filter((x) => x.length > 2);
      return M.some((x) => fautes(m, x, max) <= max || (x.length > m.length && [m.length - 1, m.length, m.length + 1].some((n) => fautes(m, x.slice(0, n), max) <= max))); });
  }

  // ---------- petites pièces ----------
  /** Étiquettes toujours espacées et qui passent à la ligne proprement : etiquettes([badge(…), badge(…)]). */
  const etiquettes = (L) => '<span class="etqs">' + L.filter(Boolean).join("") + "</span>";
  /** Encadré lisible dans les deux thèmes. ton : "info", "urg" (à faire), "ok". texte et bouton sont du HTML déjà sûr. */
  const encadre = (ton, titre, texte, bouton) => '<div class="pi-ensuite' + (ton === "urg" ? " pi-urg" : ton === "ok" ? " pi-ok" : "") + '"><span class="pi-i" aria-hidden="true">' + (ton === "ok" ? "✓" : ton === "urg" ? "!" : "→") + '</span><div class="pi-t"><b>' + titre + "</b>" + (texte ? "<small>" + texte + "</small>" : "") + "</div>" + (bouton || "") + "</div>";
  /** La phrase de conclusion d'un graphique, en mots simples. ton : "bien", "mal" ou rien. bouton : HTML d'un lien ou bouton pour agir. */
  const dit = (phrase, ton, bouton) => '<p class="dit' + (ton ? " " + ton : "") + '"><span>' + phrase + "</span>" + (bouton || "") + "</p>";
  /** Un chiffre, ou « pas encore mesuré » quand on ne le connaît pas. */
  const mesure = (v, fmt) => (v == null || v === "" || Number.isNaN(v) ? '<span class="mut">pas encore mesuré</span>' : esc(fmt ? fmt(v) : v));
  /** « 12 de plus que la semaine d'avant (+20 %) ». quoi : « la semaine d'avant », « l'objectif »… fmt : mise en forme du chiffre. */
  function evolution(v, avant, quoi, fmt) {
    if (v == null || avant == null) return "pas encore de comparaison"; const d = v - avant, f = fmt || ((x) => String(Math.round(x * 10) / 10).replace(".", ","));
    return d === 0 ? "comme " + quoi : f(Math.abs(d)) + (d > 0 ? " de plus que " : " de moins que ") + quoi + (avant ? " (" + (d > 0 ? "+" : "−") + Math.round(Math.abs(d / avant) * 100) + " %)" : "");
  }
  /** Bloc replié par défaut. o : { titre, resume (le résultat, visible plié), corps, ouvert, cle }. L'état ouvert est gardé tant que l'admin reste ouvert. */
  const ouverts = new Map();
  const replier = (o) => { const cle = o.cle || o.titre; return '<details class="repli" data-repli="' + esc(cle) + '"' + ((ouverts.has(cle) ? ouverts.get(cle) : o.ouvert) ? " open" : "") + "><summary><b>" + esc(o.titre) + "</b>" + (o.resume ? '<span class="repli-r">' + esc(o.resume) + "</span>" : "") + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div class="repli-c">' + (o.corps || "") + "</div></details>"; };
  if (typeof document !== "undefined") document.addEventListener("toggle", (e) => { const d = e.target; if (d && d.dataset && d.dataset.repli) ouverts.set(d.dataset.repli, d.open); }, true);

  // ---------- tableau ----------
  const vus = new Set();   // tous les tableaux dessinés : la recherche du haut filtre ceux de la page affichée
  /** tableau(cible, cols, rows, opts) — triable, 25 lignes par page.
      cols : [{ t: titre, k: clé de tri (nom ou fonction), r: ligne → HTML, cl: classes }].
      opts : texte(ligne), filtre(ligne), tri, sens, clic(ligne), action(nom, ligne, bouton), vide, recherche() — comme avant, plus :
        titre, resume      → tableau replié sous ce titre ; resume = texte, ou fonction (lignes trouvées) → texte
        chercher           → champ de recherche visible au-dessus, tolérant aux fautes (« Trouver un arbitre ») ; écrire dedans ouvre le tableau
        cases              → filtres à cases, comme Excel : [{ t: "Arbitre", v: ligne → valeur }] ; plusieurs choix par filtre. Avec « serveur » : { t, valeurs: () => […], nom: valeur → texte }
        parPage            → 25 par défaut
        serveur            → async ({ q, tri, sens, page, parPage, cases }) → { lignes, total } : recherche, tri et pages faits par la base (rows est alors ignoré) */
  function tableau(cible, cols, rows, opts) {
    opts = opts || {}; rows = rows || [];
    let tri = opts.tri || null, sens = opts.sens || 1, page = 0, total = rows.length, L = [], tour = 0;
    const parPage = opts.parPage || 25, choix = (opts.cases || []).map(() => new Set()), texte = opts.texte || ((r) => JSON.stringify(r));
    const cle = "t:" + (opts.titre || "") + ":" + (cible.id || ""), val = (r, c) => (typeof c.k === "function" ? c.k(r) : r[c.k]);
    cible.innerHTML = (opts.chercher ? '<label class="cherche"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg><input type="search" placeholder="' + esc(opts.chercher) + '" aria-label="' + esc(opts.chercher) + '" autocomplete="off"></label>' : "") +
      (choix.length ? '<div class="cases">' + opts.cases.map((c, i) => '<details class="case" data-case="' + i + '"><summary>' + esc(c.t) + '</summary><div class="case-m"></div></details>').join("") + '<button type="button" class="btn sm" data-vider hidden>Tout effacer</button></div>' : "") +
      (opts.titre ? replier({ titre: opts.titre, cle, ouvert: opts.ouvert, resume: " " }) : '<div class="tab-c"></div>');
    const boite = cible.querySelector(opts.titre ? ".repli-c" : ".tab-c"), champ = cible.querySelector(".cherche input"), pli = opts.titre && cible.querySelector("details.repli"), vider = cible.querySelector("[data-vider]");
    const q = () => ((champ ? champ.value : "") + " " + (opts.recherche ? opts.recherche() : "")).trim();
    function filtrees() {
      const m = q(); let l = rows.filter((r) => (!m || correspond(texte(r), m)) && choix.every((S, i) => !S.size || S.has(String(opts.cases[i].v(r) ?? "—"))));
      if (opts.filtre) l = l.filter(opts.filtre);
      const c = tri && cols.find((x) => x.t === tri);
      if (c) l.sort((a, b) => { const x = val(a, c), y = val(b, c); if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1; return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "fr")) * sens; });
      return l;
    }
    function peindre() {
      const pages = Math.max(1, Math.ceil(total / parPage)), de = page * parPage;
      if (pli) pli.querySelector(".repli-r").textContent = typeof opts.resume === "function" ? opts.resume(L, total) : opts.resume || total + (total > 1 ? " lignes" : " ligne");
      const V = opts.serveur ? L : L.slice(de, de + parPage);
      const triables = cols.filter((c) => c.t && c.k);
      boite.innerHTML = (triables.length > 1 && total > 1 ? '<label class="tri-m">Trier par <select data-tri-m>' + (tri ? "" : '<option value="">…</option>') + triables.map((c) => "<option" + (tri === c.t ? " selected" : "") + ">" + esc(c.t) + "</option>").join("") + "</select></label>" : "") + '<div class="tbl' + (cols.length > 4 ? " tab-f" : "") + '"><table><thead><tr>' + cols.map((c) => '<th data-tri="' + esc(c.t) + '" class="' + (c.cl || "") + (tri === c.t ? (sens > 0 ? " asc" : " desc") : "") + '"' + (tri === c.t ? ' aria-sort="' + (sens > 0 ? "ascending" : "descending") + '"' : "") + ">" + esc(c.t) + "</th>").join("") + "</tr></thead><tbody>" +
        (V.length ? V.map((r, i) => '<tr data-i="' + i + '"' + (opts.clic ? ' class="clic"' : "") + ">" + cols.map((c) => '<td class="' + (c.cl || "") + '" data-l="' + esc(c.t) + '">' + c.r(r) + "</td>").join("") + "</tr>").join("") : '<tr><td colspan="' + cols.length + '" class="vide">' + esc(opts.vide || "Aucun résultat") + "</td></tr>") + "</tbody></table></div>" +
        '<div class="tab-p"><span>' + (total ? (de + 1) + " à " + Math.min(total, de + parPage) + " sur " + total : "0 ligne") + "</span>" + (pages > 1 ? '<button type="button" class="btn sm" data-p="-1"' + (page ? "" : " disabled") + '>Précédents</button><button type="button" class="btn sm" data-p="1"' + (page < pages - 1 ? "" : " disabled") + ">Suivants</button>" : "") + "</div>";
      boite.querySelectorAll("th[data-tri]").forEach((th) => (th.onclick = () => { if (tri === th.dataset.tri) sens = -sens; else { tri = th.dataset.tri; sens = 1; } page = 0; rendre(true); }));
      const tm = boite.querySelector("[data-tri-m]"); if (tm) tm.onchange = () => { tri = tm.value; sens = 1; page = 0; rendre(true); };
      boite.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => { page += Number(b.dataset.p); rendre(true); }));
      if (opts.clic) boite.querySelectorAll("tr.clic").forEach((tr) => (tr.onclick = (e) => { if (!e.target.closest("button,a,input,label")) opts.clic(V[Number(tr.dataset.i)]); }));
      if (opts.action) boite.querySelectorAll("button[data-act]").forEach((b) => (b.onclick = () => opts.action(b.dataset.act, V[Number(b.closest("tr").dataset.i)], b)));
      if (vider) vider.hidden = !choix.some((S) => S.size);
      cible.querySelectorAll(".case").forEach((d) => { const n = choix[Number(d.dataset.case)].size; d.classList.toggle("on", n > 0); d.querySelector("summary").textContent = opts.cases[Number(d.dataset.case)].t + (n ? " (" + n + ")" : ""); });
    }
    async function rendre(garderPage) {
      if (garderPage !== true) page = 0;
      if (!opts.serveur) { L = filtrees(); total = L.length; return peindre(); }
      const t = ++tour; boite.classList.add("attend");
      try { const r = await opts.serveur({ q: q(), tri, sens, page, parPage, cases: choix.map((S) => [...S]) }); if (t !== tour) return; L = r.lignes || []; total = Number(r.total) || 0; peindre(); }
      catch (e) { if (t === tour) boite.innerHTML = '<p class="err">La liste n\'a pas pu être lue : ' + esc(e.message) + '</p><button type="button" class="btn sm" data-re>Réessayer</button>', boite.querySelector("[data-re]").onclick = () => rendre(true); }
      finally { if (t === tour) boite.classList.remove("attend"); }
    }
    let minuteur = 0;
    if (champ) champ.addEventListener("input", () => { clearTimeout(minuteur); minuteur = setTimeout(() => { if (pli && champ.value.trim()) pli.open = true; rendre(); }, opts.serveur ? 250 : 80); });
    cible.querySelectorAll(".case").forEach((d) => { const i = Number(d.dataset.case), C = opts.cases[i], S = choix[i], m = d.querySelector(".case-m");
      d.addEventListener("toggle", () => { if (!d.open) return; cible.querySelectorAll(".case[open]").forEach((x) => { if (x !== d) x.open = false; });
        const V = (typeof C.valeurs === "function" ? C.valeurs() : C.valeurs) || [...new Set(rows.map((r) => String(C.v(r) ?? "—")))].sort((a, b) => a.localeCompare(b, "fr", { numeric: true })), nom = C.nom || ((v) => v);
        m.innerHTML = '<input type="search" placeholder="Chercher…" aria-label="Chercher dans ' + esc(C.t) + '"><div class="case-l">' + V.map((v) => '<label><input type="checkbox" value="' + esc(v) + '"' + (S.has(v) ? " checked" : "") + "><span>" + esc(nom(v)) + "</span></label>").join("") + "</div>";
        m.querySelector("input[type=search]").oninput = (e) => m.querySelectorAll("label").forEach((l) => { l.hidden = !!e.target.value.trim() && !correspond(l.textContent, e.target.value); });
        m.onchange = (e) => { if (e.target.type !== "checkbox") return; if (e.target.checked) S.add(e.target.value); else S.delete(e.target.value); if (pli) pli.open = true; rendre(); }; }); });
    if (vider) vider.onclick = () => { choix.forEach((S) => S.clear()); cible.querySelectorAll(".case").forEach((d) => (d.open = false)); rendre(); };
    const t = { rendre: () => rendre(), cible }; t.pret = rendre(); vus.add(t); return t;
  }
  if (typeof document !== "undefined") document.addEventListener("click", (e) => document.querySelectorAll(".case[open]").forEach((d) => { if (!d.contains(e.target)) d.open = false; }));

  // ---------- tableaux étroits ----------
  /** Prépare un tableau à devenir une liste de fiches quand la place manque (admin-dessin.css) : chaque case porte son titre, la première qui a un nom devient la tête.
      Fait pour tous les tableaux de l'admin, y compris ceux que les pages écrivent elles-mêmes. */
  function mettreEnFiches(t) {
    const th = (t.tHead && t.tHead.rows[0]) || t.rows[0]; if (!th) return;
    const noms = t.tHead ? [...th.cells].map((x) => x.textContent.trim()) : [], tete = Math.max(0, noms.findIndex((n) => n && !/^(date|reçu le|n°|✓)$/i.test(n)));
    for (const b of t.tBodies) for (const l of b.rows) [...l.cells].forEach((c, i) => { if (c.colSpan > 1) return; if (c.dataset.l == null) c.dataset.l = noms[i] || ""; c.classList.toggle("tete", i === tete); if (c.querySelector(".btn, button, select, input:not([type=checkbox])")) c.classList.add("large"); });
    // Trop de colonnes pour la place, ou un tableau qui déborde quand même : fiches.
    const boite = t.closest(".tbl, .card") || t.parentElement, place = boite.clientWidth; if (!place) return;
    t.classList.remove("fiches"); t.classList.toggle("fiches", place < Math.min(660, th.cells.length * 104) || t.scrollWidth > place + 1);
  }
  if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") { let prevu = 0;
    const revoir = () => { if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; document.querySelectorAll(".sec.active table, .drawer table, dialog table").forEach(mettreEnFiches); vigie.takeRecords(); }); };   // takeRecords : nos propres changements ne relancent rien
    const vigie = new MutationObserver(revoir); vigie.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "open"] }); window.addEventListener("resize", revoir); }

  return { net, fautes, correspond, etiquettes, encadre, dit, mesure, evolution, replier, tableau, tableaux: vus };
})();
