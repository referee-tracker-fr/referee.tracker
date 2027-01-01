/* Page « Site web › Modifier une page » (b289, revue de Clément du 26/12/2026 : « comme si j'étais dans WordPress »).
   Un seul écran : choisir une page, la voir, cliquer un texte, un bouton ou une image, modifier, voir le résultat tout de suite, publier, revenir en arrière.
   Le serveur (site-pages.ts) rend la page SANS aucun script, avec un repère sur ce qui se modifie ; elle s'affiche dans un cadre qui interdit les scripts.
   Un calque transparent posé par-dessus reçoit le défilement et les clics : Safari ne transmet pas les clics faits dans un cadre sans scripts.
   Rien ne part sans « Publier » et sa confirmation. La page est en ligne environ une minute après. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, encadre, replier } = A, AUTH = /AUTH_REQUIRED|MFA_REQUIRED/, SITE = "https://www.referee-tracker.fr", MO = 1024 * 1024;
  /** Adresse d'une page (« / », « /tarifs.html », « /en/ ») → son fichier dans le dépôt du site. */
  const fichier = (u) => { const c = String(u || "/").replace(/^\/+/, ""); return !c ? "index.html" : c.endsWith("/") ? c + "index.html" : c; };
  const net = (t) => String(t == null ? "" : t).replace(/[ \t\r\n]+/g, " ").trim();
  /** Ce qui ne va pas dans une valeur, ou "" (le serveur refait tous ces contrôles). */
  function defaut(quoi, v) {
    if (/\bf[ .]?f[ .]?b[ .]?b\b|f[ée]d[ée]ration\s+fran[çc]aise\s+de\s+basket/i.test(v)) return "Le site reste neutre : pas de mention de la fédération.";
    if (quoi === "texte") return !v ? "Un texte ne peut pas être vide." : v.length > 2000 ? "Trop long : 2 000 caractères au plus." : "";
    if (quoi === "alt") return v.length > 250 ? "Trop long : 250 caractères au plus." : "";
    if (quoi === "lien") return v.length <= 300 && /^(\/(?!\/)|#|https:\/\/[^/@]+\.[^/@]+|mailto:[^@?&]+@[^@?&]+\.[^@?&]+)[^\s"'<>\\`]*$/i.test(v) && !/[\s"'<>\\`]/.test(v) ? "" : "Écris une page du site (/tarifs.html), un endroit de la page (#prix), une adresse https:// ou un mail (mailto:nom@site.fr).";
    return "";
  }
  const cle = (quoi, i) => quoi + ":" + i, avantDe = (P, quoi, i) => { const x = (quoi === "texte" ? P.morceaux : quoi === "lien" ? P.liens : P.images).find((y) => y.i === i); return x && { texte: x.texte, lien: x.href, alt: x.alt, image: x.src }[quoi]; };
  /** Note un changement dans M, ou l'enlève si la valeur redevient celle de la page. plus : { fichier, vue, l, h } pour une image. */
  function changer(P, M, quoi, i, valeur, plus) {
    const avant = avantDe(P, quoi, i), apres = quoi === "image" ? valeur : net(valeur);
    if (avant === undefined || apres === avant) M.delete(cle(quoi, i)); else M.set(cle(quoi, i), Object.assign({ quoi, i, avant, apres, err: defaut(quoi, apres) }, plus));
  }
  /** Après un rechargement, repose les changements en attente sur la page neuve quand l'ancienne valeur y est encore, une seule fois. Rend { M, perdus }. */
  function reposer(P, M) {
    const N = new Map(), perdus = [];
    M.forEach((x) => { const L = (x.quoi === "texte" ? P.morceaux : x.quoi === "lien" ? P.liens : P.images).filter((y) => avantDe(P, x.quoi, y.i) === x.avant), y = L.find((z) => z.i === x.i) || (L.length === 1 ? L[0] : null);
      if (y) N.set(cle(x.quoi, y.i), Object.assign({}, x, { i: y.i })); else perdus.push(x); });
    return { M: N, perdus };
  }
  const envoi = (M) => [...M.values()].map((x) => (x.quoi === "image" ? { quoi: x.quoi, i: x.i, avant: x.avant, fichier: x.fichier, l: x.l, h: x.h } : { quoi: x.quoi, i: x.i, avant: x.avant, apres: x.apres }));
  A.site = { fichier, defaut, changer, reposer, envoi };   // lu par tests/sitepages.test.js

  let page = "", P = null, M = new Map(), choisi = null, tel = innerWidth < 700, conflit = false, versions = null, vue = null, recentes = [];   // recentes : images publiées à l'instant, pas encore en ligne sur le site
  const NOMS = { texte: "Texte", lien: "Lien", alt: "Description de l'image", image: "Image" };
  A.SECTIONS.sitetxt = "Modifier une page du site";
  addEventListener("beforeunload", (e) => { if (M.size) e.preventDefault(); });
  const perdre = async () => !M.size || A.confirmer("Laisser tes changements ?", "Ils ne sont pas en ligne : ils seront perdus.", "Laisser", true);

  A.rendus.sitetxt = async function (force, params) {   // #sitetxt/%2Ftarifs.html ouvre cette page directement
    const el = $("sec-sitetxt"); let veut = ""; try { veut = decodeURIComponent((params && params[0]) || ""); } catch (e) { /* adresse abîmée : page en cours */ } if (!/^\/[\w./-]*$/.test(veut)) veut = "";
    if (veut && veut !== page && (await perdre())) ouvrir(veut);
    if (!page) page = "/";
    if (force || !P) {
      if (!el.innerHTML || !P) el.innerHTML = '<p class="mut">Lecture de la page…</p>';
      const p = page, [R] = await Promise.all([A.admin("site.page.lire", { chemin: fichier(p) }).catch((e) => { if (AUTH.test(e.message)) throw e; return { erreur: e.message }; }), pages()]);
      if (p !== page) return; P = R; versions = null; choisi = null;
      if (P.morceaux && M.size) { const r = reposer(P, M); M = r.M; if (r.perdus.length) toast(r.perdus.length + " changement(s) à refaire : ce texte a changé en ligne", "err"); }
      conflit = false;
    }
    if (A.courant() === "sitetxt") dessiner(el);
  };
  const ouvrir = (p) => { page = p; P = null; M = new Map(); choisi = null; recentes = []; };
  /** Les pages du site : la liste déjà lue par « Site vitrine », sinon la fiche publique du site. */
  async function pages() {
    if ((A.cache.sitePL || []).length) return;
    const j = await fetch(SITE + "/seo-etat.json", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
    A.cache.sitePL = ((j && j.pages) || []).map((p) => ({ u: String(p.url || "").replace(/^https?:\/\/[^/]+/i, "") || "/", t: String(p.titre || p.url).split(/ — | : | \| /)[0] })).filter((p) => !/404/.test(p.u));
  }

  function dessiner(el) {
    const PL = (A.cache.sitePL || []).length ? A.cache.sitePL : [{ u: "/", t: "Accueil" }, { u: "/tarifs.html", t: "Tarifs" }], L = PL.some((p) => p.u === page) ? PL : PL.concat([{ u: page, t: page }]), en = (p) => p.u.startsWith("/en/");
    const opt = (p) => '<option value="' + esc(p.u) + '"' + (p.u === page ? " selected" : "") + ">" + esc(p.t) + "</option>", modifiable = !!P.morceaux, larg = (t, l) => '<button type="button" class="' + (tel === t ? "on" : "") + '" data-larg="' + (t ? 1 : 0) + '" aria-pressed="' + (tel === t) + '">' + l + "</button>";
    const absent = P.erreur && /Action inconnue/i.test(P.erreur);
    el.innerHTML = '<div class="card rz-page"><label class="f">Page du site<select id="spPage">' + L.filter((p) => !en(p)).map(opt).join("") + (L.some(en) ? '<optgroup label="En anglais">' + L.filter(en).map(opt).join("") + "</optgroup>" : "") + "</select></label>" + (P.html ? '<div class="filtres" role="group" aria-label="Largeur de l\'aperçu">' + larg(false, "Ordinateur") + larg(true, "Téléphone") + "</div>" : "") + '<a class="btn" target="_blank" rel="noopener" href="' + esc(SITE + page) + '">Voir en ligne</a></div>' +
      '<div id="spMot"></div>' + (P.configure === false ? guide() : "") +
      (P.html ? '<div class="sp-ecran' + (modifiable ? "" : " seul") + '"><div class="sp-vue' + (tel ? " tel" : "") + '"><iframe id="spCadre" sandbox="allow-same-origin" tabindex="-1" title="Aperçu de la page"></iframe><div class="sp-calque" id="spCalque" tabindex="0" role="group" aria-label="Aperçu de la page : clique ce que tu veux changer"><div></div></div></div>' + (modifiable ? '<aside class="card sp-pan" id="spPan" aria-live="polite"></aside>' : "") + "</div>" : "") +
      (modifiable ? '<div class="st-bar"><span id="spN"></span><span class="sp"></span><button type="button" class="btn" id="spAnn">Tout annuler</button><button type="button" class="btn pri" id="spPub">Publier</button></div><br><div id="spTout"></div>' + replier({ titre: "Versions", resume: "les 10 dernières publications de cette page, pour revenir en arrière", corps: '<div id="spVer"></div>' }) : "");
    $("spMot").innerHTML = P.erreur ? encadre("urg", absent ? "Pas encore en service" : "La page n'a pas pu être lue", absent ? "Le serveur doit être mis à jour pour lire et publier les pages." : esc(P.erreur), '<button type="button" class="btn" id="spRe">Réessayer</button>') : P.configure === false ? encadre("info", "Tu peux regarder, pas encore modifier", "Le serveur n'a pas le droit d'écrire sur le site. Il lui manque une seule clé, à créer une fois.") : "";
    if ($("spRe")) $("spRe").onclick = () => A.rendus.sitetxt(true).catch(A.erreur);
    $("spPage").onchange = async (e) => { const p = e.target.value; if (!(await perdre())) { e.target.value = page; return; } ouvrir(p); history.replaceState(null, "", "#sitetxt/" + encodeURIComponent(p)); A.rendus.sitetxt(false).catch(A.erreur); };
    el.querySelectorAll("[data-larg]").forEach((b) => (b.onclick = () => { tel = b.dataset.larg === "1"; dessiner(el); }));
    vue = null; if (P.html) afficher(modifiable);
    if (!modifiable) return;
    $("spAnn").onclick = () => { M = new Map(); choisi = null; dessiner(el); }; $("spPub").onclick = publier;
    tous(); panneau(); etat();
    const dv = $("spVer").closest("details"), lireV = () => { if (dv.open && !versions) chargerVersions(); else if (dv.open) dessinerVersions(); }; dv.addEventListener("toggle", lireV); lireV();
  }

  // ---------- l'aperçu ----------
  const STYLE = "<style>*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}.rt-survol{outline:2px dashed #2563EB!important;outline-offset:3px}.rt-choisi{outline:3px solid #2563EB!important;outline-offset:3px}.rt-modif{box-shadow:0 0 0 3px rgba(245,180,0,.55)!important}</style>";
  function afficher(modifiable) {
    const cadre = $("spCadre"), calque = $("spCalque"), boite = cadre.parentElement; let k = 1;
    // Les polices viennent de l'app (les mêmes fichiers) : le navigateur refuse celles d'un autre site.
    cadre.srcdoc = P.html.split(SITE + "/fonts/fonts.css").join(location.origin + "/fonts/fonts.css").replace(/<\/head>/i, () => STYLE + "</head>");
    const mesurer = () => { const d = cadre.contentDocument; if (!d || !d.body || !boite.isConnected) return; const L = tel ? 390 : 1280; k = Math.min(1, boite.clientWidth / L);
      // La boîte s'arrête à la fin de la page (mesurée dans un cadre très bas, sinon une page courte rend la hauteur du cadre) : jamais de grand vide dessous.
      cadre.style.width = L + "px"; cadre.style.height = "10px"; const h = Math.ceil(d.documentElement.scrollHeight * k); boite.style.height = "min(" + (h + 2) + "px, var(--sp-h))";
      cadre.style.height = boite.clientHeight / k + "px"; cadre.style.transform = "scale(" + k + ")"; calque.firstElementChild.style.height = h + "px"; };
    const suivre = () => cadre.contentWindow && cadre.contentWindow.scrollTo(0, calque.scrollTop / k);
    calque.onscroll = suivre;
    cadre.onload = () => { const d = cadre.contentDocument; if (!d || !d.body) return; d.querySelectorAll("main details").forEach((x) => (x.open = true)); recentes.forEach((x) => { const n = noeud({ image: x.i }); if (n) n.src = x.vue; }); M.forEach(montrer); mesurer(); suivre(); if (choisi) marquer("rt-choisi", noeud(choisi)); };
    let large = 0; new ResizeObserver(() => { if (boite.clientWidth !== large) { large = boite.clientWidth; requestAnimationFrame(() => { mesurer(); suivre(); }); } }).observe(boite);   // la largeur seulement : mesurer change la hauteur
    if (!modifiable) return;
    const cible = (e) => { const r = calque.getBoundingClientRect(), d = cadre.contentDocument; if (!d) return null;
      for (const x of d.elementsFromPoint((e.clientX - r.left) / k, (e.clientY - r.top) / k)) {
        const n = x.closest("[data-rt],[data-rt-img]") || (x.closest("[data-rt-lien]") || (x.matches("p,h1,h2,h3,h4,li,button,label,summary,td,th,dt,dd,figcaption,blockquote") ? x : null) || { querySelector: () => null }).querySelector("[data-rt],[data-rt-img]"); if (n) return n; }
      return null; };
    calque.onmousemove = (e) => { const n = cible(e); marquer("rt-survol", n); calque.style.cursor = n ? "pointer" : ""; }; calque.onmouseleave = () => marquer("rt-survol", null);
    calque.onclick = (e) => { const n = cible(e); if (n) choisir(n.dataset.rtImg ? { image: Number(n.dataset.rtImg) } : { texte: Number(n.dataset.rt) }, true); };
    vue = { mesurer, suivre, calque, k: () => k };
  }
  const doc = () => ($("spCadre") || {}).contentDocument, noeud = (c) => { const d = doc(); return d && d.querySelector(c.image != null ? '[data-rt-img="' + c.image + '"]' : '[data-rt="' + c.texte + '"]'); };
  const marquer = (cl, n) => { const d = doc(); if (!d) return; d.querySelectorAll("." + cl).forEach((x) => x !== n && x.classList.remove(cl)); if (n) n.classList.add(cl); };
  /** Montre dans l'aperçu la valeur en cours (changée ou d'origine) d'un texte, d'une image ou de sa description. */
  function montrer(x) {
    const ch = M.get(cle(x.quoi, x.i)), v = ch ? ch.apres : x.avant, n = x.quoi === "lien" ? doc() && doc().querySelector('[data-rt-lien="' + x.i + '"]') : noeud(x.quoi === "texte" ? { texte: x.i } : { image: x.i }); if (!n) return;
    if (x.quoi === "texte") { const t = n.textContent; n.textContent = (/^\s*/.exec(t) || [""])[0] + v + (/\s*$/.exec(t) || [""])[0]; }
    if (x.quoi === "alt") n.alt = v;
    if (x.quoi === "image") { if (!n.dataset.rtSrc) n.dataset.rtSrc = n.getAttribute("src") || ""; n.src = ch ? ch.vue : n.dataset.rtSrc; }
    n.classList.toggle("rt-modif", !!ch); if (vue) { vue.mesurer(); vue.suivre(); }
  }

  // ---------- le panneau à côté ----------
  const im = (i) => P.images.find((x) => x.i === i), mo = (i) => P.morceaux.find((x) => x.i === i), val = (quoi, i) => { const ch = M.get(cle(quoi, i)); return ch ? ch.apres : avantDe(P, quoi, i); };
  function choisir(c, depuisVue) {
    choisi = c; panneau(); const n = noeud(c); marquer("rt-choisi", n);
    if (n && !depuisVue && vue) vue.calque.scrollTop = Math.max(0, (n.getBoundingClientRect().top + doc().defaultView.scrollY) * vue.k() - 80);
    const pan = $("spPan"), ch = pan.querySelector("textarea, input:not([type=file])"); if (ch) { ch.focus({ preventScroll: true }); ch.setSelectionRange(ch.value.length, ch.value.length); } pan.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function panneau() {
    const z = $("spPan"); if (!z) return;
    const liste = () => (M.size ? '<h3>Tes changements</h3><ul class="sp-ch">' + [...M.values()].map((x) => '<li><button type="button" class="sp-va" data-va="' + esc(cle(x.quoi, x.i)) + '"><small>' + NOMS[x.quoi] + (x.err ? " à corriger" : "") + "</small>" + esc((x.quoi === "image" ? x.nom : x.apres || "(vide)").slice(0, 70)) + '</button><button type="button" class="btn sm" data-an="' + esc(cle(x.quoi, x.i)) + '">Annuler</button></li>').join("") + "</ul>" : "");
    const champ = (quoi, i, titre, aide) => '<label class="f">' + titre + (quoi === "lien" ? '<input data-ch="lien" data-i="' + i + '" list="spListe" maxlength="300" autocomplete="off" value="' + esc(val("lien", i)) + '">' : '<textarea data-ch="' + quoi + '" data-i="' + i + '" rows="' + Math.min(8, Math.max(2, Math.ceil(val(quoi, i).length / 34))) + '" maxlength="' + (quoi === "alt" ? 250 : 2000) + '">' + esc(val(quoi, i)) + "</textarea>") + '</label><p class="err tiny" data-err="' + cle(quoi, i) + '"></p>' + (aide ? '<p class="mut tiny">' + aide + "</p>" : "");
    let h = "";
    if (choisi && choisi.image != null) { const x = im(choisi.image), ch = M.get(cle("image", x.i));
      h = '<h3>Image</h3><p><img class="sp-mini" alt="" src="' + esc(ch ? ch.vue : new URL(x.src, SITE + "/" + fichier(page)).href) + '"></p><label class="btn sm sp-fic">Remplacer l\'image<input type="file" id="spFic" accept="image/jpeg,image/png,image/webp"></label><p class="mut tiny" id="spFicM" role="status">JPG, PNG ou WebP. Une photo trop lourde est réduite toute seule.</p>' + champ("alt", x.i, "Description", "Ce que montre l'image, pour Google et les personnes aveugles. Vide si elle ne fait que décorer.");
    } else if (choisi) { const m = mo(choisi.texte), g = m.genre;
      h = "<h3>" + esc(m.lien != null ? "Bouton ou lien" : g) + "</h3>" + champ("texte", m.i, "Texte", /onglet/.test(g) ? "Vise 60 signes au plus : Google coupe la suite." : /Google/.test(g) ? "Vise 70 à 160 signes." : "") + (m.lien != null ? champ("lien", m.lien, "Où il mène", "") : ""); }
    z.innerHTML = (h ? h + '<div class="row"><button type="button" class="btn sm" id="spFin">Terminé</button></div>' : '<h3>Clique dans la page</h3><p class="mut">Un texte, un bouton ou une image : tu le changes ici et tu vois le résultat tout de suite. Rien n\'est en ligne avant « Publier ».</p><p class="mut">Un texte caché (fenêtre qui s\'ouvre, étape d\'un formulaire) se modifie dans « Tous les textes et images », plus bas.</p>') + '<div id="spCh">' + liste() + "</div>" +
      '<datalist id="spListe">' + (A.cache.sitePL || []).map((p) => '<option value="' + esc(p.u) + '">' + esc(p.t) + "</option>").join("") + "</datalist>";
    const lister = () => { $("spCh").innerHTML = liste(); brancher(); etat(); };
    const erreurs = () => z.querySelectorAll("[data-err]").forEach((p) => { const ch = M.get(p.dataset.err); p.textContent = (ch && ch.err) || ""; });
    const brancher = () => { z.querySelectorAll("[data-an]").forEach((b) => (b.onclick = () => { const x = M.get(b.dataset.an); M.delete(b.dataset.an); montrer(x); panneau(); etat(); }));
      z.querySelectorAll("[data-va]").forEach((b) => (b.onclick = () => { const x = M.get(b.dataset.va), t = x.quoi === "lien" ? P.morceaux.find((m) => m.lien === x.i) : null; choisir(x.quoi === "texte" ? { texte: x.i } : x.quoi === "lien" ? (t ? { texte: t.i } : choisi) : { image: x.i }); })); };
    z.querySelectorAll("[data-ch]").forEach((c) => (c.oninput = () => { const quoi = c.dataset.ch, i = Number(c.dataset.i); changer(P, M, quoi, i, c.value); montrer({ quoi, i, avant: avantDe(P, quoi, i) }); erreurs(); lister(); }));
    if ($("spFin")) $("spFin").onclick = () => { choisi = null; marquer("rt-choisi", null); panneau(); };
    if ($("spFic")) $("spFic").onchange = async (e) => { const f = e.target.files[0], i = choisi.image; if (!f) return; $("spFicM").textContent = "Lecture de l'image…";
      try { const r = await preparer(f); changer(P, M, "image", i, "(" + f.name + ")", Object.assign({ nom: f.name }, r)); montrer({ quoi: "image", i, avant: "" }); panneau(); etat(); } catch (x) { $("spFicM").textContent = x.message; $("spFicM").className = "err tiny"; } };
    brancher(); erreurs();
  }
  /** Fichier choisi → { vue, fichier (base64), l, h }. Au-delà de 1 Mo : réduite à 1 600 points de large, en JPG. */
  async function preparer(f) {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error("Choisis une image JPG, PNG ou WebP.");
    const lire = (b) => new Promise((ok, non) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => non(new Error("Image illisible.")); r.readAsDataURL(b); });
    const v = await lire(f), g = new Image(); await new Promise((ok, non) => { g.onload = ok; g.onerror = () => non(new Error("Image illisible.")); g.src = v; });
    const rendre = (u, l, h) => ({ vue: u, fichier: u.slice(u.indexOf(",") + 1), l, h }); if (f.size <= MO) return rendre(v, g.naturalWidth, g.naturalHeight);
    const k = Math.min(1, 1600 / g.naturalWidth), c = document.createElement("canvas"); c.width = Math.round(g.naturalWidth * k); c.height = Math.round(g.naturalHeight * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(g, 0, 0, c.width, c.height);
    let b = null; for (const q of [0.82, 0.6]) if (!b || b.size > MO) b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", q)); if (!b || b.size > MO) throw new Error("Image trop lourde : 1 Mo au plus."); return rendre(await lire(b), c.width, c.height);
  }
  function etat() {
    const n = M.size, e = [...M.values()].filter((x) => x.err).length;
    $("spN").innerHTML = conflit ? "<b>La page a changé en ligne entre-temps.</b> Recharge-la : tes changements seront gardés." : n ? "<b>" + n + (n > 1 ? " changements" : " changement") + "</b>, pas encore en ligne" + (e ? " (" + e + " à corriger)" : "") : "Aucun changement";
    $("spPub").textContent = conflit ? "Recharger la page" : "Publier"; $("spPub").disabled = !conflit && (!n || e > 0); $("spAnn").hidden = !n;
  }
  /** Tout ce qui se modifie, en liste : le titre et la description pour Google (invisibles dans la page), et une recherche. */
  function tous() {
    const L = P.morceaux.map((m) => ({ c: { texte: m.i }, g: m.lien != null ? "Bouton ou lien" : m.genre, t: m.texte })).concat(P.images.map((x) => ({ c: { image: x.i }, g: "Image", t: x.alt || x.src })));
    A.tableau($("spTout"), [{ t: "Quoi", r: (x) => badge(x.g, "gray") }, { t: "Contenu", r: (x) => esc(x.t.slice(0, 160)) + (x.t.length > 160 ? "…" : "") }, { t: "", cl: "actions", r: () => '<button type="button" class="btn sm" data-act="ed">Modifier</button>' }], L,
      { titre: "Tous les textes et images", resume: P.morceaux.length + " textes, " + P.images.length + " images, titre et description pour Google", texte: (x) => x.g + " " + x.t, chercher: "Chercher un texte dans la page", clic: (x) => choisir(x.c), action: (a, x) => choisir(x.c), vide: "Aucun texte trouvé" });
  }

  // ---------- publier, revenir ----------
  async function publier() {
    if (conflit) return A.rendus.sitetxt(true).catch(A.erreur);
    const L = [...M.values()], img = (u) => '<img class="sp-mini" alt="" src="' + esc(u) + '">', b = $("spPub"); if (!L.length || L.some((x) => x.err)) return;
    if (!(await A.confirmer("Publier la page " + page, "Voici ce qui change <b>en ligne</b>, environ une minute après ton clic.</p>" +
      '<div class="tbl"><table class="dense"><thead><tr><th></th><th>Avant</th><th>Après</th></tr></thead><tbody>' + L.map((x) => "<tr><td>" + NOMS[x.quoi] + "</td><td>" + (x.quoi === "image" ? img(new URL(x.avant, SITE + "/" + fichier(page)).href) : esc(x.avant || "(vide)")) + "</td><td><b>" + (x.quoi === "image" ? img(x.vue) : esc(x.apres || "(vide)")) + "</b></td></tr>").join("") + '</tbody></table></div><p class="mut tiny">Tu pourras revenir en arrière dans « Versions ».', "Publier"))) return;
    b.disabled = true; b.textContent = "Publication…";
    try { const r = await A.admin("site.page.publier", { chemin: fichier(page), sha: P.sha, modifs: envoi(M) }); recentes = L.filter((x) => x.quoi === "image"); M = new Map(); toast(r.n ? "Publié : en ligne dans environ une minute" : "Rien à changer", "ok"); await A.rendus.sitetxt(true); }
    catch (e) { if (AUTH.test(e.message)) return A.erreur(e); conflit = /a changé/.test(e.message); toast(e.message, "err"); if ($("spN")) etat(); }
  }
  async function chargerVersions() {
    const z = $("spVer"), p = page; z.innerHTML = '<p class="mut">Lecture…</p>';
    try { versions = (await A.admin("site.page.versions", { chemin: fichier(p) })).versions || []; } catch (e) { if (AUTH.test(e.message)) return A.erreur(e); z.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; return; }
    if (p === page && $("spVer")) dessinerVersions();
  }
  function dessinerVersions() {
    const z = $("spVer");
    z.innerHTML = versions.length ? '<ul class="sp-ch">' + versions.map((v, i) => "<li><span><small>" + esc(A.fmt(v.le)) + "</small>" + esc(v.titre || "Sans titre") + "</span>" + (i ? '<button type="button" class="btn sm" data-ver="' + i + '">Revenir à cette version</button>' : badge("en ligne", "green")) + "</li>").join("") + "</ul>" : '<p class="mut">Aucune publication trouvée.</p>';
    z.querySelectorAll("[data-ver]").forEach((b) => (b.onclick = async () => {
      const v = versions[Number(b.dataset.ver)]; if (M.size) return toast("Publie ou annule d'abord tes changements en cours", "err");
      if (!(await A.confirmer("Revenir en arrière", "Toute la page " + esc(page) + " redevient comme le <b>" + esc(A.fmt(v.le)) + "</b>, en ligne, environ une minute après ton clic. La version actuelle reste dans la liste : tu pourras y revenir.", "Revenir à cette version"))) return;
      b.disabled = true;
      try { const r = await A.admin("site.page.revenir", { chemin: fichier(page), sha: P.sha, version: v.version }); recentes = []; toast(r.n ? "Page remise à cette version : en ligne dans environ une minute" : "La page est déjà identique à cette version", "ok"); await A.rendus.sitetxt(true); }
      catch (e) { if (AUTH.test(e.message)) return A.erreur(e); conflit = /a changé/.test(e.message); toast(e.message, "err"); etat(); b.disabled = false; }
    }));
  }
  const guide = () => replier({ titre: "Relier l'admin au site, une seule fois", resume: "3 étapes, à faire toi-même", ouvert: true, corps: A.etapes("site", [
    'Ouvre <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub, nouveau jeton</a>. « Repository access » : <b>Only select repositories</b>, et choisis le dépôt du site seulement.',
    "Même page, « Permissions » : ajoute <b>Contents</b>, en <b>Read and write</b>. Rien d'autre. Crée le jeton et copie-le. Il a une date de fin : note-la, il faudra le refaire ce jour-là.",
    'Dans Supabase › Edge Functions › Secrets : ajoute <span class="mono">GITHUB_SITE_JETON</span> et colle le jeton. Jamais dans le chat ni sur GitHub. Puis recharge cette page : tu cliques sur un texte ou une image, tu changes, tu publies.']) });
});
