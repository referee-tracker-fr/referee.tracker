/* Lot 2 (26/12/2026, retour de Clément : « utiliser la rubrique retour et échange pour traiter vraiment les demandes ») — Retours à traiter.
   Une ligne par demande, rangée par étape : Reçue → Acceptée → Colis en route → Contrôlé → Remboursé ou échangé. Un seul bouton par ligne.
   Sources : demandes du service client (boutique_sav, motifs retour, échange, défaut, colis) et rétractations faites en ligne (boutique_commandes).
   Le remboursement lui-même reste dans la commande (bouton « Ouvrir la commande ») : rien n'est remboursé d'ici. Les règles passent en lien. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, bq } = A;
  const MOTIFS = { retour: "Retour", echange: "Échange de taille", defaut: "Article abîmé ou défaut", colis: "Colis perdu ou abîmé" };
  // shortcut: « contrôlé » est noté en tête de la note (le statut SQL n'a que 4 valeurs) ; passer à un vrai statut si la table change.
  const CONTROLE = /^Contrôlé le /;
  /** Étape d'une demande du service client : [clé, libellé, couleur, bouton, statut suivant ou null]. */
  function etapeSav(s) {
    if (s.statut === "resolu") return ["fini", "Remboursé ou échangé", "green", "", null];
    if (s.statut === "attente_retour" && CONTROLE.test(s.note || "")) return ["controle", "Contrôlé", "blue", "Étape suivante : rembourser ou échanger", "resolu"];
    if (s.statut === "attente_retour") return ["route", "Colis en route", "blue", "Étape suivante : colis reçu et contrôlé", "controle"];
    if (s.statut === "en_cours") return ["acceptee", "Acceptée", "gold", "Étape suivante : colis en route", "attente_retour"];
    return ["recue", "Reçue", "orange", "Étape suivante : accepter", "en_cours"];
  }
  A.retoursEtape = etapeSav;   // pour les essais

  A.SECTIONS.bqretours = "Retours à traiter";
  A.rendus.bqretours = async function (force) {
    let el = $("sec-bqretours");
    if (!el) { el = document.createElement("section"); el.id = "sec-bqretours"; el.className = "sec"; ($("sec-retours") || document.body).after(el); }   // SITE ADMIN ajoutera la section
    if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let d; try { d = await bq.charger(force); } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; el.innerHTML = '<div class="card"><p class="mut">' + esc(x.message) + "</p></div>"; return; }
    if (A.courant() !== "bqretours") return;
    const S = (d.sav || []).filter((s) => MOTIFS[s.motif]).map((s) => ({ s, e: etapeSav(s) }));
    const R = (d.commandes || []).filter((c) => bq.retractationATraiter(c));
    const ouverts = S.filter((x) => x.e[0] !== "fini"), finis = S.filter((x) => x.e[0] === "fini").slice(0, 20);
    const ligne = (x) => '<tr><td>' + new Date(x.s.cree_le).toLocaleDateString("fr-FR") + "</td><td>" + esc(MOTIFS[x.s.motif]) + "</td><td>" + esc(x.s.session ? bq.refCmd(x.s.session) : "sans commande") + "<br><span class=\"petit mut\">" + esc(x.s.nom || x.s.email || "") + "</span></td>" +
      '<td class="petit">' + esc(String(x.s.message || "").slice(0, 160)) + "</td><td>" + badge(x.e[1], x.e[2]) + "</td><td>" +
      (x.e[4] ? '<button class="btn sm pri" data-sav="' + x.s.id + '">' + esc(x.e[3]) + "</button>" : "") + (x.s.session ? ' <button class="btn sm" data-cmd="' + esc(x.s.session) + '">Ouvrir la commande</button>' : "") + "</td></tr>";
    const tableau = (L) => '<div class="tbl"><table class="dense"><thead><tr><th>Reçue le</th><th>Demande</th><th>Commande</th><th>Message</th><th>Étape</th><th></th></tr></thead><tbody>' + L.map(ligne).join("") + "</tbody></table></div>";
    const aFaire = ouverts.length + R.length;
    el.innerHTML = (aFaire ? '<div class="ensuite urg"><div><b>' + aFaire + " retour(s) à traiter" + (R.length ? ", dont " + R.length + " rétractation(s) à rembourser" : "") + ".</b><span>Chaque ligne a un seul bouton : il fait l'étape suivante. Le remboursement se fait dans la commande.</span></div></div>"
      : '<div class="ensuite ok"><div><b>Aucun retour à traiter.</b><span>Une demande de retour ou d\'échange envoyée depuis le site arrive ici toute seule.</span></div></div>') +
      (R.length ? '<div class="card"><h3>Rétractations à rembourser</h3>' + R.map((c) => '<p>' + esc(bq.refCmd(c.session)) + " · " + esc(c.nom || "") + ' <button class="btn sm pri" data-cmd="' + esc(c.session) + '">Étape suivante : rembourser</button></p>').join("") + "</div>" : "") +
      (ouverts.length ? '<div class="card"><h3>Demandes en cours</h3>' + tableau(ouverts) + "</div>" : "") +
      (finis.length ? '<details class="card plus"><summary>Déjà traitées (' + finis.length + ")</summary>" + tableau(finis) + "</details>" : "") +
      '<p class="petit mut"><a href="#retours">Nos règles de retour et d\'échange</a></p>';
    el.querySelectorAll("[data-cmd]").forEach((b) => b.onclick = () => { location.hash = "#boutique"; bq.ouvrir(b.dataset.cmd); });
    el.querySelectorAll("[data-sav]").forEach((b) => b.onclick = async () => {
      const x = S.find((y) => String(y.s.id) === b.dataset.sav), suite = x.e[4]; b.disabled = true;
      try {
        if (suite === "controle") await A.admin("boutique.sav.maj", { id: x.s.id, note: "Contrôlé le " + new Date().toLocaleDateString("fr-FR") + (x.s.note ? " · " + x.s.note : "") });
        else await A.admin("boutique.sav.maj", { id: x.s.id, statut: suite });
        toast("Étape notée ✓", "ok");
      } catch (y) { toast(y.message, "err"); }
      bq.oublier(); A.rendus.bqretours(true);
    });
  };
});
