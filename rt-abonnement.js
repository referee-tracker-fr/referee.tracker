/* b173 — Abonnements : pages ouvertes selon la formule, compte en lecture seule, rubrique « Mon abonnement » du profil.
   Tant que la vente n'est pas ouverte côté base (pub.paiement.actif faux), le pack vaut « complet » : rien ne change pour l'arbitre.
   La règle (essai, dates, formule) est calculée par la base (rt_mon_acces) ; le moteur et le serveur de paiement appliquent la même.
   Ce fichier ne fait que l'affichage : les vraies barrières sont côté serveur (moteur pour les convocations et l'IA, Stripe pour l'argent). */
(function () {
  "use strict";
  const RANG = { essentiel: 1, pro: 2, elite: 3 };
  // Formule minimale de chaque page. Page absente = Élite (« toute l'app »).
  const PAGES = {
    accueil: "essentiel", matchs: "essentiel", troisx3: "essentiel", paiements: "essentiel", alertes: "essentiel",
    export: "pro", stats: "pro", estimation: "pro", hotel: "pro", monespace: "pro", contacts: "pro", elicence: "pro", qcm: "pro",
  };
  // Lecture seule : les données et les exports restent visibles.
  const LECTURE_SEULE = { accueil: 1, matchs: 1, troisx3: 1, paiements: 1, export: 1 };
  const NOMS = { essentiel: "Essentiel", pro: "Pro", elite: "Élite", clips: "REF CLIPS seul", fondateur: "Fondateur" };
  // Affichage seulement : le montant réellement payé est fixé par le serveur.
  const PRIX = { essentiel: [2.49, 19.99], pro: [4.99, 39.99], elite: [6.99, 55.99], clips: [3.99, 31.99], option: [2.49, 19.99], fondateur: 34.99 };
  const MSG_LECTURE = "Ton compte est en lecture seule : choisis une formule dans ton profil (« Mon abonnement ») pour modifier tes données.";
  let A = { pack: "complet", paiement_actif: false };
  let pub = null;

  const eur = (x) => x.toFixed(2).replace(".", ",") + " €";
  const date = (s) => (s ? new Date(s).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }) : "");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function permis(page) {
    if (A.pack === "complet") return true;
    if (A.pack === "lecture_seule") return !!LECTURE_SEULE[page];
    return (RANG[A.pack] || 0) >= (RANG[PAGES[page] || "elite"] || 3);
  }
  const lectureSeule = () => A.pack === "lecture_seule";

  async function appel(corps) {
    const t = await SB.token();
    const r = await fetch(SB_URL + "/functions/v1/paiement", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify(corps) })
      .catch(() => { throw new Error("Connexion impossible pour le moment, réessaie dans un instant."); });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error({ PAIEMENT_FERME: "Le paiement n'est pas encore ouvert.", FONDATEUR_FERME: "L'offre Fondateur n'est pas disponible (complète ou fermée).", DEJA_FONDATEUR: "Tu as déjà l'offre Fondateur.", AUCUN_ABONNEMENT: "Aucun abonnement au mois en cours.",
      RENONCIATION: "Coche la case « accès immédiat » pour continuer.", PAIEMENT_REFUSE: "Ta carte a été refusée : rien n'a changé. Mets-la à jour dans « Mes factures et ma carte ».",
      MEME_FORMULE: "C'est déjà ta formule.", PAS_DE_FORMULE: "Aucune formule payée en cours : choisis une formule." }[j.error] || "Une erreur est survenue, réessaie dans un instant.");
    return j;
  }

  /* ---------- Pages fermées ---------- */
  function appliquer() {
    document.querySelectorAll(".tab[data-tab], .tab-more-item[data-goto]").forEach((b) => b.classList.toggle("rt-tab-verrou", !permis(b.dataset.tab || b.dataset.goto)));
    document.querySelectorAll(".panel.rt-verrouille").forEach((p) => { if (permis(p.id)) { p.classList.remove("rt-verrouille"); const v = p.querySelector(":scope > .rt-verrou"); if (v) v.remove(); } });
    bandeau();
  }
  function verrou(page) {
    const p = document.getElementById(page);
    if (!p) return;
    p.classList.add("rt-verrouille");
    let v = p.querySelector(":scope > .rt-verrou");
    if (!v) { v = document.createElement("div"); v.className = "rt-verrou"; p.prepend(v); }
    const besoin = PAGES[page] || "elite";
    v.innerHTML = `<h2>${lectureSeule() ? "Compte en lecture seule" : "Fonction de la formule " + NOMS[besoin]}</h2>
      <p>${lectureSeule() ? "Tes matchs, tes paiements et tes exports restent visibles. Pour retrouver cette page, choisis une formule." : "Cette page fait partie de la formule " + NOMS[besoin] + (besoin === "elite" ? "" : " et Élite") + "."}</p>
      <button type="button" class="rt-btn" data-rt-abo-ouvrir>Voir les formules</button>`;
  }
  function bandeau() {
    let b = document.getElementById("rtAboBandeau");
    const jours = A.essai && A.essai_fin ? Math.ceil((Date.parse(A.essai_fin) - Date.now()) / 86400000) : 99;
    const texte = lectureSeule() ? "Ton compte est en lecture seule : tes données restent visibles, mais les nouvelles convocations ne sont plus lues."
      : jours <= 5 ? "Ton essai gratuit se termine " + (jours <= 1 ? "demain" : "dans " + jours + " jours") + "." : "";
    if (!texte) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("div"); b.id = "rtAboBandeau"; b.className = "rt-abo-bandeau"; b.setAttribute("role", "status"); const m = document.querySelector("main.content") || document.body; m.prepend(b); }
    b.innerHTML = `<span>${esc(texte)}</span><button type="button" class="rt-btn" data-rt-abo-ouvrir>Choisir une formule</button>`;
  }
  function ouvrirAbo() {
    if (typeof showProfile === "function") showProfile();
    setTimeout(() => { const d = document.getElementById("pfAboD"); if (d && !d.hidden) { d.open = true; d.scrollIntoView({ block: "start", behavior: "smooth" }); } }, 150);
  }
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-rt-abo-ouvrir]")) ouvrirAbo(); });

  async function charger() {
    if (typeof SB === "undefined" || !SB.actif) return;
    try { const r = await SB.write("POST", "rpc/rt_mon_acces", {}); if (r && typeof r.pack === "string") A = r; }
    catch (e) { /* fonction pas encore créée, réseau coupé : accès complet, comme aujourd'hui */ }
    if (A.paiement_actif) { try { const r = await fetch(SB_URL + "/rest/v1/rpc/rt_paiement_public", { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: "{}" }); pub = r.ok ? await r.json() : null; } catch (e) { pub = null; } }
    appliquer();
    if (typeof state !== "undefined" && state.activeTab && !permis(state.activeTab)) verrou(state.activeTab);
    retourPaiement();
  }
  // Retour de la page de paiement Stripe : le serveur reçoit la confirmation quelques secondes plus tard.
  function retourPaiement() {
    const m = /[?&]abonnement=(merci|annule|gerer)\b/.exec(location.search);
    if (!m) return;
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    if (m[1] === "gerer") { ouvrirAbo(); return; }   // lien « Gérer mon abonnement » des mails
    if (typeof toast === "function") toast(m[1] === "merci" ? "Merci ! Ton paiement est enregistré, ta formule s'active dans un instant." : "Paiement annulé : rien n'a été prélevé.");
    if (m[1] === "merci") setTimeout(charger, 6000);
  }

  /* ---------- Profil : « Mon abonnement » ---------- */
  function resume() {
    const f = A.formule ? NOMS[A.formule] + (A.option_clips ? " + REF CLIPS" : "") + (A.periode === "mois" ? ", au mois" : A.periode === "saison" ? ", à la saison" : "") : "";
    if (A.pack === "complet") return "Accès complet offert pendant la phase de test.";
    if (A.essai) return "Essai gratuit, toutes les fonctions ouvertes, jusqu'au " + date(A.essai_fin) + ".";
    if (A.pack === "lecture_seule") return "Compte en lecture seule" + (A.payee_jusqu_au ? " depuis le " + date(A.payee_jusqu_au) : "") + ".";
    if (A.resilie_le) return f + ". Contrat résilié : accès jusqu'au " + date(A.payee_jusqu_au) + ", plus aucun prélèvement.";
    const suite = A.formule_suivante ? " À la saison prochaine : " + NOMS[A.formule_suivante] + (A.clips_suivant ? " + REF CLIPS" : "") + "." : "";
    if (A.formule === "fondateur") return "Offre Fondateur : toutes les fonctions jusqu'au " + date(A.payee_jusqu_au) + ".";
    return f + (A.periode === "mois" ? ". Prélèvement chaque mois de septembre à juin (rien en juillet et août), accès en cours jusqu'au " + date(A.payee_jusqu_au) + "."
      : ". Accès jusqu'au " + date(A.payee_jusqu_au) + ". Paiement à la saison : rien ne se renouvelle tout seul.") + suite;
  }
  // Abonné en cours (formule payée, pas Fondateur) : le choix de formule devient un changement de formule.
  const abonneEnCours = () => A.etat === "actif" && !lectureSeule() && !A.resilie_le && ["essentiel", "pro", "elite"].includes(A.formule);
  const prixMois = (f, clips) => PRIX[f][0] + (clips && (f === "essentiel" || f === "pro") ? PRIX.option[0] : 0);
  function profil() {
    const d = document.getElementById("pfAboD"), z = document.getElementById("pfAbo");
    if (!d || !z) return;
    d.hidden = !A.paiement_actif;
    if (!A.paiement_actif) return;
    if (!d.dataset.vu) { d.open = true; d.dataset.vu = "1"; }   // ouvert d'office : « Résilier votre contrat » visible sans chercher
    const s = A.formule_souhaitee || {}, choixF = A.formule_suivante || A.formule || (s.formule === "ess" ? "essentiel" : s.formule) || "pro";
    const fondateur = pub && pub.fondateur_ouvert && A.formule !== "fondateur" && !abonneEnCours();
    const changer = abonneEnCours();
    const formulaire = `
        <div class="rt-field"><label for="pfAboF">Formule</label><select id="pfAboF">
          ${["essentiel", "pro", "elite", "clips"].filter((k) => !changer || k !== "clips").map((k) => `<option value="${k}"${k === choixF ? " selected" : ""}>${NOMS[k]}</option>`).join("")}
          ${fondateur ? `<option value="fondateur"${choixF === "fondateur" ? " selected" : ""}>Fondateur</option>` : ""}
        </select></div>
        <div class="rt-field" id="pfAboPer"${changer ? " hidden" : ""}><label class="rt-check"><input type="radio" name="pfAboPer" value="mois"${(A.periode || s.periode) !== "saison" ? " checked" : ""}> Au mois <span id="pfAboPm"></span></label>
          <label class="rt-check"><input type="radio" name="pfAboPer" value="saison"${(A.periode || s.periode) === "saison" ? " checked" : ""}> À la saison <span id="pfAboPs"></span></label>
          <p class="rt-help">Au mois : de septembre à juin, sans engagement, reprise chaque septembre (tu es prévenu en août). À la saison : en une fois, jusqu'au 31 août, sans renouvellement.</p></div>
        ${fondateur ? `<p class="rt-help" id="pfAboFond" hidden>Fondateur : ${eur(PRIX.fondateur)} en une fois, toutes les fonctions jusqu'au 31 août 2028. Encore ${pub.fondateur_restantes} places.</p>` : ""}
        <label class="rt-check" id="pfAboClipsL"><input type="checkbox" id="pfAboClips"${(A.formule_suivante ? A.clips_suivant : A.option_clips || s.clips) ? " checked" : ""}> Ajouter REF CLIPS</label>
        <p class="rt-abo-total" id="pfAboTotal"></p>
        <label class="rt-check" id="pfAboRenonL"><input type="checkbox" id="pfAboRenon"> Je demande l'accès immédiat et je renonce à mon droit de rétractation de 14 jours</label>
        <div class="rt-abo-actions"><button type="button" class="rt-btn" id="pfAboPayer">${changer ? "Valider le changement" : "Payer"}</button></div>`;
    z.innerHTML = `<p class="rt-abo-etat">${esc(resume())}</p>
      ${A.au_mois_en_cours || A.client_stripe ? `<div class="rt-abo-actions">
        ${A.au_mois_en_cours ? `<button type="button" class="rt-btn-ghost" id="pfAboResil">Résilier votre contrat</button>` : ""}
        ${A.client_stripe ? `<button type="button" class="rt-btn-ghost" id="pfAboPortail">Mes factures et ma carte</button>` : ""}</div>` : ""}
      ${A.au_mois_en_cours ? `<div id="pfAboConf" class="rt-abo-conf" hidden>
          <p class="rt-abo-conf-titre">Avant de confirmer la résiliation :</p>
          <ul><li>aucun nouveau prélèvement ne sera fait ;</li>
            <li>tu gardes ta formule jusqu'au ${esc(date(A.payee_jusqu_au))}, la fin de la période déjà payée ;</li>
            <li>ensuite ton compte passe en lecture seule : tes matchs, tes paiements et tes exports restent visibles ;</li>
            <li>tu reçois un mail de confirmation.</li></ul>
          <div class="rt-abo-actions"><button type="button" class="rt-btn-danger" id="pfAboOui">Confirmer la résiliation</button><button type="button" class="rt-btn-ghost" id="pfAboNon">Annuler</button></div></div>` : ""}
      ${A.formule === "fondateur" && !lectureSeule() ? ""
        : changer ? `<details class="rt-abo-changer"><summary>Changer de formule</summary>${formulaire}</details>`
        : `<p class="rt-abo-conf-titre">Choisir une formule</p>${formulaire}`}
      <p class="rt-help" id="pfAboMsg"></p>`;
    const $ = (id) => document.getElementById(id), msg = (t) => { $("pfAboMsg").textContent = t; };
    const total = () => {
      const f = $("pfAboF").value, saison = changer ? A.periode === "saison" : (z.querySelector('input[name="pfAboPer"]:checked') || {}).value === "saison";
      const opt = (f === "essentiel" || f === "pro"), clips = opt && $("pfAboClips").checked;
      $("pfAboPer").hidden = changer || f === "fondateur"; $("pfAboClipsL").hidden = !opt; if ($("pfAboFond")) $("pfAboFond").hidden = f !== "fondateur";
      if (f !== "fondateur") { $("pfAboPm").textContent = "— " + eur(PRIX[f][0] + (clips ? PRIX.option[0] : 0)); $("pfAboPs").textContent = "— " + eur(PRIX[f][1] + (clips ? PRIX.option[1] : 0)); }
      const t = f === "fondateur" ? PRIX.fondateur : PRIX[f][saison ? 1 : 0] + (clips ? PRIX.option[saison ? 1 : 0] : 0);
      let texte = "Total : " + eur(t) + (f === "fondateur" ? " en une fois" : saison ? " pour la saison" : " par mois"), montee = true;
      if (changer) {
        const avant = PRIX[A.formule][saison ? 1 : 0] + (A.option_clips && (A.formule === "essentiel" || A.formule === "pro") ? PRIX.option[saison ? 1 : 0] : 0);
        montee = prixMois(f, clips) > prixMois(A.formule, !!A.option_clips);
        texte = f === A.formule && clips === !!A.option_clips ? "C'est ta formule actuelle."
          : montee ? (saison ? "Tu paies seulement la différence : " + eur(t - avant) + ", tout de suite." : "Nouveau prix : " + eur(t) + " par mois. La différence pour le mois en cours est prélevée tout de suite, au prorata des jours restants.")
          : "Formule moins chère : elle prendra effet à la saison prochaine. Tu gardes ta formule actuelle jusque-là.";
      }
      $("pfAboTotal").textContent = texte;
      $("pfAboRenonL").hidden = changer && !montee;
      $("pfAboPayer").disabled = (changer && f === A.formule && clips === !!A.option_clips) || (!$("pfAboRenonL").hidden && !$("pfAboRenon").checked);
      return { formule: f, periode: saison ? "saison" : "mois", clips, montee };
    };
    if ($("pfAboF")) {
      z.querySelectorAll("select, input").forEach((x) => x.addEventListener("change", total)); total();
      $("pfAboPayer").addEventListener("click", async () => {
        const b = $("pfAboPayer"), c = total(); b.disabled = true;
        msg(changer && !c.montee ? "Enregistrement…" : "Ouverture de la page de paiement sécurisée…");
        try {
          const j = await appel({ action: changer ? "changer" : "creer", retour: "app", formule: c.formule, periode: c.periode, clips: c.clips, renonciation: $("pfAboRenon").checked });
          if (j.url) { location.href = j.url; return; }
          if (j.effet === "saison_suivante") { A.formule_suivante = c.formule; A.clips_suivant = c.clips; profil(); msg("C'est noté : ta nouvelle formule commencera à la saison prochaine."); }
          else { await charger(); profil(); msg("C'est fait : ta nouvelle formule est active."); }
        } catch (e) { msg(e.message); b.disabled = false; }
      });
    }
    if ($("pfAboResil")) {
      $("pfAboResil").addEventListener("click", () => { $("pfAboConf").hidden = false; $("pfAboResil").hidden = true; });
      $("pfAboNon").addEventListener("click", () => { $("pfAboConf").hidden = true; $("pfAboResil").hidden = false; });
      $("pfAboOui").addEventListener("click", async () => {
        $("pfAboOui").disabled = true; msg("Résiliation…");
        try { const j = await appel({ action: "resilier" }); A.resilie_le = new Date().toISOString(); A.au_mois_en_cours = false; if (j.jusqu_au) A.payee_jusqu_au = j.jusqu_au; profil(); msg("C'est fait : ton contrat est résilié, plus aucun prélèvement. Un mail de confirmation t'a été envoyé."); }
        catch (e) { msg(e.message); $("pfAboOui").disabled = false; }
      });
    }
    if ($("pfAboPortail")) $("pfAboPortail").addEventListener("click", async () => {
      try { const j = await appel({ action: "portail" }); location.href = j.url; } catch (e) { msg(e.message); }
    });
  }

  window.rtAbonnement = { charger, permis, verrou, lectureSeule, profil, MSG_LECTURE, _poser: (x) => { A = x; appliquer(); } };
})();
