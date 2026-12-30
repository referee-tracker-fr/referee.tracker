/* Commandes (27/12/2026, retour de Clément : « revoir toute la partie commandes, loin d'être pratique et compréhensible ») — UNE page, #boutique.
   En haut, les six étapes d'une commande avec leur nombre : on touche une étape, la liste se filtre. À côté, « À faire maintenant » : les gestes
   regroupés (un seul bon par fournisseur pour toutes les commandes, avec le franco), puis la liste, un seul bouton par ligne.
   - À commander : sifflets, cordons et packs sont pris dans le stock s'il y en a ; le reste s'achète dans la fenêtre « Commander » (A.achats.commander).
   - En attente : « C'est commandé » puis « Tout est reçu » (erp.bon.maj : stock, coût moyen et pièces des clients passées à « reçue »).
   - À floquer : fiche pièce par pièce et case « contrôlé ». - À expédier, en route : la fenêtre d'expédition déjà en place (gestes.avancer).
   L'ancienne page « Parcours des commandes » (#parcours) ouvre celle-ci. Règle des étapes : etape(), testée par tests/parcours.test.js. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, bq } = A;
  const OUVERTS = ["prepare", "a_commander", "commande", "recu_partiel"];

  /** Bon ouvert qui couvre chaque pièce : « session|i » → { id, numero, statut }. */
  const bonsParPiece = (bons) => { const m = new Map();
    (bons || []).filter((b) => OUVERTS.includes(b.statut)).forEach((b) => (b.erp_bon_lignes || []).forEach((l) => (Array.isArray(l.items) ? l.items : [])
      .forEach((it) => m.set(it.session + "|" + it.i, { id: b.id, numero: b.numero, statut: b.statut })))); return m; };

  /** Étape d'une commande, d'après ses pièces actives (règle unique, testée par tests/parcours.test.js). */
  function etape(c, L, couvre) {
    const act = L.map((x, i) => ({ x, i })).filter((p) => !p.x.x);
    if (!act.length) return null;
    if (act.every((p) => p.x.m)) return { k: "expedier" };
    if (act.every((p) => p.x.r)) return { k: "floquer", pieces: act.filter((p) => !p.x.m).map((p) => p.i) };
    const libres = act.filter((p) => !p.x.r && p.x.a == null && p.x.b == null && !couvre(c.session, p.i));   // b : bon passé à « commandé » (SITE ADMIN, 26/12)
    if (libres.length) return { k: "commander", pieces: libres.map((p) => p.i) };
    const bons = [...new Set(act.filter((p) => !p.x.r).map((p) => couvre(c.session, p.i)).filter(Boolean).map((b) => b.id))];
    return { k: "attente", bons };
  }
  A.parcoursEtape = etape;   // pour les essais

  /** Étape affichée d'une commande, y compris après l'envoi. « regler » : rétractation à rembourser, contestation, remboursement. */
  const etapeDe = (c, L, couvre) => (bq.ENCOURS.includes(c.statut) ? etape(c, L, couvre) : c.statut === "expediee" ? { k: "route" } : ["livree", "remise"].includes(c.statut) ? { k: "livree" } : { k: "clos" });
  const aRegler = (c) => bq.retractationATraiter(c) || !!(c.contestation && c.contestation.etat === "ouverte");
  /** Pièces à commander regroupées par fournisseur, toutes commandes confondues. → { fournisseurs: [{ nom, qte, total, inconnus, sessions, pieces }], stock, sans }
   *  enStock : Map « article|couleur|taille » → pièces en stock ; absente (inventaire pas lu), les équipements sont supposés en stock et le serveur vérifie. */
  function besoins(X, enStock) {
    const M = new Map(), stock = [], sans = [], reste = enStock && new Map(enStock);
    X.filter((x) => x.e.k === "commander" && !(bq.retractationATraiter && bq.retractationATraiter(x.c))).forEach((x) => x.e.pieces.forEach((i) => {
      const l = x.c.lignes[i], f = bq.fiche(l.id) || {}, p = { c: x.c, i, l, qte: Number(l.qte) || 1, cout: (f.atelier || {}).cout ?? null };
      if (f.cat === "equip" && f.fabrique === false) { const k = [l.id, l.couleur || "", l.taille || ""].join("|"), n = reste && reste.get(k);
        if (!reste || n >= p.qte) { if (reste) reste.set(k, n - p.qte); return stock.push(p); } }   // plus assez en stock : à racheter, comme le reste
      const nom = ((f.fournisseur || {}).nom || "").trim(); if (!nom) return sans.push(p);
      const g = M.get(nom) || { nom, qte: 0, total: 0, inconnus: 0, sessions: new Set(), pieces: [] }; M.set(nom, g);
      g.qte += p.qte; if (p.cout == null) g.inconnus += p.qte; else g.total += p.cout * p.qte; g.sessions.add(x.c.session); g.pieces.push(p);
    }));
    return { fournisseurs: [...M.values()], stock, sans };
  }
  A.parcoursBesoins = besoins;   // pour les essais

  const ETAPES = [["commander", "À commander", "gold"], ["attente", "Chez le fournisseur", "blue"], ["floquer", "À floquer", "orange"], ["expedier", "À expédier", "green"], ["route", "En route", "blue"], ["livree", "Livrées", "green"]];
  const RANG = Object.fromEntries(ETAPES.map((e, i) => [e[0], i])), NOM = Object.fromEntries(ETAPES.map((e) => [e[0], e[1]]));
  let filtre = "encours";

  /** Dessine la page dans « box ». gestes : { detail(c), avancer(c), rembourser(c), relire() } (admin.js). */
  /** Pièces libres en stock : celles déjà reçues pour une commande et pas encore floquées sont comptées en stock, mais elles ont un client. */
  const libre = (V, C) => { const m = new Map(V.map((v) => [[v.article_id, v.couleur || "", v.taille || ""].join("|"), Number(v.qte) || 0]));
    C.filter((c) => bq.ENCOURS.includes(c.statut)).forEach((c) => bq.lignesAt(c).forEach((x, i) => { const l = (c.lignes || [])[i]; if (!l || !x.r || x.s || x.m || x.x) return; const k = [l.id, l.couleur || "", l.taille || ""].join("|"); if (m.has(k)) m.set(k, m.get(k) - (Number(l.qte) || 1)); })); return m; };
  A.parcoursLibre = libre;   // pour les essais
  const lireStock = (C) => (A.stock ? A.stock.charger(true).then((V) => libre(V, C), (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; }) : null);
  A.commandes = { async monter(box, d, gestes) {
    const [B, , ST] = await Promise.all([A.admin("erp.bons.liste").then((r) => r.data || []).catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return []; }), bq.catalogue().catch(() => null), lireStock(d.commandes || [])]);
    if (!box.isConnected) return;
    const P = bonsParPiece(B), couvre = (s, i) => P.get(s + "|" + i) || null, bonDe = (id) => B.find((b) => b.id === id);
    const X = (d.commandes || []).map((c) => { const L = bq.lignesAt(c); return { c, L, e: etapeDe(c, L, couvre) || { k: "clos" } }; });
    const n = (k) => X.filter((x) => x.e.k === k).length, encours = X.filter((x) => RANG[x.e.k] <= 3), regler = X.filter((x) => aRegler(x.c));
    const VUES = [["encours", "En cours", encours.length], ["regler", "À rembourser, litiges", regler.length], ["tout", "Toutes", X.length]];
    const garde = (x) => (filtre === "encours" ? RANG[x.e.k] <= 3 : filtre === "regler" ? aRegler(x.c) : filtre === "tout" ? true : x.e.k === filtre);
    const parDate = (a, b) => (RANG[a.e.k] <= 3 && RANG[b.e.k] <= 3 ? String(a.c.expedition || "9").localeCompare(String(b.c.expedition || "9")) : String(b.c.cree_le).localeCompare(String(a.c.cree_le)));
    const V = X.filter(garde).sort(parDate);

    // ---- À faire maintenant : les gestes regroupés, dans l'ordre du travail
    const N = besoins(X, ST), G = [], pl = (k, s) => k + " " + s + (k > 1 ? "s" : ""), nCmd = (k) => pl(k, "commande");
    const geste = (cl, titre, sous, bouton) => '<li class="cmd-g"><i class="cmd-p ' + cl + '"></i><div><b>' + esc(titre) + "</b><span>" + sous + "</span></div>" + bouton + "</li>";
    if (regler.length) G.push(geste("rouge", "Rembourser ou répondre à " + nCmd(regler.length), "rétractation : 14 jours pour rembourser", '<button class="btn sm pri" data-f="regler">Voir</button>'));
    if (N.stock.length) G.push(geste("gold", "Prendre " + pl(N.stock.reduce((t, p) => t + p.qte, 0), "pièce") + " dans ton stock", esc(N.stock.map((p) => bq.ligneTxt(p.l)).slice(0, 2).join(", ")) + (N.stock.length > 2 ? "…" : ""), '<button class="btn sm pri" data-stock>C\'est pris</button>'));
    N.fournisseurs.forEach((f, i) => { const fr = A.fournisseurs ? A.fournisseurs.franco(f.nom, f.total, f.inconnus) : null;
      G.push(geste("gold", "Commander " + pl(f.qte, "pièce") + " chez " + f.nom, nCmd(f.sessions.size) + (f.total ? " · environ " + esc(bq.eurC(f.total)) : "") + (fr ? "<br>" + badge(fr.texte, fr.couleur) : ""), '<button class="btn sm pri" data-bon="' + i + '">Commander</button>')); });
    if (N.sans.length) G.push(geste("rouge", pl(N.sans.length, "pièce") + " sans fournisseur", "choisis-le sur la fiche du produit", '<a class="btn sm" href="#catalogue/' + esc(N.sans[0].l.id) + '">Ouvrir la fiche</a>'));
    const bonsVus = [...new Set(X.filter((x) => x.e.k === "attente").flatMap((x) => x.e.bons))].map(bonDe).filter(Boolean);
    bonsVus.forEach((b) => { const parti = b.statut === "commande" || b.statut === "recu_partiel", nf = (b.fournisseurs || {}).nom || "le fournisseur", k = X.filter((x) => x.e.k === "attente" && x.e.bons.includes(b.id)).length;
      G.push(geste("blue", parti ? "Attendre la livraison de " + nf : "Passer la commande chez " + nf, '<a href="#bons/' + b.id + '">' + esc(b.numero) + "</a> · " + nCmd(k) + (b.date_limite ? " · avant le " + esc(A.fmtD(b.date_limite)) : ""),
        parti ? '<button class="btn sm pri" data-recu="' + b.id + '">Tout est reçu</button>' : A.achats.peutEnvoyer(b) ? '<button class="btn sm pri" data-envoyer="' + b.id + '">Envoyer le bon</button>' : '<a class="btn sm pri" href="#bons/' + b.id + '">Ouvrir le bon</a>')); });
    if (n("floquer")) G.push(geste("orange", "Floquer " + pl(X.filter((x) => x.e.k === "floquer").reduce((t, x) => t + x.e.pieces.length, 0), "pièce"), nCmd(n("floquer")) + ' · <a href="#of">fiches de flocage</a>', '<button class="btn sm pri" data-f="floquer">Voir</button>'));
    if (n("expedier")) G.push(geste("green", "Expédier " + pl(n("expedier"), "colis").replace("coliss", "colis"), '<a href="#station/colis">vérifier à la douchette</a>', '<button class="btn sm pri" data-f="expedier">Voir</button>'));

    // ---- un seul bouton par ligne
    const bouton = (x) => { const s = esc(x.c.session), k = x.e.k;
      if (aRegler(x.c)) return bq.retractationATraiter(x.c) ? '<button class="btn sm pri" data-act="rembourser">Rembourser…</button>' : '<button class="btn sm pri" data-act="fiche">Voir le litige</button>';
      if (k === "commander") return '<button class="btn sm pri" data-act="commander">Commander</button>';
      if (k === "attente") { const b0 = x.e.bons.map(bonDe).filter(Boolean)[0]; return b0 ? '<a class="btn sm" href="#bons/' + b0.id + '">Voir le bon</a>' : '<a class="btn sm" href="#atelier">Pointer la réception</a>'; }
      if (k === "floquer") return '<button class="btn sm pri" data-act="floquer">Floquer</button>';
      if (k === "expedier") return '<button class="btn sm pri" data-act="avancer">Expédier…</button>';
      return k === "route" ? '<button class="btn sm" data-act="avancer">Elle est livrée</button>' : ""; };
    const barre = (x) => { const r = RANG[x.e.k]; if (r == null) return bq.badge(x.c.statut);
      return '<span class="cmd-av" role="img" aria-label="Étape ' + (r + 1) + " sur 6 : " + esc(NOM[x.e.k]) + '">' + ETAPES.map((_, i) => '<i class="' + (i < r ? "fait" : i === r ? "ici" : "") + '"></i>').join("") + "</span><b class=\"cmd-et\">" + esc(NOM[x.e.k]) + "</b>"; };
    const articles = (x) => { const L = (x.c.lignes || []).map((l, i) => (x.L[i] && x.L[i].x ? "" : bq.ligneTxt(l))).filter(Boolean); return L.slice(0, 2).map(esc).join("<br>") + (L.length > 2 ? '<br><span class="mut tiny">et ' + (L.length - 2) + " autre(s)</span>" : ""); };
    const cfg = d.config || {}, vendues = X.filter((x) => !["remboursee", "contestee"].includes(x.c.statut)), encaisse = vendues.reduce((t, x) => t + (x.c.total || 0) - (x.c.rembourse || 0), 0);
    const tard = encours.filter((x) => x.c.expedition && Date.parse(x.c.expedition) - Date.now() < 5 * 864e5).length;
    box.innerHTML = '<div class="cmd-haut">' + (cfg.actif === true ? badge("Boutique ouverte", "green") : badge("Boutique fermée", "gray")) + '<span class="mut">' + nCmd(encours.length) + " en cours" + (tard ? ", dont <b class=\"cmd-tard\">" + tard + " à envoyer sous 5 jours</b>" : "") + " · " + esc(bq.eurC(encaisse)) + ' encaissés</span><span class="sp"></span><a class="btn sm" href="#bqreglages">Réglages</a></div>' +
      '<div class="cmd-flux" role="group" aria-label="Étapes des commandes">' + ETAPES.map(([k, t], i) => '<button type="button" class="cmd-e e' + (i + 1) + (filtre === k ? " on" : "") + '" data-f="' + k + '" aria-pressed="' + (filtre === k) + '"><b>' + n(k) + "</b><span>" + esc(t) + "</span></button>").join("") + "</div>" +
      '<div class="cmd-corps"><div class="card cmd-f"><div class="card-head"><h3>À faire maintenant</h3></div>' + (G.length ? '<ul class="cmd-gs">' + G.join("") + "</ul>" : '<p class="mut">Rien à faire. Une commande payée arrive ici toute seule.</p>') + "</div>" +
      '<div class="card cmd-l"><div class="card-head"><h3>' + esc(NOM[filtre] || (VUES.find((v) => v[0] === filtre) || VUES[0])[1]) + '</h3><div class="filtres">' + VUES.map(([k, t, q]) => '<button type="button" class="' + (filtre === k ? "on" : "") + '" data-f="' + k + '">' + esc(t) + " (" + q + ")</button>").join("") + '</div></div>' +
      '<div class="actions-groupe" id="bqGroupe" hidden><b id="bqNbSel">0</b> cochée(s) :<button type="button" class="btn sm" data-lot="bons">Imprimer les bons de livraison</button><button type="button" class="btn sm" data-lot="csv">Exporter (CSV)</button><button type="button" class="btn sm" data-lot="rien">Tout décocher</button></div><div id="bqT"></div></div></div>';
    A.tableau(box.querySelector("#bqT"), [
      { t: "", cl: "sel", r: (x) => '<input type="checkbox" class="bq-sel" data-s="' + esc(x.c.session) + '" aria-label="Choisir ' + esc(bq.refCmd(x.c.session)) + '">' },
      { t: "Commande", k: (x) => x.c.cree_le, r: (x) => "<b>" + esc(bq.refCmd(x.c.session)) + '</b><br><span class="mut tiny">' + esc(A.fmtD(x.c.cree_le)) + "</span>" },
      { t: "Client", k: (x) => x.c.nom, r: (x) => "<strong>" + esc(x.c.nom || x.c.email || "—") + '</strong><br><span class="mut tiny nw">' + (x.c.livraison === "relais" ? "point relais" : "à domicile") + "</span>" },
      { t: "Articles", cl: "txt", r: articles },
      { t: "Étape", k: (x) => RANG[x.e.k] ?? 9, r: (x) => barre(x) + (aRegler(x.c) ? "<br>" + badge(bq.retractationATraiter(x.c) ? "rétractation à rembourser" : "litige ouvert", "red") : "") + (Number(x.c.rembourse) > 0 && x.c.statut !== "remboursee" ? "<br>" + badge("remboursé " + bq.eurC(x.c.rembourse), "orange") : "") },
      { t: "Envoi promis", k: (x) => x.c.expedition || "", r: (x) => (RANG[x.e.k] <= 3 ? '<span class="nw">' + esc(x.c.expedition ? A.fmtD(x.c.expedition) : "—") + "</span> " + bq.delai(x.c) : x.c.suivi ? '<span class="mut tiny">suivi ' + esc(x.c.suivi) + "</span>" : '<span class="mut">—</span>') },
      { t: "Total", k: (x) => x.c.total, cl: "num right", r: (x) => esc(bq.eurC(x.c.total)) },
      { t: "", cl: "actions", r: (x) => bouton(x) + ' <button class="btn sm" data-act="fiche">Ouvrir</button>' },
    ], V, { recherche: A.recherche, vide: filtre === "encours" ? "Aucune commande en cours" : "Rien à cette étape", clic: (x) => gestes.detail(x.c, x.e.k), action: (act, x) => (act === "fiche" ? gestes.detail(x.c, x.e.k) : act === "commander" ? commander([x], ST, gestes.relire).catch((y) => A.toast(y.message, "err")) : act === "floquer" ? floquer(x, gestes.relire) : act === "rembourser" ? gestes.rembourser(x.c) : gestes.avancer(x.c)) });

    box.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { filtre = b.dataset.f === filtre && RANG[filtre] != null ? "encours" : b.dataset.f; A.commandes.monter(box, d, gestes).catch(A.erreur); }));
    const lancer = (b, f) => { b.disabled = true; b.textContent = "…"; f().catch((y) => A.toast(y.message, "err")).finally(gestes.relire); };
    box.querySelectorAll("[data-bon]").forEach((b) => (b.onclick = () => { A.achats.commander([groupe(N.fournisseurs[Number(b.dataset.bon)])], gestes.relire); }));
    box.querySelectorAll("[data-stock]").forEach((b) => (b.onclick = () => lancer(b, () => prendre(N.stock))));
    box.querySelectorAll("[data-envoyer]").forEach((b) => (b.onclick = async () => { const x = bonDe(Number(b.dataset.envoyer));
      if (await A.confirmer("Envoyer " + esc(x.numero), "Un mail part tout de suite à <b>" + esc(x.fournisseurs.mail_commande) + "</b> et le bon passe « commandé ».", "Envoyer le mail")) lancer(b, async () => { toast("Bon envoyé à " + (await A.achats.envoyer(x.id)) + " ✓", "ok"); }); }));
    box.querySelectorAll("[data-recu]").forEach((b) => (b.onclick = () => lancer(b, async () => { const r = await A.admin("erp.bon.maj", { id: Number(b.dataset.recu), statut: "recu" }); toast("Réception enregistrée ✓" + (r.pieces_clients ? " · " + r.pieces_clients + " pièce(s) à floquer" : ""), "ok"); })));
    const majGroupe = () => { const k = box.querySelectorAll(".bq-sel:checked").length; box.querySelector("#bqGroupe").hidden = !k; box.querySelector("#bqNbSel").textContent = k; };
    box.querySelector("#bqT").addEventListener("change", (ev) => { if (ev.target.classList.contains("bq-sel")) majGroupe(); });
    new MutationObserver(majGroupe).observe(box.querySelector("#bqT"), { childList: true });   // tri ou recherche redessinent le tableau : les cases repartent à zéro
    box.querySelectorAll("[data-lot]").forEach((b) => (b.onclick = () => { const S = [...box.querySelectorAll(".bq-sel:checked")], L = S.map((cb) => X.find((x) => x.c.session === cb.dataset.s)).filter(Boolean).map((x) => x.c);
      if (b.dataset.lot === "rien") { S.forEach((cb) => (cb.checked = false)); return majGroupe(); } if (!L.length) return;
      if (b.dataset.lot === "bons") bq.imprimer("Bons de livraison", L.map(bq.bonLivraison).join('<div style="page-break-after:always"></div>'));
      else A.csv([["reference", "date", "client", "email", "articles", "livraison", "total_eur", "statut", "suivi"]].concat(L.map((c) => [bq.refCmd(c.session), c.cree_le, c.nom || "", c.email || "", (c.lignes || []).map(bq.ligneTxt).join(" | "), c.livraison, (Number(c.total) || 0) / 100, c.statut, c.suivi || ""])), "commandes"); }));
  },
  /** Geste suivant depuis la fiche d'une commande (même règle que la liste). */
  async suite(c, relire) { const B = await A.admin("erp.bons.liste").then((r) => r.data || []).catch(() => []), P = bonsParPiece(B), L = bq.lignesAt(c), e = etape(c, L, (s, i) => P.get(s + "|" + i) || null); if (!e) return;
    if (e.k === "commander") { try { await commander([{ c, L, e }], await lireStock((await bq.charger(false)).commandes || []), relire); } catch (y) { toast(y.message, "err"); } } else if (e.k === "floquer") floquer({ c, L, e }, relire); else if (e.k === "attente") location.hash = e.bons.length ? "#bons/" + e.bons[0] : "#atelier"; } };

  /** Sifflets, cordons, packs : pris dans le stock (le serveur refuse si le stock manque). */
  async function prendre(L) { for (const p of L) await A.admin("boutique.ligne", { session: p.c.session, i: p.i, op: "stock", v: true }); toast("Stock mis à jour : " + L.reduce((t, p) => t + p.qte, 0) + " en moins ✓", "ok"); }
  /** Un fournisseur et ses pièces, toutes commandes confondues, pour la fenêtre « Commander » (le port n'est payé qu'une fois). */
  const groupe = (f) => ({ nom: f.nom, lignes: f.pieces.map((p) => { const l = p.l, fi = bq.fiche(l.id) || {}, k = (fi.couleurs || []).find((c) => c.k === l.couleur) || {}, col = k.fournisseur || k.fr || l.couleur || "";
    return { article: l.id, couleur: l.couleur || "", taille: l.taille || "", qte: p.qte, prix: p.cout, nom: (l.nom || l.id) + " — " + [col, l.coupe === "F" ? "femme" : "", l.taille].filter(Boolean).join(" · "), ref: (l.coupe === "F" && (fi.femme || {}).ref) || (fi.fournisseur || {}).ref || "", coloris: col, pour: bq.refCmd(p.c.session), items: [{ session: p.c.session, i: p.i }] }; }) });
  async function commander(X, enStock, relire) { const N = besoins(X, enStock); if (N.stock.length) { await prendre(N.stock); relire(); }
    if (N.fournisseurs.length || N.sans.length) A.achats.commander(N.fournisseurs.map(groupe), relire, N.sans.map((p) => bq.ligneTxt(p.l))); }

  /** « À floquer » : une ligne par pièce, avec ce qu'il faut pour la poser, et une case « contrôlé » obligatoire. */
  function floquer(x, apres) {
    const { c, e } = x;
    const ligne = (i) => { const l = c.lignes[i], f = bq.fiche(l.id) || {}, at = f.atelier || {};
      return '<div class="card"><b>' + esc(bq.codePiece(c, i)) + " · " + esc(bq.ligneTxt(l)) + "</b>" +
        '<p class="petit">Visuel et position : ' + esc(bq.marquage(l) || "voir la fiche produit") + "<br>Taille : " + esc(l.taille || "taille unique") + " · couleur : " + esc(l.couleur || "") + "<br>Presse : " + esc(at.presse || "à noter dans le Catalogue") + "</p>" +
        '<label class="chk"><input type="checkbox" data-i="' + i + '"> Contrôlé : centré, bien collé, bonne taille et bon coloris</label></div>'; };
    A.dialogue("Floquer " + bq.refCmd(c.session), e.pieces.map(ligne).join("") + '<div class="dlg-actions"><button class="btn" id="flNon">Plus tard</button><button class="btn pri" id="flOui" disabled>Pièces cochées floquées</button></div>', (z) => {
      const cases = [...z.querySelectorAll("[data-i]")], ok = z.querySelector("#flOui");
      cases.forEach((k) => k.onchange = () => { ok.disabled = !cases.some((y) => y.checked); });
      z.querySelector("#flNon").onclick = A.fermerDlg;
      ok.onclick = async () => { ok.disabled = true;
        try { for (const k of cases.filter((y) => y.checked)) await A.admin("boutique.ligne", { session: c.session, i: Number(k.dataset.i), op: "marque", v: true }); A.fermerDlg(); toast("Flocage noté ✓", "ok"); }
        catch (y) { toast(y.message, "err"); } bq.oublier(); apres(); };
    });
  }
});
