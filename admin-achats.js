/* Achats > Commandes fournisseurs (b241, D38). Un bon ACH-AAAA-NNNN passe par : préparé → à commander → commandé → reçu → facturé.
   L'admin prépare le bon (PDF, CSV, franco, date limite) ; Clément commande TOUJOURS lui-même sur le site du fournisseur (L3),
   puis clique « J'ai commandé » : l'achat de l'Atelier est enregistré (les commandes clients passent « chez le fournisseur »).
   24/12/2026 : si la fiche du fournisseur porte un mail de commande, le bon peut aussi lui partir par mail, sur un clic confirmé.
   Données : erp_bons + erp_bon_lignes (fonction admin : erp.bons.liste, erp.bon.preparer, erp.bon.maj, erp.bon.envoyer). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, bq } = A;
  const ETAPES = [["prepare", "Préparé"], ["a_commander", "À commander"], ["commande", "Commandé"], ["recu", "Reçu"], ["facture", "Facturé"]];
  const STATUT = { prepare: ["préparé", "gray"], a_commander: ["à commander", "gold"], commande: ["commandé", "blue"], recu_partiel: ["reçu en partie", "orange"], recu: ["reçu", "green"], facture: ["facturé", "green"], abandonne: ["abandonné", "gray"] };
  const e = (c) => (c == null ? "—" : bq.eurC(c));
  const nomArt = (l) => { const v = l.erp_variantes || {}, a = v.erp_articles || {}; return [a.nom || v.article_id, [v.couleur_fournisseur || v.couleur, v.taille].filter(Boolean).join(" · ")].filter(Boolean).join(" — "); };
  const totalLignes = (b) => (b.erp_bon_lignes || []).reduce((t, l) => t + (l.prix_unitaire || 0) * l.qte, 0);
  const sansPrix = (b) => (b.erp_bon_lignes || []).filter((l) => l.prix_unitaire == null).reduce((t, l) => t + l.qte, 0);
  const facture = (b) => (b.factures || []).reduce((t, f) => t + (f.montant || 0), 0);
  /** Rapprochement à 3 voies : bon (lignes), payé chez le fournisseur, factures rangées par le robot. Écart = facture − payé (ou − bon). */
  const trois = (b) => { const bon = totalLignes(b), paye = b.total ?? (b.achat && b.achat.cout), fac = (b.factures || []).length ? facture(b) : null, ref = paye ?? bon;
    return { bon, paye, fac, ecart: fac == null || ref == null ? null : fac - ref }; };
  const franco = (b) => (A.fournisseurs && b.fournisseurs ? A.fournisseurs.franco(b.fournisseurs.nom, totalLignes(b), sansPrix(b)) : null);
  /** Le bouton d'envoi : bon à commander, jamais envoyé (null ; undefined = colonne envoye_le pas installée), fournisseur avec un mail de commande. */
  const peutEnvoyer = (b) => b.statut === "a_commander" && b.envoye_le === null && /\S+@\S+/.test((b.fournisseurs || {}).mail_commande || "");
  let L = null;
  const charger = async (force) => { if (force || !L) L = (await A.admin("erp.bons.liste")).data || []; return L; };

  A.SECTIONS.bons = "Commandes fournisseurs";
  A.rendus.bons = async function (force) {
    const el = $("sec-bons"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let liste; try { liste = await charger(force); if (A.fournisseurs) await A.fournisseurs.charger(false).catch(() => null); }
    catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; el.innerHTML = '<div class="card"><p class="mut">' + esc(/Action inconnue|pas encore installé/.test(x.message) ? "Les bons fournisseurs ne sont pas encore installés sur le serveur (erp-modele.sql et fonction « admin »)." : x.message) + "</p></div>"; return; }
    if (A.courant() !== "bons") return;
    const id = Number((location.hash.split("/")[1] || "").replace(/\D/g, ""));
    let b = id && liste.find((x) => x.id === id);
    if (id && !b) { liste = await charger(true); b = liste.find((x) => x.id === id); if (A.courant() !== "bons") return; }   // bon tout juste préparé
    if (b) return fiche(el, b);
    const actifs = liste.filter((x) => ["prepare", "a_commander"].includes(x.statut)).sort((x, y) => String(x.date_limite || "9").localeCompare(String(y.date_limite || "9")));
    const ens = actifs[0] ? ensuite("Commande le bon " + actifs[0].numero + " chez " + ((actifs[0].fournisseurs || {}).nom || "?") + (actifs[0].date_limite ? " avant le " + A.fmtD(actifs[0].date_limite) : "") + ".",
        "Ouvre-le : tout ce qu'il faut pour passer la commande toi-même est dedans.", '<a class="btn pri" href="#bons/' + actifs[0].id + '">Ouvrir ' + esc(actifs[0].numero) + "</a>")
      : ensuite("Aucun bon à commander.", "Les besoins d'achat viennent des commandes clients payées : Production > Atelier, étape 1, bouton « Préparer le bon ».", '<a class="btn" href="#atelier">Besoins d\'achat (Atelier)</a>');
    // b248 (D39, retours de Clément) — « À commander » en tête : le textile des commandes payées pas encore acheté, et le flex ou les
    // consommables sous leur seuil. Un clic ouvre l'étape 1 de l'Atelier (textile) ou le stock (rouleaux), où le bon se prépare.
    let txt = 0, cmds = 0, bas = [];
    try { const d = await A.bq.charger(false); (d.commandes || []).filter((c) => A.bq.ENCOURS.includes(c.statut)).forEach((c) => { const n = A.bq.lignesAt(c).filter((l) => !l.x && l.a == null && l.b == null).length; if (n) { txt += n; cmds++; } }); } catch (x) { /* boutique pas installée */ }
    try { if (A.stock) { const V = await A.stock.charger(false), parA = new Map(); V.forEach((v) => { const ar = v.erp_articles || { id: v.article_id }; const g = parA.get(ar.id) || { a: ar, q: 0 }; g.q += Number(v.qte) || 0; parA.set(ar.id, g); });
      bas = [...parA.values()].filter((g) => g.a.seuil != null && g.q < g.a.seuil); } } catch (x) { /* stock pas installé */ }
    const aCmd = '<div class="card"><div class="card-head"><h3>À commander</h3><span class="sub">ce que les commandes et le stock réclament</span></div><div class="ach-besoins">' +
      '<a class="ach-b' + (txt ? " on" : "") + '" href="#atelier"><b>' + txt + '</b><span>pièce(s) de textile à acheter</span><small>' + (txt ? "pour " + cmds + " commande(s) payée(s) · Atelier, étape 1" : "rien en attente") + "</small></a>" +
      '<a class="ach-b' + (bas.length ? " on" : "") + '" href="#articles"><b>' + bas.length + '</b><span>rouleau(x) ou consommable(s) sous le seuil</span><small>' + (bas.length ? esc(bas.slice(0, 3).map((g) => g.a.nom).join(", ")) + (bas.length > 3 ? "…" : "") : "stock au-dessus des seuils") + "</small></a>" +
      '<a class="ach-b" href="#bqfourn"><b>' + ((A.fournisseurs && A.fournisseurs.liste().length) || 0) + "</b><span>fournisseur(s)</span><small>fiches, franco, jour de commande</small></a></div></div>";
    el.innerHTML = ens + aCmd + '<div class="card sans"><table class="dense"><thead><tr><th>Bon</th><th>Fournisseur</th><th>Étape</th><th>Date limite</th><th class="right">Bon</th><th>Franco</th><th>Facture</th></tr></thead><tbody>' +
      (liste.length ? liste.map((x) => { const t = trois(x), f = franco(x), s = STATUT[x.statut] || [x.statut, "gray"];
        return '<tr class="clic" data-b="' + x.id + '"><td><b>' + esc(x.numero) + "</b></td><td>" + esc((x.fournisseurs || {}).nom || "—") + "</td><td>" + badge(s[0], s[1]) + "</td><td>" + esc(x.date_limite ? A.fmtD(x.date_limite) : "—") +
          '</td><td class="num right">' + esc(e(t.bon)) + "</td><td>" + (f && ["prepare", "a_commander"].includes(x.statut) ? badge(f.texte, f.couleur) : "") + "</td><td>" +
          (t.ecart == null ? '<span class="mut">—</span>' : t.ecart === 0 ? badge("identique", "green") : badge("écart " + e(t.ecart), "red")) + "</td></tr>"; }).join("")
        : '<tr><td colspan="7" class="mut">Aucun bon pour l\'instant.</td></tr>') + "</tbody></table></div>";
    el.querySelectorAll("tr[data-b]").forEach((tr) => (tr.onclick = () => (location.hash = "#bons/" + tr.dataset.b)));
  };
  const ensuite = (titre, texte, bouton) => '<div class="pi-ensuite" style="flex-wrap:wrap"><span class="pi-i" aria-hidden="true">→</span><div class="pi-t" style="flex:1 1 280px"><b>' + esc(titre) + "</b><small>" + esc(texte) + "</small></div>" + (bouton || "") + "</div>";

  function fiche(el, b) {
    const F = b.fournisseurs || {}, t = trois(b), f = franco(b), lignes = b.erp_bon_lignes || [], ici = b.statut === "recu_partiel" ? "recu" : b.statut;
    const k = ETAPES.findIndex(([s]) => s === ici);
    const etapes = b.statut === "abandonne" ? '<p>' + badge("abandonné", "gray") + "</p>" : '<ol class="bon-et">' + ETAPES.map(([s, l], i) => '<li class="' + (i < k ? "fait" : i === k ? "ici" : "") + '">' + esc(l) + "</li>").join("") + "</ol>";
    const msg = {
      a_commander: ensuite("Commande ces articles toi-même sur le site " + (F.nom || "du fournisseur") + (b.date_limite ? ", avant le " + A.fmtD(b.date_limite) : "") + ".",
        "1. Ouvre son site" + (F.compte_client ? " (compte client " + F.compte_client + ")" : "") + " · 2. Ajoute les lignes (le CSV aide) · 3. Paie chez lui · 4. Clique « J'ai commandé » avec son numéro de commande. " +
          (b.envoye_le ? "Bon envoyé par mail à " + F.mail_commande + " le " + A.fmtD(b.envoye_le) + "." : peutEnvoyer(b) ? "Ou envoie-lui le bon par mail : rien ne part sans ton clic." : "Rien n'est envoyé au fournisseur par l'admin."),
        (peutEnvoyer(b) ? '<button class="btn" id="bonEnv">Valider et envoyer au fournisseur</button>' : "") + (F.site ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(F.site) + '">Site ' + esc(F.nom) + " ↗</a>" : "") + '<button class="btn pri" id="bonCmd">J\'ai commandé…</button>'),
      commande: ensuite("Commande passée" + (b.ref_fournisseur ? " (n° " + b.ref_fournisseur + ")" : "") + " : attends le colis.", "À l'arrivée : « Tout est reçu » ici, dans l'Atelier, ou le scan du colis. Les trois mettent à jour le stock et les commandes des clients.", '<button class="btn" id="bonRecu">Tout est reçu</button>'),
      recu: ensuite("Reçu. Il reste la facture.", (b.factures || []).length ? "La facture est rattachée : vérifie le montant puis marque le bon facturé." : "Quand le robot range la facture (Finance > Dépenses), rattache-la à l'achat ; elle apparaîtra ici.", (b.factures || []).length ? '<button class="btn pri" id="bonFac">Marquer facturé</button>' : ""),
      facture: ensuite("Bon terminé.", t.ecart ? "Attention : écart de " + e(t.ecart) + " entre la facture et le montant payé." : "Commande, réception et facture concordent.", ""),
    }[ici] || "";
    el.innerHTML = '<div class="toolbar"><a class="btn sm" href="#bons">← Tous les bons</a><span class="sp"></span><button class="btn sm" id="bonPdf">PDF du bon</button><button class="btn sm" id="bonCsv">CSV du bon</button>' +
      (["prepare", "a_commander"].includes(b.statut) ? '<button class="btn sm" id="bonAb">Abandonner</button>' : "") + "</div>" +
      "<h2>Bon " + esc(b.numero) + " · " + esc(F.nom || "fournisseur ?") + "</h2>" + etapes + msg +
      '<div class="bon-g"><div class="card"><div class="card-head"><h3>Lignes</h3><span class="sub">textile à la commande (L1)</span></div><div class="tbl"><table><thead><tr><th>Réf.</th><th>Article</th><th class="num right">Qté</th><th class="num right">Prix</th><th class="num right">Total</th><th>Pour</th></tr></thead><tbody>' +
      lignes.map((l) => "<tr><td>" + esc(((l.erp_variantes || {}).erp_articles || {}).ref_fournisseur || "—") + "</td><td>" + esc(nomArt(l)) + '<br><span class="mut tiny">' + esc((l.erp_variantes || {}).code || "") + '</span></td><td class="num right">' + l.qte + '</td><td class="num right">' + esc(e(l.prix_unitaire)) +
        '</td><td class="num right">' + esc(l.prix_unitaire == null ? "—" : e(l.prix_unitaire * l.qte)) + '</td><td class="tiny">' + esc([...new Set((l.items || []).map((it) => bq.refCmd(it.session)))].join(", ") || "stock") + "</td></tr>").join("") +
      '</tbody></table></div><p class="tiny mut">Total articles <b>' + esc(e(t.bon)) + "</b>" + (sansPrix(b) ? " · " + sansPrix(b) + " pièce(s) sans prix" : "") + "</p></div>" +
      '<div><div class="card"><div class="card-head"><h3>Franco</h3>' + (f ? badge(f.texte, f.couleur) : "") + '</div><p class="tiny mut">' + esc(F.franco == null ? "Franco non renseigné sur la fiche fournisseur." : e(t.bon) + " sur " + e(F.franco) + (F.port != null ? " · port sous le franco : " + e(F.port) : "")) + "</p></div>" +
      '<div class="card"><div class="card-head"><h3>Date limite</h3>' + (b.date_limite ? badge(A.fmtD(b.date_limite), "orange") : "") + '</div><p class="tiny mut">Pour tenir le délai promis (3 semaines) à la commande client la plus pressée' + (F.delai_j != null ? ", avec " + F.delai_j + " jour(s) de livraison chez " + esc(F.nom) : "") + ".</p></div>" +
      '<div class="card"><div class="card-head"><h3>Commande, paiement, facture</h3></div><div class="an-stock"><div><b>' + esc(e(t.bon)) + "</b><span>bon</span></div><div><b>" + esc(e(t.paye)) + "</b><span>payé</span></div><div><b>" + esc(t.fac == null ? "—" : e(t.fac)) + "</b><span>facture</span></div></div>" +
      (t.ecart ? '<p class="tiny">' + badge("écart " + e(t.ecart), "red") + "</p>" : "") + "</div></div></div>";
    const q = (s) => el.querySelector(s), recharge = async () => { await charger(true); A.rendus.bons(false); };
    const maj = async (corps, ok) => { try { await A.admin("erp.bon.maj", Object.assign({ id: b.id }, corps)); toast(ok, "ok"); await recharge(); } catch (x) { toast(x.message, "err"); } };
    const resume = () => lignes.map((l) => { const v = l.erp_variantes || {}; return { ref: (v.erp_articles || {}).ref_fournisseur || "", coloris: v.couleur_fournisseur || v.couleur || "", taille: v.taille || "", qte: l.qte, article: (v.erp_articles || {}).nom || v.article_id, design: "", coupe: "" }; });
    q("#bonCsv").onclick = () => A.csvAchat(F.nom || "fournisseur", resume(), b.numero + ".csv", f ? [f.csv] : []);
    q("#bonPdf").onclick = () => A.imprimer(b.numero, "<h1>Bon de commande " + esc(b.numero) + "</h1><p>Fournisseur : <b>" + esc(F.nom || "") + "</b>" + (F.compte_client ? " · compte client " + esc(F.compte_client) : "") + (b.date_limite ? " · à commander avant le " + esc(A.fmtD(b.date_limite)) : "") + "</p>" +
      "<table><thead><tr><th>Réf.</th><th>Article</th><th>Qté</th><th>Prix</th></tr></thead><tbody>" + lignes.map((l) => "<tr><td>" + esc(((l.erp_variantes || {}).erp_articles || {}).ref_fournisseur || "") + "</td><td>" + esc(nomArt(l)) + "</td><td>" + l.qte + "</td><td>" + esc(e(l.prix_unitaire)) + "</td></tr>").join("") + "</tbody></table>" +
      "<p>Total articles : <b>" + esc(e(t.bon)) + "</b>" + (f ? " · " + esc(f.csv) : "") + "</p><p><small>Préparé par l'admin Referee Tracker ; commande passée à la main sur le site du fournisseur.</small></p>");
    if (q("#bonAb")) q("#bonAb").onclick = async () => { if (await A.confirmer("Abandonner " + esc(b.numero), "Le bon est gardé dans l'historique ; les besoins d'achat restent dans l'Atelier.", "Abandonner", true)) maj({ statut: "abandonne" }, "Bon abandonné"); };
    if (q("#bonEnv")) q("#bonEnv").onclick = async () => {
      if (!(await A.confirmer("Envoyer " + esc(b.numero) + " à " + esc(F.nom || "ton fournisseur"), "Un mail part tout de suite à <b>" + esc(F.mail_commande) + "</b>, avec les " + lignes.length + " ligne(s) du bon et une copie dans la boîte contact de la boutique. Une fois parti, il ne se rattrape pas.", "Envoyer le mail"))) return;
      try { const r = await A.admin("erp.bon.envoyer", { id: b.id }); toast("Bon envoyé à " + r.a + " ✓", "ok"); await recharge(); } catch (x) { toast(x.message, "err"); } };
    if (q("#bonRecu")) q("#bonRecu").onclick = () => maj({ statut: "recu" }, "Bon reçu ✓");
    if (q("#bonFac")) q("#bonFac").onclick = () => maj({ statut: "facture" }, "Bon facturé ✓");
    if (q("#bonCmd")) q("#bonCmd").onclick = () => A.dialogue("J'ai commandé " + b.numero, '<form class="dlg-f" id="bcF"><p class="tiny">Tu as passé la commande toi-même sur le site de ' + esc(F.nom || "ton fournisseur") + ". Les commandes clients concernées passent « chez le fournisseur ».</p>" +
      '<label>N° de commande chez ' + esc(F.nom || "lui") + ' <input name="ref" maxlength="60" autocomplete="off"></label><label>Montant payé TTC, port compris (€) <input name="cout" inputmode="decimal" maxlength="10" placeholder="ex. 126,90"></label><div class="row"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
      const fo = z.querySelector("#bcF");
      fo.onsubmit = async (ev) => { ev.preventDefault(); const c = fo.cout.value.trim().replace(/\s/g, "").replace(",", "."), cout = c ? Math.round(Number(c) * 100) : null;
        if (c && !(Number.isInteger(cout) && cout >= 0)) return toast("Montant mal écrit", "err");
        try {
          const items = lignes.flatMap((l) => l.items || []);
          const r = items.length ? await A.admin("boutique.achat.creer", { fournisseur: F.nom || "?", ref: fo.ref.value.trim(), cout, note: b.numero, lignes: items, resume: resume() }) : null;
          await A.admin("erp.bon.maj", { id: b.id, statut: "commande", ref_fournisseur: fo.ref.value.trim(), total: cout, ancien_achat_id: r ? r.id : null });
          A.fermerDlg(); toast(r && r.ignorees && r.ignorees.length ? "Enregistré, mais " + r.ignorees.map(bq.refCmd).join(", ") + " a changé entre-temps : n'achète pas sa pièce." : "Commande enregistrée ✓", r && r.ignorees && r.ignorees.length ? "err" : "ok");
          await recharge();
        } catch (x) { toast(x.message, "err"); } };
    });
  }
  A.achats = { charger, trois, peutEnvoyer };
});
