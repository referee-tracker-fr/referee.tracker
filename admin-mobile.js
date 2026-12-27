/* Admin sur téléphone (b226), façon application de commerce :
   - une barre d'onglets en bas (Accueil, Commandes, Arbitres, Messages, Plus), visible seulement sous 700 px (admin.css) ;
   - « Plus » ouvre le menu complet en tiroir ; il se referme dès qu'on choisit une page, d'un toucher à côté ou avec Échap.
   Aucune donnée nouvelle : les onglets ouvrent des pages qui existent, les pastilles reprennent les compteurs du menu. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { esc } = A;
  // [nom, page ouverte, modules qui allument l'onglet, compteurs additionnés pour la pastille]
  const ONGLETS = [["Accueil", "accueil", ["accueil"], [], "accueil"], ["Commandes", "boutique", ["ventes"], [], "commandes"], ["Arbitres", "arbitres", ["rt", "otm"], ["inscriptions", "suivi"], "clients"], ["Tickets", "tickets", ["tickets"], ["tickets"], "tickets"]];
  const barre = document.createElement("nav");
  barre.className = "mob"; barre.setAttribute("aria-label", "Navigation principale (téléphone)");
  barre.innerHTML = ONGLETS.map((o) => '<a href="#' + o[1] + '" data-o="' + o[1] + '">' + A.icone(o[4]) + "<span>" + esc(o[0]) + '</span><b class="mob-n"></b></a>').join("") +
    '<button type="button" id="mobPlus" aria-expanded="false" aria-controls="nav"><svg class="nav-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18v-2H3zm0-5h18v-2H3zm0-7v2h18V6z"/></svg><span>Plus</span></button>';
  const voile = document.createElement("div"); voile.className = "mob-voile"; voile.hidden = true;
  document.body.append(voile, barre);
  const plus = barre.querySelector("#mobPlus");
  const menu = (o) => { document.body.classList.toggle("mob-menu", o); voile.hidden = !o; plus.setAttribute("aria-expanded", String(o)); if (o) { const a = document.querySelector("#nav a.active") || document.querySelector("#nav a"); if (a) a.focus(); } };
  plus.onclick = () => menu(!document.body.classList.contains("mob-menu"));
  voile.onclick = () => menu(false);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("mob-menu")) { menu(false); plus.focus(); } });
  const modDe = (p) => (A.MODULES.find((m) => m.pages && m.pages.concat(m.caches || []).includes(p)) || {}).id;
  function maj() {
    const m = modDe(A.courant()), C = A.compteurs || {};
    let pris = false;
    barre.querySelectorAll("a[data-o]").forEach((a) => {
      const o = ONGLETS.find((x) => x[1] === a.dataset.o), on = o[2].includes(m);
      pris = pris || on; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      const n = o[3].reduce((t, k) => t + (Number(C[k]) || 0), 0); a.querySelector(".mob-n").textContent = n ? (n > 99 ? "99+" : String(n)) : "";
    });
    plus.classList.toggle("on", !pris);
  }
  window.addEventListener("hashchange", () => { menu(false); setTimeout(maj, 30); });
  document.addEventListener("rt-compteurs", maj);
  setTimeout(maj, 300);
});
