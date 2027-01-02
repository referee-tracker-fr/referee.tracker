/* b239 — Découverte, la formule gratuite (validée par Clément le 24/12/2026, maquette v3).
   Une page fermée montre une phrase et un exemple inventé ; un match réduit montre sa date. Ni prix ni invitation à payer.
   La base décide ce qui part vers l'app (rt_decouverte et règle de lecture sur « matchs ») : ici, seulement l'affichage. */
(function () {
  "use strict";
  // Gamme OTM Tracker (02/01/2027) : un OTM seul lit « Table » et « Table Pro » ; pas d'Élite à la table.
  const otm = () => { try { return officielUtilisateur_() === "otm"; } catch (e) { return false; } };
  const NOM = (f) => (otm() && { essentiel: "Table", pro: "Table Pro" }[f]) || { essentiel: "Essentiel", pro: "Pro", elite: "Élite" }[f];
  const DANS = (f) => (otm() ? { essentiel: "Inclus dans Table et Table Pro.", pro: "Inclus dans Table Pro.", elite: "Inclus dans la formule Élite de Referee Tracker." }
    : { essentiel: "Inclus dans Essentiel, Pro et Élite.", pro: "Inclus dans Pro et Élite.", elite: "Inclus dans Élite." })[f];
  const L = (t, s, v, c) => `<div class="dec-ex-l"><span>${t}<small>${s}</small></span>${v ? `<strong class="${c || ""}">${v}</strong>` : ""}</div>`;
  const barres = [["Sept.", 45], ["Oct.", 70], ["Nov.", 58], ["Déc.", 100]].map(([m, h]) => `<div><i style="height:${h}%"></i><span>${m}</span></div>`).join("");
  // Page fermée : [nom, formule, accroche, phrase, exemple inventé]
  const PAGES = {
    paiements: ["Suivi des paiements", "essentiel", "Qui te doit quoi", "Les virements attendus, reçus et en retard, match par match.", L("Reçu", "3 matchs", "312,60 €", "ok") + L("En attente", "2 matchs", "168,40 €", "att")],
    alertes: ["Alertes", "essentiel", "Rien ne passe à côté", "Ce qui manque ou reste à vérifier dans tes matchs.", L("Paiement en retard", "Match du 14 nov.", "À voir", "att") + L("Heure de rendez-vous absente", "Match du 9 janv.", "À voir", "att")],
    stats: ["Analyse", "pro", "Ta saison en chiffres", "Matchs, kilomètres et revenus, mois par mois.", `<div class="dec-ex-t3"><div><b>24</b>matchs</div><div><b>1 480</b>km</div><div><b>1 260 €</b>indemnités</div></div><div class="dec-ex-b">${barres}</div>`],
    hotel: ["Hôtel", "pro", "Tes nuits et leur remboursement", "Tu gardes la facture et tu vois ce qui reste à te rembourser.", L("Hôtel du Parc", "Nuit du 14 nov.", "Remboursé", "ok") + L("Hôtel de la Gare", "Nuit du 19 déc.", "À demander", "att")],
    equipement: ["Équipement", "pro", "Ta tenue et ton matériel", "Ce que tu as acheté, quand et à quel prix.", L("Chaussures", "Achetées en septembre", "89,00 €") + L("Sifflet", "Acheté en octobre", "12,50 €")],
    export: ["Export", "pro", "Ton année en PDF", "Un document prêt pour ta déclaration de revenus.", L("Indemnités reçues", "Année 2026", "1 260,00 €") + L("Kilomètres", "24 déplacements", "1 480 km") + L("Détail par match", "3 pages", "PDF")],
    qcm: ["QCM", "pro", "Révise en dix minutes", "Des questions corrigées, avec l'explication à chaque fois.", `<p class="dec-ex-q">Un joueur commet sa cinquième faute. Que fait-il ?</p>` + L("Il termine l'action en cours", "", "") + L("Il quitte le jeu immédiatement", "", "Juste", "ok")],
    reglement: ["Règlement", "pro", "Une question sur les règles ?", "Tu la poses avec tes mots, la réponse cite l'article.", `<p class="dec-ex-q">Combien de temps-morts en deuxième mi-temps ?</p><p class="dec-ex-r">Trois par équipe, dont deux au plus dans les deux dernières minutes.<small>Article 18</small></p>`],
    rapports: ["Rapports", "pro", "Ton rapport déjà pré-rempli", "L'app remplit le formulaire avec ta convocation. Tu relis et tu envoies.", L("Date, équipes, salle", "Repris de la convocation", "Rempli", "ok") + L("Ta description", "Mise en forme pour toi", "À relire", "att")],
    progression: ["Progression", "elite", "Vois où tu progresses", "Tes observations, tes notes et tes axes de travail.", L("Observation du 17 oct.", "Point fort : communication", "14,2 / 20") + L("Observation du 7 nov.", "À travailler : placement", "15,1 / 20")]
  };
  // Petite fenêtre d'une ligne réduite : [titre, phrase, début de la ligne de formule]
  const INFO = {
    match: ["Match à venir", "Le détail s'ouvre ici quand c'est ton prochain match. D'ici là, ta convocation fait foi.", "Tous tes matchs en entier : "],
    passe: ["Matchs plus anciens", "Ils sont bien enregistrés. Rien n'est effacé.", ""],
    troisx3: ["Tournois 3x3", "Ils sont bien enregistrés. Garde ta convocation pour les détails.", ""],
    ajout: ["Match sans convocation", "Pour noter à la main un match de club, un tournoi ou un amical.", ""]
  };
  // reduits : { date, format, annule } ; essai : identifiants des matchs reçus avant Découverte (affichés en entier).
  let actif = false, D = { reduits: [], essai: [] }, essai = new Set();

  const eur = (n) => (Number(n) || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  const jour = (d, o) => d.toLocaleDateString("fr-FR", o);
  const pastille = (f) => `<span class="dec-pill dec-pill--${f}">${NOM(f)}</span>`;
  const jourLocal = (s) => { const [a, m, j] = String(s).split("-").map(Number); return new Date(a, m - 1, j); };
  const minuit = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

  function poser(oui, donnees) {
    actif = oui;
    D = oui && donnees && Array.isArray(donnees.reduits) ? donnees : { reduits: [], essai: [] };
    essai = new Set(D.essai || []);
    document.documentElement.classList.toggle("rt-dec", oui);
  }
  const reduits = (format) => D.reduits.filter((r) => r.date && (!format || (r.format === "3x3") === (format === "3x3"))).map((r) => ({ ...r, d: jourLocal(r.date) }));

  /* Matchs réduits à venir : un seul bloc de dates. De … à : pour le week-end de l'accueil. */
  function ensuite(format, de, a) {
    if (!actif) return "";
    const auj = minuit(), l = reduits(format).filter((r) => r.d >= (de || auj) && (!a || r.d <= a)).sort((x, y) => x.d - y.d);
    if (!l.length) return "";
    const cinq = l.some((r) => r.format !== "3x3");
    return `<section class="dec-suite"><h3>${de ? "Aussi ce week-end" : cinq ? "Ensuite" : "Tournois à venir"}</h3>${l.map((r) => { const t = r.format === "3x3"; return `<button type="button" class="dec-suite-l" data-dec="${t ? "troisx3" : "match"}"><span class="mrow-cal"><b>${jour(r.d, { weekday: "short" }).replace(".", "")}</b><strong>${r.d.getDate()}</strong><i>${jour(r.d, { month: "short" }).replace(".", "")}</i></span><span><strong>${t ? "Tournoi 3x3" : "Match 5x5"}</strong><small>${r.annule ? "Annulé" : "Convocation enregistrée"}</small></span>${t ? pastille("essentiel") : ""}</button>`; }).join("")}<p class="dec-note">${cinq ? "Un match 5x5 s'ouvre en entier dès que c'est ton prochain." : "Garde ta convocation pour les détails."}</p></section>`;
  }
  function anciens(format) {
    const auj = minuit();
    return actif && reduits(format).some((r) => r.d < auj && !r.annule)
      ? `<section class="dec-suite"><button type="button" class="dec-suite-l" data-dec="passe"><span><strong>${format === "5x5" ? "Mois passés" : "Mois passés et tournois 3x3"}</strong><small>Bien enregistrés, rien n'est effacé</small></span>${pastille("essentiel")}</button></section>` : "";
  }
  function recap(court) {
    const a = new Date(), l = state.allRows.filter((r) => r._isActive && r._format === "5x5" && r._isPast && r._date && r._date.getMonth() === a.getMonth() && r._date.getFullYear() === a.getFullYear()).sort((x, y) => y._date - x._date), n = l.length;
    return `<section class="dec-recap"><div class="dec-recap-h"><h3>Récap de ${jour(a, { month: "long" })}</h3>${court ? '<button type="button" class="dec-lien" data-dec-aller="paiements">Tout voir</button>' : ""}</div>
      <div class="dec-tot"><div><strong>${n}</strong><span>match${n > 1 ? "s" : ""} joué${n > 1 ? "s" : ""}</span></div><div><strong>${eur(l.reduce((t, r) => t + (r._amount || 0), 0))}</strong><span>indemnités</span></div><div><strong>${Math.round(l.reduce((t, r) => t + (r._kmEff || 0), 0))}</strong><span>km</span></div></div>
      ${(court ? l.slice(0, estTel_() ? 0 : 2) : l).map((r) => `<div class="dec-l"><span>${escapeHtml(rencontreLabel(r) || "Match")}<small>${jour(r._date, { weekday: "short", day: "numeric", month: "long" })}</small></span><strong>${eur(r._amount)}</strong></div>`).join("")}${court ? "" : '<p class="dec-note">Hors tournois 3x3.</p>'}</section>`;
  }
  const fiche = (x) => `<section class="dec-fiche"><div class="dec-fiche-h"><h3>${x[2]}</h3><p>${x[3]}</p></div><div class="dec-ex"><span class="dec-ex-e">Exemple</span>${x[4]}</div><p class="dec-note">${DANS(x[1])}</p></section>`;
  const titre = (t, f) => `<h2 class="section-title page-title dec-titre">${t}${f ? pastille(f) : ""}</h2>`;
  /* Contenu d'une page fermée (posé par rtAbonnement.verrou). */
  function page(id) {
    if (id === "troisx3") return titre("3×3", "essentiel") + (ensuite("3x3") || `<section class="dec-suite"><h3>Aucun tournoi à venir</h3><p class="dec-note">${DANS("essentiel")}</p></section>`) + anciens("3x3");
    const x = PAGES[id]; if (!x) return "";
    if (id === "paiements") return titre(estTel_() ? "Argent" : "Paiements") + recap(false) + `<h3 class="dec-sous">${x[0]}${pastille(x[1])}</h3>` + fiche(x);
    return titre(x[0], x[1]) + fiche(x);
  }
  /* Pastille de formule dans les menus. */
  function menus(besoin) {
    document.querySelectorAll(".tab[data-tab], .tab-more-item[data-goto]").forEach((b) => {
      const v = b.querySelector(".dec-pill"), f = actif && (b.dataset.tab || b.dataset.goto) !== "paiements" ? besoin(b.dataset.tab || b.dataset.goto) : "";
      if (v) v.remove(); if (f) b.insertAdjacentHTML("beforeend", pastille(f));
    });
  }

  /* Feuille : petite fenêtre d'information ou écran de fin d'essai. */
  function feuille(classe, nom, contenu, fin) {
    const avant = document.activeElement, v = document.createElement("div"); v.className = classe;
    v.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${nom}">${contenu}</div>`;
    const ferme = () => { v.remove(); document.removeEventListener("keydown", touche, true); if (fin) fin(); if (avant && avant.isConnected) avant.focus(); };
    const touche = (e) => { if (e.key === "Escape") ferme(); else if (e.key === "Tab") { e.preventDefault(); v.querySelector("button").focus(); } };
    v.addEventListener("click", (e) => { if (e.target.closest("button") || (e.target === v && classe === "dec-voile")) ferme(); });
    document.addEventListener("keydown", touche, true); document.body.appendChild(v); v.querySelector("button").focus();
  }
  function info(k) { const i = INFO[k], d = DANS("essentiel"); if (i) feuille("dec-voile", i[0], `<h2>${i[0]}</h2><p>${i[1]}</p><p class="dec-note">${i[2] ? i[2] + d.charAt(0).toLowerCase() + d.slice(1) : d}</p><button type="button">OK</button>`); }
  // shortcut: « une seule fois » est retenu sur l'appareil ; à ranger dans le profil si des arbitres la revoient en changeant de téléphone.
  function finEssai(depuis, essaiFini, sub, store) {
    const cle = "rt_dec_vu_" + sub + "_" + String(depuis || "").slice(0, 10);
    try { if (localStorage.getItem(cle)) return; } catch (e) { return; }
    if (document.querySelector(".dec-fin")) return;
    const t = essaiFini ? "Ton essai est terminé" : "Ton abonnement est terminé";
    feuille("dec-fin", t, `<h1>${t}</h1><p>Tu es maintenant en Découverte. C'est gratuit, sans limite de durée${essaiFini ? ", et rien n'a été prélevé" : ""}.</p>
      <p><strong>Ce que tu gardes</strong></p><ul><li>Tes matchs 5x5 s'ajoutent tout seuls</li>${otm() ? "<li>Tu peux ajouter toi-même un match de club, sans convocation</li>" : ""}<li>Ton prochain match en entier, et la date des suivants</li><li>Le récap du mois</li><li>Mon espace : ta licence, tes contacts et tes procédures</li><li>Les matchs reçus pendant ton ${essaiFini ? "essai" : "abonnement"}</li></ul>
      <p>Les autres fonctions portent le nom de leur formule. Rien n'est effacé.</p><button type="button">Continuer</button>${store ? "" : '<p class="dec-note">Tu peux changer quand tu veux, dans Mon profil.</p>'}`,
      () => { try { localStorage.setItem(cle, "1"); } catch (e) {} });
  }
  document.addEventListener("click", (e) => {
    const z = actif && e.target.closest && e.target.closest("[data-dec], [data-dec-aller]"); if (!z) return;
    if (z.dataset.decAller) setActiveTab(z.dataset.decAller); else info(z.dataset.dec);
  });

  window.rtDecouverte = { poser, page, ensuite, anciens, recap, menus, finEssai, pastille,
    get actif() { return actif; },
    reduite: (uid) => actif && !essai.has(uid),
    aVenir: () => actif && reduits().some((r) => r.d >= minuit() && !r.annule) };
})();
