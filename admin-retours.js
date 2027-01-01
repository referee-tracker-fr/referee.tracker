/* Demandes et retours (27/12/2026, questions de Clément : « c'est quoi la différence entre demandes des clients et retours à traiter ? » et
   « le système devrait prédire si le retour est à un motif valable ou à la charge du client ») — UNE page, #bqsav.
   Un retour EST une demande du client (même table, boutique_sav) : les deux listes sont réunies, avec les rétractations faites en ligne.
   Chaque retour porte l'AVIS du système : qui paie, pourquoi, quoi faire. Les règles sont celles publiées dans les CGV du site (cgv.html, article 12) :
   changer les CGV oblige à changer avis() et tests/demandes.test.js. C'est un avis : Clément décide, rien ne part et rien n'est remboursé tout seul. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { esc, badge, toast, bq } = A;
  const RETOURS = ["retour", "echange", "defaut", "colis"];
  const CONTROLE = /^Contrôlé le /;   // shortcut: « contrôlé » est noté en tête de la note (le statut SQL n'a que 4 valeurs) ; passer à un vrai statut si la table change.
  /** Étape d'un retour : [clé, libellé, couleur, bouton, statut suivant ou null]. */
  function etapeSav(s) {
    if (s.statut === "resolu") return ["fini", "Remboursé ou échangé", "green", "", null];
    if (s.statut === "attente_retour" && CONTROLE.test(s.note || "")) return ["controle", "Contrôlé", "blue", "Noter : remboursé ou échangé", "resolu"];
    if (s.statut === "attente_retour") return ["route", "Colis en route", "blue", "Noter : colis reçu et contrôlé", "controle"];
    if (s.statut === "en_cours") return ["acceptee", "Acceptée", "gold", "Noter : colis en route", "attente_retour"];
    return ["recue", "Reçue", "orange", "Accepter le retour", "en_cours"];
  }
  A.retoursEtape = etapeSav;   // pour les essais

  // ---------- l'avis ----------
  const net = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const DEFAUT = /abim|dechir|\btrous?\b|\btroue|decous|decoll|craquel|\btach(e|ee|es)?\b|casse|defaut|defect|efface|deteint|mal (floqu|imprim|cousu)|pas (le bon|la bonne|ce que j.ai commande)|erreur|manqu/;
  const USURE = /apres (le )?(lavage|sechage)|seche.linge|repass|a 60|lave a|deja porte|apres [0-9]+ lavages/;
  const TAILLE = /trop (petit|grand|court|long|large|serre)|taille (au.dessus|en dessous|plus)|une taille|un? (xs|s|m|l|xl|xxl)\b/;
  const RIEN_RECU = /pas (encore )?(recu|arrive)|jamais (recu|arrive)|toujours rien|perdu/;
  const paques = (a) => { const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30, i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j, m = 3 + Math.floor((l + 40) / 44); return Date.UTC(a, m - 1, l + 28 - 31 * Math.floor(m / 4)); };
  const J = 864e5, jour = (d) => Date.parse(new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }) + "T00:00:00Z");
  const chome = (t) => { const d = new Date(t), p = paques(d.getUTCFullYear()); return [0, 6].includes(d.getUTCDay()) || ["1-1", "5-1", "5-8", "7-14", "8-15", "11-1", "11-11", "12-25"].includes(d.getUTCMonth() + 1 + "-" + d.getUTCDate()) || [p + J, p + 39 * J, p + 50 * J].includes(t); };
  /** Dernier jour d'un délai en jours qui court après la réception ; un samedi, dimanche ou jour férié repousse au jour ouvré suivant. */
  const dernierJour = (depuis, n) => { let t = jour(depuis) + n * J; while (chome(t)) t += J; return t; };
  /** s : { motif, message, cree_le, echange } ; c : la commande ou null ; deja : la commande a déjà eu un échange.
   *  → null pour une simple question, sinon { qui: "nous" | "client" | "refus" | "voir", titre, pourquoi, faire, reponse, etiquette }. */
  function avis(s, c, deja) {
    if (!RETOURS.includes(s.motif)) return null;
    const m = net(s.message), recu = c && c.livree_le, le = jour(s.cree_le), fr = (t) => new Date(t).toLocaleDateString("fr-FR", { timeZone: "UTC" }), b = "Bonjour {prenom},\n\n", f = "\n\nSportivement,\nThird Team";
    const sifflet = c && (c.lignes || []).some((l) => /fox40|molten|smitty|sifflet/i.test(String(l.id) + " " + String(l.nom || "")));
    const photo = b + "Merci pour ton message. Peux-tu nous envoyer une ou deux photos de l'article (le problème de près, puis la pièce entière) ? Dès que nous les avons, nous te disons comment nous réglons ça." + f;
    if (!c) return { qui: "voir", titre: "Commande à retrouver", pourquoi: "La demande n'est reliée à aucune commande : impossible de vérifier les délais.", faire: "Demande le numéro de commande (TT-…).", reponse: b + "Peux-tu nous donner ton numéro de commande (il commence par TT-, dans ton mail de confirmation) ? Nous regardons tout de suite." + f };
    let motif = s.motif, note = "";
    if ((motif === "retour" || motif === "echange") && DEFAUT.test(m)) { motif = "defaut"; note = "Son message parle d'un défaut ou d'une erreur. "; }
    else if (motif === "defaut" && TAILLE.test(m) && !DEFAUT.test(m)) { motif = "echange"; note = "Il a coché « défaut », mais son message parle de taille. "; }
    if (motif === "defaut") {
      if (recu && le > jour(new Date(new Date(recu).setFullYear(new Date(recu).getFullYear() + 2)))) return { qui: "refus", titre: "Hors garantie", pourquoi: note + "Reçue le " + fr(jour(recu)) + " : la garantie légale de 2 ans est finie.", faire: "Tu peux refuser, ou faire un geste.", reponse: "" };
      if (USURE.test(m)) return { qui: "voir", titre: "À vérifier : entretien ou défaut ?", pourquoi: note + "Le message parle de lavage, de séchage ou d'usage.", faire: "Demande des photos avant de décider.", reponse: photo };
      return { qui: "nous", titre: "Motif valable, à notre charge", pourquoi: note + "Garantie légale : 2 ans après la livraison.", faire: "Photo, puis réparation ou remplacement sous 30 jours ; remboursement si ce n'est pas possible.", reponse: photo, etiquette: true };
    }
    if (motif === "colis") {
      if (recu && RIEN_RECU.test(m)) return { qui: "voir", titre: "À vérifier avec le transporteur", pourquoi: "Le suivi dit livré le " + fr(jour(recu)) + ", le client dit n'avoir rien reçu.", faire: "Demande la preuve de livraison au transporteur.", reponse: b + "Le suivi indique que ton colis a été livré le " + fr(jour(recu)) + ". Nous demandons la preuve de livraison au transporteur et revenons vers toi. En attendant, peux-tu vérifier auprès du point relais ou de tes voisins ?" + f };
      return { qui: "nous", titre: "Motif valable, à notre charge", pourquoi: "Nous sommes responsables du colis jusqu'à sa remise au client.", faire: "Enquête chez le transporteur ; sans solution sous 10 jours, renvoi ou remboursement.", reponse: b + "Désolé pour ce souci. Nous ouvrons une enquête chez le transporteur. Sans solution sous 10 jours, nous te renvoyons la commande ou te remboursons, à ton choix. Si le colis est arrivé abîmé, envoie-nous une photo." + f };
    }
    if (motif === "echange" && /couleur|coloris|modele|design/.test(m) && !TAILLE.test(m)) return { qui: "voir", titre: "Échange de couleur ou de modèle", pourquoi: "Tes conditions prévoient l'échange de taille seulement.", faire: "Tu peux l'accepter comme un geste, ou proposer un retour s'il est dans les 14 jours.", reponse: "" };
    const hyg = sifflet ? " Un sifflet au sachet ouvert ne se reprend pas (hygiène)." : "";
    if (motif === "echange") {
      if (deja) return { qui: "refus", titre: "Échange déjà utilisé", pourquoi: note + "Tes conditions donnent droit à un échange par commande.", faire: "Tu peux refuser, ou proposer un retour s'il est encore dans les 14 jours.", reponse: "" };
      if (recu && le > jour(recu) + 30 * J) return { qui: "refus", titre: "Hors délai pour un échange", pourquoi: note + "Reçue le " + fr(jour(recu)) + " : l'échange se demande dans les 30 jours.", faire: "Tu peux refuser, ou faire un geste.", reponse: b + "Ta commande a été reçue le " + fr(jour(recu)) + " et l'échange de taille se demande dans les 30 jours. Nous ne pouvons donc plus la reprendre." + f };
      return { qui: "client", titre: "Échange valable, renvoi à sa charge", pourquoi: note + (recu ? "Reçue le " + fr(jour(recu)) + ", demandée dans les 30 jours." : "Commande pas encore livrée.") + hyg, faire: "Article non porté et non lavé. Il paie le renvoi, la nouvelle taille part sans frais.", reponse: b + "Bien sûr, nous échangeons ta taille. Renvoie-nous l'article non porté et non lavé, par envoi suivi à tes frais. Dès qu'il est arrivé, nous fabriquons et t'expédions la nouvelle taille sans frais de livraison. Quelle taille veux-tu ?" + f };
    }
    const fin = recu ? dernierJour(recu, 14) : null;
    if (fin && le > fin) return { qui: "refus", titre: "Rétractation hors délai", pourquoi: note + "Reçue le " + fr(jour(recu)) + " : il avait jusqu'au " + fr(fin) + ".", faire: "Tu peux refuser, ou proposer un échange de taille (30 jours).", reponse: b + "Ta commande a été reçue le " + fr(jour(recu)) + ". Le délai pour changer d'avis était de 14 jours, jusqu'au " + fr(fin) + ". Nous ne pouvons donc plus la reprendre." + f };
    return { qui: "client", titre: "Motif valable, renvoi à sa charge", pourquoi: note + (fin ? "Dans les 14 jours : il a jusqu'au " + fr(fin) + "." : "Commande pas encore livrée : il peut encore changer d'avis.") + hyg, faire: "Il paie le renvoi. Tu rembourses les articles et le port de départ sous 14 jours.", reponse: b + "C'est bien noté. Renvoie-nous l'article dans les 14 jours, à tes frais, de préférence par envoi suivi. Nous te remboursons les articles et la livraison de départ dès son retour." + f };
  }
  const QUI = { nous: ["à notre charge", "orange"], client: ["à la charge du client", "blue"], refus: ["refus possible", "gray"], voir: ["à vérifier", "gold"] };
  /** L'encadré de l'avis, pour la liste (court) et la fiche (complet). */
  const encadre = (v, complet) => (v ? '<div class="vd vd-' + v.qui + '"><div class="vd-t">' + badge(QUI[v.qui][0], QUI[v.qui][1]) + "<b>" + esc(v.titre) + "</b></div><p>" + esc(v.pourquoi) + "</p>" + (complet ? "<p><b>À faire :</b> " + esc(v.faire) + '</p><p class="mut tiny">Avis calculé d\'après tes conditions de vente. C\'est toi qui décides.</p>' : "") + "</div>" : "");
  const pourDemande = (s, C, S) => { const c = s.session ? (C || []).find((x) => x.session === s.session) || null : null; return avis(s, c, (S || []).some((x) => x !== s && x.session && x.session === s.session && x.echange)); };
  A.demandes = { avis, encadre, pourDemande, dernierJour };

  // ---------- la page ----------
  let filtre = "traiter";
  const FL = '<ol class="fleches">', ORDRE = ["recue", "acceptee", "route", "controle", "fini"], NOMS = ["Reçue", "Acceptée", "Colis en route", "Contrôlé", "Réglée"];
  /** Dessine la liste dans « box ». g : { ouvrir(s), rembourser(c), commande(c), relire(), motif(m), etat(s), age(s) } (admin.js). */
  A.demandes.monter = function (box, d, g) {
    const C = d.commandes || [], S = d.sav || [], cmd = new Map(C.map((c) => [c.session, c]));
    const retr = C.filter((c) => (c.retractations || []).length).map((c) => { const r = c.retractations.at(-1); return { c, r, ouvert: bq.retractationATraiter(c), tard: !!r.hors_delai && !(Number(c.rembourse) > 0) }; });
    const lignes = S.map((s) => ({ s, c: cmd.get(s.session) || null, ret: RETOURS.includes(s.motif), ouvert: s.statut === "ouvert", attente: s.statut !== "ouvert" && s.statut !== "resolu", v: pourDemande(s, C, S), le: s.cree_le })).concat(retr.map((x) => ({ r: x.r, c: x.c, ret: true, ouvert: x.ouvert, tard: x.tard, le: x.r.le,
      v: x.r.hors_delai ? avis({ motif: "retour", message: "", cree_le: x.r.le }, x.c) : { qui: "client", titre: "Rétractation valable", pourquoi: "Faite en ligne dans les 14 jours. Le renvoi est à sa charge.", faire: "Rembourse les articles et, si toute la commande revient, le port de départ." } })));
    const VUES = [["traiter", "À traiter", (x) => x.ouvert], ["attente", "En attente du client", (x) => x.attente], ["retours", "Retours et échanges", (x) => x.ret], ["questions", "Questions", (x) => !x.ret], ["finies", "Terminées", (x) => !x.ouvert && !x.attente]];
    const V = lignes.filter((VUES.find((v) => v[0] === filtre) || VUES[0])[2]).sort((a, b) => (filtre === "traiter" ? 1 : -1) * (Date.parse(a.le) - Date.parse(b.le)));
    const ouv = lignes.filter((x) => x.ouvert), t = (n, l, cl, sous) => '<div class="tile ' + (cl || "") + '"><b>' + n + "</b><span>" + l + "</span>" + (sous ? "<small>" + sous + "</small>" : "") + "</div>";
    const tard = S.filter((s) => bq.savEnRetard(s)).length;
    const carte = (x, i) => { const e = x.s && x.ret ? etapeSav(x.s) : null, nom = x.s ? x.s.nom || x.s.email || "Client" : x.c.nom || x.c.email || "Client", k = e ? ORDRE.indexOf(e[0]) : -1;
      return '<article class="card dm" data-i="' + i + '"><div class="dm-t">' + A.rond(nom) + "<div><b>" + esc(nom) + "</b><span>" + esc(x.s ? g.motif(x.s.motif) : "Rétractation en ligne") + (x.c ? " · " + esc(bq.refCmd(x.c.session)) : "") + '</span></div><span class="dm-e">' + (x.s ? g.age(x.s) + (e ? "" : " " + g.etat(x.s)) : badge(x.ouvert ? "à rembourser" : x.tard ? "hors délai, réponds par mail" : "réglée", x.ouvert ? "red" : x.tard ? "orange" : "green")) + "</span></div>" +
        (x.s ? '<p class="dm-m">' + esc(String(x.s.message || "").slice(0, 220)) + (String(x.s.message || "").length > 220 ? "…" : "") + "</p>" : "") + encadre(x.v, false) +
        (e ? FL + NOMS.map((n, j) => '<li class="' + (j < k ? "fait" : j === k ? "ici" : "") + '">' + n + "</li>").join("") + "</ol>" : "") +
        '<div class="row dm-b">' + (x.s ? '<button class="btn sm pri" data-o="' + i + '">' + (x.s.statut === "resolu" ? "Relire" : "Ouvrir et répondre") + "</button>" : x.ouvert ? '<button class="btn sm pri" data-r="' + i + '">Rembourser…</button>' : "") + (e && e[4] ? '<button class="btn sm" data-n="' + i + '">' + esc(e[3]) + "</button>" : "") + (x.c ? '<button class="btn sm" data-c="' + i + '">Voir la commande</button>' : "") + "</div></article>"; };
    box.innerHTML = '<div class="tiles">' + t(ouv.length, "À traiter", ouv.length ? "" : "green", tard ? tard + " en attente depuis trop longtemps" : "réponse promise sous 2 jours ouvrés") + t(ouv.filter((x) => x.v && x.v.qui === "nous").length, "Retours à notre charge", "") + t(ouv.filter((x) => x.v && x.v.qui === "client").length, "Retours à leur charge", "") + t(retr.filter((x) => x.ouvert).length, "Rétractations à rembourser", retr.some((x) => x.ouvert) ? "red" : "", "sous 14 jours") + "</div>" +
      '<div class="filtres">' + VUES.map(([k, l, f]) => '<button type="button" class="' + (k === filtre ? "on" : "") + '" data-v="' + k + '">' + l + " (" + lignes.filter(f).length + ")</button>").join("") + "</div>" +
      (V.length ? '<div class="dms">' + V.map(carte).join("") + "</div>" : '<div class="card"><p class="mut">' + (filtre === "traiter" ? "Rien à traiter. Une demande envoyée depuis le site arrive ici toute seule." : "Rien ici pour l'instant.") + "</p></div>") +
      '<details class="card pa-det"><summary><b>Qui paie le retour ?</b> <span class="mut tiny">la règle, d\'après tes conditions de vente</span></summary><div class="tbl"><table class="dense"><thead><tr><th>Le client dit</th><th>Délai</th><th>Le renvoi</th><th>Tu dois</th></tr></thead><tbody>' +
        [["« J'ai changé d'avis »", "14 jours après la réception", "à sa charge", "Rembourser articles et port de départ, sous 14 jours"], ["« Je veux une autre taille »", "30 jours, un échange par commande", "à sa charge", "Fabriquer et envoyer la nouvelle taille sans frais"], ["« Il est abîmé, ce n'est pas le bon »", "2 ans après la livraison", "à notre charge", "Réparer ou remplacer sous 30 jours, sinon rembourser"], ["« Rien reçu, colis abîmé »", "dès 3 jours sans suivi", "rien à renvoyer", "Enquête, puis renvoi ou remboursement sous 10 jours"]].map((r) => "<tr>" + r.map((y, i) => "<td>" + (i ? esc(y) : "<b>" + esc(y) + "</b>") + "</td>").join("") + "</tr>").join("") + '</tbody></table></div><p class="mut tiny">Un sifflet dont le sachet a été ouvert ne se reprend pas, sauf défaut. <a href="#retours">Étiquettes retour et remise en stock</a></p></details>';
    const sur = (sel, f) => box.querySelectorAll("[data-" + sel + "]").forEach((b) => (b.onclick = () => f(V[Number(b.dataset[sel])], b)));
    box.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => { filtre = b.dataset.v; A.demandes.monter(box, d, g); }));
    sur("o", (x) => g.ouvrir(x.s)); sur("r", (x) => g.rembourser(x.c)); sur("c", (x) => g.commande(x.c));
    sur("n", async (x, b) => { const suite = etapeSav(x.s)[4]; b.disabled = true;
      try { if (suite === "controle") await A.admin("boutique.sav.maj", { id: x.s.id, note: "Contrôlé le " + new Date().toLocaleDateString("fr-FR") + (x.s.note ? " · " + x.s.note : "") }); else await A.admin("boutique.sav.maj", { id: x.s.id, statut: suite }); toast("Étape notée ✓", "ok"); }
      catch (y) { toast(y.message, "err"); } g.relire(); });
  };
});
