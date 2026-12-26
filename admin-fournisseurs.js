/* Fournisseurs de la boutique (b237) : fiche de chaque fournisseur (site, compte client, contact, mail de commande, franco, délai, mode
   de commande), choisi dans une liste sur la fiche produit, franco indiqué sur les bons de commande de l'Atelier.
   Table « fournisseurs » lue et écrite par la fonction admin. Les fiches produit gardent le NOM du fournisseur (fiche.fournisseur.nom). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, bq } = A;
  const MODES = { site: "sur son site", mail: "par mail", telephone: "par téléphone", magasin: "en magasin" };
  // « TopTex (Kariban) » → « toptex » : les marques entre parenthèses partent dans la même commande que le fournisseur.
  const cle = (n) => String(n || "").replace(/\s*\(.*\)\s*$/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  let L = null;
  const F = {
    async charger(force) { if (force || !L) { try { L = (await A.admin("fournisseurs.liste")).data || []; } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; L = null; } } return L; },
    liste: () => L || [],
    parNom: (n) => (L || []).find((f) => cle(f.nom) === cle(n)) || null,
    /** b275 — tient-il ses délais ? (indicateurs « fournisseur » de Business Central et NetSuite, ETUDES-2026-12-24/admin-v3, rang 3.)
     *  attendus : bons commandés pas encore tous reçus ; retard : ceux dont la date limite ou le délai annoncé est dépassé ;
     *  delai : jours réels moyens entre la commande et la réception ; aTemps : part des bons reçus dans le délai annoncé (null si rien à juger). */
    suivi(f, bons, auj) {
      const j = (a, b) => Math.round((Date.parse(String(b).slice(0, 10) + "T12:00:00Z") - Date.parse(String(a).slice(0, 10) + "T12:00:00Z")) / 864e5), B = (bons || []).filter((b) => b.fournisseur_id === f.id);
      const attendus = B.filter((b) => b.statut === "commande" || b.statut === "recu_partiel");
      const retard = attendus.filter((b) => (b.date_limite && String(b.date_limite).slice(0, 10) < auj) || (b.commande_le && f.delai_j != null && j(b.commande_le, auj) > f.delai_j));
      const recus = B.filter((b) => b.commande_le && b.recu_le).map((b) => j(b.commande_le, b.recu_le)).filter((n) => n >= 0);
      return { attendus: attendus.length, retard: retard.length, recus: recus.length, delai: recus.length ? Math.round(recus.reduce((t, n) => t + n, 0) / recus.length) : null,
        aTemps: recus.length && f.delai_j != null ? Math.round((recus.filter((n) => n <= f.delai_j).length / recus.length) * 100) : null };
    },
    cle,
    /** Franco d'un bon : total des articles (coût d'achat) comparé au franco du fournisseur. → { texte, couleur, ligne CSV } */
    franco(nom, total, inconnus) {
      const f = F.parNom(nom), e = (c) => bq.eurC(c);
      if (!f || f.franco == null) return { texte: "franco non renseigné", couleur: "gray", csv: "franco non renseigné (fiche fournisseur)" };
      const reste = f.franco - total, inc = inconnus ? " (" + inconnus + " pièce(s) sans coût)" : "";
      return reste <= 0 ? { texte: "franco atteint (" + e(total) + " / " + e(f.franco) + ")", couleur: "green", csv: "franco atteint : " + e(total) + " pour " + e(f.franco) + inc }
        : { texte: "franco : il manque " + e(reste) + inc, couleur: "orange", csv: "franco NON atteint : " + e(total) + " sur " + e(f.franco) + ", il manque " + e(reste) + inc };
    },
  };
  A.fournisseurs = F;

  // ---------- Page « Fournisseurs » ----------
  A.SECTIONS.bqfourn = "Fournisseurs";
  A.rendus.bqfourn = async function (force) {
    const el = $("sec-bqfourn"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [liste, cat, bons] = await Promise.all([F.charger(force), bq.catalogue().catch(() => null), A.achats ? A.achats.charger(force).catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return []; }) : []]);
    if (A.courant() !== "bqfourn") return;
    if (!liste) { el.innerHTML = '<div class="card"><p class="mut">Les fournisseurs ne sont pas encore installés sur le serveur (table « fournisseurs » et fonction « admin » à mettre à jour).</p></div>'; return; }
    const fiches = ((cat && cat.produits) || []).filter((p) => p.fiche), parF = {}, aRattacher = [];
    fiches.forEach((p) => { const n = (p.fiche.fournisseur || {}).nom || "", f = F.parNom(n); if (f) parF[f.id] = (parF[f.id] || 0) + 1; else aRattacher.push([p, n]); });
    const e = (c) => (c == null ? "—" : bq.eurC(c)), auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), S = new Map(liste.map((f) => [f.id, F.suivi(f, bons, auj)])), tot = (k) => [...S.values()].reduce((t, x) => t + x[k], 0);
    const tuile = (v, l, cl, d) => '<div class="tile ' + (cl || "") + '"><b>' + v + "</b><span>" + l + "</span>" + (d ? "<small>" + d + "</small>" : "") + "</div>";
    el.innerHTML = '<div class="toolbar"><button class="btn pri sm" id="foNouv">+ Nouveau fournisseur</button><span class="sp"></span><span class="mut tiny">Choisi dans la fiche produit ; le bon de commande de l\'Atelier dit si le franco est atteint.</span></div>' +
      '<div class="tiles">' + tuile(liste.filter((f) => f.actif).length, "Fournisseurs actifs", "navy") + tuile(tot("attendus"), "Commandes en attente de livraison", "") + tuile(tot("retard"), "En retard", tot("retard") ? "red" : "green", tot("retard") ? "délai annoncé ou date limite dépassés" : "") + tuile(tot("recus"), "Commandes déjà reçues", "", "servent au délai réel") + "</div>" +
      '<div class="tbl"><table><thead><tr><th>Fournisseur</th><th>Commande</th><th class="col-moyen">Compte client</th><th class="col-moyen">Contact</th><th class="right">Franco</th><th class="right">Délai annoncé</th><th class="right">Délai réel</th><th>En cours</th><th class="right">Fiches</th><th></th></tr></thead><tbody>' +
      liste.map((f) => "<tr" + (f.actif ? "" : ' class="mut"') + "><td><b>" + esc(f.nom) + "</b>" + (f.site ? ' <a class="tiny" target="_blank" rel="noopener" href="' + esc(f.site) + '">site</a>' : "") + (f.actif ? "" : " " + badge("inactif", "gray")) + (f.note ? '<br><span class="mut tiny">' + esc(f.note) + "</span>" : "") + "</td><td>" + esc(MODES[f.mode_commande] || "—") + (f.mail_commande ? '<br><span class="tiny">' + esc(f.mail_commande) + "</span>" : "") + "</td><td class=\"col-moyen\">" + esc(f.compte_client || "—") + "</td><td class=\"col-moyen\">" + esc([f.contact, f.telephone].filter(Boolean).join(" · ") || "—") +
        '</td><td class="num right">' + esc(e(f.franco)) + '</td><td class="num right">' + esc(f.delai_j == null ? "—" : f.delai_j + " j") + '</td><td class="num right">' + (() => { const x = S.get(f.id); return x.delai == null ? '<span class="mut" title="Aucune commande reçue pour l\'instant">—</span>' : "<b>" + x.delai + " j</b>" + (x.aTemps == null ? "" : ' <span class="mut tiny">' + x.aTemps + " % à temps</span>"); })() +
        "</td><td>" + (() => { const x = S.get(f.id); return x.retard ? badge(x.retard + " en retard", "red") : x.attendus ? badge(x.attendus + " attendue(s)", "blue") : '<span class="mut">—</span>'; })() + '</td><td class="num right">' + (parF[f.id] || 0) + '</td><td class="dp-act"><button class="btn sm" data-fo="' + f.id + '">Modifier</button><button class="btn sm" data-fx="' + f.id + '">Supprimer</button></td></tr>').join("") + "</tbody></table></div>" +
      (aRattacher.length ? '<div class="card"><div class="card-head"><h3>Fiches à rattacher à un fournisseur</h3>' + badge(aRattacher.length, "orange") + '</div><p class="mut tiny">Leur texte ne correspond à aucun fournisseur de la liste (« À trouver », deux noms, ou nom à créer). Ouvre la fiche et choisis le fournisseur.</p><ul class="an-l">' +
        aRattacher.map(([p, n]) => '<li><a href="#catalogue/' + esc(p.id) + '">' + esc((p.fiche.nom || [p.id])[0]) + "</a> · <span class=\"mut\">" + esc(n || "aucun fournisseur") + "</span></li>").join("") + "</ul></div>" : '<p class="mut tiny">Toutes les fiches ont un fournisseur de la liste.</p>');
    el.querySelector("#foNouv").onclick = () => formulaire(null);
    el.querySelectorAll("[data-fo]").forEach((b) => (b.onclick = () => formulaire(liste.find((f) => String(f.id) === b.dataset.fo))));
    el.querySelectorAll("[data-fx]").forEach((b) => (b.onclick = async () => { const f = liste.find((x) => String(x.id) === b.dataset.fx);
      if (!(await A.confirmer("Supprimer " + esc(f.nom), (parF[f.id] ? "<b>" + parF[f.id] + " fiche(s)</b> le citent encore : elles passeront « à rattacher ». " : "") + "Les achats déjà passés ne changent pas.", "Supprimer", true))) return;
      try { await A.admin("fournisseurs.supprimer", { id: f.id }); toast("Fournisseur supprimé", "ok"); A.rendus.bqfourn(true); } catch (x) { toast(x.message, "err"); } }));
  };
  // ---------- Page « Expédier sans Boxtal » (b237) : la procédure à la main, avec les boutons qui existent déjà dans l'Atelier ----------
  A.SECTIONS.bqexped = "Expédier sans Boxtal";
  A.rendus.bqexped = async function () {
    const el = $("sec-bqexped");
    // Ouvre l'Atelier puis attend (5 s max) que le bouton visé soit affiché : le clique, ou fait défiler jusqu'à lui.
    const aller = (h, sel, mode) => { location.hash = h; let n = 0; const t = setInterval(() => { const b = document.querySelector(sel); if (b || ++n > 25) { clearInterval(t); if (!b) return; if (mode === "clic" && !b.disabled) b.click(); else b.scrollIntoView({ block: "center" }); } }, 200); };
    // b265 (retour de Clément : « que du texte ») — une check-list : six lignes, un bouton quand il y en a un, le détail replié.
    const etape = (n, titre, texte, bouton) => '<li class="card exp-l"><div class="card-head"><h3>' + n + ". " + esc(titre) + "</h3>" + (bouton || "") + '</div><details><summary class="tiny">Comment faire</summary><p class="tiny">' + texte + "</p></details></li>";
    el.innerHTML = '<ol class="exp-et">' +
      etape(1, "Préparer le colis à la douchette", "Expédition > Colis : les commandes dont tout est floqué. Station Colis : scanne le bon de livraison, puis chaque pièce en la mettant dans le carton (une mauvaise pièce est refusée), pèse, ferme le colis.", '<a class="btn sm" href="#colis">Ouvrir Colis</a>') +
      etape(2, "Imprimer les bons de livraison", "Un bon par colis, à glisser dedans : il liste les pièces et rappelle le service client.", '<button class="btn sm" data-e="bl">Imprimer les bons</button>') +
      etape(3, "Récupérer les adresses", "Le fichier CSV donne nom, adresse ou point relais choisi par le client, poids estimé : de quoi remplir le site du transporteur sans rien retaper.", '<button class="btn sm" data-e="csv">Adresses (CSV)</button>') +
      etape(4, "Acheter l'étiquette chez le transporteur", "Point relais : <b>Mondial Relay</b> (mondialrelay.fr, « Envoyer un colis », le point relais du client). Domicile : <b>Colissimo</b> (laposte.fr/colissimo-en-ligne) ou au guichet de la Poste. Garde le reçu : c'est une dépense (le robot la range si tu l'envoies à l'adresse « compta »).") +
      etape(5, "Déposer le colis", "Au point relais ou au bureau de poste. Note le numéro de suivi inscrit sur l'étiquette.") +
      etape(6, "Marquer la commande expédiée", "Expédition > Colis, bouton « Étiquette et expédition… » du colis (ou, dans l'Atelier « À expédier », « Expédier… ») : choisis le transporteur, colle le numéro de suivi et le prix payé pour l'étiquette. Le client reçoit « Ta commande est en route » avec le lien de suivi ; le prix va dans la comptabilité (étiquettes).", '<button class="btn sm" data-e="voir">Aller aux commandes</button>') +
      "</ol>";
    el.querySelectorAll("[data-e]").forEach((b) => (b.onclick = () => { const e = b.dataset.e; if (e === "bl") aller("#atelier", "#atPrint4", "clic"); else if (e === "csv") aller("#atelier", "#atCsv4", "clic"); else aller("#atelier", "#at4"); }));
  };

  function formulaire(f) {
    f = f || { actif: true }; const v = (k) => esc(f[k] == null ? "" : f[k]), eur = (c) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));
    A.dialogue(f.id ? "Fournisseur " + f.nom : "Nouveau fournisseur", '<form class="dlg-f" id="foF"><label>Nom <input name="nom" required maxlength="60" value="' + v("nom") + '"></label><label>Site (https://…) <input name="site" maxlength="200" value="' + v("site") + '"></label>' +
      '<label>Commande <select name="mode_commande"><option value="">—</option>' + Object.entries(MODES).map(([k, t]) => '<option value="' + k + '"' + (f.mode_commande === k ? " selected" : "") + ">" + esc(t) + "</option>").join("") + '</select></label><label>Mail de commande <input name="mail_commande" type="email" maxlength="120" value="' + v("mail_commande") + '"></label>' +
      '<label>Compte client (n° ou identifiant) <input name="compte_client" maxlength="60" value="' + v("compte_client") + '"></label><label>Contact <input name="contact" maxlength="80" value="' + v("contact") + '"></label><label>Téléphone <input name="telephone" maxlength="30" value="' + v("telephone") + '"></label>' +
      '<label>Franco (port offert à partir de, €) <input name="franco" inputmode="decimal" maxlength="10" value="' + eur(f.franco) + '"></label><label>Délai de livraison (jours) <input name="delai_j" type="number" min="0" max="120" value="' + v("delai_j") + '"></label>' +
      '<label>Note <textarea name="note" rows="2" maxlength="500">' + v("note") + '</textarea></label><label class="chk"><input type="checkbox" name="actif"' + (f.actif !== false ? " checked" : "") + '><span>Actif (proposé dans les fiches)</span></label><p class="mut tiny">Pas de mot de passe ici : l\'identifiant du compte client seulement.</p><div class="row"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
      const fo = z.querySelector("#foF");
      fo.onsubmit = async (ev) => { ev.preventDefault();
        const fr = fo.franco.value.trim(), franco = fr === "" ? null : Math.round(Number(fr.replace(/\s/g, "").replace(",", ".")) * 100);
        if (franco != null && !(Number.isInteger(franco) && franco >= 0)) return toast("Franco mal écrit : un montant en euros, ex. 150", "err");
        const corps = { id: f.id || null, nom: fo.nom.value.trim(), site: fo.site.value.trim(), mode_commande: fo.mode_commande.value, mail_commande: fo.mail_commande.value.trim(), compte_client: fo.compte_client.value.trim(), contact: fo.contact.value.trim(), telephone: fo.telephone.value.trim(), franco, delai_j: fo.delai_j.value === "" ? null : Number(fo.delai_j.value), note: fo.note.value.trim(), actif: fo.actif.checked };
        try { await A.admin("fournisseurs.set", corps); A.fermerDlg(); toast("Fournisseur enregistré ✓", "ok"); A.rendus.bqfourn(true); }
        catch (x) { toast(/Action inconnue/.test(x.message) ? "Les fournisseurs ne sont pas encore installés sur le serveur." : x.message, "err"); } };
    });
  }
});
