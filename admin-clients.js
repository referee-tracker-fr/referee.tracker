/* Rangement (b245, D38) : Ventes > Clients (les acheteurs de la boutique, regroupés par adresse mail, à partir des commandes)
   et Paramètres > Matériel (essai de la douchette, planche d'étiquettes de réglage). Lecture seule, rien n'est écrit. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, bq } = A;
  const ANNULEES = ["remboursee"];
  /** Un client par adresse mail (casse ignorée) : commandes payées, montant net (remboursements déduits), dernière commande, en cours. */
  const clients = (cmds) => { const M = new Map();
    (cmds || []).forEach((c) => { const k = String(c.email || "").trim().toLowerCase(); if (!k) return;
      const x = M.get(k) || { email: c.email, nom: c.nom || "", n: 0, net: 0, derniere: null, encours: 0 }; M.set(k, x);
      if (!ANNULEES.includes(c.statut)) x.n++;
      x.net += Math.max(0, (c.total || 0) - (c.rembourse || 0));
      if (!x.derniere || c.cree_le > x.derniere) { x.derniere = c.cree_le; x.nom = c.nom || x.nom; }
      if (bq.ENCOURS && bq.ENCOURS.includes(c.statut)) x.encours++; });
    return [...M.values()].sort((a, b) => b.net - a.net); };
  A.clientsBoutique = clients;

  A.SECTIONS.clients = "Clients de la boutique";
  A.rendus.clients = async function (force) {
    const el = $("sec-clients"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let d; try { d = await bq.charger(force); } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; el.innerHTML = '<div class="card"><p class="mut">' + esc(x.message) + "</p></div>"; return; }
    if (A.courant() !== "clients") return;
    const L = clients(d.commandes), fideles = L.filter((x) => x.n >= 2).length, ca = L.reduce((t, x) => t + x.net, 0), nCmd = L.reduce((t, x) => t + x.n, 0);
    let q = "", tri = "net";
    el.innerHTML = '<div class="cl-kpi"><div><b>' + L.length + "</b><span>clients</span></div><div><b>" + fideles + "</b><span>revenus au moins 2 fois</span></div><div><b>" + esc(bq.eurC(nCmd ? Math.round(ca / nCmd) : 0)) + "</b><span>panier moyen</span></div><div><b>" + esc(bq.eurC(ca)) + "</b><span>encaissé net</span></div></div>" +
      '<div class="toolbar"><input id="clQ" type="search" placeholder="Chercher un nom ou un mail" aria-label="Chercher un client" style="min-width:220px"><select id="clT" aria-label="Trier"><option value="net">Les plus gros acheteurs</option><option value="derniere">Les plus récents</option><option value="n">Le plus de commandes</option></select><span class="sp"></span><button class="btn sm" id="clCsv">Exporter CSV</button></div>' +
      '<div class="tbl"><table><thead><tr><th>Client</th><th class="num right">Commandes</th><th class="num right">Encaissé net</th><th>Dernière commande</th><th></th></tr></thead><tbody id="clB"></tbody></table></div>' +
      '<p class="mut tiny">Données personnelles des acheteurs : pour le service client et la comptabilité seulement ; l’export reste sur ton ordinateur.</p>';
    const dessiner = () => { const s = q.toLowerCase(), V = L.filter((x) => !s || (x.nom + " " + x.email).toLowerCase().includes(s)).sort((a, b) => tri === "derniere" ? String(b.derniere).localeCompare(String(a.derniere)) : b[tri] - a[tri]);
      el.querySelector("#clB").innerHTML = V.length ? V.map((x) => "<tr><td><b>" + esc(x.nom || "—") + '</b><br><span class="mut tiny">' + esc(x.email) + '</span></td><td class="num right">' + x.n + (x.n >= 2 ? " " + badge("fidèle", "green") : "") + '</td><td class="num right">' + esc(bq.eurC(x.net)) + "</td><td>" + esc(x.derniere ? A.fmtD(x.derniere) : "—") + "</td><td>" + (x.encours ? badge(x.encours + " en cours", "gold") : "") + "</td></tr>").join("")
        : '<tr><td colspan="5" class="mut">' + (L.length ? "Aucun client ne correspond." : "Pas encore de client : ils apparaissent avec les commandes de la boutique.") + "</td></tr>"; };
    dessiner();
    el.querySelector("#clQ").oninput = (ev) => { q = ev.target.value.trim(); dessiner(); };
    el.querySelector("#clT").onchange = (ev) => { tri = ev.target.value; dessiner(); };
    el.querySelector("#clCsv").onclick = () => A.csv([["Nom", "Mail", "Commandes", "Encaissé net (€)", "Dernière commande"]].concat(L.map((x) => [x.nom, x.email, x.n, (x.net / 100).toFixed(2).replace(".", ","), x.derniere ? A.fmtD(x.derniere) : ""])), "clients-boutique-" + A.jourIso() + ".csv");
  };

  // ---------- Paramètres > Matériel ----------
  A.SECTIONS.materiel = "Matériel : douchette et étiquettes";
  let lus = [];
  A.testScan = (code) => { lus.unshift({ code, le: new Date() }); lus = lus.slice(0, 8); const z = document.getElementById("maLus"); if (z) dessinerLus(z); };
  const SENS = (c) => /^TT-[A-Z0-9]{6}-\d{1,2}$/.test(c) ? "pièce d'une commande" : /^TT-[A-Z0-9]{6}$/.test(c) ? "commande (bon de livraison)" : ({ ART: "article (variante)", ACH: "bon fournisseur", REC: "réception", OF: "ordre de fabrication", COL: "colis", EMP: "emplacement" })[c.split("-")[0]] || "code inconnu";
  const dessinerLus = (z) => { z.innerHTML = lus.length ? lus.map((x) => "<li>" + badge("lu", "green") + ' <span class="code">' + esc(x.code) + "</span> · " + esc(SENS(x.code)) + ' <span class="mut tiny">' + esc(x.le.toLocaleTimeString("fr-FR")) + "</span></li>").join("") : '<li class="mut">Rien de lu pour l\'instant.</li>'; };
  A.rendus.materiel = async function () {
    const el = $("sec-materiel");
    el.innerHTML = '<div class="grid-2"><div class="card"><div class="card-head"><h3>Essayer la douchette</h3></div><ol class="tiny"><li>Branche la douchette (USB ou Bluetooth) : elle se comporte comme un clavier, aucun pilote.</li><li>Scanne une étiquette (commande TT-, article ART-, bon ACH-…) pendant que cette page est ouverte.</li><li>Le code doit s\'afficher ci-dessous, avec ce qu\'il désigne. Sinon : règle la douchette pour qu\'elle ajoute « Entrée » après chaque code (notice, code « Suffix CR »).</li></ol>' +
      '<ul class="ma-lus" id="maLus"></ul><p class="mut tiny">Sans douchette, tout marche au clavier : tape le code dans la recherche ou dans la station, puis Entrée.</p></div>' +
      '<div class="card"><div class="card-head"><h3>Étiquettes sur planche A4</h3></div><p class="tiny">Imprimante normale, planches autocollantes standard. Imprime d\'abord une planche de réglage sur papier blanc, pose-la sur une planche d\'étiquettes à contre-jour : les codes doivent tomber au centre des cases.</p>' +
      '<div class="row"><button class="btn" data-g="3x8">Planche de réglage 3 × 8 (70 × 37 mm)</button><button class="btn" data-g="2x7">Planche de réglage 2 × 7 (105 × 42,3 mm)</button></div><p class="mut tiny">Dans la fenêtre d\'impression : échelle 100 % (pas « ajuster à la page »), marges « aucune ». Format thermique : possible plus tard, pas nécessaire.</p></div></div>' +
      '<div class="card"><div class="card-head"><h3>Où imprimer chaque étiquette</h3></div><ul class="tiny"><li><b>Articles (ART-)</b> : Stock > Articles et variantes, cocher puis « Étiquettes A4 ».</li><li><b>Pièces des commandes (TT-…-n)</b> : Production > Atelier, comme avant.</li><li><b>Ordres de fabrication (OF-)</b> : Production > File de flocage.</li><li><b>Colis (COL-)</b> : Expédition > Colis.</li></ul></div>';
    dessinerLus(el.querySelector("#maLus"));
    el.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => { const G = A.etiquettesA4.GABARITS[b.dataset.g], n = G.c * G.r;
      A.etiquettesA4(Array.from({ length: n }, (_, i) => ({ code: "ART-" + String(i + 1).padStart(5, "0"), l1: "Case " + (i + 1) + " / " + n, l2: "réglage" })), b.dataset.g, 1); }));
  };
});
