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
    /** 30/12 — argent et qualité : depenses vient de A.compta.charges (la même règle que la page Charges) ; qualite de l'action « fournisseurs.qualite » (null = pas mesurée).
     *  note sur 10 = moyenne de la part livrée à temps et de la part de pièces reçues bonnes ; ce qui n'est pas connu n'entre pas dans la note. */
    bilan(f, suivi, depenses, qualite) {
      const D = (depenses || []).filter((d) => cle(d.fournisseur) === cle(f.nom)), q = (qualite || []).find((x) => x.fournisseur_id === f.id), tot = q ? q.ok + q.manquant + q.abime + q.erreur : 0;
      const bonnes = tot ? Math.round((q.ok / tot) * 100) : null, parts = [suivi.aTemps, bonnes].filter((x) => x != null);
      return { commandes: D.length, depense: D.reduce((t, d) => t + (d.montant || 0), 0), aSaisir: D.filter((d) => d.montant == null).length, q: tot ? q : null, bonnes, note: parts.length ? Math.round(parts.reduce((t, x) => t + x, 0) / parts.length) / 10 : null };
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

  // ---------- Page « Fournisseurs » : la liste, et une fiche par fournisseur (#bqfourn/3) ----------
  A.SECTIONS.bqfourn = "Fournisseurs";
  const sauf = (d) => (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return d; }, e = (c) => (c == null ? "—" : bq.eurC(c)), rien = '<span class="mut">à remplir</span>';
  const tuile = (v, l, d, cl) => '<div class="tile ' + (cl || "") + '"><b>' + v + "</b><span>" + esc(l) + "</span>" + (d ? "<small>" + d + "</small>" : "") + "</div>", dl = (L) => '<dl class="fo-d">' + L.map(([k, v]) => "<div><dt>" + esc(k) + "</dt><dd>" + v + "</dd></div>").join("") + "</dl>";
  const noteTxt = (n) => n.toLocaleString("fr-FR") + " / 10", noteBadge = (n) => (n == null ? "" : badge(noteTxt(n), n >= 8 ? "green" : n >= 6 ? "orange" : "red"));
  /** Ce qui manque sur une fiche pour commander et prévoir. */
  const aRemplir = (f) => [[!f.mode_commande, "façon de commander"], [f.mode_commande === "mail" && !f.mail_commande, "mail de commande"], [f.delai_j == null, "délai"], [f.franco == null, "franco"], [!f.contact && !f.telephone && !f.mail_commande, "contact"]].filter((x) => x[0]).map((x) => x[1]);
  A.rendus.bqfourn = async function (force) {
    const el = $("sec-bqfourn"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [liste, cat, bons, ch, qualite] = await Promise.all([F.charger(force), bq.catalogue().catch(sauf(null)), A.achats.charger(force).catch(sauf([])), A.compta.charges(force).catch(sauf({ achats: [] })), A.admin("fournisseurs.qualite").then((r) => r.data || [], sauf(null))]);
    if (A.courant() !== "bqfourn") return;
    if (!liste) { el.innerHTML = '<div class="card"><p class="mut">Les fournisseurs ne sont pas encore installés sur le serveur (table « fournisseurs » et fonction « admin » à mettre à jour).</p></div>'; return; }
    const parF = new Map(liste.map((f) => [f.id, []])), aRattacher = [], auj = A.jourIso(), dep = ch.achats.map((a) => ({ fournisseur: a.fournisseur, montant: a.cout ?? null }));
    ((cat && cat.produits) || []).filter((p) => p.fiche).forEach((p) => { const n = (p.fiche.fournisseur || {}).nom || "", f = F.parNom(n); if (f) parF.get(f.id).push(p); else aRattacher.push([p, n]); });
    const S = new Map(liste.map((f) => { const s = F.suivi(f, bons, auj); return [f.id, Object.assign(s, F.bilan(f, s, dep, qualite))]; })), tot = (k) => [...S.values()].reduce((t, x) => t + x[k], 0);
    const seul = liste.find((f) => String(f.id) === location.hash.split("/")[1]);
    if (seul) return fiche(el, seul, S.get(seul.id), parF.get(seul.id), bons.filter((b) => b.fournisseur_id === seul.id), qualite);
    el.innerHTML = '<div class="toolbar"><button class="btn pri sm" id="foNouv">+ Nouveau fournisseur</button><span class="sp"></span><a class="btn sm" href="#bons">Voir les bons de commande</a></div>' +
      '<div class="tiles">' + tuile(liste.filter((f) => f.actif).length, "Fournisseurs actifs") + tuile(e(tot("depense")), "Dépensé chez eux", tot("aSaisir") ? tot("aSaisir") + " montant(s) à saisir" : tot("commandes") + " commande(s)") + tuile(tot("attendus"), "Livraisons attendues") + tuile(tot("retard"), "En retard", "", tot("retard") ? "red" : "green") + "</div>" +
      (aRattacher.length ? A.replier({ titre: aRattacher.length + (aRattacher.length > 1 ? " produits" : " produit") + " sans fournisseur", resume: "ouvre la fiche et choisis-le", cle: "fo-rat", corps: '<ul class="fo-l">' + aRattacher.map(([p, n]) => '<li><a href="#catalogue/' + esc(p.id) + '">' + esc((p.fiche.nom || [p.id])[0]) + '</a><span class="mut">' + esc(n ? "écrit : " + n : "rien d'écrit") + "</span></li>").join("") + "</ul>" }) : "") +
      '<div class="fo-g">' + liste.slice().sort((x, y) => parF.get(y.id).length - parF.get(x.id).length).map((f) => { const x = S.get(f.id), M = aRemplir(f);
        return '<article class="card fo' + (f.actif ? "" : " fo-non") + '"><header>' + A.rond(f.nom) + "<div><h3>" + esc(f.nom) + "</h3><span>" + (f.mode_commande ? "Commande " + esc(MODES[f.mode_commande] || f.mode_commande) : "Façon de commander à remplir") + "</span></div>" + (!f.actif ? badge("inactif", "gray") : x.retard ? badge(x.retard + " en retard", "red") : x.attendus ? badge(x.attendus + " en attente", "blue") : noteBadge(x.note)) + "</header>" +
          dl([["Produits", parF.get(f.id).length], ["Dépensé", x.commandes ? esc(e(x.depense)) : '<span class="mut">rien encore</span>'], ["Délai", x.delai != null ? esc(x.delai) + " j en vrai" : f.delai_j == null ? rien : esc(f.delai_j) + " j annoncés"], ["Port offert dès", f.franco == null ? rien : esc(e(f.franco))]]) +
          (M.length ? '<p class="fo-c mut">À remplir : ' + esc(M.join(", ")) + "</p>" : "") + '<footer><a class="btn sm pri" href="#bqfourn/' + f.id + '">Ouvrir la fiche</a>' + (f.site ? '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(f.site) + '">Son site</a>' : "") + "</footer></article>"; }).join("") + "</div>";
    el.querySelector("#foNouv").onclick = () => formulaire(null);
  };
  const ETAT = { prepare: ["préparé", "gray"], a_commander: ["à commander", "gold"], commande: ["commandé", "blue"], recu_partiel: ["reçu en partie", "orange"], recu: ["reçu", "green"], facture: ["facturé", "green"], abandonne: ["abandonné", "gray"] };
  function fiche(el, f, x, produits, bons, qualite) {
    const M = aRemplir(f), lien = (h, t) => '<a href="' + esc(h) + '">' + esc(t) + "</a>", q = x.q, mal = q ? q.manquant + q.abime + q.erreur : 0;
    el.innerHTML = '<div class="toolbar"><a class="btn sm" href="#bqfourn">← Tous les fournisseurs</a><span class="sp"></span>' + (f.site ? '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(f.site) + '">Son site</a>' : "") + '<button class="btn sm pri" id="foMod">Modifier</button><button class="btn sm" id="foSup">Supprimer</button></div>' +
      '<div class="fo fo-tete"><header>' + A.rond(f.nom) + "<div><h2>" + esc(f.nom) + "</h2><span>" + (f.mode_commande ? "Commande " + esc(MODES[f.mode_commande] || f.mode_commande) : "Façon de commander à remplir") + "</span></div>" + (f.actif ? "" : badge("inactif", "gray")) + "</header></div>" +
      (M.length ? A.encadre("info", "Fiche à compléter", esc(M.join(", ").replace(/^./, (c) => c.toUpperCase()))) : "") +
      '<div class="tiles">' + tuile(x.note == null ? "—" : noteTxt(x.note), "Sa note", x.note == null ? "après la première livraison" : "délais" + (x.bonnes == null ? "" : " et qualité")) + tuile(x.commandes ? e(x.depense) : "—", "Dépensé", x.aSaisir ? x.aSaisir + " montant(s) à saisir" : x.commandes + " commande(s)") +
        tuile(x.delai == null ? "—" : x.delai + " j", "Délai réel", f.delai_j == null ? "délai annoncé à remplir" : f.delai_j + " j annoncés") + tuile(x.aTemps == null ? "—" : x.aTemps + " %", "Livré à temps", x.recus + " livraison(s)") + tuile(x.bonnes == null ? "—" : x.bonnes + " %", "Pièces reçues bonnes", q ? (mal ? q.manquant + " manquante(s), " + q.abime + " abîmée(s), " + q.erreur + " erreur(s)" : "aucun défaut") : qualite ? "aucune réception" : "pas encore mesuré") + tuile(x.retard, "En retard", x.attendus + " attendue(s)", x.retard ? "red" : "") + "</div>" +
      '<div class="fo-2"><section class="card"><div class="card-head"><h3>Conditions</h3></div>' + dl([["Port offert dès", f.franco == null ? rien : esc(e(f.franco))], ["Port sinon", f.port == null ? rien : esc(e(f.port))], ["Minimum de commande", f.minimum == null ? rien : f.minimum ? esc(e(f.minimum)) : "aucun"], ["Jour de commande", f.jour_commande ? esc(f.jour_commande) : rien], ["Délai annoncé", f.delai_j == null ? rien : esc(f.delai_j) + " jours"], ["Ton compte client", f.compte_client ? esc(f.compte_client) : rien]]) + "</section>" +
      '<section class="card"><div class="card-head"><h3>Contact</h3></div>' + dl([["Qui", f.contact ? esc(f.contact) : rien], ["Téléphone", f.telephone ? lien("tel:" + f.telephone.replace(/[^+\d]/g, ""), f.telephone) : rien], ["Mail de commande", f.mail_commande ? lien("mailto:" + f.mail_commande, f.mail_commande) : rien]]) + (f.note ? '<p class="fo-c mut">' + esc(f.note) + "</p>" : "") + "</section></div>" +
      '<section class="card"><div class="card-head"><h3>Commandes passées</h3></div><div id="foB"></div></section>' + A.replier({ titre: "Ses produits", resume: produits.length + " fiche(s)", cle: "fo-prod", corps: '<div id="foP"></div>' });
    const jours = (b) => (b.commande_le && b.recu_le ? Math.round((Date.parse(b.recu_le.slice(0, 10)) - Date.parse(b.commande_le.slice(0, 10))) / 864e5) + " j" : "—");
    A.tableau(el.querySelector("#foB"), [
      { t: "Bon", k: (b) => b.id, r: (b) => '<a href="#bons/' + b.id + '"><b>' + esc(b.numero) + "</b></a>" }, { t: "Commandé le", k: (b) => b.commande_le || "", r: (b) => esc(b.commande_le ? A.fmtD(b.commande_le) : "—") }, { t: "Étape", k: "statut", r: (b) => badge(...(ETAT[b.statut] || [b.statut, "gray"])) },
      { t: "Livré en", r: (b) => esc(jours(b)) }, { t: "Payé", k: (b) => A.achats.trois(b).paye ?? -1, cl: "num right", r: (b) => { const p = A.achats.trois(b).paye; return p == null ? '<span class="mut">à saisir</span>' : esc(e(p)); } }], bons, { vide: "Aucune commande chez lui pour l'instant" });
    A.tableau(el.querySelector("#foP"), [
      { t: "Produit", k: (p) => (p.fiche.nom || [p.id])[0], r: (p) => '<a href="#catalogue/' + esc(p.id) + '">' + esc((p.fiche.nom || [p.id])[0]) + "</a>" }, { t: "Référence", r: (p) => esc((p.fiche.fournisseur || {}).ref || "—") },
      { t: "Coût d'achat", k: (p) => (p.fiche.atelier || {}).cout ?? -1, cl: "num right", r: (p) => esc(e((p.fiche.atelier || {}).cout)) }], produits, { vide: "Aucun produit rattaché" });
    el.querySelector("#foMod").onclick = () => formulaire(f);
    el.querySelector("#foSup").onclick = async () => {
      if (!(await A.confirmer("Supprimer " + esc(f.nom), (produits.length ? "<b>" + produits.length + " fiche(s)</b> le citent encore : elles passeront « sans fournisseur ». " : "") + "Les achats déjà passés ne changent pas.", "Supprimer", true))) return;
      try { await A.admin("fournisseurs.supprimer", { id: f.id }); toast("Fournisseur supprimé", "ok"); L = null; location.hash = "#bqfourn"; } catch (y) { toast(y.message, "err"); } };
  }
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
      '<div class="fo-3"><label>Port offert dès (€) <input name="franco" inputmode="decimal" maxlength="10" value="' + eur(f.franco) + '"></label><label>Port sinon (€) <input name="port" inputmode="decimal" maxlength="10" value="' + eur(f.port) + '"></label><label>Commande minimum (€, 0 = aucun) <input name="minimum" inputmode="decimal" maxlength="10" value="' + eur(f.minimum) + '"></label></div><label>Jour de commande <input name="jour_commande" maxlength="60" placeholder="ex. lundi avant midi" value="' + v("jour_commande") + '"></label><label>Délai de livraison (jours) <input name="delai_j" type="number" min="0" max="120" value="' + v("delai_j") + '"></label>' +
      '<label>Note <textarea name="note" rows="2" maxlength="500">' + v("note") + '</textarea></label><label class="chk"><input type="checkbox" name="actif"' + (f.actif !== false ? " checked" : "") + '><span>Actif (proposé dans les fiches)</span></label><p class="mut tiny">Pas de mot de passe ici : l\'identifiant du compte client seulement.</p><div class="row"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
      const fo = z.querySelector("#foF");
      fo.onsubmit = async (ev) => { ev.preventDefault();
        const cents = (k) => { const t = fo[k].value.trim().replace(/\s/g, "").replace(",", "."); return t === "" ? null : /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : NaN; }, franco = cents("franco"), port = cents("port"), minimum = cents("minimum"), jour = fo.jour_commande.value.trim();
        if ([franco, port, minimum].some(Number.isNaN)) return toast("Montant mal écrit : des euros, ex. 150 ou 2,99", "err");
        const corps = { id: f.id || null, nom: fo.nom.value.trim(), site: fo.site.value.trim(), mode_commande: fo.mode_commande.value, mail_commande: fo.mail_commande.value.trim(), compte_client: fo.compte_client.value.trim(), contact: fo.contact.value.trim(), telephone: fo.telephone.value.trim(), franco, port, minimum, jour_commande: jour, delai_j: fo.delai_j.value === "" ? null : Number(fo.delai_j.value), note: fo.note.value.trim(), actif: fo.actif.checked };
        try { const r = await A.admin("fournisseurs.set", corps), change = port !== (f.port ?? null) || minimum !== (f.minimum ?? null) || jour !== (f.jour_commande || ""); A.fermerDlg();
          if (change && !r.conditions) toast("Enregistré, sauf le port, le minimum et le jour de commande : le serveur ne les prend pas encore", "err"); else toast("Fournisseur enregistré ✓", "ok");   // « conditions » : le serveur à jour (boutique.ts) le renvoie
          A.rendus.bqfourn(true); }
        catch (x) { toast(/Action inconnue/.test(x.message) ? "Les fournisseurs ne sont pas encore installés sur le serveur." : x.message, "err"); } };
    });
  }
});
