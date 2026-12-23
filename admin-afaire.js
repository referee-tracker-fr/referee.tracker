/* Liste « À faire » de l'admin (b205) — tout ce qui attend une décision, au même endroit (page Accueil).
   Chaque module y déclare une « source » : une fonction qui rend ses points à traiter. Une source qui ne répond pas
   n'empêche pas les autres : la liste dit seulement ce qui n'a pas pu être vérifié.
   Chargé avant admin.js et avant les autres pages (elles s'y inscrivent) : voir RT_ADMIN_PAGES à la fin de admin.js.
   Un point = { cle (stable), s (1 critique · 2 à faire vite · 3 à regarder · 4 pour info), t (titre), d (détail), l (« #page »), mod (module, facultatif) }.
   « Plus tard » masque un point 24 h dans ce navigateur seulement (jamais un point critique) ; si le point change, il revient. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { esc } = A;
  const sources = [];
  const CLE_TARD = "rt_admin_plus_tard", DUREE_TARD = 24 * 3600e3, DELAI = 8000, FRAIS = 120e3;
  const SEV = { 1: ["Critique", "#E0313C"], 2: ["À faire vite", "#EA580C"], 3: ["À regarder", "#F2B705"], 4: ["Pour info", "#64748B"] };
  let filtre = "", etat = null, enCours = null;   // etat = { points, attente (sources pas encore arrivées), pannes (sources illisibles), le }

  const pl = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");
  const moduleDePage = (l) => { const p = String(l || "").replace(/^#/, "").split("/")[0], m = A.MODULES.find((x) => x.pages && x.pages.includes(p)); return m ? m.nom : "Autre"; };
  const lireTard = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(CLE_TARD) || "{}") || {}; } catch (e) { o = {}; }
    const n = Date.now(), r = {}; Object.keys(o).forEach((k) => { if (Number(o[k]) > n) r[k] = Number(o[k]); }); return r; };
  const ecrireTard = (o) => { try { localStorage.setItem(CLE_TARD, JSON.stringify(o)); } catch (e) { /* stockage refusé : le point reste affiché */ } };

  // Interroge toutes les sources en même temps ; « progres » est appelé à chaque source arrivée (la liste se complète à l'écran).
  function lire(force, progres) {
    if (!force && etat && !etat.attente && Date.now() - etat.le < FRAIS) return Promise.resolve(etat);
    if (enCours && !force) return enCours;
    const e = (etat = { points: [], attente: sources.length, pannes: [], le: Date.now() });
    const p = (enCours = Promise.all(sources.map(async (src) => {
      try {
        const L = await Promise.race([Promise.resolve().then(() => src.lire(force)), new Promise((_, non) => setTimeout(() => non(new Error("délai dépassé")), DELAI))]);
        (Array.isArray(L) ? L : []).forEach((x) => { if (!x || !x.t) return;
          const l = /^#[a-z]+(\/[\w.%-]+)?$/.test(x.l || "") ? x.l : "#accueil";
          e.points.push({ cle: src.id + "|" + (x.cle || x.t), s: [1, 2, 3, 4].includes(x.s) ? x.s : 3, t: String(x.t), d: String(x.d || ""), l, mod: x.mod || moduleDePage(l) }); });
      } catch (err) { e.pannes.push(src.nom || src.id); }
      e.attente--; if (etat === e && progres) progres(e);
    })).then(() => { if (enCours === p) enCours = null; return e; }));
    return p;
  }

  function dessiner(box) {
    if (!box || !box.isConnected || !etat) return;
    const tard = lireTard(), tous = etat.points.slice().sort((a, b) => a.s - b.s || a.mod.localeCompare(b.mod, "fr") || a.t.localeCompare(b.t, "fr"));
    const vus = tous.filter((p) => p.s === 1 || !tard[p.cle]), caches = tous.length - vus.length, urgents = vus.filter((p) => p.s <= 2).length;
    const mods = [...new Set(vus.map((p) => p.mod))];
    if (filtre && !mods.includes(filtre)) filtre = "";
    const L = vus.filter((p) => !filtre || p.mod === filtre);
    A.compter("accueil", urgents || "");
    box._points = L;
    const court = !box._tout && L.length > 5, Lv = court ? L.slice(0, 5) : L;   // b261 : 5 points d'abord (32 d'un coup, on s'y perd)
    box.innerHTML = '<div class="card-head"><h2>Mes tâches</h2><span class="sub">' + (vus.length ? pl(vus.length, "point") + (urgents ? " · " + pl(urgents, "urgent") : "") : etat.attente ? "" : "rien en attente") + (etat.attente ? (vus.length ? " · " : "") + "vérification en cours…" : "") + "</span></div>" +
      (mods.length > 1 && box._tout ? '<div class="af-f" role="group" aria-label="Filtrer par module">' + [""].concat(mods).map((m) => '<button type="button" class="af-m' + (m === filtre ? " on" : "") + '" data-mod="' + esc(m) + '" aria-pressed="' + (m === filtre) + '">' + esc(m || "Tout") + " <b>" + (m ? vus.filter((p) => p.mod === m).length : vus.length) + "</b></button>").join("") + "</div>" : "") +
      (L.length ? '<ul class="af-l">' + Lv.map((p, i) => '<li class="af-i"><a href="' + esc(p.l) + '"><i style="background:' + SEV[p.s][1] + '" title="' + SEV[p.s][0] + '"></i><span class="af-t"><b>' + esc(p.t) + "</b><small>" + esc(p.mod + (p.d ? " · " + p.d : "")) + '</small></span><em aria-hidden="true">›</em></a>' +
          (p.s > 1 ? '<button type="button" class="btn sm af-tard" data-tard="' + i + '" title="Masquer ce point pendant 24 heures (dans ce navigateur)">Plus tard</button>' : "") + "</li>").join("") + "</ul>"
        : etat.attente ? '<p class="mut af-0">Vérification des modules…</p>' : '<p class="ac-ok">✓ Rien à faire. Tout tourne.</p>') +
      (L.length > 5 ? '<p class="af-plus"><button type="button" class="btn sm" data-tout>' + (court ? "Voir les " + (L.length - 5) + " autres" : "Réduire") + "</button></p>" : "") +
      '<p class="af-p mut tiny">' + (caches ? pl(caches, "point") + ' remis à plus tard · <button type="button" class="af-lien" data-reaff>tout réafficher</button> · ' : "") +
      (etat.pannes.length ? '<span class="warn">Non vérifié : ' + esc(etat.pannes.join(", ")) + ".</span> " : "") +
      (etat.attente ? "" : "Vérifié à " + new Date(etat.le).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + ' · <button type="button" class="af-lien" data-relire>revérifier</button>') + "</p>";
  }

  function clic(ev) {
    const box = ev.currentTarget, b = ev.target.closest("button"); if (!b || !box.contains(b)) return;
    if (b.dataset.mod != null) { filtre = b.dataset.mod; dessiner(box); }
    else if (b.dataset.tard != null) { const p = (box._points || [])[Number(b.dataset.tard)]; if (!p || p.s === 1) return; const t = lireTard(); t[p.cle] = Date.now() + DUREE_TARD; ecrireTard(t); dessiner(box); A.toast("Remis à plus tard : ce point revient dans 24 h, ou avant s'il change", "ok"); }
    else if (b.dataset.tout != null) { box._tout = !box._tout; dessiner(box); }
    else if (b.dataset.reaff != null) { ecrireTard({}); dessiner(box); }
    else if (b.dataset.relire != null) monter(box, true);
  }

  // Affiche la liste dans « box » (une carte vide) : tout de suite ce qu'on sait, puis le reste au fil des réponses.
  async function monter(box, force) {
    if (!box) return;
    if (!box._branche) { box._branche = true; box.addEventListener("click", clic); }
    if (etat && !force) dessiner(box); else box.innerHTML = '<div class="card-head"><h2>Mes tâches</h2><span class="sub">vérification en cours…</span></div><p class="mut af-0">Vérification des modules…</p>';
    await lire(force, () => dessiner(box));
    dessiner(box);
  }

  A.aFaire = { ajouter: (src) => { if (src && src.id && typeof src.lire === "function" && !sources.some((x) => x.id === src.id)) sources.push(src); }, monter, lire, sources: () => sources.map((s) => s.id), etat: () => etat };
});
