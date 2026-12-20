/* Production (b243, D38) : ordres de fabrication OF-, un par pièce à floquer (= ligne de commande, étiquette TT-XXXXXX-n).
   File de flocage classée par urgence ; station douchette « Flocage » : scan de la pièce → réglages de presse → contrôle OK
   (la pièce est floquée dans l'Atelier, la pièce vierge sort du stock) ou ratée (perte + nouvel ordre, L8).
   Données : erp_of (actions erp.of.liste, erp.of.creer, erp.of.etape) et commandes de la boutique (bq). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, bq } = A;
  const ST = { a_floquer: ["à floquer", "gold"], en_cours: ["sous la presse", "blue"], controle: ["contrôle", "blue"], fini: ["floquée", "green"], rebut: ["ratée", "red"] };
  let O = null;
  const chargerOF = async (force) => { if (force || !O) O = (await A.admin("erp.of.liste")).data || []; return O; };
  const codePiece = (o) => bq.refCmd(o.session) + "-" + o.piece;
  const nomV = (v) => (A.stock ? A.stock.nomV(v || {}) : (v && v.article_id) || "");
  /** Pièces reçues, pas encore floquées, dans les commandes en cours : { c, l, i, piece } (une par ligne, comme l'étiquette TT-XXXXXX-n). */
  const aFloquer = (cmds) => { const out = []; (cmds || []).filter((c) => bq.ENCOURS.includes(c.statut)).forEach((c) => bq.lignesAt(c).forEach((x, i) => { if (x.r && !x.m && !x.x) out.push({ c, l: c.lignes[i], i, piece: i + 1 }); })); return out; };
  const pourCreer = (P) => P.map((p) => ({ session: p.c.session, piece: p.piece, article: p.l.id, couleur: p.l.couleur || "", taille: p.l.taille || "", design: (bq.marquage(p.l) || "").slice(0, 80) }));
  const ofDe = (session, piece) => (O || []).find((o) => o.session === session && o.piece === piece && o.statut !== "rebut");

  // ---------- Production > File de flocage ----------
  A.SECTIONS.of = "File de flocage";
  A.rendus.of = async function (force) {
    const el = $("sec-of"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let d; try { [d] = await Promise.all([bq.charger(force), chargerOF(force)]); }
    catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; el.innerHTML = '<div class="card"><p class="mut">' + esc(/Action inconnue|pas encore installé/.test(x.message) ? "Les ordres de fabrication ne sont pas encore installés sur le serveur (erp-modele.sql et fonction « admin »)." : x.message) + "</p></div>"; return; }
    if (A.courant() !== "of") return;
    const cmds = d.commandes || [], P = aFloquer(cmds), sans = P.filter((p) => !ofDe(p.c.session, p.piece));
    const cmdDe = (s) => cmds.find((c) => c.session === s);
    const ouverts = O.filter((o) => ["a_floquer", "en_cours", "controle"].includes(o.statut)).sort((a, b) => String((cmdDe(a.session) || {}).expedition || "9").localeCompare(String((cmdDe(b.session) || {}).expedition || "9")));
    const finis = O.filter((o) => ["fini", "rebut"].includes(o.statut)).slice(0, 30);
    const premier = ouverts[0];
    el.innerHTML = (sans.length ? '<div class="pi-ensuite pi-urg"><span class="pi-i">!</span><div class="pi-t"><b>' + sans.length + " pièce(s) reçue(s) sans ordre de fabrication</b><small>Crée leurs ordres : ils entrent dans la file, classés par délai.</small></div><button class=\"btn pri\" id=\"ofCreer\">Créer les ordres</button></div>"
        : premier ? '<div class="pi-ensuite"><span class="pi-i">→</span><div class="pi-t"><b>Floque d\'abord ' + esc(codePiece(premier)) + " : " + esc(nomV(premier.erp_variantes)) + "</b><small>" + esc(premier.design || "") + " · ouvre la station, scanne l'étiquette de la pièce, la presse affiche ses réglages.</small></div><a class=\"btn pri\" href=\"#station/flocage\">Station flocage</a></div>"
        : '<div class="pi-ensuite pi-ok"><span class="pi-i">✓</span><div class="pi-t"><b>Rien à floquer.</b><small>Les pièces arrivent ici quand elles sont reçues (Achats > réception).</small></div></div>') +
      '<div class="card"><div class="card-head"><h3>À floquer</h3><span class="sub">' + ouverts.length + ' ordre(s) · les plus pressés d\'abord</span><span class="sp"></span><button class="btn sm" id="ofEt"' + (ouverts.length ? "" : " disabled") + '>Étiquettes A4 des ordres</button></div><div class="tbl"><table><thead><tr><th>Ordre</th><th>Pièce</th><th>Article</th><th>Marquage</th><th>Étape</th><th>Délai</th></tr></thead><tbody>' +
      (ouverts.length ? ouverts.map((o) => { const c = cmdDe(o.session), s = ST[o.statut] || [o.statut, "gray"]; return "<tr><td><b>" + esc(o.numero) + "</b>" + (o.remplace_of ? " " + badge("refaite", "orange") : "") + '</td><td><span class="code">' + esc(codePiece(o)) + "</span></td><td>" + esc(nomV(o.erp_variantes)) + '</td><td class="tiny">' + esc(o.design || "") + "</td><td>" + badge(s[0], s[1]) + "</td><td>" + (c ? bq.delai(c) : "") + "</td></tr>"; }).join("")
        : '<tr><td colspan="6" class="mut">Aucun ordre en cours.</td></tr>') + "</tbody></table></div></div>" +
      (finis.length ? '<div class="card"><div class="card-head"><h3>Derniers terminés</h3><span class="sub">floquées et ratées</span></div><div class="tbl"><table><tbody>' + finis.map((o) => "<tr><td>" + esc(o.numero) + '</td><td><span class="code">' + esc(codePiece(o)) + "</span></td><td>" + esc(nomV(o.erp_variantes)) + "</td><td>" + badge((ST[o.statut] || [o.statut])[0], (ST[o.statut] || [0, "gray"])[1]) + '</td><td class="tiny mut">' + esc(o.note || "") + "</td></tr>").join("") + "</tbody></table></div></div>" : "");
    const cr = el.querySelector("#ofCreer");
    if (cr) cr.onclick = async () => { cr.disabled = true; try { const r = await A.admin("erp.of.creer", { pieces: pourCreer(sans) }); toast((r.crees || []).length + " ordre(s) créé(s) ✓", "ok"); await chargerOF(true); A.rendus.of(false); } catch (x) { cr.disabled = false; toast(x.message, "err"); } };
    el.querySelector("#ofEt").onclick = () => choisirEt(ouverts);
  };
  const choisirEt = (L) => A.etiquettesA4(L.map((o) => ({ code: o.numero, l1: nomV(o.erp_variantes), l2: codePiece(o) })), "3x8", 1);

  // ---------- À faire : pièces ratées à remplacer ----------
  if (A.aFaire) A.aFaire.ajouter({ id: "ofrates", nom: "Production", lire: async (force) => {
    let L; try { L = await chargerOF(force); } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; return []; }
    const refaits = L.filter((o) => o.remplace_of && o.statut === "a_floquer");
    return refaits.length ? [{ cle: "ofrate|" + refaits.map((o) => o.id).join(), s: 2, t: refaits.length + " pièce(s) ratée(s) à refaire", d: "prends une pièce vierge en stock ou rachète-la : " + refaits.slice(0, 3).map(codePiece).join(", "), l: "#of" }] : [];
  } });

  A.production = { chargerOF, aFloquer };

  // ---------- Station : mode Flocage ----------
  const S = A.station; if (!S) return;
  const F = S.modes.flocage = { nom: "Flocage", aide: "scanne l'étiquette de la pièce (TT-…-n ou OF-) : réglages de presse, puis contrôle" };
  let cur = null, rate = 0, okDeux = 0;
  F.ouvrir = async (el) => {
    cur = null; rate = 0; okDeux = 0;
    el.innerHTML = '<div class="st"><div class="st-top"><div><div class="mode">Station · Flocage</div><h1 id="stTitre">Scanne l\'étiquette de la pièce</h1></div><span class="sp"></span><a class="btn" href="#station">Changer de travail (Échap)</a></div>' +
      '<div class="st-scan"><span class="curseur"></span><input aria-label="Code" autocomplete="off"></div><div class="st-res"><div class="gros">…</div><b>En attente</b><span>Étiquette TT-XXXXXX-n collée sur la pièce, ou ordre OF-.</span></div><div class="st-liste" id="stL"></div>' +
      '<div class="st-bas"><button data-k="o" class="go">Floquée, contrôle OK<kbd>touche O ou Entrée deux fois</kbd></button><button data-k="r" class="dg">Ratée<kbd>touche R deux fois</kbd></button><button data-k="q">Changer de travail<kbd>Échap</kbd></button><a class="btn" href="#of" style="display:grid;place-items:center">File de flocage</a></div></div>';
    S.champ(el, "Scanne la pièce (TT-…-n ou OF-…), ou tape le code puis Entrée");
    el.querySelectorAll(".st-bas [data-k]").forEach((b) => (b.onclick = () => action(el, b.dataset.k)));
    F._el = el;
    try { await Promise.all([bq.charger(true), chargerOF(true)]); } catch (x) { return S.resultat(el, false, "Données illisibles", x.message); }
    file(el);
    if (S.attente) { const c = S.attente; S.attente = null; F.scan(c); }
  };
  const file = (el) => { const L = (O || []).filter((o) => ["a_floquer", "en_cours"].includes(o.statut)).slice(0, 8);
    el.querySelector("#stL").innerHTML = L.length ? L.map((o) => '<div class="l' + (cur && cur.id === o.id ? " fini" : "") + '"><div>' + esc(codePiece(o)) + " · " + esc(nomV(o.erp_variantes)) + "<small>" + esc(o.numero + (o.design ? " · " + o.design : "")) + '</small></div><span class="q">' + esc((ST[o.statut] || [o.statut])[0]) + "</span><span></span></div>").join("")
      : '<div class="l"><div>File vide<small>Crée les ordres dans Production > File de flocage.</small></div></div>'; };
  F.scan = async (code) => {
    const el = F._el; if (!el) return;
    let o = null;
    if (/^OF-/.test(code)) o = (O || []).find((x) => x.numero === code);
    else { const m = /^TT-([A-Z0-9]{6})-(\d{1,2})$/.exec(code); if (!m) return S.resultat(el, false, code + " : pas une pièce", "Scanne l'étiquette de la pièce (TT-XXXXXX-n) ou l'ordre OF-.");
      const d = await bq.charger(false), c = (d.commandes || []).find((x) => bq.refCmd(x.session) === "TT-" + m[1]), piece = Number(m[2]);
      if (!c || !(c.lignes || [])[piece - 1]) return S.resultat(el, false, code + " inconnue", "Commande ou pièce introuvable.");
      const e = bq.lignesAt(c)[piece - 1];
      if (e.m) return S.resultat(el, false, code + " déjà floquée", "Pièce suivante.");
      if (!e.r) return S.resultat(el, false, code + " pas encore reçue", "La pièce vierge doit d'abord être reçue (réception du bon fournisseur).");
      o = ofDe(c.session, piece);
      if (!o) { try { await A.admin("erp.of.creer", { pieces: pourCreer([{ c, l: c.lignes[piece - 1], piece }]) }); await chargerOF(true); o = ofDe(c.session, piece); } catch (x) { return S.resultat(el, false, "Ordre non créé", x.message); } } }
    if (!o || !["a_floquer", "en_cours"].includes(o.statut)) return S.resultat(el, false, code + " : aucun ordre à floquer", o ? "Étape : " + (ST[o.statut] || [o.statut])[0] : "Ordre inconnu.");
    if (o.statut === "a_floquer") { try { await A.admin("erp.of.etape", { id: o.id, statut: "en_cours" }); o.statut = "en_cours"; } catch (x) { return S.resultat(el, false, "Ordre non démarré", x.message); } }
    cur = o; rate = 0; okDeux = 0;
    const d = await bq.charger(false), c = (d.commandes || []).find((x) => x.session === o.session), l = c && c.lignes[o.piece - 1], at = (l && (bq.fiche(l.id) || {}).atelier) || {};
    el.querySelector("#stTitre").textContent = codePiece(o) + " · " + o.numero;
    S.resultat(el, true, nomV(o.erp_variantes) + (l && l.qte > 1 ? " × " + l.qte : ""), "Marquage : " + (o.design || "voir la fiche") + " · Presse : " + (at.presse || "réglages à noter dans le Catalogue"));
    file(el);
  };
  const action = async (el, k) => {
    if (k === "q") { location.hash = "#station"; return; }
    if (!cur) return S.resultat(el, false, "Aucune pièce sous la presse", "Scanne d'abord l'étiquette de la pièce.");
    if (k === "r") {
      if (rate++ === 0) return S.resultat(el, false, "Pièce ratée ?", "Appuie encore sur R pour confirmer : elle part en perte et un nouvel ordre est créé.");
      try { const r = await A.admin("erp.of.etape", { id: cur.id, statut: "rebut", note: "Ratée au flocage" }); S.resultat(el, false, "Ratée : " + codePiece(cur) + " à refaire", "Nouvel ordre " + ((r.nouveau || {}).numero || "") + " · prends une pièce vierge en stock ou rachète-la."); cur = null; await chargerOF(true); file(el); }
      catch (x) { rate = 0; S.resultat(el, false, "Non enregistré", x.message); }
      return;
    }
    if (k === "o") {
      try {
        await A.admin("erp.of.etape", { id: cur.id, statut: "fini" });
        await A.admin("boutique.ligne", { session: cur.session, i: cur.piece - 1, op: "marque", v: true });
        if (bq.oublier) bq.oublier();
        const d = await bq.charger(true), c = (d.commandes || []).find((x) => x.session === cur.session), reste = c ? bq.lignesAt(c).filter((x) => !x.x && !x.m).length : 0;
        S.resultat(el, true, "Floquée ✓ " + codePiece(cur), reste ? "Encore " + reste + " pièce(s) pour cette commande." : "Commande complète : à mettre en colis (Expédition).");
        cur = null; await chargerOF(true); file(el);
      } catch (x) { S.resultat(el, false, "Non enregistré", x.message); }
    }
  };
  F.touche = (ev) => { const k = { o: "o", O: "o", r: "r", R: "r" }[ev.key]; if (k) { if (k === "o") okDeux = 0; action(F._el, k); return true; }
    if (ev.key === "Enter" && cur) { if (okDeux++ === 0) { S.resultat(F._el, true, "Contrôle OK ?", "Appuie encore sur Entrée pour valider la pièce."); return true; } okDeux = 0; action(F._el, "o"); return true; } return false; };
});
