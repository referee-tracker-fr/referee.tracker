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
  A.SECTIONS.of = "Flocage";
  // b250 (D39, retours de Clément) — « File de flocage, je ne sais pas ce que c'est » : la page s'appelle Flocage et montre des colonnes,
  // une carte par pièce (à floquer → sous la presse → contrôle → faites), avec les boutons pour avancer sans la station.
  A.rendus.of = async function (force) {
    const el = $("sec-of"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let d; try { [d] = await Promise.all([bq.charger(force), chargerOF(force), bq.catalogue().catch(() => null)]); /* b256 : réglages de presse lus dans le catalogue */ }
    catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; el.innerHTML = '<div class="card"><p class="mut">' + esc(/Action inconnue|pas encore installé/.test(x.message) ? "Le flocage n'est pas encore installé sur le serveur (erp-modele.sql et fonction « admin »)." : x.message) + "</p></div>"; return; }
    if (A.courant() !== "of") return;
    const cmds = d.commandes || [], P = aFloquer(cmds), sans = P.filter((p) => !ofDe(p.c.session, p.piece));
    const cmdDe = (s) => cmds.find((c) => c.session === s), tri = (a, b) => String((cmdDe(a.session) || {}).expedition || "9").localeCompare(String((cmdDe(b.session) || {}).expedition || "9"));
    const col = (st) => O.filter((o) => o.statut === st).sort(tri), finis = O.filter((o) => ["fini", "rebut"].includes(o.statut)).slice(0, 12);
    const premier = col("a_floquer")[0], presse = col("en_cours")[0];
    const ensuite = sans.length ? '<div class="ensuite urg"><div><b>Et maintenant : ' + sans.length + " pièce(s) reçue(s) sans ordre.</b><span>Crée leurs ordres : elles entrent dans la colonne « à floquer », les plus pressées d'abord.</span></div><button class=\"btn pri\" id=\"ofCreer\">Créer les ordres</button></div>"
      : presse ? '<div class="ensuite"><div><b>Et maintenant : finis ' + esc(codePiece(presse)) + " (" + esc(nomV(presse.erp_variantes)) + ").</b><span>" + esc(presse.design || "") + ' · puis « Floquée » ou « Ratée ».</span></div><a class="btn" href="#station/flocage">Station</a></div>'
      : premier ? '<div class="ensuite"><div><b>Et maintenant : floque ' + esc(codePiece(premier)) + " (" + esc(nomV(premier.erp_variantes)) + ").</b><span>" + esc(premier.design || "") + ' · clique « Démarrer », ou scanne la pièce dans la station.</span></div><a class="btn" href="#station/flocage">Station</a></div>'
      : '<div class="ensuite ok"><div><b>Rien à floquer.</b><span>Les pièces arrivent ici dès qu\'elles sont reçues (Achats › réception).</span></div></div>';
    const carte = (o) => { const c = cmdDe(o.session), fiche = (c && (bq.fiche(((c.lignes || [])[o.piece - 1] || {}).id) || {}).atelier) || {};
      return '<div class="of"><b>' + esc(nomV(o.erp_variantes)) + '</b><span class="petit mut">' + esc(codePiece(o)) + " · " + esc(o.numero) + (o.remplace_of ? " · " + badge("refaite", "orange") : "") + '</span><span class="petit">' + esc(o.design || "marquage : voir la fiche") + "</span>" + (c ? '<span class="petit">' + bq.delai(c) + "</span>" : "") +
        (o.statut === "a_floquer" ? '<button class="btn sm" data-of="' + o.id + '" data-s="en_cours">Démarrer</button>' : o.statut === "en_cours" ? '<details class="plus"><summary>Réglages de la presse</summary><p class="petit">' + esc(fiche.presse || "à noter dans le Catalogue") + '</p></details><div class="row"><button class="btn sm" data-of="' + o.id + '" data-s="controle">Sortie de presse</button><button class="btn sm danger" data-of="' + o.id + '" data-s="rebut">Ratée</button></div>'
          : o.statut === "controle" ? '<div class="checks">' + [["Bien centré"], ["Bien collé (bords)"], ["Bonne taille, bon coloris"]].map((x, k) => '<label class="chk"><input type="checkbox" data-ctrl="' + o.id + '"> ' + x[0] + "</label>").join("") + '</div><div class="row"><button class="btn sm pri" data-of="' + o.id + '" data-s="fini" disabled>Floquée ✓</button><button class="btn sm danger" data-of="' + o.id + '" data-s="rebut">Ratée</button></div>' : "") + "</div>"; };
    el.innerHTML = ensuite +
      '<div class="tiles"><div class="tile gold"><b>' + col("a_floquer").length + '</b><span>À floquer</span></div><div class="tile navy"><b>' + col("en_cours").length + '</b><span>Sous la presse</span></div><div class="tile"><b>' + col("controle").length + '</b><span>À contrôler</span></div><div class="tile ' + (O.filter((o) => o.statut === "rebut").length ? "red" : "green") + '"><b>' + O.filter((o) => o.statut === "fini").length + '</b><span>Floquées</span><small>' + O.filter((o) => o.statut === "rebut").length + " ratée(s)</small></div></div>" +
      '<div class="row" style="margin-bottom:10px"><a class="btn pri" href="#station/flocage">Station flocage (douchette)</a><button class="btn" id="ofEt"' + (O.some((o) => ["a_floquer", "en_cours", "controle"].includes(o.statut)) ? "" : " disabled") + ">Étiquettes des ordres</button></div>" +
      '<div class="kanban">' + [["a_floquer", "À floquer"], ["en_cours", "Sous la presse"], ["controle", "Contrôle"]].map(([k, t]) => '<div class="col"><h3>' + t + " <span>" + col(k).length + "</span></h3>" + (col(k).map(carte).join("") || '<p class="mut tiny">—</p>') + "</div>").join("") +
      '<div class="col"><h3>Faites <span>' + finis.length + "</span></h3>" + (finis.map((o) => '<div class="of"><b>' + esc(nomV(o.erp_variantes)) + '</b><span class="petit mut">' + esc(codePiece(o)) + "</span>" + badge((ST[o.statut] || [o.statut])[0], (ST[o.statut] || [0, "gray"])[1]) + (o.note ? '<span class="petit mut">' + esc(o.note) + "</span>" : "") + "</div>").join("") || '<p class="mut tiny">—</p>') + "</div></div>";
    const cr = el.querySelector("#ofCreer");
    if (cr) cr.onclick = async () => { cr.disabled = true; try { const r = await A.admin("erp.of.creer", { pieces: pourCreer(sans) }); toast((r.crees || []).length + " ordre(s) créé(s) ✓", "ok"); await chargerOF(true); A.rendus.of(false); } catch (x) { cr.disabled = false; toast(x.message, "err"); } };
    el.querySelector("#ofEt").onclick = () => choisirEt(O.filter((o) => ["a_floquer", "en_cours", "controle"].includes(o.statut)));
    el.querySelectorAll("[data-ctrl]").forEach((cb) => (cb.onchange = () => { const id = cb.dataset.ctrl, tous = [...el.querySelectorAll('[data-ctrl="' + id + '"]')].every((x) => x.checked); el.querySelector('[data-of="' + id + '"][data-s="fini"]').disabled = !tous; }));
    el.querySelectorAll("[data-of]").forEach((b) => (b.onclick = async () => { const o = O.find((x) => x.id === Number(b.dataset.of)), s = b.dataset.s; if (!o) return;
      if (s === "rebut" && !(await A.confirmer("Pièce ratée", "La pièce " + esc(codePiece(o)) + " part en perte et un nouvel ordre est créé pour la refaire.", "Ratée"))) return;
      b.disabled = true;
      try {
        const r = await A.admin("erp.of.etape", { id: o.id, statut: s, note: s === "rebut" ? "Ratée au flocage" : undefined });
        if (s === "fini") { await A.admin("boutique.ligne", { session: o.session, i: o.piece - 1, op: "marque", v: true }); if (bq.oublier) bq.oublier(); }
        toast(s === "fini" ? "Floquée ✓" : s === "rebut" ? "Ratée : nouvel ordre " + ((r.nouveau || {}).numero || "") : s === "controle" ? "Sortie de presse : contrôle" : "Pièce lancée", s === "rebut" ? "err" : "ok");
        await chargerOF(true); A.rendus.of(false);
      } catch (x) { b.disabled = false; toast(x.message, "err"); } }));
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
    const d = await bq.charger(false), c = (d.commandes || []).find((x) => x.session === o.session), l = c && (c.lignes || [])[o.piece - 1], at = (l && (bq.fiche(l.id) || {}).atelier) || {};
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
