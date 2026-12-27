/* Centre de rôle (b216), sur le modèle de Microsoft Dynamics 365 Business Central :
   - « Mes activités » en tête de l'accueil : une tuile chiffrée par file de travail, cliquable ;
   - « Mes tâches » : la liste « À faire » (admin-afaire.js) sous son nom Microsoft ;
   - une barre d'actions sous le titre de chaque page, et « + Nouveau » partout dans l'en-tête.
   Les actions ne font qu'ouvrir une page existante et y placer le curseur (ou cliquer le bouton existant) : aucune nouvelle écriture. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { esc, bq } = A, $ = (id) => document.getElementById(id);
  // Ouvre une page, puis vise un élément quand la page l'a dessiné (4 s au plus) : « focus » ou « clic ».
  A.aller = aller;   // b231 : aussi pour les boutons des pages (Noter une dépense)
  function aller(h, sel, mode) {
    if (location.hash !== h) location.hash = h; else if (!sel) A.rendus[A.courant()] && A.rendus[A.courant()](false);
    if (!sel) return;
    let n = 0; const t = setInterval(() => { const e = document.querySelector(sel); if (e && e.offsetParent !== null) { clearInterval(t); e.scrollIntoView({ block: "center" }); if (mode === "clic") e.click(); else e.focus(); } else if (++n > 60) clearInterval(t); }, 150);   // jusqu'à 9 s : Comptabilité et Finance lisent Stripe et la boutique
  }
  // [libellé, adresse, élément visé, "clic" si on appuie sur le bouton existant]
  const NOUVEAU = [["Message aux arbitres", "#messages/les2", "#msSujet"], ["Invitation d'un arbitre", "#arbitres", "#arInviter", "clic"], ["Produit de la boutique", "#catalogue/nouveau"], ["Code promo", "#bqpromos", "#bqPCode"],
    ["Dépense", "#charges", "#dpAjouter", "clic"], ["Question à l'assistant", "#assistant", "#asQ"]];
  // b289 : le menu de gauche montre déjà toutes les pages ; la barre ne garde que ce qui fait quelque chose sur la page visée.
  const RUBAN = {
    ia: [["Nouvelle question", "#assistant", "#asQ"]],
    compta: [["Dossier Excel pour l'expert-comptable", "#finance", "#fiXlsx", "clic"], ["Réglages", "#config/admin.compta"]],
  };
  const modDe = (p) => (A.MODULES.find((m) => m.pages && m.pages.concat(m.caches || []).includes(p)) || {}).id;
  const bouton = (x, i, attr) => '<button type="button" class="btn sm" ' + attr + '="' + i + '">' + esc(x[0]) + "</button>";
  function ruban() {
    // Les outils du module (dossier de l'expert-comptable, réglages, imprimer) tiennent dans un bouton de l'en-tête : plus de rangée de boutons en haut de chaque page.
    let z = $("ruban"); if (!z) { z = document.createElement("details"); z.id = "ruban"; z.className = "ruban"; $("btnRefresh").after(z); document.addEventListener("click", (e) => { if (!z.contains(e.target)) z.open = false; }); }
    const L = RUBAN[modDe(A.courant())] || [];
    z.open = false; z.hidden = !L.length; z.innerHTML = '<summary class="btn" aria-label="Outils de la page">⋯</summary><div class="nv-m">' + L.map((x, i) => bouton(x, i, "data-r")).join("") + '<button type="button" class="btn sm" data-imp>Imprimer</button></div>';
    z.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { z.open = false; const x = L[Number(b.dataset.r)]; aller(x[1], x[2], x[3]); }));
    z.querySelector("[data-imp]").onclick = () => { z.open = false; window.print(); };
  }
  // « + Nouveau » dans l'en-tête, avant Actualiser.
  (function nouveau() {
    const r = $("btnRefresh"); if (!r || $("btnNouveau")) return;
    const d = document.createElement("div"); d.className = "nv"; d.innerHTML = '<button type="button" class="btn pri" id="btnNouveau" aria-haspopup="menu" aria-expanded="false">+ Nouveau</button><div class="nv-m" role="menu" hidden>' + NOUVEAU.map((x, i) => '<button type="button" role="menuitem" data-n="' + i + '">' + esc(x[0]) + "</button>").join("") + "</div>";
    r.before(d); const b = d.querySelector("#btnNouveau"), m = d.querySelector(".nv-m"), ouvrir = (o) => { m.hidden = !o; b.setAttribute("aria-expanded", String(o)); };
    b.onclick = (e) => { e.stopPropagation(); ouvrir(m.hidden); if (!m.hidden) m.querySelector("button").focus(); };
    m.querySelectorAll("[data-n]").forEach((x) => (x.onclick = () => { ouvrir(false); const n = NOUVEAU[Number(x.dataset.n)]; aller(n[1], n[2], n[3]); }));
    document.addEventListener("click", (e) => { if (!d.contains(e.target)) ouvrir(false); });
    d.addEventListener("keydown", (e) => { if (e.key === "Escape") { ouvrir(false); b.focus(); } });
  })();
  // Le titre de la page change à chaque navigation (adresse tapée, menu, lien) : la barre suit.
  if ($("topTitre")) new MutationObserver(() => ruban()).observe($("topTitre"), { childList: true, characterData: true, subtree: true });
  window.addEventListener("hashchange", () => setTimeout(ruban, 50));

  // ---------- Mes activités (accueil) ----------
  async function activites() {
    const z = $("acActiv"); if (!z) return;
    const C = A.compteurs, T = [];
    let d = null; try { d = await bq.charger(false); } catch (e) { /* boutique pas installée : ses tuiles n'apparaissent pas */ }
    if (d) { const E = (d.commandes || []).filter((c) => bq.ENCOURS.includes(c.statut)), P = (c) => bq.lignesAt(c).filter((x) => !x.x);
      T.push(["Commandes à lancer", E.filter((c) => c.statut === "payee").length, "#atelier", "⬢"], ["Pièces à floquer", E.reduce((t, c) => t + P(c).filter((x) => x.r && !x.m).length, 0), "#atelier", "✂"],
        ["Colis à expédier", E.filter((c) => { const L = P(c); return L.length && L.every((x) => x.m); }).length, "#atelier", "▣"], ["Clients en attente", (d.sav || []).filter((s) => s.statut === "ouvert").length, "#bqsav", "✉"]); }
    T.push(["Tickets ouverts", Number(C.tickets) || 0, "#tickets", "✉"], ["Inscriptions à traiter", Number(C.inscriptions) || 0, "#inscriptions", "✚"], ["Arbitres à relancer", Number(C.suivi) || 0, "#suivi", "◉"],
      ["Moteurs à surveiller", Number(C.moteurs) || 0, "#moteurs", "⚙"]);
    if (A.courant() !== "accueil" || !$("acActiv")) return;
    z.innerHTML = '<div class="card-head"><h2>Mes activités</h2><span class="sub">' + (T.some((x) => x[1]) ? "touche une tuile pour ouvrir la file" : "rien n'attend") + '</span></div><div class="cue">' +
      T.map((x) => '<a class="cue-t' + (x[1] ? " on" : "") + '" href="' + x[2] + '"><span class="cue-i" aria-hidden="true">' + x[3] + "</span><b>" + (x[1] || "✓") + "</b><span>" + esc(x[0]) + "</span></a>").join("") + "</div>";
  }
  const dessinerAccueil = A.rendus.accueil;
  A.rendus.accueil = async function (force) {
    await dessinerAccueil(force); ruban();   // b248 : les tuiles « Mes activités » ont quitté l'accueil (tout est dans À faire et le menu)
  };

});
