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
  const NOUVEAU = [["Message aux arbitres", "#messages", "#msSujet"], ["Invitation d'un arbitre", "#arbitres", "#invEmail"], ["Produit de la boutique", "#catalogue/nouveau"], ["Code promo", "#bqpromos", "#bqPCode"],
    ["Dépense", "#compta", "#dpF input[name=quoi]"], ["Question à l'assistant", "#assistant", "#asQ"]];
  const RUBAN = {
    accueil: [["Tableau de bord comparé", "#bord"], ["✦ Synthèse du jour", "#synthese"], ["Rapports semaine et mois", "#rapports"], ["Applications", "#apps"]],
    apps: [["Rapports", "#rapports"], ["Services et coûts", "#services"]],
    assistant: [["Nouvelle question", "#assistant", "#asQ"], ["Synthèse du jour", "#synthese"], ["Rapports", "#rapports"]],
    arbitres: [["Inviter un arbitre", "#arbitres", "#invEmail"], ["À relancer", "#suivi"], ["Inscriptions", "#inscriptions"], ["Exporter (CSV)", "#arbitres", "#btnCsvArb", "clic"]],
    argent: [["Paiements en retard", "#paiements"], ["Alertes", "#alertes"], ["Matchs à venir", "#agenda"]],
    echanges: [["Nouveau message", "#messages", "#msSujet"], ["Tickets", "#tickets"], ["Exporter les tickets", "#tickets", "#btnCsvTk", "clic"]],
    boutique: [["Atelier", "#atelier"], ["Nouveau produit", "#catalogue/nouveau"], ["Nouveau code promo", "#bqpromos", "#bqPCode"], ["Service client", "#bqsav"], ["Stock", "#bqstock"]],
    abos: [["Comptabilité", "#compta"], ["Réglages de l'abonnement", "#config"]],
    compta: [["Chiffre d'affaires et livre des recettes", "#ca"], ["Grand livre", "#finance"], ["Dossier Excel pour l'expert-comptable", "#finance", "#fiXlsx", "clic"], ["Registre des documents", "#docs"], ["Nouvelle dépense", "#compta", "#dpF input[name=quoi]"], ["Exporter le livre des recettes", "#compta", "[data-recettes]", "clic"], ["Registre des achats", "#compta", "#cpAch", "clic"], ["Réglages de la comptabilité", "#config/admin.compta"]],
    technique: [["Moteurs", "#moteurs"], ["Services et coûts", "#services"], ["Alertes pour toi", "#config/admin.alertes"]],
    refclips: [["Signalements", "#rcsignal"], ["Versions et erreurs", "#rctech"]],
    config: [["Vue d'ensemble", "#config/vue"], ["Alertes pour toi", "#config/admin.alertes"], ["Automatismes", "#auto"]],
  };
  const modDe = (p) => (A.MODULES.find((m) => m.pages && m.pages.includes(p)) || {}).id;
  const bouton = (x, i, attr) => '<button type="button" class="btn sm" ' + attr + '="' + i + '">' + esc(x[0]) + "</button>";
  function ruban() {
    let z = $("ruban"); if (!z) { z = document.createElement("div"); z.id = "ruban"; z.className = "ruban"; z.setAttribute("role", "toolbar"); z.setAttribute("aria-label", "Actions de la page"); $("sousNav").after(z); }
    const L = RUBAN[modDe(A.courant())] || [];
    z.hidden = !L.length; z.innerHTML = L.map((x, i) => bouton(x, i, "data-r")).join("") + (L.length ? '<span class="sp"></span><button type="button" class="btn sm" data-imp>Imprimer</button>' : "");
    z.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { const x = L[Number(b.dataset.r)]; aller(x[1], x[2], x[3]); }));
    const imp = z.querySelector("[data-imp]"); if (imp) imp.onclick = () => window.print();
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
      ["Alertes de paiement", Number(C.alertes) || 0, "#alertes", "€"], ["Moteurs à surveiller", Number(C.moteurs) || 0, "#moteurs", "⚙"], ["Signalements REF CLIPS", Number(C.rcsignal) || 0, "#rcsignal", "▶"]);
    if (A.courant() !== "accueil" || !$("acActiv")) return;
    z.innerHTML = '<div class="card-head"><h2>Mes activités</h2><span class="sub">' + (T.some((x) => x[1]) ? "touche une tuile pour ouvrir la file" : "rien n'attend") + '</span></div><div class="cue">' +
      T.map((x) => '<a class="cue-t' + (x[1] ? " on" : "") + '" href="' + x[2] + '"><span class="cue-i" aria-hidden="true">' + x[3] + "</span><b>" + (x[1] || "✓") + "</b><span>" + esc(x[0]) + "</span></a>").join("") + "</div>";
  }
  const dessinerAccueil = A.rendus.accueil;
  A.rendus.accueil = async function (force) {
    await dessinerAccueil(force); ruban();
    const el = $("sec-accueil"); if (A.courant() !== "accueil" || !el) return;
    if (!$("acActiv")) { const c = document.createElement("div"); c.id = "acActiv"; c.className = "card vz-card"; const h = el.querySelector(".vz-kpis") || el.querySelector(".vz-hero"); if (h) h.after(c); else el.prepend(c); }
    activites().catch(() => {});
  };
  document.addEventListener("rt-compteurs", () => { if (A.courant() === "accueil") activites().catch(() => {}); });
});
