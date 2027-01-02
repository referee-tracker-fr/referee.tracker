/* Banc local de l'ADMIN : la BOUTIQUE, avec des clients, commandes et prix INVENTÉS. Chargé avant faux-admin.js, qui l'appelle.
   Les gestes marchent vraiment (recevoir, floquer, expédier, rembourser, stock, codes promo…), en mémoire seulement : recharger la page remet tout.
   ?boutique=absente = le serveur en ligne d'aujourd'hui (la boutique n'est pas installée) ; ?boutique=vide = installée, aucune commande. */
(function () {
  "use strict";
  const MODE = new URLSearchParams(location.search).get("boutique") || "", VIDE = MODE === "vide" || new URLSearchParams(location.search).get("vide") === "1";
  const J = 864e5, iso = (j) => new Date(Date.now() + j * J).toISOString(), jour = (j) => iso(j).slice(0, 10), ok = (o) => Object.assign({ ok: true }, o), ko = (error) => ({ ok: false, error, _status: 400 });
  const coul = (k, fr, hex) => ({ k, fr, en: fr, hex }), fiche = (o) => Object.assign({ ordre: 10, cat: "ext", drop: 1, visible: true, type: ["Vêtement", "Clothing"], accroche: ["Texte inventé du banc.", "Invented text."], points: [[], []], compo: ["", ""], soin: ["", ""], coupe: null, tailles: ["S", "M", "L", "XL"], surDemande: [], designs: [], femme: null, mesures: null, images: {}, fabrique: true }, o);
  const D = [{ k: "A", nom: "Wave", desc: ["Devant : petit logo au cœur. Dos : grand texte.", "Front and back."] }, { k: "B", nom: "Signals", desc: ["Devant : grand texte.", "Front."] }];
  const FICHES = [
    fiche({ id: "hoodie-arch", nom: ["Hoodie Arch", "Hoodie Arch"], prix: 4500, couleurs: [coul("navy", "Marine", "#0A1F44"), coul("noir", "Noir", "#111111")], designs: D, fournisseur: { nom: "TopTex (Kariban)", ref: "K476" }, atelier: { cout: 1650, cout_marquage: 300, poids: 560, presse: "150 °C · 12 s · pression moyenne", note: "Décoller à chaud." } }),
    fiche({ id: "tee-session", ordre: 20, cat: "sport", nom: ["Tee Session", "Tee Session"], prix: 2200, couleurs: [coul("navy", "Marine", "#0A1F44"), coul("blanc", "Blanc", "#FFFFFF")], designs: D, fournisseur: { nom: "TopTex (Proact)", ref: "PA438" }, atelier: { cout: 520, cout_marquage: 250, poids: 150, presse: "130 °C · 10 s" } }),
    fiche({ id: "fox40-classic", ordre: 30, cat: "equip", nom: ["Fox 40 Classic", "Fox 40 Classic"], type: ["Sifflet", "Whistle"], prix: 990, tailles: null, couleurs: [coul("noir", "Noir", "#111111"), coul("rose", "Rose", "#F0507E")], fabrique: false, fournisseur: { nom: "Totalsport", ref: "FX-40" }, atelier: { cout: 480, cout_marquage: 0, poids: 20 } }),
    fiche({ id: "tc-tee", ordre: 40, cat: "sport", collection: "tc", visible: false, nom: ["Tee Table", "Table Tee"], prix: 2200, couleurs: [coul("noir", "Noir", "#111111")], designs: D, fournisseur: { nom: "TopTex (Proact)", ref: "PA438" }, atelier: { cout: 520, cout_marquage: 250, poids: 150 } })];
  const L = (id, taille, couleur, design, qte) => { const f = FICHES.find((x) => x.id === id); return { id, nom: f.nom[0], taille, couleur, design, qte: qte || 1, prix: f.prix }; };
  const cmd = (ref, j, nom, mail, lignes, atelier, plus) => { const port = 449, st = lignes.reduce((t, l) => t + l.prix * l.qte, 0);
    return Object.assign({ session: "cs_live_banc" + ref, cree_le: iso(-j), nom, email: mail, telephone: "0600000000", livraison: "relais", point_relais: "Relais inventé, 67000 Strasbourg", adresse: { line1: "1 rue Inventée", postal_code: "67000", city: "Strasbourg", country: "FR" }, lignes, port, promo: null, remise: 0, total: st + port, expedition: jour(21 - j), statut: "payee", atelier: { l: (atelier || []).map((x) => Object.assign({}, x)) }, mails: {}, retractations: [], remboursements: [], rembourse: 0, suivi: null, note: null }, plus); };
  const R = { a: 1, r: true }, F = { a: 1, r: true, m: true };
  const COM = VIDE ? [] : [
    cmd("A1B2C3", 1, "Client Un", "client1@example.com", [L("hoodie-arch", "M", "navy", "A"), L("fox40-classic", "", "rose", "", 2)]),
    cmd("D4E5F6", 6, "Alex Martin", "alex@example.com", [L("tee-session", "L", "navy", "B", 2)], [{ a: 2 }], { statut: "fournisseur" }),
    cmd("G7H8J9", 9, "Client Trois", "client3@example.com", [L("hoodie-arch", "L", "noir", "B"), L("tee-session", "S", "blanc", "A")], [R, R], { statut: "marquage" }),
    cmd("K1L2M3", 12, "Client Quatre", "client4@example.com", [L("tee-session", "M", "blanc", "A")], [F], { statut: "marquage", livraison: "domicile", point_relais: null }),
    cmd("N4P5Q6", 19, "Client Cinq", "client5@example.com", [L("hoodie-arch", "XL", "navy", "A")], [{}]),
    cmd("R7S8T9", 40, "Alex Martin", "alex@example.com", [L("fox40-classic", "", "noir", "")], [F], { statut: "livree", suivi: "MR000000001", expediee_le: iso(-30), livree_le: iso(-27), cout_envoi: 377, facture_numero: "TT-2026-0001", facture_pdf: "https://pay.stripe.com/invoice/banc", mail_envoye: true, mail_expedition: true, suivi_etat: "livre", etiquette: { service: "Mondial Relay", id: "BX1", document: true, cree_le: iso(-31) }, mails: { fabrication: iso(-38), relais: iso(-28), livraison: iso(-27), avis: iso(-22) } }),
    cmd("U1V2W3", 70, "Client Sept", "client7@example.com", [L("hoodie-arch", "S", "noir", "A")], [F], { statut: "remboursee", rembourse: 4949, remboursements: [{ le: iso(-55), montant: 4949 }] })];
  const ACH = VIDE ? [] : [{ id: 2, fournisseur: "TopTex", cree_le: iso(-4), ref: "BANC-002", statut: "commande", cout: 1290, lignes: [{ ref: "PA438", coloris: "Sporty Navy", taille: "L", qte: 2, article: "Tee Session", design: "B « Signals »", coupe: "" }], commandes: ["cs_live_bancD4E5F6"], note: null },
    { id: 1, fournisseur: "TopTex", cree_le: iso(-20), ref: "BANC-001", statut: "recu", recu_le: iso(-17), cout: 5240, lignes: [], commandes: [], note: null }];
  const SAV = VIDE ? [] : [{ id: 12, cree_le: iso(-3), motif: "echange", nom: "Alex Martin", email: "alex@example.com", session: "cs_live_bancR7S8T9", message: "Bonjour, je voudrais <b>changer</b> de couleur.", statut: "ouvert", note: null },
    { id: 13, cree_le: iso(-0.2), motif: "question", nom: "Cliente Huit", email: "client8@example.com", session: null, message: "Le hoodie taille-t-il grand ?", statut: "ouvert", note: null },
    { id: 14, cree_le: iso(-1), motif: "retour", nom: "Client Sept", email: "client7@example.com", session: "cs_live_bancU1V2W3", message: "Le logo se décolle déjà, je voudrais le renvoyer.", statut: "en_cours", note: null },
    { id: 15, cree_le: iso(-2), motif: "retour", nom: "Alex Martin", email: "alex@example.com", session: "cs_live_bancR7S8T9", message: "Finalement je n'en ai plus besoin.", statut: "ouvert", note: null }];
  const STO = VIDE ? [] : [{ article: "fox40-classic", couleur: "noir", qte: 2, maj_le: iso(-5) }, { article: "fox40-classic", couleur: "rose", qte: 9, maj_le: iso(-5) }];
  const PRO = VIDE ? [] : [{ code: "BANC10", type: "pourcent", valeur: 10, debut: null, fin: null, max_usages: null, usages: 3, actif: true, min_panier: null, lot: null, note: "inventé" },
    { code: "ETE25", type: "montant", valeur: 500, debut: "2026-06-01", fin: "2026-08-31", max_usages: 50, usages: 12, actif: true, min_panier: 4000, lot: null, note: null }, { code: "CLUB20", type: "pourcent", valeur: 20, debut: null, fin: "2027-01-31", max_usages: 10, usages: 10, actif: true, min_panier: null, lot: null, note: "épuisé, inventé" }]
    .concat(["7K2Q9P", "M4XTRC", "Z8HNWA"].map((x, i) => ({ code: "FONDATEUR-" + x, type: "montant", valeur: 1000, debut: null, fin: "2027-03-31", max_usages: 1, usages: i ? 0 : 1, actif: true, min_panier: 5000, lot: "FONDATEUR-2026-12-01-101500", note: "inventé" })));
  const CFG = { actif: false, vendeur: "", dons: {}, auto: {}, livraison: { seuil: 5900, relais: [449, 0], domicile: [749, 399] } };
  const ENC = ["payee", "fournisseur", "marquage"], trouver = (s) => COM.find((c) => c.session === s);
  const lignes = (c) => c.lignes.map((_, i) => (c.atelier.l[i] = c.atelier.l[i] || {}));
  const statut = (c) => { const a = lignes(c).filter((x) => !x.x); if (a.length) c.statut = a.every((x) => x.r) ? "marquage" : a.every((x) => x.a != null || x.r) ? "fournisseur" : "payee"; };
  const copie = (o) => JSON.parse(JSON.stringify(o));
  COM.filter((c) => c.total > 0 && !c.facture_pdf).slice(1).forEach((c, i) => { c.facture_numero = "TT-2026-" + String(i + 2).padStart(4, "0"); c.facture_pdf = "https://pay.stripe.com/invoice/banc/pdf"; });
  window.__banqueBoutique = {
    admin(a, b) {   // actions boutique.* de la fonction « admin »
      if (MODE === "absente") return ko("Action inconnue");
      if (a === "boutique.liste") return ok(copie({ commandes: /[?&]essai=/.test(location.search) && COM[0] ? COM.concat({ ...COM[0], session: "cs_test_ESSAI1" }) : COM, stock: STO, promos: PRO, achats: ACH, sav: SAV, config: CFG }));
      if (a === "boutique.ligne") { const c = trouver(b.session); if (!c || !ENC.includes(c.statut)) return ko("Commande introuvable, expédiée ou remboursée"); const x = lignes(c)[b.i]; if (!x) return ko("Ligne invalide");
        if (b.op === "recu" || b.op === "stock") { x.r = b.v !== false; if (!x.r) x.m = false; } else if (b.op === "marque") { if (!x.r) return ko("Pièce pas encore reçue"); x.m = b.v !== false; } else if (b.op === "retirer") x.x = b.v !== false; else return ko("Opération inconnue");
        statut(c); return ok({ statut: c.statut, etiquette: "eteint" }); }
      if (a === "boutique.statut") { const c = trouver(b.session); if (!c) return ko("Commande introuvable"); if (b.note !== undefined) c.note = b.note || null; if (b.statut) { c.statut = b.statut; if (b.statut === "expediee") { c.expediee_le = iso(0); c.suivi = b.suivi || null; c.cout_envoi = b.cout_envoi; } if (b.statut === "livree") c.livree_le = iso(0); } return ok({ mail_expedition: b.suivi ? "envoye" : null }); }
      if (a === "boutique.achat.creer") { const id = Math.max(0, ...ACH.map((x) => x.id)) + 1; ACH.unshift({ id, fournisseur: b.fournisseur, cree_le: iso(0), ref: b.ref || null, statut: "commande", cout: b.cout, lignes: b.resume, commandes: [...new Set(b.lignes.map((x) => x.session))], note: b.note || null });
        b.lignes.forEach((x) => { const c = trouver(x.session); lignes(c)[x.i].a = id; statut(c); }); return ok({ id, ignorees: [] }); }
      if (/^boutique\.achat\.(recu|annuler|maj)$/.test(a)) { const x = ACH.find((y) => y.id === Number(b.id)); if (!x) return ko("Achat introuvable");
        if (a.endsWith("maj")) Object.assign(x, { ref: b.ref, cout: b.cout, note: b.note }); else { x.statut = a.endsWith("recu") ? "recu" : "annule"; x.recu_le = iso(0); COM.forEach((c) => { lignes(c).forEach((l) => { if (l.a === x.id) { if (x.statut === "recu") l.r = true; else delete l.a; } }); if (ENC.includes(c.statut)) statut(c); }); } return ok(); }
      if (a === "boutique.facture") { const c = trouver(b.session); return c && c.facture_pdf ? ok({ nom: (c.facture_numero || "facture") + ".pdf", pdf: "JVBERi0xLjQKMSAwIG9iajw8L1R5cGUvQ2F0YWxvZy9QYWdlcyAyIDAgUj4+ZW5kb2JqCjIgMCBvYmo8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PmVuZG9iagozIDAgb2JqPDwvVHlwZS9QYWdlL1BhcmVudCAyIDAgUi9NZWRpYUJveFswIDAgNTk1IDg0Ml0vQ29udGVudHMgNCAwIFIvUmVzb3VyY2VzPDwvRm9udDw8L0YxIDUgMCBSPj4+Pj4+ZW5kb2JqCjQgMCBvYmo8PC9MZW5ndGggMTY2Pj5zdHJlYW0KQlQgL0YxIDI0IFRmIDYwIDc2MCBUZCAoRmFjdHVyZSBpbnZlbnRlZSBUVC0yMDI2LTAwMDEpIFRqIC9GMSAxMiBUZiAwIC00MCBUZCAoQmFuYyBkIGVzc2FpIDogYXVjdW5lIHZyYWllIGZhY3R1cmUuKSBUaiAwIC0yNCBUZCAoMSB4IEZveCA0MCBDbGFzc2ljICAgMTAsOTAgRVVSKSBUaiBFVAplbmRzdHJlYW1lbmRvYmoKNSAwIG9iajw8L1R5cGUvRm9udC9TdWJ0eXBlL1R5cGUxL0Jhc2VGb250L0hlbHZldGljYT4+ZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDUyIDAwMDAwIG4gCjAwMDAwMDAxMDEgMDAwMDAgbiAKMDAwMDAwMDIxMSAwMDAwMCBuIAowMDAwMDAwNDIzIDAwMDAwIG4gCnRyYWlsZXI8PC9TaXplIDYvUm9vdCAxIDAgUj4+CnN0YXJ0eHJlZgo0ODQKJSVFT0Y=" }) : ko("Pas encore de facture pour cette commande"); }
      if (a === "boutique.sav.maj") { Object.assign(SAV.find((x) => x.id === Number(b.id)) || {}, { statut: b.statut || (SAV.find((x) => x.id === Number(b.id)) || {}).statut, note: b.note || null }); return ok(); }
      if (a === "boutique.stock.set") { const x = STO.find((y) => y.article === b.article && y.couleur === b.couleur); if (x) { x.qte = b.qte; x.maj_le = iso(0); } else STO.push({ article: b.article, couleur: b.couleur, qte: b.qte, maj_le: iso(0) }); return ok(); }
      if (a === "boutique.promo.set") { const x = PRO.find((y) => y.code === b.code), n = { code: b.code, type: b.type, valeur: b.valeur, debut: b.debut, fin: b.fin, max_usages: b.max_usages, min_panier: b.min_panier, note: b.note, actif: b.actif !== false }; if (x) Object.assign(x, n); else PRO.unshift(Object.assign({ usages: 0, lot: null }, n)); return ok(); }
      if (a === "boutique.promo.supprimer") { PRO.splice(PRO.findIndex((x) => x.code === b.code), 1); return ok(); }
      if (a === "boutique.promo.lot") { const codes = Array.from({ length: b.nombre }, (_, i) => b.prefixe + "-BANC" + String(i).padStart(2, "0")); codes.forEach((code) => PRO.unshift({ code, type: b.type, valeur: b.valeur, usages: 0, max_usages: 1, actif: true, lot: b.prefixe + "-banc", min_panier: b.min_panier, note: b.note })); return ok({ codes, lot: b.prefixe + "-banc" }); }
      if (a === "boutique.promo.lot.actif") { PRO.forEach((x) => { if (x.lot === b.lot) x.actif = b.actif; }); return ok(); }
      if (a === "boutique.config.set") { Object.assign(CFG, { actif: b.actif, livraison: b.livraison, vendeur: b.vendeur, dons: b.dons, minimum: b.minimum, message: b.message, vacances: b.vacances }, b.legal ? { legal: b.legal } : null); return ok(); }
      if (a === "boutique.auto.set") { CFG.auto = b.auto; return ok(); }
      return ko("Action inconnue du banc : " + a);
    },
    fonction(b) {   // fonction « boutique »
      if (MODE === "absente") return { code: "NOT_FOUND", message: "Requested function was not found", _status: 404 };
      if (b.action === "catalogue.liste") return ok({ produits: copie(FICHES.map((f) => ({ id: f.id, fiche: f, maj_le: iso(-5) }))) });
      if (b.action === "catalogue.set") { const i = FICHES.findIndex((x) => x.id === b.fiche.id); if (i < 0) FICHES.push(b.fiche); else FICHES[i] = b.fiche; return ok(); }
      if (b.action === "catalogue.supprimer") { FICHES.splice(FICHES.findIndex((x) => x.id === b.id), 1); return ok(); }
      if (b.action === "admin.rembourser") { const c = trouver(b.session); c.rembourse += b.montant; c.remboursements.push({ le: iso(0), montant: b.montant }); c.statut = c.rembourse >= c.total ? "remboursee" : "remboursee_partiel"; return ok(); }
      if (b.action === "admin.sav_repondre") { const x = SAV.find((y) => y.id === b.id); if (!x || !String(b.texte || "").trim()) return ko("VALIDATION"); x.reponses = (x.reponses || []).concat([{ le: iso(0), texte: b.texte }]); x.statut = b.statut || "en_cours"; (window.__banc.envois || []).push({ action: "boutique.sav_repondre", a: x.email }); return ok({ statut: x.statut }); }   // b236
      if (b.action === "admin.apercu") return ok({ mails: [{ sujet: "Ta commande est lancée (banc)", texte: "Texte inventé." }] });
      if (b.action === "admin.tache") return ok({ resultat: { retard: 0, nouvelles: 1, avis: 1 } });
      return ko("BOXTAL_ABSENT");
    } };
})();
