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
  /** Un compte ou un réseau relié (ou pas) : source({ nom, i, c, ton, etat, corps, choix, on }). i : une ou deux lettres ; ton : green, orange, red ou gray ; choix : la carte se clique (data-src). */
  const source = (o) => { const t = o.choix ? "button" : "article"; return "<" + t + (o.choix ? ' type="button" data-src="' + esc(o.choix) + '" aria-pressed="' + !!o.on + '"' : "") + ' class="src' + (o.on ? " on" : "") + '"><span class="src-h"><i style="--c:' + esc(o.c) + '" aria-hidden="true">' + esc(o.i) + "</i><b>" + esc(o.nom) + '</b><span class="badge ' + (o.ton || "gray") + '">' + esc(o.etat) + "</span></span>" + (o.corps || "") + "</" + t + ">"; };
  /** Étiquettes toujours espacées et qui passent à la ligne proprement : etiquettes([badge(…), badge(…)]). */
  const etiquettes = (L) => '<span class="etqs">' + L.filter(Boolean).join("") + "</span>";
  /** Encadré lisible dans les deux thèmes. ton : "info", "urg" (à faire), "ok". texte et bouton sont du HTML déjà sûr. */
  const colle = (h) => String(h).replace(/« /g, "«\u00a0").replace(/ »/g, "\u00a0»").replace(/(\d) (?=[€%])/g, "$1\u00a0");   // ni un guillemet, ni un € ne reste seul en bout de ligne
  const encadre = (ton, titre, texte, bouton) => '<div class="pi-ensuite' + (ton === "urg" ? " pi-urg" : ton === "ok" ? " pi-ok" : "") + '"><span class="pi-i" aria-hidden="true">' + (ton === "ok" ? "✓" : ton === "urg" ? "!" : "→") + '</span><div class="pi-t"><b>' + colle(titre) + "</b>" + (texte ? "<small>" + colle(texte) + "</small>" : "") + "</div>" + (bouton || "") + "</div>";
  /** La phrase de conclusion d'un graphique, en mots simples. ton : "bien", "mal" ou rien. bouton : HTML d'un lien ou bouton pour agir. */
  const dit = (phrase, ton, bouton) => '<p class="dit' + (ton ? " " + ton : "") + '"><span>' + colle(phrase) + "</span>" + (bouton || "") + "</p>";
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
  /** Un guide montré une étape à la fois. L : HTML déjà sûr de chaque étape. L'étape en cours est gardée dans ce navigateur. */
  const etapes = (cle, L) => { let n = 0; try { n = Math.min(L.length - 1, Math.max(0, Number(localStorage.getItem("rt-etape-" + cle)) || 0)); } catch (e) { /* navigation privée */ }
    return '<div class="etapes" data-etapes="' + esc(cle) + '">' + L.map((h, i) => '<div class="et-1"' + (i === n ? "" : " hidden") + "><b>Étape " + (i + 1) + " sur " + L.length + "</b><p>" + h + '</p><div class="row">' + (i ? '<button type="button" class="btn" data-etape="' + (i - 1) + '">Étape d\'avant</button>' : "") + (i < L.length - 1 ? '<button type="button" class="btn pri" data-etape="' + (i + 1) + '">C\'est fait, étape suivante</button>' : "") + "</div></div>").join("") + "</div>"; };
  if (typeof document !== "undefined") document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-etape]"); if (!b) return; const z = b.closest("[data-etapes]"), n = Number(b.dataset.etape);
    [...z.children].forEach((x, i) => (x.hidden = i !== n)); try { localStorage.setItem("rt-etape-" + z.dataset.etapes, n); } catch (err) { /* navigation privée */ } const s = z.children[n].querySelector(".btn.pri") || z.children[n].querySelector(".btn"); if (s) s.focus({ preventScroll: true }); });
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
    const parPage = Math.min(opts.parPage || 25, typeof matchMedia === "function" && matchMedia("(max-width: 700px)").matches ? 10 : 1e3), choix = (opts.cases || []).map(() => new Set()), texte = opts.texte || ((r) => JSON.stringify(r));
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
      boite.innerHTML = (triables.length > 1 && total > 1 ? '<label class="tri-m">Trier par <select data-tri-m>' + (tri ? "" : '<option value="">ordre conseillé</option>') + triables.map((c) => "<option" + (tri === c.t ? " selected" : "") + ">" + esc(c.t) + "</option>").join("") + "</select></label>" : "") + '<div class="tbl' + (cols.length > 4 ? " tab-f" : "") + '"><table><thead><tr>' + cols.map((c) => '<th data-tri="' + esc(c.t) + '" class="' + (c.cl || "") + (tri === c.t ? (sens > 0 ? " asc" : " desc") : "") + '"' + (tri === c.t ? ' aria-sort="' + (sens > 0 ? "ascending" : "descending") + '"' : "") + ">" + esc(c.t) + "</th>").join("") + "</tr></thead><tbody>" +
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

  // ---------- graphiques ----------
  /** Un graphique dans le temps, dessiné à la vraie largeur de sa carte (les chiffres des axes gardent leur taille du téléphone au grand écran).
      series : [{ nom, v: [nombres] }] ; labels : un texte par point.
      opts : type "barres" | "lignes" | "pile" | "groupes" (sans lui : des barres pour un comptage entier, une ligne pour une mesure), h, u (unité collée au chiffre), txt (texte de chaque valeur), bandes [{ de, a, nom }]. */
  function graphe(series, labels, opts) {
    const o = opts || {}, v = series.flatMap((s) => s.v), entier = v.every((x) => Number.isInteger(x));
    if (!labels.length) return '<p class="vide">Pas encore de données</p>';
    if (!v.some(Boolean)) return '<p class="vide">Rien sur cette période</p>';
    const type = o.type || (series.length === 1 && entier && labels.length <= 62 ? "barres" : "lignes"), top = Math.max(...series[0].v);
    return '<div class="gr" role="img" aria-label="' + esc(series.map((s) => s.nom).join(", ") + ", de " + labels[0] + " à " + labels[labels.length - 1] + ". Plus haut : " + (o.txt ? o.txt[series[0].v.indexOf(top)] : nb(top) + (o.u || "")) + ", " + labels[series[0].v.indexOf(top)]) + '" data-g="' + esc(JSON.stringify({ s: series.map((s) => [s.nom, s.v]), l: labels, t: type, h: o.h, u: o.u, x: o.txt, b: o.bandes })) + '"></div>' +
      (series.length > 1 ? '<div class="vz-leg">' + series.map((s, k) => '<span><i style="background:var(--g' + (k + 1) + ')"></i>' + esc(s.nom) + "</span>").join("") + "</div>" : "");
  }
  const nb = (x) => (Math.round((Number(x) || 0) * 100) / 100).toLocaleString("fr-FR");
  /** Graduations rondes : { pas, haut }, trois ou quatre lignes, jamais de demi-arbitre quand on compte des gens. */
  function graduer(max, entier) {
    if (!(max > 0)) return { pas: 1, haut: 1 };
    const p = Math.pow(10, Math.floor(Math.log10(max / 4))), pas = [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x * 4 >= max * 0.999 && (!entier || Number.isInteger(x))) || Math.ceil(max / 4);
    return { pas, haut: Math.ceil(max / pas - 1e-9) * pas };
  }
  function tracer(el) {
    const W = el.clientWidth; if (!W || el.dataset.w === String(W)) return; el.dataset.w = W;
    const o = JSON.parse(el.dataset.g), n = o.l.length, S = o.s, pile = o.t === "pile", barres = o.t !== "lignes", H = o.h || (W < 460 ? 176 : 208);
    const { pas, haut } = graduer(pile ? Math.max(...o.l.map((_, i) => S.reduce((t, s) => t + (s[1][i] || 0), 0))) : Math.max(...S.flatMap((s) => s[1])), S.every((s) => s[1].every(Number.isInteger)));
    const T = []; for (let t = 0; t <= haut + pas / 1e3; t += pas) T.push(t);
    const g = Math.max(...T.map((t) => nb(t).length)) * 7 + 12, d = 8, h0 = o.b && o.b.length ? 22 : 10, base = H - 24, larg = W - g - d, slot = larg / n, y = (v) => base - (v / haut) * (base - h0), x = (i) => (barres ? g + slot * (i + 0.5) : g + (n > 1 ? (i * larg) / (n - 1) : larg / 2));
    let m = (o.b || []).map((b) => '<rect class="gr-b" x="' + (x(b.de) - (barres ? slot / 2 : 0)).toFixed(1) + '" y="' + h0 + '" width="' + Math.max(3, x(b.a) - x(b.de) + (barres ? slot : 0)).toFixed(1) + '" height="' + (base - h0) + '"/><text class="gr-t" x="' + ((x(b.de) + x(b.a)) / 2).toFixed(1) + '" y="14" text-anchor="middle">' + esc(b.nom || "") + "</text>").join("");
    m += T.map((t) => '<line class="gr-l' + (t ? "" : " gr-0") + '" x1="' + g + '" x2="' + (W - d) + '" y1="' + y(t).toFixed(1) + '" y2="' + y(t).toFixed(1) + '"/><text class="gr-t" x="' + (g - 8) + '" y="' + (y(t) + 4).toFixed(1) + '" text-anchor="end">' + nb(t) + "</text>").join("");
    const barre = (px, w, v, bas, k, rond) => { const ht = (v / haut) * (base - h0), y1 = bas - ht, r = rond ? Math.min(3, w / 2, ht) : 0; return v > 0 ? '<path fill="var(--g' + k + ')" d="M' + px.toFixed(1) + " " + bas.toFixed(1) + "V" + (y1 + r).toFixed(1) + "q0 " + -r + " " + r + " " + -r + "h" + (w - 2 * r).toFixed(1) + "q" + r + " 0 " + r + " " + r + "V" + bas.toFixed(1) + 'z"/>' : ""; };
    if (barres) { const nS = pile ? 1 : S.length, w = Math.max(2, Math.min(28, (slot * 0.72 - 2 * (nS - 1)) / nS));
      for (let i = 0; i < n; i++) { let bas = base; const der = S.reduce((a, s, k) => (s[1][i] > 0 ? k : a), 0); S.forEach((s, k) => { const v = s[1][i] || 0; m += barre(x(i) - (w * nS + 2 * (nS - 1)) / 2 + (pile ? 0 : k * (w + 2)), w, v, bas, k + 1, !pile || k === der); if (pile && v > 0) bas -= (v / haut) * (base - h0) + (k === der ? 0 : 1); }); } }
    else S.forEach((s, k) => { const pts = s[1].map((v, i) => x(i).toFixed(1) + " " + y(v || 0).toFixed(1)); if (S.length === 1) m += '<defs><linearGradient id="grF" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--g1)" stop-opacity=".38"/><stop offset="1" stop-color="var(--g1)" stop-opacity=".03"/></linearGradient></defs><path fill="url(#grF)" d="M' + x(0).toFixed(1) + " " + base + "L" + pts.join("L") + "L" + x(n - 1).toFixed(1) + " " + base + 'z"/>'; m += '<path fill="none" stroke="var(--g' + (k + 1) + ')" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="M' + pts.join("L") + '"/><circle cx="' + x(n - 1).toFixed(1) + '" cy="' + y(s[1][n - 1] || 0).toFixed(1) + '" r="4" fill="var(--g' + (k + 1) + ')" stroke="var(--surface)" stroke-width="2"/>'; });
    const lt = Math.max(...o.l.map((t) => String(t).length)) * 6.6 + 14, saut = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(larg / lt))));
    m += o.l.map((t, i) => ((n - 1 - i) % saut ? "" : '<text class="gr-t" x="' + Math.min(W - 2 - (String(t).length * 6.4) / 2, x(i)).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(t) + "</text>")).join("");
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" aria-hidden="true"><g class="gr-v"></g>' + m + '</svg><div class="gr-i" hidden></div>';
    const bulle = el.lastChild, vise = el.querySelector(".gr-v");
    el.onpointermove = (e) => { const px = e.clientX - el.getBoundingClientRect().left, i = Math.max(0, Math.min(n - 1, barres ? Math.floor((px - g) / slot) : Math.round(((px - g) / larg) * (n - 1))));
      vise.innerHTML = barres ? '<rect class="gr-s" x="' + (x(i) - slot / 2).toFixed(1) + '" y="' + h0 + '" width="' + slot.toFixed(1) + '" height="' + (base - h0) + '"/>' : '<line class="gr-c" x1="' + x(i) + '" x2="' + x(i) + '" y1="' + h0 + '" y2="' + base + '"/>';
      bulle.innerHTML = "<small>" + esc(o.l[i]) + "</small>" + S.map((s, k) => "<span><i style=\"background:var(--g" + (k + 1) + ')"></i>' + (S.length > 1 ? esc(s[0]) + " " : "") + "<b>" + esc(o.x ? o.x[i] : nb(s[1][i]) + (o.u || "")) + "</b></span>").join("");
      bulle.hidden = false; bulle.style.left = Math.max(0, Math.min(W - bulle.offsetWidth, x(i) - bulle.offsetWidth / 2)) + "px"; };
    el.onpointerleave = () => { bulle.hidden = true; vise.innerHTML = ""; };
  }

  // ---------- tableaux étroits ----------
  /** Pastille aux initiales devant le nom d'une personne : une couleur par nom, toujours la même. */
  const initiales = (n) => { const m = String(n).normalize("NFD").replace(/[^A-Za-z -]/g, "").trim().split(/[\s-]+/).filter(Boolean); return m.length ? (m[0][0] + (m.length > 1 ? m[m.length - 1][0] : "")).toUpperCase() : ""; };
  const rond = (nom) => '<span class="rond r' + ([...String(nom)].reduce((t, x) => t + x.charCodeAt(0), 0) % 5) + '" aria-hidden="true">' + initiales(nom) + "</span>";
  function pastille(c) {
    if (c.querySelector(".rond, img, input")) return; const s = c.querySelector("strong, b"), ini = s && initiales(s.textContent); if (!ini) return;
    c.insertAdjacentHTML("afterbegin", rond(s.textContent)); c.classList.add("av");
  }
  /** Prépare un tableau à devenir une liste de fiches quand la place manque (admin-dessin.css) : chaque case porte son titre, la première qui a un nom devient la tête.
      Fait pour tous les tableaux de l'admin, y compris ceux que les pages écrivent elles-mêmes. */
  /** Plusieurs boutons dans une case : le premier reste, les autres passent dans le menu « ⋯ » (une ligne de tableau tient sur une ligne). */
  let nMenu = 0;
  function ranger(c) {
    if (c.querySelector("[popover]") || c.querySelector("select, input, details") || typeof c.showPopover !== "function") return;
    const B = [...c.querySelectorAll(".btn")].filter((b) => !b.hidden && !b.classList.contains("hidden")); if (B.length < 2 || (B.length === 2 && (B[0].textContent + B[1].textContent).trim().length < 12)) return;
    const un = B.find((b) => b.classList.contains("pri")) || B[0], id = "plus" + ++nMenu, m = document.createElement("div"), o = document.createElement("button");
    m.id = id; m.className = "plus-m"; m.setAttribute("popover", ""); o.type = "button"; o.className = "btn sm plus-b"; o.textContent = "⋯"; o.setAttribute("popovertarget", id); o.setAttribute("aria-label", "Autres actions");
    B.filter((b) => b !== un).forEach((b) => m.append(b)); un.after(o, m); m.addEventListener("click", () => m.hidePopover());
    m.addEventListener("toggle", (e) => { if (e.newState !== "open") return; const r = o.getBoundingClientRect(), bas = r.bottom + 4 + m.offsetHeight < window.innerHeight; m.style.left = Math.max(8, r.right - m.offsetWidth) + "px"; m.style.top = (bas ? r.bottom + 4 : Math.max(8, r.top - 4 - m.offsetHeight)) + "px"; });
  }
  /** Sous un chiffre, « 21 de plus que les 28 jours d'avant (+12 %) » devient « ↑ 12 % » ; la phrase entière reste au survol. */
  function raccourcir(z) {
    if (z.title || z.children.length) return; const t = z.textContent.trim(), m = t.match(/^(?:(.*), )?(.+?) de (plus|moins) que [^()]*(?:\([+−](\d+ %)\))?$/); if (!m) return;
    z.title = t; z.innerHTML = '<span class="evo">' + (m[3] === "plus" ? "↑ " : "↓ ") + esc(m[4] || m[2]) + "</span>" + (m[1] ? " " + esc(m[1]) : "");
  }
  function mettreEnFiches(t) {
    const th = (t.tHead && t.tHead.rows[0]) || t.rows[0]; if (!th || t.classList.contains("reste")) return;   // « reste » : trois ou quatre colonnes de chiffres, lisibles même au téléphone
    const noms = t.tHead ? [...th.cells].map((x) => x.textContent.trim()) : [], tete = Math.max(0, noms.findIndex((n) => n && !/^(date|quand|reçu|reçue le|reçu le|n°|✓)$/i.test(n)));
    for (const z of t.querySelectorAll("td .mut")) if (/^pas (encore )?mesurée?$/.test(z.textContent.trim())) { z.title = "pas encore mesuré"; z.textContent = "—"; }   // dans un tableau, un tiret suffit ; le mot entier est au survol
    for (const b of t.tBodies) for (const l of b.rows) [...l.cells].forEach((c, i) => { if (c.colSpan > 1) return; if (c.dataset.l == null) c.dataset.l = noms[i] === "✓" ? "" : noms[i] || ""; if (/^(Arbitre|Officiel|Client|Personne|Compte)s?$/.test(noms[i])) pastille(c); c.classList.toggle("tete", i === tete); if (/^\d\d\/\d\d\/\d{2,4}( \d\d:\d\d)?$/.test(c.textContent.trim())) c.classList.add("nw"); const act = c.querySelector(".btn, button, select, input:not([type=checkbox])"); if (act) { c.classList.add(act.matches(".btn, button") ? "actes" : "large"); ranger(c); } c.classList.toggle("long", !act && c.textContent.trim().length > 26); c.classList.toggle("rien", !act && !c.querySelector("input, img, svg") && /^(—|-|)$/.test(c.textContent.trim())); });
    // Trop de colonnes pour la place, ou un tableau qui déborde quand même : fiches.
    const boite = t.closest(".tbl, .card") || t.parentElement, place = boite.clientWidth; if (!place) return;
    const trop = () => t.scrollWidth > place + 1; t.classList.remove("fiches", "serre", "sans-l", "sans-m", "defile");
    if ((!t.tHead && th.cells.length > 2 && place < 520) || place < Math.min(640, th.cells.length * (th.cells.length > 4 ? 120 : 100))) { t.classList.add("fiches"); return; }
    // b299 — un tableau trop large se resserre, puis cache ses colonnes secondaires, puis défile. Les fiches sont pour les petits écrans : sur ordinateur, quelques pixels de trop cassaient toute la liste.
    for (const c of ["serre", "sans-l", "sans-m"]) if (trop()) t.classList.add(c);
    if (trop()) { const petit = place < 640; if (petit) t.classList.remove("serre", "sans-l", "sans-m"); t.classList.add(petit ? "fiches" : "defile"); }
    const z = t.closest(".tbl"); if (z) { if (t.classList.contains("defile")) { z.tabIndex = 0; z.setAttribute("role", "region"); z.setAttribute("aria-label", "Tableau à faire défiler"); } else if (z.getAttribute("role") === "region") ["tabindex", "role", "aria-label"].forEach((k) => z.removeAttribute(k)); }
  }
  if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") { let prevu = 0;
    const revoir = () => { if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; document.querySelectorAll(".sec.active .gr, .drawer .gr").forEach(tracer); document.querySelectorAll(".sec.active :is(.tile small, .vz-s)").forEach(raccourcir); document.querySelectorAll(".sec.active table, .drawer table, dialog table").forEach(mettreEnFiches); vigie.takeRecords(); }); };   // takeRecords : nos propres changements ne relancent rien
    const vigie = new MutationObserver(revoir); vigie.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "open"] }); window.addEventListener("resize", revoir); }

  /** Fin de saison proposée pour un accès offert : le 31 août. Dès le 1er juillet, celle de la saison qui vient (même règle que les paiements). */
  const finSaison = (d = new Date()) => (d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear()) + "-08-31";

  return { finSaison, graphe, graduer, initiales, rond, source, net, fautes, correspond, etiquettes, encadre, dit, mesure, evolution, replier, etapes, tableau, tableaux: vus };
})();
