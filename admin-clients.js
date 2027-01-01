/* Rangement (b245, D38) : Ventes > Clients (les acheteurs de la boutique, regroupés par adresse mail, à partir des commandes)
   et Paramètres > Matériel (essai de la douchette, planche d'étiquettes de réglage). Lecture seule, rien n'est écrit. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, bq } = A;
  const ANNULEES = ["remboursee"];
  /** Un client par adresse mail (casse ignorée) : commandes payées, montant net (remboursements déduits), première et dernière commande,
   *  panier moyen, délai moyen entre deux achats (jours), retours (demandes au service client et rétractations), avis demandé, abonné.
   *  sav : demandes du service client ; abonnes : identifiants des comptes abonnés à Referee Tracker (lot 2, 26/12). */
  const RETOURS = ["retour", "echange", "defaut", "colis"];
  const clients = (cmds, sav, abonnes) => { const M = new Map();
    (cmds || []).filter((c) => !/^cs_ech_/.test(c.session || "")).forEach((c) => { const k = String(c.email || "").trim().toLowerCase(); if (!k) return;
      const x = M.get(k) || { email: c.email, nom: c.nom || "", n: 0, net: 0, derniere: null, premiere: null, encours: 0, dates: [], retours: 0, avis: false, abonne: false }; M.set(k, x);
      if (!ANNULEES.includes(c.statut)) { x.n++; x.dates.push(String(c.cree_le)); }
      x.net += Math.max(0, (c.total || 0) - (c.rembourse || 0));
      if (!x.derniere || c.cree_le > x.derniere) { x.derniere = c.cree_le; x.nom = c.nom || x.nom; }
      if (!x.premiere || c.cree_le < x.premiere) x.premiere = c.cree_le;
      if ((c.retractations || []).length) x.retours++;
      if ((c.mails || {}).avis) x.avis = true;
      if (c.user_id && abonnes && abonnes.has(c.user_id)) x.abonne = true;
      if (bq.ENCOURS && bq.ENCOURS.includes(c.statut)) x.encours++; });
    (sav || []).forEach((s) => { const x = M.get(String(s.email || "").trim().toLowerCase()); if (x && RETOURS.includes(s.motif)) x.retours++; });
    M.forEach((x) => { const d = x.dates.sort().map((t) => Date.parse(t)).filter((t) => !isNaN(t));
      x.moyen = x.n ? Math.round(x.net / x.n) : 0;
      x.entre = d.length > 1 ? Math.round((d[d.length - 1] - d[0]) / (d.length - 1) / 864e5) : null;   // null : « pas encore mesuré » (une seule commande)
      delete x.dates; });
    return [...M.values()].sort((a, b) => b.net - a.net); };
  A.clientsBoutique = clients;

  A.SECTIONS.clients = "Clients de la boutique";
  A.rendus.clients = async function (force) {
    const el = $("sec-clients"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let d, abos = null; try { [d, abos] = await Promise.all([bq.charger(force), A.lireAbos ? A.lireAbos().catch(() => null) : null]); } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; el.innerHTML = '<div class="card"><p class="mut">' + esc(x.message) + "</p></div>"; return; }
    if (A.courant() !== "clients") return;
    const ab = abos && Array.isArray(abos.liste) ? new Set(abos.liste.filter((a) => a.etat && !/annul|expir|fini/.test(String(a.etat))).map((a) => a.user_id)) : null;
    const L = clients(d.commandes, d.sav, ab), fideles = L.filter((x) => x.n >= 2).length, ca = L.reduce((t, x) => t + x.net, 0), nCmd = L.reduce((t, x) => t + x.n, 0);
    let q = "", tri = "net";
    el.innerHTML = '<div class="cl-kpi"><div><b>' + L.length + "</b><span>clients</span></div><div><b>" + fideles + "</b><span>revenus au moins 2 fois</span></div><div><b>" + esc(bq.eurC(nCmd ? Math.round(ca / nCmd) : 0)) + "</b><span>panier moyen</span></div><div><b>" + esc(bq.eurC(ca)) + "</b><span>encaissé net</span></div></div>" +
      '<div class="toolbar"><input id="clQ" type="search" placeholder="Chercher un nom ou un mail" aria-label="Chercher un client" style="min-width:220px"><select id="clT" aria-label="Trier"><option value="net">Les plus gros acheteurs</option><option value="derniere">Les plus récents</option><option value="n">Le plus de commandes</option></select><span class="sp"></span><button class="btn sm" id="clCsv">Exporter CSV</button></div>' +
      '<div class="tbl"><table><thead><tr><th>Client</th><th class="num right">Commandes</th><th class="num right">Encaissé net</th><th class="num right">Panier moyen</th><th>Dernier achat</th><th class="num right">Entre deux achats</th><th class="num right">Retours</th><th></th></tr></thead><tbody id="clB"></tbody></table></div>' +
      '<p class="mut tiny">Données personnelles des acheteurs : pour le service client et la comptabilité seulement ; l’export reste sur ton ordinateur.</p>';
    const dessiner = () => { const s = q.toLowerCase(), V = L.filter((x) => !s || (x.nom + " " + x.email).toLowerCase().includes(s)).sort((a, b) => tri === "derniere" ? String(b.derniere).localeCompare(String(a.derniere)) : b[tri] - a[tri]);
      el.querySelector("#clB").innerHTML = V.length ? V.map((x) => '<tr class="clic" data-email="' + esc(x.email) + '"><td><b>' + esc(x.nom || "—") + "</b>" + (x.n >= 2 ? " " + badge("fidèle", "green") : "") + (x.abonne ? " " + badge("abonné", "blue") : "") + (x.avis ? " " + badge("avis demandé", "gray") : "") + '<br><span class="mut tiny">' + esc(x.email) + '</span></td><td class="num right">' + x.n + '</td><td class="num right">' + esc(bq.eurC(x.net)) + '</td><td class="num right">' + esc(bq.eurC(x.moyen)) + "</td><td>" + (x.derniere ? '<span title="Premier achat : ' + esc(x.premiere ? A.fmtD(x.premiere) : "inconnu") + '">' + esc(A.fmtD(x.derniere)) + "</span>" : "—") + '</td><td class="num right">' + (x.entre == null ? "—" : x.entre + " j") + '</td><td class="num right">' + (x.retours || "") + "</td><td>" + (x.encours ? badge(x.encours + " en cours", "gold") : "") + "</td></tr>").join("")
        : '<tr><td colspan="8" class="mut">' + (L.length ? "Aucun client ne correspond." : "Pas encore de client : ils apparaissent avec les commandes de la boutique.") + "</td></tr>"; };
    dessiner();
    // b256 — un clic sur la ligne ouvre la fiche du client (commandes, SAV, mails), comme le bouton « Fiche client » d'une commande
    el.querySelector("#clB").onclick = (ev) => { const tr = ev.target.closest("tr[data-email]"); if (tr && !ev.target.closest("a,button") && A.compte) A.compte.ouvrir({ email: tr.dataset.email }).catch((e) => A.toast(e.message, true)); };
    el.querySelector("#clQ").oninput = (ev) => { q = ev.target.value.trim(); dessiner(); };
    el.querySelector("#clT").onchange = (ev) => { tri = ev.target.value; dessiner(); };
    el.querySelector("#clCsv").onclick = () => A.csv([["Nom", "Mail", "Commandes", "Encaissé net (€)", "Panier moyen (€)", "Première commande", "Dernière commande", "Jours entre deux achats", "Retours", "Abonné"]].concat(L.map((x) => [x.nom, x.email, x.n, (x.net / 100).toFixed(2).replace(".", ","), (x.moyen / 100).toFixed(2).replace(".", ","), x.premiere ? A.fmtD(x.premiere) : "", x.derniere ? A.fmtD(x.derniere) : "", x.entre == null ? "" : x.entre, x.retours, x.abonne ? "oui" : "non"])), "clients-boutique-" + A.jourIso() + ".csv");
  };

  // ---------- Paramètres > Matériel ----------
  A.SECTIONS.materiel = "Matériel : douchette et étiquettes";
  let lus = [];
  A.testScan = (code) => { lus.unshift({ code, le: new Date() }); lus = lus.slice(0, 8); const z = document.getElementById("maLus"); if (z) dessinerLus(z); };
  const SENS = (c) => /^TT-[A-Z0-9]{6}-\d{1,2}$/.test(c) ? "pièce d'une commande" : /^TT-[A-Z0-9]{6}$/.test(c) ? "commande (bon de livraison)" : ({ ART: "article (variante)", ACH: "bon fournisseur", REC: "réception", OF: "ordre de fabrication", COL: "colis", EMP: "emplacement" })[c.split("-")[0]] || "code inconnu";
  const dessinerLus = (z) => { z.innerHTML = lus.length ? lus.map((x) => "<li>" + badge("lu", "green") + ' <span class="code">' + esc(x.code) + "</span> · " + esc(SENS(x.code)) + ' <span class="mut tiny">' + esc(x.le.toLocaleTimeString("fr-FR")) + "</span></li>").join("") : '<li class="mut">Rien de lu pour l\'instant.</li>'; };
  A.rendus.materiel = async function () {
    const el = $("sec-materiel");
    // b250 — court : essai de la douchette, planche de réglage, où imprimer quoi.
    el.innerHTML = '<div class="grid-2"><div class="card"><div class="card-head"><h3>Essayer la douchette</h3></div><p class="tiny">Branche-la (USB ou Bluetooth) et scanne une étiquette : le code s\'affiche ici. Rien ne s\'affiche ? Règle-la pour ajouter « Entrée » après chaque code (notice : Suffix CR).</p><ul class="ma-lus" id="maLus"></ul></div>' +
      '<div class="card"><div class="card-head"><h3>Planche d\'étiquettes A4</h3></div><p class="tiny">Imprime une planche de réglage sur papier blanc, pose-la sur une planche d\'étiquettes : les codes doivent tomber au centre des cases. Impression à 100 %, sans marge.</p><div class="row"><button class="btn" data-g="3x8">Réglage 3 × 8</button><button class="btn" data-g="2x7">Réglage 2 × 7</button></div>' +
      '<p class="tiny" style="margin-top:12px"><b>Où imprimer :</b> articles → <a href="#articles">Inventaire</a> · pièces → <a href="#atelier">Atelier</a> · ordres → <a href="#of">Flocage</a> · colis → <a href="#colis">Expédition</a>.</p></div></div>';
    dessinerLus(el.querySelector("#maLus"));
    el.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => { const G = A.etiquettesA4.GABARITS[b.dataset.g], n = G.c * G.r;
      A.etiquettesA4(Array.from({ length: n }, (_, i) => ({ code: "ART-" + String(i + 1).padStart(5, "0"), l1: "Case " + (i + 1) + " / " + n, l2: "réglage" })), b.dataset.g, 1); }));
  };
});
