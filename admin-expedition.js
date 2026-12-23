/* Expédition (b244, D38) : colis COL- (un par commande) — préparé à la douchette (chaque pièce scannée, mauvaise pièce refusée),
   étiquette transporteur (Boxtal ou à la main : même dialogue « Expédier » qu'avant, le client reçoit « en route »),
   puis remise au transporteur scannée. La procédure sans Boxtal (#bqexped) est dans ce module.
   Données : erp_colis (actions erp.colis.liste, erp.colis.creer, erp.colis.maj) et commandes de la boutique (bq). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, bq } = A;
  const ST = { a_preparer: ["à préparer", "gold"], prepare: ["prêt, à étiqueter", "orange"], etiquete: ["étiqueté, à remettre", "blue"], remis: ["remis au transporteur", "green"], livre: ["livré", "green"], retour: ["retour", "red"] };
  let K = null;
  const charger = async (force) => { if (force || !K) K = (await A.admin("erp.colis.liste")).data || []; return K; };
  const colisDe = (session) => (K || []).find((k) => k.session === session && k.statut !== "retour");
  /** Commandes dont toutes les pièces sont floquées (ou retirées), pas encore expédiées : prêtes à emballer. */
  const pretes = (cmds) => (cmds || []).filter((c) => bq.ENCOURS.includes(c.statut) && bq.lignesAt(c).some((x) => !x.x) && bq.lignesAt(c).every((x) => x.x || x.m));
  const pieces = (c) => (c.lignes || []).map((l, i) => ({ l, i, code: bq.refCmd(c.session) + "-" + (i + 1), x: bq.lignesAt(c)[i] })).filter((p) => !p.x.x);
  const absent = (x) => /Action inconnue|pas encore installé/.test(x.message);

  // ---------- Expédition > À préparer et colis ----------
  A.SECTIONS.colis = "Colis";
  A.rendus.colis = async function (force) {
    const el = $("sec-colis"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let d; try { [d] = await Promise.all([bq.charger(force), charger(force)]); }
    catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; el.innerHTML = '<div class="card"><p class="mut">' + esc(absent(x) ? "Les colis ne sont pas encore installés sur le serveur (erp-modele.sql et fonction « admin »)." : x.message) + "</p></div>"; return; }
    if (A.courant() !== "colis") return;
    const cmds = d.commandes || [], P = pretes(cmds), cmdDe = (s) => cmds.find((c) => c.session === s);
    const aPrep = P.filter((c) => { const k = colisDe(c.session); return !k || k.statut === "a_preparer"; });
    const aEtiq = K.filter((k) => k.statut === "prepare"), aRem = K.filter((k) => k.statut === "etiquete");
    const ens = aPrep.length ? ["Emballe " + bq.refCmd(aPrep[0].session) + (aPrep.length > 1 ? " (et " + (aPrep.length - 1) + " autre(s))" : "") + " : tout est floqué.", "Colis fermé ? Clique « Expédier… », donne le n° de suivi : le client est prévenu. Pour vérifier les pièces avec la douchette : « Scanner les pièces ».", '<a class="btn" href="#station/colis">Station colis</a>']
      : aEtiq.length ? ["Étiquette le colis " + aEtiq[0].numero + ".", "Boxtal branché : étiquette en un clic. Sinon, étiquette à la main sur le site du transporteur (procédure « Expédier sans Boxtal »).", '<a class="btn" href="#bqexped">Procédure sans Boxtal</a>']
      : aRem.length ? ["Remets " + aRem.length + " colis au transporteur.", "Au dépôt, scanne chaque colis COL- (station, mode Remise) : il passe « remis ».", '<a class="btn pri" href="#station/remise">Station remise</a>']
      : ["Rien à expédier.", "Les commandes arrivent ici quand toutes leurs pièces sont floquées.", ""];
    const ligneK = (k) => { const c = cmdDe(k.session), s = ST[k.statut] || [k.statut, "gray"];
      return "<tr><td><b>" + esc(k.numero) + '</b></td><td><span class="code">' + esc(bq.refCmd(k.session)) + "</span> " + esc((c && c.nom) || "") + "</td><td>" + badge(s[0], s[1]) + "</td><td>" + esc(k.poids_g ? k.poids_g + " g" : "—") + "</td><td>" + esc([k.transporteur, k.suivi].filter(Boolean).join(" · ") || "—") + "</td><td>" +
        (k.statut === "prepare" && c ? '<button class="btn sm pri" data-exp="' + k.id + '">Étiquette et expédition…</button>' : "") + (k.statut === "etiquete" ? '<button class="btn sm" data-rem="' + k.id + '">Remis au transporteur</button>' : "") + ' <button class="btn sm" data-et="' + k.id + '">Étiquette COL</button></td></tr>'; };
    el.innerHTML = '<div class="pi-ensuite' + (aPrep.length ? " pi-urg" : !aEtiq.length && !aRem.length ? " pi-ok" : "") + '"><span class="pi-i">' + (aPrep.length || aEtiq.length || aRem.length ? "→" : "✓") + '</span><div class="pi-t"><b>' + esc(ens[0]) + "</b><small>" + esc(ens[1]) + "</small></div>" + ens[2] + "</div>" +
      '<div class="card"><div class="card-head"><h3>À emballer</h3><span class="sub">' + aPrep.length + " commande(s) dont tout est floqué</span></div>" +
      (aPrep.length ? '<div class="tbl"><table><tbody>' + aPrep.map((c) => '<tr><td><span class="code">' + esc(bq.refCmd(c.session)) + "</span></td><td>" + esc(c.nom || "") + "</td><td>" + pieces(c).length + " pièce(s)</td><td>" + bq.delai(c) + '</td><td class="right"><button class="btn sm pri" data-expc="' + esc(c.session) + '">Expédier…</button> <a class="btn sm" href="#station/colis/' + esc(bq.refCmd(c.session)) + '">Scanner les pièces</a></td></tr>').join("") + "</tbody></table></div>" : '<p class="mut">Aucune.</p>') + "</div>" +
      '<div class="card"><div class="card-head"><h3>Colis</h3><span class="sub">derniers 300</span></div><div class="tbl"><table><thead><tr><th>Colis</th><th>Commande</th><th>Étape</th><th>Poids</th><th>Suivi</th><th></th></tr></thead><tbody>' +
      (K.length ? K.map(ligneK).join("") : '<tr><td colspan="6" class="mut">Aucun colis pour l\'instant.</td></tr>') + "</tbody></table></div></div>";
    const maj = async (corps, ok) => { try { await A.admin("erp.colis.maj", corps); toast(ok, "ok"); await charger(true); A.rendus.colis(false); } catch (x) { toast(x.message, "err"); } };
    el.querySelectorAll("[data-exp]").forEach((b) => (b.onclick = async () => {
      const k = K.find((x) => x.id === Number(b.dataset.exp)), c = cmdDe(k.session); if (!c) return;
      const exp = await bq.expedier(c); if (!exp) return;   // même dialogue qu'avant : Boxtal ou étiquette à la main, n° de suivi, prix de l'étiquette
      try { const r = await A.admin("boutique.statut", Object.assign({ session: c.session, statut: "expediee" }, exp)); if (bq.oublier) bq.oublier();
        await A.admin("erp.colis.maj", { id: k.id, statut: "etiquete", transporteur: exp.transporteur, suivi: exp.suivi });
        toast(!exp.suivi ? "Expédiée ✓ (sans n° de suivi : aucun mail au client)" : r.mail_expedition === "echec" ? "Expédiée ✓ · mail au client NON parti : préviens-le à la main" : "Expédiée ✓ · client prévenu", r.mail_expedition === "echec" ? "err" : "ok");
        await charger(true); A.rendus.colis(true);
      } catch (x) { toast(x.message, "err"); }
    }));
    // b260 — comme « Fulfill » de Shopify : une commande prête s'expédie en un clic, sans passer par la station si le colis est déjà fermé.
    el.querySelectorAll("[data-expc]").forEach((b) => (b.onclick = async () => {
      const c = cmdDe(b.dataset.expc); if (!c) return;
      const exp = await bq.expedier(c); if (!exp) return;
      try { const r = await A.admin("boutique.statut", Object.assign({ session: c.session, statut: "expediee" }, exp)); if (bq.oublier) bq.oublier();
        toast(!exp.suivi ? "Expédiée ✓ (sans n° de suivi : aucun mail au client)" : r.mail_expedition === "echec" ? "Expédiée ✓ · mail au client NON parti : préviens-le à la main" : "Expédiée ✓ · client prévenu", r.mail_expedition === "echec" ? "err" : "ok");
        await bq.charger(true); A.rendus.colis(true);
      } catch (x) { toast(x.message, "err"); }
    }));
    el.querySelectorAll("[data-rem]").forEach((b) => (b.onclick = () => maj({ id: Number(b.dataset.rem), statut: "remis" }, "Colis remis ✓")));
    el.querySelectorAll("[data-et]").forEach((b) => (b.onclick = () => { const k = K.find((x) => x.id === Number(b.dataset.et)), c = cmdDe(k.session); A.etiquettesA4([{ code: k.numero, l1: (c && c.nom) || bq.refCmd(k.session), l2: bq.refCmd(k.session) }], "2x7", 1); }));
  };

  // ---------- À faire : colis prêts pas étiquetés ----------
  if (A.aFaire) A.aFaire.ajouter({ id: "colis", nom: "Expédition", lire: async (force) => {
    let L; try { L = await charger(force); } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; return []; }
    const p = L.filter((k) => k.statut === "prepare"), r = L.filter((k) => k.statut === "etiquete");
    return [].concat(p.length ? [{ cle: "colisprep|" + p.map((k) => k.id).join(), s: 2, t: p.length + " colis fermé(s) à étiqueter", d: p.slice(0, 3).map((k) => k.numero).join(", "), l: "#colis" }] : [],
      r.length ? [{ cle: "colisrem|" + r.map((k) => k.id).join(), s: 3, t: r.length + " colis à remettre au transporteur", d: "scanne-les au dépôt (station, mode Remise)", l: "#colis" }] : []);
  } });
  A.expedition = { charger, pretes };

  // ---------- Station : modes Colis (préparation) et Remise ----------
  const S = A.station; if (!S) return;
  const C = S.modes.colis = { nom: "Colis", aide: "prépare un colis : scanne le bon de livraison TT-XXXXXX, puis chaque pièce" };
  let cmd = null, colis = null, vus = new Set(), fermer = 0;
  C.ouvrir = async (el) => {
    cmd = null; colis = null; vus = new Set(); fermer = 0;
    el.innerHTML = '<div class="st"><div class="st-top"><div><div class="mode">Station · Colis</div><h1 id="stTitre">Scanne le bon de livraison (TT-XXXXXX) ou le colis COL-</h1></div><span class="sp"></span><a class="btn" href="#station">Changer de travail (Échap)</a></div>' +
      '<div class="st-scan"><span class="curseur"></span><input aria-label="Code" autocomplete="off"></div><div class="st-res"><div class="gros">…</div><b>En attente</b><span>Mets chaque pièce dans le carton en la scannant : une pièce d\'une autre commande est refusée.</span></div><div class="st-liste" id="stL"></div>' +
      '<div class="st-bas"><label class="st-poids">Poids (g)<input id="stP" inputmode="numeric" maxlength="5"></label><button data-k="z">Retirer la dernière<kbd>touche Z</kbd></button><button data-k="q" class="dg">Changer de travail<kbd>Échap</kbd></button><button data-k="f" class="go">Colis fermé<kbd>Entrée deux fois</kbd></button></div></div>';
    S.champ(el, "Scanne le bon TT-XXXXXX, puis chaque pièce TT-XXXXXX-n");
    el.querySelectorAll(".st-bas [data-k]").forEach((b) => (b.onclick = () => action(el, b.dataset.k)));
    C._el = el;
    try { await Promise.all([bq.charger(true), charger(true)]); } catch (x) { return S.resultat(el, false, "Données illisibles", x.message); }
    const d = await bq.charger(false), P = pretes(d.commandes || []);
    el.querySelector("#stL").innerHTML = P.length ? P.map((c) => '<div class="l clic" data-s="' + esc(bq.refCmd(c.session)) + '"><div>' + esc(bq.refCmd(c.session)) + "<small>" + esc(c.nom || "") + '</small></div><span class="q">' + pieces(c).length + "</span><span>pièce(s)</span></div>").join("") : '<div class="l"><div>Aucune commande prête<small>Elles arrivent quand toutes leurs pièces sont floquées.</small></div></div>';
    el.querySelectorAll("#stL [data-s]").forEach((x) => (x.onclick = () => C.scan(x.dataset.s)));
    const direct = (location.hash.split("/")[2] || "").toUpperCase(); if (direct) C.scan(direct);
    if (S.attente) { const c = S.attente; S.attente = null; C.scan(c); }
  };
  const dessiner = (el) => { el.querySelector("#stL").innerHTML = pieces(cmd).map((p) => '<div class="l' + (vus.has(p.i) ? " fini" : "") + '"><div>' + esc(bq.ligneTxt(p.l)) + "<small>" + esc(p.code) + '</small></div><span class="q">' + (vus.has(p.i) ? "✓" : "○") + "</span><span>" + (vus.has(p.i) ? "dans le colis" : "à mettre") + "</span></div>").join(""); };
  C.scan = async (code) => {
    const el = C._el; if (!el) return;
    const d = await bq.charger(false), cmds = d.commandes || [];
    let m = /^COL-/.test(code) ? (K || []).find((k) => k.numero === code) : null;
    const ref = m ? bq.refCmd(m.session) : (/^(TT-[A-Z0-9]{6})(?:-(\d{1,2}))?$/.exec(code) || [])[1];
    if (!ref) return S.resultat(el, false, code + " : code inattendu", "Scanne le bon de livraison TT-XXXXXX ou une pièce TT-XXXXXX-n.");
    const piece = (/-(\d{1,2})$/.exec(code.replace(/^COL-.*/, "")) || [])[1];
    if (!cmd || (!piece && bq.refCmd(cmd.session) !== ref)) {   // ouvrir (ou changer de) commande
      if (piece && !cmd) return S.resultat(el, false, "Scanne d'abord le bon de livraison", "TT-XXXXXX, sans numéro de pièce.");
      const c = cmds.find((x) => bq.refCmd(x.session) === ref); if (!c) return S.resultat(el, false, ref + " inconnue", "Commande introuvable.");
      if (!pretes([c]).length) return S.resultat(el, false, ref + " pas prête", "Toutes ses pièces ne sont pas encore floquées.");
      try { const r = await A.admin("erp.colis.creer", { session: c.session }); await charger(true); colis = (K || []).find((k) => k.id === r.id) || { id: r.id, numero: r.numero, statut: "a_preparer" }; }
      catch (x) { return S.resultat(el, false, "Colis non créé", x.message); }
      if (colis.statut !== "a_preparer") return S.resultat(el, false, colis.numero + " déjà fermé", "Étape : " + (ST[colis.statut] || [colis.statut])[0]);
      cmd = c; vus = new Set(); fermer = 0; el.querySelector("#stTitre").textContent = "Colis " + colis.numero + " · " + ref + " · " + (c.nom || ""); dessiner(el);
      return S.resultat(el, true, "Colis " + colis.numero + " ouvert", pieces(c).length + " pièce(s) à mettre dedans. Glisse aussi le bon de livraison.");
    }
    if (!piece) return S.resultat(el, false, "Pièce attendue", "Scanne l'étiquette TT-XXXXXX-n de chaque pièce.");
    if (ref !== bq.refCmd(cmd.session)) return S.resultat(el, false, "Mauvaise pièce : " + code, "Elle appartient à " + ref + ". Remets-la sur l'étagère « Floqué ».");
    const p = pieces(cmd).find((x) => x.i === Number(piece) - 1); if (!p) return S.resultat(el, false, code + " n'est pas dans cette commande", "Pièce retirée ou inconnue.");
    if (vus.has(p.i)) return S.resultat(el, false, code + " déjà dans le colis", "");
    vus.add(p.i); fermer = 0; dessiner(el);
    const reste = pieces(cmd).length - vus.size;
    S.resultat(el, true, bq.ligneTxt(p.l), reste ? "Encore " + reste + " pièce(s)." : "Toutes les pièces sont dedans : pèse, puis Entrée deux fois pour fermer le colis.");
  };
  const action = async (el, k) => {
    if (k === "q") { location.hash = "#station"; return; }
    if (!cmd) return S.resultat(el, false, "Aucun colis ouvert", "Scanne d'abord le bon de livraison.");
    if (k === "z") { const der = [...vus].pop(); if (der == null) return S.resultat(el, false, "Rien à retirer", ""); vus.delete(der); dessiner(el); return S.resultat(el, true, "Pièce retirée du colis", ""); }
    if (k === "f") {
      const reste = pieces(cmd).length - vus.size;
      if (reste) return S.resultat(el, false, "Il manque " + reste + " pièce(s)", "Toutes les pièces doivent être scannées avant de fermer.");
      if (fermer++ === 0) return S.resultat(el, true, "Fermer le colis " + colis.numero + " ?", "Appuie encore sur Entrée (ou le bouton).");
      const g = el.querySelector("#stP").value.trim();
      try {
        const O = A.production ? await A.production.chargerOF(false).catch(() => []) : [];
        const ofs = O.filter((o) => o.session === cmd.session && o.statut === "fini").map((o) => o.id);
        await A.admin("erp.colis.maj", { id: colis.id, statut: "prepare", poids_g: g ? Number(g) : null, pieces: ofs });
        S.resultat(el, true, "Colis " + colis.numero + " fermé ✓", "Étiquette : Expédition > Colis, « Étiquette et expédition » (Boxtal ou à la main).");
        cmd = null; colis = null; await charger(true); setTimeout(() => { if (S.mode === "colis") C.ouvrir(el); }, 2500);
      } catch (x) { fermer = 0; S.resultat(el, false, "Colis non fermé", x.message); }
    }
  };
  C.touche = (ev) => { const k = { z: "z", Z: "z" }[ev.key]; if (k) { action(C._el, k); return true; } if (ev.key === "Enter" && cmd) { action(C._el, "f"); return true; } return false; };

  const R = S.modes.remise = { nom: "Remise transporteur", aide: "au dépôt : scanne chaque colis COL- remis au transporteur" };
  R.ouvrir = async (el) => {
    el.innerHTML = '<div class="st"><div class="st-top"><div><div class="mode">Station · Remise au transporteur</div><h1>Scanne chaque colis COL- que tu déposes</h1></div><span class="sp"></span><a class="btn" href="#station">Changer de travail (Échap)</a></div>' +
      '<div class="st-scan"><span class="curseur"></span><input aria-label="Code" autocomplete="off"></div><div class="st-res"><div class="gros">…</div><b>En attente</b><span>Chaque colis scanné passe « remis au transporteur ».</span></div><div class="st-liste" id="stL"></div><div class="st-bas"><button data-k="q" class="dg">Changer de travail<kbd>Échap</kbd></button></div></div>';
    S.champ(el, "Scanne le colis COL-…"); R._el = el; el.querySelector("[data-k=q]").onclick = () => (location.hash = "#station");
    try { await charger(true); } catch (x) { return S.resultat(el, false, "Colis illisibles", x.message); }
    liste(el); if (S.attente) { const c = S.attente; S.attente = null; R.scan(c); }
  };
  const liste = (el) => { const L = (K || []).filter((k) => k.statut === "etiquete"); el.querySelector("#stL").innerHTML = L.length ? L.map((k) => '<div class="l"><div>' + esc(k.numero) + "<small>" + esc(bq.refCmd(k.session) + (k.suivi ? " · " + k.suivi : "")) + '</small></div><span class="q">○</span><span>à remettre</span></div>').join("") : '<div class="l"><div>Aucun colis à remettre<small>Un colis arrive ici après son étiquette.</small></div></div>'; };
  R.scan = async (code) => {
    const el = R._el; if (!/^COL-/.test(code)) return S.resultat(el, false, code + " : pas un colis", "Scanne l'étiquette COL- du colis.");
    const k = (K || []).find((x) => x.numero === code); if (!k) return S.resultat(el, false, code + " inconnu", "");
    if (k.statut !== "etiquete") return S.resultat(el, false, code + " : " + (ST[k.statut] || [k.statut])[0], k.statut === "prepare" ? "Fais d'abord son étiquette transporteur." : "");
    try { await A.admin("erp.colis.maj", { id: k.id, statut: "remis" }); await charger(true); liste(el); S.resultat(el, true, code + " remis ✓", bq.refCmd(k.session) + (k.transporteur ? " · " + k.transporteur : "")); } catch (x) { S.resultat(el, false, "Non enregistré", x.message); }
  };
  R.touche = () => false;
});
