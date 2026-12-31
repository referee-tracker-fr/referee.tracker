/* Achats > Commandes fournisseurs (b241, D38). Un bon ACH-AAAA-NNNN passe par : préparé → à commander → commandé → reçu → facturé.
   30/12/2026 : UNE fenêtre pour commander (A.achats.commander), ouverte par le stock et par la page Commandes. Fournisseur qui prend les
   commandes par mail : un clic l'envoie et le bon passe « commandé ». Sinon : liste à copier, son site, puis « C'est commandé ».
   Fermer la fenêtre ne crée rien ; rien ne part sans le clic de Clément.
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
      : ensuite("Aucun bon à commander.", "Les besoins viennent des commandes payées et du stock : un clic sur « Commander » ouvre la fenêtre avec les quantités.", '<a class="btn" href="#boutique">Commandes à traiter</a>');
    // b248 (D39, retours de Clément) — « À commander » en tête : les pièces des commandes payées pas encore achetées, et le stock arrivé au point de commande.
    let txt = 0, cmds = 0, bas = [];
    try { const d = await A.bq.charger(false), pris = new Set(liste.filter((x) => ["prepare", "a_commander"].includes(x.statut)).flatMap((x) => (x.erp_bon_lignes || []).flatMap((l) => (l.items || []).map((it) => it.session + "|" + it.i))));
      (d.commandes || []).filter((c) => A.bq.ENCOURS.includes(c.statut)).forEach((c) => { const n = A.bq.lignesAt(c).filter((l, i) => !l.x && !l.r && l.a == null && l.b == null && !pris.has(c.session + "|" + i)).length; if (n) { txt += n; cmds++; } }); } catch (x) { /* boutique pas installée */ }
    try { bas = (await A.stock.approvisionnement(false)).L.filter((x) => x.conseil > 0 && !x.a.a_la_commande); } catch (x) { /* stock pas installé */ }
    if (A.courant() !== "bons") return;
    const aCmd = '<div class="card"><div class="card-head"><h3>À commander</h3><span class="sub">ce que les commandes et le stock réclament</span></div><div class="ach-besoins">' +
      '<a class="ach-b' + (txt ? " on" : "") + '" href="#boutique"><b>' + txt + '</b><span>pièce(s) pour les clients</span><small>' + (txt ? cmds + " commande(s) payée(s)" : "rien en attente") + "</small></a>" +
      '<a class="ach-b' + (bas.length ? " on" : "") + '" href="#articles"><b>' + bas.length + '</b><span>référence(s) au point de commande</span><small>' + (bas.length ? esc([...new Set(bas.map((x) => x.a.nom || x.v.article_id))].slice(0, 3).join(", ")) : "stock suffisant") + "</small></a>" +
      '<a class="ach-b" href="#bqfourn"><b>' + ((A.fournisseurs && A.fournisseurs.liste().length) || 0) + "</b><span>fournisseur(s)</span><small>fiches, franco, délais</small></a></div></div>";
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
    const k = ETAPES.findIndex(([s]) => s === ici), manque = lignes.reduce((n, l) => n + Math.max(0, (l.qte || 0) - (l.recu || 0)), 0);
    const etapes = b.statut === "abandonne" ? '<p>' + badge("abandonné", "gray") + "</p>" : '<ol class="bon-et">' + ETAPES.map(([s, l], i) => '<li class="' + (i < k ? "fait" : i === k ? "ici" : "") + '">' + esc(l) + "</li>").join("") + "</ol>";
    const msg = {
      a_commander: ensuite((peutEnvoyer(b) ? "Envoie le bon à " : "Commande ces articles chez ") + (F.nom || "ton fournisseur") + (b.date_limite ? ", avant le " + A.fmtD(b.date_limite) : "") + ".",
        b.envoye_le ? "Bon envoyé par mail à " + F.mail_commande + " le " + A.fmtD(b.envoye_le) + ". Il reste à le noter commandé." : peutEnvoyer(b) ? "Un clic l'envoie à " + F.mail_commande + " et le bon passe « commandé »." : "Copie la liste, passe la commande chez lui" + (F.compte_client ? " (compte client " + F.compte_client + ")" : "") + ", puis clique « J'ai commandé ».",
        (peutEnvoyer(b) ? '<button class="btn pri" id="bonEnv">Envoyer au fournisseur</button>' : '<button class="btn" id="bonCop">Copier la liste</button>') + (F.site ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(F.site) + '">Site ' + esc(F.nom) + " ↗</a>" : "") + '<button class="btn' + (peutEnvoyer(b) ? "" : " pri") + '" id="bonCmd">J\'ai commandé…</button>'),
      commande: ensuite("Commande passée" + (b.ref_fournisseur ? " (n° " + b.ref_fournisseur + ")" : "") + " : attends le colis.", "À l'arrivée : « Tout est reçu » ici, dans l'Atelier, ou le scan du colis. Les trois mettent à jour le stock et les commandes des clients.", '<button class="btn" id="bonRecu">Tout est reçu</button>'),
      recu_partiel: ensuite("Reçu en partie : il manque " + manque + (manque > 1 ? " pièces" : " pièce") + ".", "Le reste arrive dans un autre colis : scanne-le, ou clique « Le reste est reçu ». La facture se marque une fois le bon complet.", '<button class="btn" id="bonRecu">Le reste est reçu</button>'),
      recu: ensuite("Reçu. Il reste la facture.", (b.factures || []).length ? "La facture est rattachée : vérifie le montant puis marque le bon facturé." : "Ajoute-la dans Comptabilité, Charges, puis rattache-la à cette commande ; elle apparaîtra ici.", (b.factures || []).length ? '<button class="btn pri" id="bonFac">Marquer facturé</button>' : ""),
      facture: ensuite("Bon terminé.", t.ecart ? "Attention : écart de " + e(t.ecart) + " entre la facture et le montant payé." : "Commande, réception et facture concordent.", ""),
    }[b.statut] || "";
    el.innerHTML = '<div class="toolbar"><a class="btn sm" href="#bons">← Tous les bons</a><span class="sp"></span><button class="btn sm" id="bonPdf">PDF du bon</button><button class="btn sm" id="bonCsv">CSV du bon</button>' +
      (["prepare", "a_commander"].includes(b.statut) ? '<button class="btn sm" id="bonAb">Abandonner</button>' : "") + "</div>" +
      "<h2>Bon " + esc(b.numero) + " · " + esc(F.nom || "fournisseur ?") + "</h2>" + etapes + msg +
      '<div class="bon-g"><div class="card"><div class="card-head"><h3>Lignes</h3><span class="sub">textile à la commande (L1)</span></div><div class="tbl"><table><thead><tr><th>Réf.</th><th>Article</th><th class="num right">Qté</th><th class="num right">Reçu</th><th class="num right">Prix</th><th class="num right">Total</th><th>Pour</th></tr></thead><tbody>' +
      lignes.map((l) => "<tr><td>" + esc(((l.erp_variantes || {}).erp_articles || {}).ref_fournisseur || "—") + "</td><td>" + esc(nomArt(l)) + '<br><span class="mut tiny">' + esc((l.erp_variantes || {}).code || "") + '</span></td><td class="num right">' + l.qte + '</td><td class="num right">' + (l.recu || 0) + '</td><td class="num right">' + esc(e(l.prix_unitaire)) +
        '</td><td class="num right">' + esc(l.prix_unitaire == null ? "—" : e(l.prix_unitaire * l.qte)) + '</td><td class="tiny">' + esc([...new Set((l.items || []).map((it) => bq.refCmd(it.session)))].join(", ") || "stock") + "</td></tr>").join("") +
      '</tbody></table></div><p class="tiny mut">Total articles <b>' + esc(e(t.bon)) + "</b>" + (sansPrix(b) ? " · " + sansPrix(b) + " pièce(s) sans prix" : "") + "</p></div>" +
      '<div><div class="card"><div class="card-head"><h3>Franco</h3>' + (f ? badge(f.texte, f.couleur) : "") + '</div><p class="tiny mut">' + esc(F.franco == null ? "Franco non renseigné sur la fiche fournisseur." : e(t.bon) + " sur " + e(F.franco) + (F.port != null ? " · port sous le franco : " + e(F.port) : "")) + "</p></div>" +
      '<div class="card"><div class="card-head"><h3>Date limite</h3>' + (b.date_limite ? badge(A.fmtD(b.date_limite), "orange") : "") + '</div><p class="tiny mut">Pour tenir le délai promis (3 semaines) à la commande client la plus pressée' + (F.delai_j != null ? ", avec " + F.delai_j + " jour(s) de livraison chez " + esc(F.nom) : "") + ".</p></div>" +
      '<div class="card"><div class="card-head"><h3>Commande, paiement, facture</h3></div><div class="an-stock"><div><b>' + esc(e(t.bon)) + "</b><span>bon</span></div><div><b>" + esc(e(t.paye)) + "</b><span>payé</span></div><div><b>" + esc(t.fac == null ? "—" : e(t.fac)) + "</b><span>facture</span></div></div>" +
      (t.ecart ? '<p class="tiny">' + badge("écart " + e(t.ecart), "red") + "</p>" : "") + (t.paye == null && ["commande", "recu", "facture"].includes(ici) ? '<button class="btn sm" id="bonPay">Noter le montant payé</button>' : "") + "</div></div></div>";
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
      try { const a = await envoyer(b.id); toast("Bon envoyé à " + a + " et noté commandé ✓", "ok"); await recharge(); } catch (x) { toast(x.message, "err"); } };
    if (q("#bonCop")) q("#bonCop").onclick = () => copier(resume());
    if (q("#bonRecu")) q("#bonRecu").onclick = () => maj({ statut: "recu" }, "Bon reçu ✓");
    if (q("#bonPay")) q("#bonPay").onclick = () => A.dialogue("Montant payé : " + b.numero, '<form class="dlg-f" id="bpF"><label>Payé à ' + esc(F.nom || "ton fournisseur") + ', port compris (€) <input name="t" required inputmode="decimal" maxlength="10" placeholder="ex. 42,90"></label><div class="row"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
      z.querySelector("#bpF").onsubmit = async (ev) => { ev.preventDefault(); const total = centimes(ev.target.t.value); if (total == null || Number.isNaN(total)) return toast("Montant mal écrit : ex. 42,90", "err");
        try { await A.admin("erp.bon.montant", { id: b.id, total }); A.fermerDlg(); toast("Montant enregistré ✓", "ok"); await recharge(); } catch (x) { toast(/Action inconnue/.test(x.message) ? "Le serveur ne sait pas encore noter ce montant : il arrivera avec la facture." : x.message, "err"); } }; });
    if (q("#bonFac")) q("#bonFac").onclick = () => maj({ statut: "facture" }, "Bon facturé ✓");
    if (q("#bonCmd")) q("#bonCmd").onclick = () => A.dialogue("J'ai commandé " + b.numero, '<form class="dlg-f" id="bcF"><p class="tiny">Commande passée chez ' + esc(F.nom || "ton fournisseur") + ". Les commandes des clients concernées avancent toutes seules, et le montant entre dans tes charges.</p>" +
      '<label>N° de commande chez ' + esc(F.nom || "lui") + ' <input name="ref" maxlength="60" autocomplete="off"></label><label>Montant payé TTC, port compris (€) <input name="cout" inputmode="decimal" maxlength="10" placeholder="ex. 126,90"></label><div class="row"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
      const fo = z.querySelector("#bcF");
      fo.onsubmit = async (ev) => { ev.preventDefault(); const c = fo.cout.value.trim().replace(/\s/g, "").replace(",", "."), cout = c ? Math.round(Number(c) * 100) : null;
        if (c && !(Number.isInteger(cout) && cout >= 0)) return toast("Montant mal écrit", "err");
        try {
          await A.admin("erp.bon.maj", { id: b.id, statut: "commande", ref_fournisseur: fo.ref.value.trim(), total: cout });   // les pièces des clients passent « commandées » avec le bon
          A.fermerDlg(); toast("Commande enregistrée ✓", "ok");
          await recharge();
        } catch (x) { toast(x.message, "err"); } };
    });
  }

  // ---------- Commander : la même fenêtre depuis le stock et depuis les commandes des clients ----------
  /** Le mail part, puis le bon passe « commandé » (les pièces des clients avec lui). Rend l'adresse. */
  async function envoyer(id) { const r = await A.admin("erp.bon.envoyer", { id });
    try { await A.admin("erp.bon.maj", { id, statut: "commande" }); } catch (x) { throw new Error("Le mail est parti à " + r.a + ", mais le bon n'est pas noté commandé : fais-le depuis sa page (" + x.message + ")"); }
    return r.a; }
  /** Une ligne par article (les mêmes pièces s'additionnent), séparée par des tabulations : se colle dans un mail, un tableur ou un formulaire. */
  const listeTxt = (L) => { const M = new Map(); L.forEach((l) => { const k = [l.ref, l.article, l.coloris, l.taille].filter(Boolean).join("\t"); M.set(k, (M.get(k) || 0) + l.qte); }); return [...M].map(([k, n]) => n + "\t" + k).join("\n"); };
  const copier = (L) => navigator.clipboard.writeText(listeTxt(L)).then(() => toast("Liste copiée ✓", "ok"), () => A.dialogue("Liste à copier", '<textarea rows="10" readonly aria-label="Liste">' + esc(listeTxt(L)) + "</textarea>"));
  const centimes = (t) => { const x = String(t || "").trim().replace(/\s/g, "").replace(",", "."); return x === "" ? null : /^\d+(\.\d{1,2})?$/.test(x) ? Math.round(Number(x) * 100) : NaN; };
  /** groupes : [{ nom, lignes: [{ article, couleur, taille, qte, prix, nom, ref, coloris, items }] }] ; une ligne avec « items » (pièces de clients) garde sa quantité.
      sans : noms des articles sans fournisseur. apres() : appelé quand quelque chose a été commandé ou préparé. */
  async function commander(groupes, apres, sans) {
    if (A.fournisseurs) await A.fournisseurs.charger(true);
    const parMail = (f) => f && f.mode_commande !== "site" && /\S+@\S+/.test(f.mail_commande || "");
    const F = groupes.map((g) => ({ g, f: A.fournisseurs ? A.fournisseurs.parNom(g.nom) : null, L: g.lignes.map((l) => Object.assign({}, l)), fait: "" }));
    const bloc = (x, i) => { const { g, f, L } = x;
      if (x.fait) return '<section class="cf">' + "<h4>" + esc(g.nom) + "</h4>" + badge(x.fait, "green") + "</section>";
      const total = L.reduce((t, l) => t + (l.prix || 0) * l.qte, 0), inc = L.filter((l) => l.prix == null).reduce((t, l) => t + l.qte, 0), fr = A.fournisseurs ? A.fournisseurs.franco(g.nom, total, inc) : null;
      return '<section class="cf" data-i="' + i + '"><header><h4>' + esc(g.nom) + "</h4>" + (fr ? badge(fr.texte, fr.couleur) : "") + '</header><table class="dense"><thead><tr><th>Article</th><th class="num right">Quantité</th><th class="num right">Coût estimé</th></tr></thead><tbody>' +
        L.map((l, k) => "<tr><td>" + esc(l.nom) + (l.ref || l.pour ? '<br><span class="mut tiny">' + esc([l.ref ? "réf. " + l.ref : "", l.pour || ""].filter(Boolean).join(" · ")) + "</span>" : "") + '</td><td class="num right">' + ((l.items || []).length || x.id ? "<b>" + l.qte + "</b>" : '<input type="number" min="0" max="1000" step="1" data-k="' + k + '" value="' + l.qte + '" aria-label="Quantité de ' + esc(l.nom) + '">') + '</td><td class="num right">' + esc(l.prix == null ? "prix inconnu" : e(l.prix * l.qte)) + "</td></tr>").join("") +
        '</tbody></table><p class="tiny mut">Total estimé <b>' + esc(e(total)) + "</b>, hors port" + (inc ? ", " + inc + " pièce(s) sans prix" : "") + "</p>" +
        (!f ? '<p class="tiny">' + badge("pas de fiche", "orange") + " Crée d'abord ce fournisseur dans <a href=\"#bqfourn\">Fournisseurs</a>.</p>"
          : parMail(f) ? '<div class="row"><button class="btn pri" data-go="mail">Envoyer le bon à ' + esc(f.mail_commande) + '</button><button class="btn" data-go="garder">Garder pour plus tard</button></div>'
            : '<div class="row"><button class="btn" data-go="copier">Copier la liste</button>' + (f.site ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(f.site) + '">Ouvrir son site</a>' : "") + '</div><div class="row cf-fin"><label>Montant payé, port compris (€) <input data-paye inputmode="decimal" maxlength="10" placeholder="facultatif"></label><button class="btn pri" data-go="site">C\'est commandé</button><button class="btn" data-go="garder">Garder pour plus tard</button></div>') + "</section>"; };
    A.dialogue("Commander", '<div id="cfB"></div>' + (sans && sans.length ? '<p class="tiny">' + badge("sans fournisseur", "orange") + " " + esc(sans.join(", ")) + ". Choisis-le sur la fiche produit.</p>" : ""), (z) => {
      const B = z.querySelector("#cfB"), dessiner = () => { B.innerHTML = F.map(bloc).join(""); };
      dessiner();
      B.onchange = (ev) => { const k = ev.target.dataset.k; if (k == null) return; const x = F[Number(ev.target.closest(".cf").dataset.i)], n = Number(ev.target.value); if (Number.isInteger(n) && n >= 0 && n <= 1000) x.L[k].qte = n; dessiner(); };
      B.onclick = async (ev) => { const go = ev.target.dataset.go; if (!go) return; const x = F[Number(ev.target.closest(".cf").dataset.i)], L = x.L.filter((l) => l.qte > 0);
        if (!L.length) return toast("Aucune quantité à commander", "err");
        if (go === "copier") return copier(L.map((l) => ({ qte: l.qte, ref: l.ref, article: l.nom, coloris: "", taille: "" })));
        const paye = go === "site" ? centimes(ev.target.closest(".cf").querySelector("[data-paye]").value) : null; if (Number.isNaN(paye)) return toast("Montant mal écrit : ex. 42,90", "err");
        B.querySelectorAll("[data-go]").forEach((b) => (b.disabled = true));
        try {
          if (!x.id) {   // un nouvel essai après une panne ne crée pas un second bon
            const pris = new Map(); (await charger(true)).filter((b) => ["prepare", "a_commander", "commande", "recu_partiel"].includes(b.statut)).forEach((b) => (b.erp_bon_lignes || []).forEach((l) => (l.items || []).forEach((it) => pris.set(it.session + "|" + it.i, b.numero))));
            const deja = L.flatMap((l) => l.items || []).map((it) => pris.get(it.session + "|" + it.i)).find(Boolean); if (deja) throw new Error("Ces pièces sont déjà sur le bon " + deja + " : actualise la page");
            const r = await A.admin("erp.bon.preparer", { fournisseur: x.g.nom, lignes: L.map((l) => ({ article: l.article, couleur: l.couleur, taille: l.taille, qte: l.qte, prix: l.prix, session: ((l.items || [])[0] || {}).session, items: l.items || [] })) });
            x.id = r.id; x.numero = r.numero; }
          if (go === "mail") x.fait = x.numero + " envoyé à " + (await envoyer(x.id));
          else if (go === "site") { await A.admin("erp.bon.maj", { id: x.id, statut: "commande", total: paye }); x.fait = x.numero + " commandé"; }
          else x.fait = x.numero + " gardé, à commander";
        } catch (y) { toast(y.message + (x.id ? " Le bon " + x.numero + " est gardé." : ""), "err"); }
        await charger(true).catch(() => null); if (bq.oublier) bq.oublier();
        dessiner(); if (F.every((y) => y.fait)) { A.fermerDlg(); toast(F.map((y) => y.fait).join(" · ") + " ✓", "ok"); }
        apres(); };
    });
  }
  A.achats = { charger, trois, peutEnvoyer, commander, envoyer, listeTxt };
});
