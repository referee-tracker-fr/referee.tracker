/* Lot 2 (26/12/2026, retours de Clément : « la partie production, je trouve pas ça très pratique ») — UN seul parcours, UN seul écran.
   Une carte par commande en cours, rangée dans sa colonne : À commander → En attente du fournisseur → À floquer → À expédier.
   Un seul bouton par carte, « Étape suivante », qui fait ce que faisaient avant cinq écrans et deux boutons concurrents :
   - À commander : les sifflets, cordons et packs sont pris dans le stock ; le reste part sur un bon fournisseur (ACH-…, « Bons passés »
     se remplit seul). « Passer la commande » (boutique.achat.creer) n'est plus appelé d'ici.
   - Bon prêt : Clément commande sur le site du fournisseur, puis « C'est commandé » (erp.bon.maj → commande).
   - En attente du fournisseur : « Tout est reçu » (erp.bon.maj → recu : stock, coût moyen et pièces des clients passées à « reçue »).
   - À floquer : fiche de flocage pièce par pièce (visuel, position, taille, couleur, réglages de presse) et case « contrôlé ».
   - À expédier : la fenêtre d'expédition déjà en place (bq.expedier).
   Rien ne part au fournisseur ni au client d'ici : le bon s'envoie toujours depuis « Bons » (erp.bon.envoyer), sur un clic. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, bq } = A;
  const COLONNES = [["commander", "À commander", "gold"], ["attente", "En attente du fournisseur", "blue"], ["floquer", "À floquer", "orange"], ["expedier", "À expédier", "green"]];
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

  A.SECTIONS.parcours = "Parcours des commandes";
  A.rendus.parcours = async function (force) {
    let el = $("sec-parcours");
    if (!el) { el = document.createElement("section"); el.id = "sec-parcours"; el.className = "sec"; ($("sec-of") || document.body).after(el); }   // SITE ADMIN ajoutera la section dans admin.html
    if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let d, B;
    try { [d, B] = await Promise.all([bq.charger(force), A.admin("erp.bons.liste").then((r) => r.data || []).catch(() => []), bq.catalogue().catch(() => null)]); }
    catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; el.innerHTML = '<div class="card"><p class="mut">' + esc(x.message) + "</p></div>"; return; }
    if (A.courant() !== "parcours") return;
    const P = bonsParPiece(B), couvre = (s, i) => P.get(s + "|" + i) || null, bonDe = (id) => B.find((b) => b.id === id);
    const cmds = (d.commandes || []).filter((c) => bq.ENCOURS.includes(c.statut)).sort((a, b) => String(a.expedition || "9").localeCompare(String(b.expedition || "9")));
    const cartes = cmds.map((c) => ({ c, L: bq.lignesAt(c), e: etape(c, bq.lignesAt(c), couvre) })).filter((x) => x.e);
    const n = (k) => cartes.filter((x) => x.e.k === k).length;
    const bouton = (x) => {
      const { e, c } = x;
      if (e.k === "commander") return '<button class="btn sm pri" data-suite="' + esc(c.session) + '">Étape suivante : commander ' + e.pieces.length + " pièce(s)</button>";
      if (e.k === "attente") { const b0 = e.bons.map(bonDe).filter(Boolean)[0];
        if (!b0) return '<span class="petit mut">Commandée (ancien achat) : la réception se pointe à l\'atelier.</span> <a class="btn sm" href="#atelier">Ouvrir l\'atelier</a>';
        return b0.statut === "commande" || b0.statut === "recu_partiel" ? '<button class="btn sm pri" data-recu="' + b0.id + '">Étape suivante : tout est reçu (' + esc(b0.numero) + ")</button>"
          : '<button class="btn sm pri" data-commande="' + b0.id + '">Étape suivante : c\'est commandé (' + esc(b0.numero) + ')</button> <a class="btn sm" href="#bons/' + b0.id + '">Voir le bon</a>'; }
      if (e.k === "floquer") return '<button class="btn sm pri" data-floquer="' + esc(c.session) + '">Étape suivante : floquer ' + e.pieces.length + " pièce(s)</button>";
      return '<button class="btn sm pri" data-expedier="' + esc(c.session) + '">Étape suivante : expédier</button>';
    };
    const carte = (x) => '<div class="of"><b>' + esc(bq.refCmd(x.c.session)) + " · " + esc(x.c.nom || "") + '</b><span class="petit">' + esc((x.c.lignes || []).map((l, i) => (x.L[i] && x.L[i].x ? "" : bq.ligneTxt(l))).filter(Boolean).join(" · ")) + "</span>" +
      '<span class="petit">' + bq.delai(x.c) + "</span>" + bouton(x) + "</div>";
    const total = cartes.length;
    el.innerHTML = (total ? '<div class="ensuite"><div><b>' + total + " commande(s) en cours" + (n("commander") ? ", " + n("commander") + " à commander" : "") + ".</b><span>Chaque carte a un seul bouton : il fait l'étape suivante. Les plus pressées sont en haut.</span></div></div>"
      : '<div class="ensuite ok"><div><b>Aucune commande en cours.</b><span>Une commande payée arrive ici toute seule, dans « À commander ».</span></div></div>') +
      '<div class="cols-of">' + COLONNES.map(([k, t, coul]) => '<div class="col-of"><h3>' + esc(t) + " " + badge(String(n(k)), coul) + "</h3>" + (cartes.filter((x) => x.e.k === k).map(carte).join("") || '<p class="petit mut">Rien ici.</p>') + "</div>").join("") + "</div>";
    const relire = () => { bq.oublier(); return A.rendus.parcours(true); };
    const occupe = (b) => { b.disabled = true; b.textContent = "…"; };
    el.querySelectorAll("[data-suite]").forEach((b) => b.onclick = async () => { occupe(b); try { await commander(cartes.find((x) => x.c.session === b.dataset.suite)); } catch (y) { toast(y.message, "err"); } relire(); });
    el.querySelectorAll("[data-commande]").forEach((b) => b.onclick = async () => { occupe(b); try { await A.admin("erp.bon.maj", { id: Number(b.dataset.commande), statut: "commande" }); toast("Bon noté commandé ✓", "ok"); } catch (y) { toast(y.message, "err"); } relire(); });
    el.querySelectorAll("[data-recu]").forEach((b) => b.onclick = async () => { occupe(b); try { const r = await A.admin("erp.bon.maj", { id: Number(b.dataset.recu), statut: "recu" }); toast("Réception enregistrée ✓" + (r.pieces_clients ? " · " + r.pieces_clients + " pièce(s) à floquer" : ""), "ok"); } catch (y) { toast(y.message, "err"); } relire(); });
    el.querySelectorAll("[data-floquer]").forEach((b) => b.onclick = () => floquer(cartes.find((x) => x.c.session === b.dataset.floquer), relire));
    el.querySelectorAll("[data-expedier]").forEach((b) => b.onclick = () => bq.expedier(cmds.find((c) => c.session === b.dataset.expedier)));
  };

  /** « À commander » : stock d'abord pour ce qui est tenu en stock, puis un bon par fournisseur pour le reste. Rien n'est envoyé. */
  async function commander(x) {
    const { c, e } = x, parF = new Map(), sansF = [];
    let pris = 0;
    for (const i of e.pieces) {
      const l = c.lignes[i], f = bq.fiche(l.id) || {};
      if (f.cat === "equip" && f.fabrique === false) {   // sifflet, cordon, pack : pris dans le stock (le serveur refuse si le stock manque)
        await A.admin("boutique.ligne", { session: c.session, i, op: "stock", v: true }); pris++; continue; }
      const nomF = ((f.fournisseur || {}).nom || "").trim();
      if (!nomF) { sansF.push(bq.ligneTxt(l)); continue; }
      const g = parF.get(nomF) || []; g.push({ article: l.id, couleur: l.couleur || "", taille: l.taille || "", qte: Number(l.qte) || 1, prix: (f.atelier || {}).cout ?? null, session: c.session, items: [{ session: c.session, i }] }); parF.set(nomF, g);
    }
    const bons = [];
    for (const [fournisseur, lignes] of parF) bons.push((await A.admin("erp.bon.preparer", { fournisseur, lignes })).numero);
    toast([pris ? pris + " pièce(s) prise(s) dans le stock" : "", bons.length ? "bon(s) prêt(s) : " + bons.join(", ") + " (rien n'est parti)" : ""].filter(Boolean).join(" · ") || "Rien à faire", "ok");
    if (sansF.length) toast("Sans fournisseur sur la fiche : " + sansF.join(", ") + ". Choisis-le dans le Catalogue.", "err");
  }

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
        catch (y) { toast(y.message, "err"); } apres(); };
    });
  }
});
