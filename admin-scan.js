/* Codes-barres de l'Atelier (b212) : impression (Code 39) et lecture à la douchette, depuis n'importe quelle page de l'admin.
   Le code ne contient qu'un numéro : TT-XXXXXX = une commande, TT-XXXXXX-2 = sa 2e pièce. Aucune donnée personnelle.
   Une douchette tape comme un clavier, très vite, puis Entrée. Réglée en clavier américain (cas d'usine) sur un Mac français, elle
   donnerait des lettres fausses : on lit donc aussi la touche physique (event.code) et on garde la lecture qui a la bonne forme. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { esc, badge, toast, bq } = A;
  // ---------- Code 39 : 9 éléments par caractère (barre, espace, barre…), « 1 » = large ----------
  const C39 = { 0: "000110100", 1: "100100001", 2: "001100001", 3: "101100000", 4: "000110001", 5: "100110000", 6: "001110000", 7: "000100101", 8: "100100100", 9: "001100100",
    A: "100001001", B: "001001001", C: "101001000", D: "000011001", E: "100011000", F: "001011000", G: "000001101", H: "100001100", I: "001001100", J: "000011100", K: "100000011", L: "001000011", M: "101000010",
    N: "000010011", O: "100010010", P: "001010010", Q: "000000111", R: "100000110", S: "001000110", T: "000010110", U: "110000001", V: "011000001", W: "111000000", X: "010010001", Y: "110010000", Z: "011010000", "-": "010000101", "*": "010010100" };
  A.codeBarres = function (texte, haut) {
    const t = String(texte).toUpperCase(); if (!/^[A-Z0-9-]+$/.test(t)) return "";
    let x = 10, b = "";
    for (const c of "*" + t + "*") { [...C39[c]].forEach((k, i) => { const l = k === "1" ? 2.5 : 1; if (i % 2 === 0) b += '<rect x="' + x + '" y="0" width="' + l + '" height="40"/>'; x += l; }); x += 1; }
    const w = x + 9;   // marge blanche de 10 modules de chaque côté, demandée par les lecteurs
    return '<svg xmlns="http://www.w3.org/2000/svg" class="cb" viewBox="0 0 ' + w + ' 40" width="' + (w * 0.3).toFixed(1) + 'mm" height="' + (haut || 11) + 'mm" preserveAspectRatio="none" role="img" aria-label="' + esc(t) + '"><rect width="' + w + '" height="40" fill="#fff"/>' + b + "</svg>";
  };
  const FORME = /^TT-([A-Z0-9]{6})(?:-(\d{1,2}))?$/;

  let audio = null;
  function bip() { if (!A.regle("admin.atelier").son) return; try { audio = audio || new AudioContext(); const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 1400; g.gain.value = 0.08; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.08); } catch (e) { /* pas de son : sans importance */ } }
  // ---------- Que faire d'un code lu ----------
  let ouvert = null;   // { code, le, valider } : la pièce affichée ; la scanner une 2e fois (après 1,2 s) la valide, sans toucher la souris
  async function lu(code) {
    if (A.scanIntercept && A.scanIntercept(code)) return;   // b242 : la station douchette traite elle-même ce qu'elle lit
    if (A.CODE_ERP && A.CODE_ERP.test(code)) { bip(); return A.ouvrirCode ? A.ouvrirCode(code) : toast(code + " : module pas encore chargé", "err"); }   // ART-, ACH-, OF-, COL-…
    const m = FORME.exec(code); if (!m) return; bip();
    if (ouvert && ouvert.code === code && A.dlgOuvert()) { if (A.regle("admin.atelier").double && Date.now() - ouvert.le > 1200 && ouvert.valider) ouvert.valider(); return; }
    let d; try { d = await bq.charger(false); await bq.catalogue(); } catch (e) { return toast(bq.absente(e) ? "La boutique n'est pas encore installée." : e.message, "err"); }
    const trouver = () => (d.commandes || []).find((x) => bq.refCmd(x.session) === "TT-" + m[1]);
    let c = trouver(); if (!c) { try { d = await bq.charger(true); } catch (e) { return toast(e.message, "err"); } c = trouver(); }   // commande arrivée depuis le dernier chargement
    if (!c) return toast("Code " + code + " : commande inconnue", "err");
    if (!m[2]) return colis(c, code);
    const i = Number(m[2]) - 1, l = (c.lignes || [])[i]; if (!l) return toast("Code " + code + " : cette pièce n'existe pas dans la commande", "err");
    piece(c, l, i, code);
  }
  const reste = (c) => bq.lignesAt(c).filter((x) => !x.x && !x.m).length;
  function piece(c, l, i, code) {
    const e = bq.lignesAt(c)[i], encours = bq.ENCOURS.includes(c.statut), at = (bq.fiche(l.id) || {}).atelier || {};
    const op = !encours || e.x || e.m ? null : e.r ? ["marque", "Floquée ✓"] : ["recu", "Reçue ✓"];
    const etat = e.x ? ["retirée de la préparation", "red"] : e.m ? ["déjà floquée", "green"] : e.r ? ["à floquer", "gold"] : e.a != null || e.b != null ? ["attendue du fournisseur", "blue"] : ["pas encore commandée", "orange"];
    A.dialogue(code, '<div class="sc"><p class="sc-t">' + esc(bq.ligneTxt(l)) + "</p><p>" + (encours ? badge(etat[0], etat[1]) : bq.badge(c.statut)) + " " + esc(c.nom || "") + " " + bq.delai(c) + "</p>" +
      '<dl class="kv"><dt>Marquage</dt><dd>' + esc(bq.marquage(l) || "voir la fiche du produit") + "</dd><dt>Presse</dt><dd>" + esc(at.presse || "réglages à noter dans le Catalogue") + "</dd>" + (at.note ? "<dt>Note</dt><dd>" + esc(at.note) + "</dd>" : "") + "</dl>" +
      (op && A.regle("admin.atelier").double ? '<p class="mut tiny">Scanne la même pièce une 2e fois pour valider sans la souris.</p>' : "") + '<p id="scErr" class="err tiny" role="alert"></p><div class="dlg-actions"><button class="btn" id="scNon">Fermer</button>' + (op ? '<button class="btn pri" id="scOui">' + op[1] + "</button>" : "") + "</div></div>", (bo) => {
        bo.querySelector("#scNon").onclick = () => { ouvert = null; A.fermerDlg(); };
        const b = bo.querySelector("#scOui");
        const valider = b && (async () => {
          if (b.disabled) return; b.disabled = true;
          try { const r = await A.admin("boutique.ligne", { session: c.session, i, op: op[0], v: true }); ouvert = null; A.fermerDlg(); bq.oublier();
            const d = await bq.charger(true), c2 = (d.commandes || []).find((x) => x.session === c.session) || c;
            toast(op[0] === "recu" ? "Pièce reçue ✓ · à floquer" : reste(c2) ? "Pièce floquée ✓ · encore " + reste(c2) + " pour cette commande" : "Commande complète ✓ · " + (r.etiquette === "creee" ? "étiquette créée, " : "") + "à emballer", "ok");
            if (["atelier", "boutique"].includes(A.courant())) await A.rendus[A.courant()](false);
            if (op[0] === "marque" && !reste(c2)) colis(c2, bq.refCmd(c.session));
          } catch (err) { b.disabled = false; bo.querySelector("#scErr").textContent = err.message; }
        });
        if (b) b.onclick = valider;
        ouvert = { code, le: Date.now(), valider };
      });
  }
  function colis(c, code) {
    const L = bq.lignesAt(c), n = reste(c), pret = bq.ENCOURS.includes(c.statut) && L.some((x) => !x.x) && !n;
    A.dialogue("Colis " + code, '<div class="sc"><p class="sc-t">' + esc(c.nom || c.email || "") + "</p><p>" + bq.badge(c.statut) + " " + (pret ? badge("prêt à emballer", "green") : bq.ENCOURS.includes(c.statut) ? badge(n + " pièce(s) à finir", "orange") : "") + " " + bq.delai(c) + '</p><ul class="sc-l">' +
      (c.lignes || []).map((l, i) => "<li>" + (L[i].x ? "✕ " : L[i].m ? "✓ " : "○ ") + esc(bq.ligneTxt(l)) + (L[i].x ? " (retirée)" : "") + "</li>").join("") + '</ul><div class="dlg-actions"><button class="btn" id="scNon">Fermer</button><button class="btn" id="scBl">Bon de livraison</button>' + (pret ? '<button class="btn pri" id="scExp">Expédier…</button>' : "") + "</div></div>", (bo) => {
        ouvert = { code, le: Date.now(), valider: null };
        bo.querySelector("#scNon").onclick = () => { ouvert = null; A.fermerDlg(); };
        bo.querySelector("#scBl").onclick = () => bq.imprimer("Bon de livraison " + code, bq.bonLivraison(c));
        const x = bo.querySelector("#scExp"); if (x) x.onclick = async () => { ouvert = null;
          const exp = await bq.expedier(c); if (!exp) return;
          try { const r = await A.admin("boutique.statut", Object.assign({ session: c.session, statut: "expediee" }, exp)); bq.oublier();
            toast(!exp.suivi ? "Expédiée ✓ (sans n° de suivi : aucun mail au client)" : r.mail_expedition === "echec" ? "Expédiée ✓ · mail au client NON parti : préviens-le à la main" : "Expédiée ✓ · client prévenu", r.mail_expedition === "echec" ? "err" : "ok");
            if (["atelier", "boutique"].includes(A.courant())) await A.rendus[A.courant()](true);
          } catch (e) { toast(e.message, "err"); } };
      });
  }
  // Saisie à la main (code abîmé, ou téléphone) : même chemin que la douchette. Le « TT- » est facultatif.
  A.lireCode = (t) => { let c = String(t || "").trim().toUpperCase(); if (/^[A-Z0-9]{6}(-\d{1,2})?$/.test(c)) c = "TT-" + c; if (!FORME.test(c) && !(A.CODE_ERP && A.CODE_ERP.test(c))) { toast("Code attendu : TT-XXXXXX ou TT-XXXXXX-1", "err"); return false; } lu(c); return true; };

  // ---------- La douchette : frappes très rapprochées, terminées par Entrée ----------
  let tampon = [], dernier = 0;
  const physique = (c) => (/^Key[A-Z]$/.test(c) ? c[3] : /^(Digit|Numpad)\d$/.test(c) ? c.slice(-1) : c === "Minus" || c === "NumpadSubtract" ? "-" : "");
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) { tampon = []; return; }
    const t = performance.now(); if (t - dernier > 90) tampon = []; dernier = t;
    if (e.key === "Enter" || e.key === "Tab") {
      const L = tampon; tampon = []; if (L.length < 9) return;
      const code = [L.map((x) => x.k).join("").toUpperCase(), L.map((x) => x.p).join("")].find((x) => FORME.test(x) || (A.CODE_ERP && A.CODE_ERP.test(x))); if (!code) return;
      e.preventDefault(); e.stopPropagation();
      const z = document.activeElement; if (z && /INPUT|TEXTAREA/.test(z.tagName) && z.value) {   // la douchette a aussi tapé dans le champ : on retire ce qu'elle y a mis
        const brut = L.map((x) => x.k).join(""); if (z.value.endsWith(brut)) { z.value = z.value.slice(0, -brut.length); z.dispatchEvent(new Event("input", { bubbles: true })); } }
      lu(code); return;
    }
    if (e.key.length === 1) tampon.push({ k: e.key, p: physique(e.code) });
  }, true);
});
