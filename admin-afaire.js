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
  const moduleDePage = (l) => { const p = String(l || "").replace(/^#/, "").split("/")[0], m = A.MODULES.find((x) => x.pages && x.pages.concat(x.caches || []).includes(p)); return m ? m.nom : "Autre"; };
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
          e.points.push({ cle: src.id + "|" + (x.cle || x.t), s: [1, 2, 3, 4].includes(x.s) ? x.s : 3, t: String(x.t), d: String(x.d || ""), l, mod: x.mod || moduleDePage(l), fait: x.fait === true, brut: String(x.cle || "") }); });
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
          (p.fait ? '<button type="button" class="btn sm af-tard" data-fait="' + i + '" title="Ne plus montrer ce rappel">C\'est fait</button>' : "") +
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
    else if (b.dataset.fait != null) { const p = (box._points || [])[Number(b.dataset.fait)]; if (!p) return; try { localStorage.setItem(CLE_FAITS, JSON.stringify(lireFaits().concat([p.brut]))); } catch (e) { return A.toast("Ton navigateur refuse de garder ce choix", "err"); }
      if (etat) etat.points = etat.points.filter((x) => x.cle !== p.cle); dessiner(box); A.toast("Rappel retiré", "ok"); }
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

  // b282 — rappels pour Clément : des démarches à faire HORS de l'admin (transmises par la session Automatismes le 26/12), plus la liste d'attente
  // qui traîne. Un rappel coché « C'est fait » ne revient plus (gardé dans ce navigateur). shortcut: liste écrite ici, à ranger en base si elle grandit.
  const CLE_FAITS = "rt_admin_rappels_faits", lireFaits = () => { try { return JSON.parse(localStorage.getItem(CLE_FAITS) || "[]") || []; } catch (e) { return []; } };
  const RAPPELS = [
    { cle: "rappel|smtp", s: 2, t: "Clé d'envoi pour « mot de passe oublié »", d: "à coller toi-même dans Supabase (fiche AUTH-SMTP-RESEND) : sans elle, ces mails peuvent ne pas arriver", l: "#moteurs" },
    { cle: "rappel|linkedin-api", avant: "2027-01-15", t: "Formulaire LinkedIn « Community Management API »", d: "à envoyer avec le SIRET : sans lui, pas de publication automatique sur la page", l: "#compub" },
    { cle: "rappel|resend", comptes: 400, s: 2, t: "Offre payante de Resend", d: "à prendre avant 500 arbitres : l'offre gratuite limite les envois par jour", l: "#services" }];
  /** Les rappels à montrer : auj (AAAA-MM-JJ), faits (clés cochées), comptes (nombre de comptes, null si inconnu). */
  function rappelsDus(auj, faits, comptes) {
    return RAPPELS.filter((r) => !faits.includes(r.cle) && (r.comptes == null || (comptes != null && comptes >= r.comptes))).map((r) => {
      const j = r.avant ? Math.round((Date.parse(r.avant) - Date.parse(auj)) / 864e5) : null;
      return { cle: r.cle, fait: true, mod: "Pour toi", l: r.l, t: r.t, s: j == null ? r.s : j <= 7 ? 1 : 2, d: (j == null ? "" : j < 0 ? "en retard de " + pl(-j, "jour") + " · " : "avant le " + r.avant.split("-").reverse().join("/") + " (" + pl(j, "jour") + ") · ") + r.d }; });
  }
  sources.push({ id: "rappels", nom: "Pour toi", lire: async () => {
    const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), sur = (p) => p.then((v) => v, (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; });
    const [I, C] = await Promise.all([sur(A.cache.inscriptions ? Promise.resolve(A.cache.inscriptions) : A.admin("inscriptions.liste").then((j) => j.data || [])), sur(A.cache.arbitres ? Promise.resolve(A.cache.arbitres) : A.admin("arbitres.liste").then((j) => (A.cache.arbitres = j.data || [])))]);
    const vieux = (I || []).filter((i) => i.statut === "attente" && Date.now() - new Date(i.created_at) > 48 * 3600e3);
    return (vieux.length ? [{ cle: "attente48|" + vieux.map((i) => i.id).join(), s: 2, mod: "Pour toi", t: pl(vieux.length, "personne") + " en liste d'attente depuis plus de 48 h", d: "à accepter une par une dans Inscriptions", l: "#inscriptions" }] : []).concat(rappelsDus(auj, lireFaits(), C ? C.length : null));
  } });
  A.aFaire = { rappelsDus, ajouter: (src) => { if (src && src.id && typeof src.lire === "function" && !sources.some((x) => x.id === src.id)) sources.push(src); }, monter, lire, sources: () => sources.map((s) => s.id), etat: () => etat };
});
