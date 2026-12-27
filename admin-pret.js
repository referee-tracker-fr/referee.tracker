/* Page « Ouverture de la vente » (b283, refaite le 26/12/2026 : « Prêt à vendre, moi j'y comprends rien »).
   Deux interrupteurs réversibles, Boutique et Tarifs. Chacun commande ensemble la vente, les mails automatiques et le flou des pages du site ;
   l'état affiché est l'état réel de chaque morceau, relu à chaque fois. La réponse « peut-on ouvrir ? » vient ENTIÈREMENT du serveur (fonction
   « paiement », action « pret », lecture seule) : { ok, pret, ventes, controles: [{ cle, etat, bloquant, texte, aide, ventes }] }. Le serveur
   revérifie avant d'ouvrir (« paiement.vente.set », « boutique.config.set ») ; fermer n'est jamais empêché.
   Ordre : à l'ouverture, la vente d'abord (la seule que le serveur peut refuser, et alors rien d'autre ne bouge) ; à la fermeture aussi (on arrête
   d'encaisser avant tout). On s'arrête au premier échec et on dit ce qui est passé et ce qui ne l'est pas. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge } = A, AUTH = /AUTH_REQUIRED|MFA_REQUIRED/;
  const ACTION = "pret";
  const VENTES = [["abonnements", "Abonnements"], ["boutique", "Boutique"]];
  const ETATS = { rouge: ["À faire", "red", 0], orange: ["À surveiller", "orange", 1], vert: ["Prêt", "green", 2] }, INCONNU = ["À vérifier", "gray", 0];
  // Une phrase par contrôle : à quoi il sert, en mots simples (clés de pret.ts).
  const POURQUOI = {
    stripe_cle: "Stripe est le service qui encaisse les cartes. Sans sa vraie clé, aucun paiement ne passe.",
    stripe_compte: "Ton compte Stripe doit être activé pour recevoir l'argent et te le verser.",
    webhook_abonnements: "C'est le message que Stripe envoie quand quelqu'un s'abonne. Sans lui, il paie mais son accès ne s'ouvre pas.",
    webhook_boutique: "C'est le message que Stripe envoie quand quelqu'un commande. Sans lui, la commande payée n'arrive pas dans l'admin.",
    vendeur: "La loi demande ton nom et ton adresse sur chaque facture.",
    entreprise: "Il faut une entreprise créée pour avoir le droit d'encaisser et de déclarer les ventes.",
    textes: "Les conditions de vente ne doivent plus contenir de passage à compléter.",
    base_abonnements: "Aucun compte d'essai ne doit rester parmi les abonnés, sinon tes chiffres seraient faux.",
    base_boutique: "Aucune commande d'essai ne doit rester parmi les vraies.",
    factures: "Chaque vente doit donner une facture juste, avec un numéro qui se suit.",
    essai_abonnements: "Un vrai abonnement payé puis remboursé prouve que tout marche de bout en bout.",
    essai_boutique: "Une vraie commande payée puis remboursée prouve que tout marche de bout en bout.",
    banque: "Le premier versement de Stripe sur ton compte met quelques jours : tu peux vendre sans l'attendre." };

  // ---------- Ce que chaque interrupteur commande ----------
  const MAILS = [["lancee", "Commande lancée"], ["fabrication", "Commande à l'atelier"], ["nouvelles", "Des nouvelles de la commande"], ["retard", "Petit retard"], ["relais", "Colis au point relais"], ["relais_rappel", "Colis toujours au point relais"], ["livraison", "Commande livrée"], ["incident", "Incident de livraison"], ["avis", "Demande d'avis"], ["annulation", "Annulation par le client"], ["remboursement", "Remboursement en route"], ["recap", "Récap du matin (pour toi)"], ["compta", "Bilan du mois (pour toi)"]];
  const VT = { boutique: { nom: "Boutique", action: "boutique.config.set", mails: MAILS, pages: [["/boutique/", "Boutique"], ["/en/shop/", "Boutique en anglais"]] },
    abonnements: { nom: "Tarifs et abonnements", action: "paiement.vente.set", mails: [], pages: [["/tarifs.html", "Tarifs"], ["/en/pricing.html", "Tarifs en anglais"]] } };
  const couvre = (p, u) => (p.endsWith("/") ? u.startsWith(p) : u === p);
  const voilee = (P, u) => ((P.pages || []).includes("*") ? !(P.exclues || []).some((p) => couvre(p, u)) : (P.pages || []).some((p) => couvre(p, u)));
  /** Voile ou dévoile des pages sans toucher aux autres. Rend { prep }, ou { bloque } si une règle plus large (« /en/ ») décide pour elles. */
  function flouter(P, urls, voiler) {
    const tout = (P.pages || []).includes("*"), cle = tout ? "exclues" : "pages", ajoute = tout !== voiler, L = P[cle] || [];
    const N = ajoute ? L.concat(urls.filter((u) => !L.some((p) => couvre(p, u)))) : L.filter((p) => !urls.some((u) => couvre(u, p)));
    const prep = Object.assign({}, P, { [cle]: N }), reste = urls.find((u) => voilee(prep, u) !== voiler);
    return reste ? { bloque: N.find((p) => couvre(p, reste)) || reste } : { prep };
  }
  /** Les seuls vrais changements, dans l'ordre. E : { vente, prep, auto } (null = illisible, on n'y touche pas). avant : l'état gardé à l'ouverture. */
  function plan(v, ouvrir, E, avant) {
    const V = VT[v], P = [];
    const mails = E.auto ? V.mails.filter(([k]) => (E.auto[k] === true) !== (ouvrir || (!!avant && avant.mails.includes(k)))) : [];
    const pages = E.prep ? V.pages.filter(([u]) => voilee(E.prep, u) !== (!ouvrir && (!avant || avant.voilees.includes(u)))) : [];
    if (E.vente !== ouvrir) P.push({ k: "vente", t: ouvrir ? "La vente s'ouvre : les vrais paiements deviennent possibles" : "La vente se ferme : plus personne ne peut payer" });
    const M = mails.length ? [{ k: "mails", cles: mails.map((m) => m[0]), noms: mails.map((m) => m[1]), t: mails.length > 1 ? mails.length + " mails automatiques " + (ouvrir ? "s'allument" : "s'éteignent") : "1 mail automatique " + (ouvrir ? "s'allume" : "s'éteint") }] : [];
    const F = pages.length ? [{ k: "flou", urls: pages.map((p) => p[0]), noms: pages.map((p) => p[1]), t: pages.length > 1 ? pages.length + " pages du site " + (ouvrir ? "deviennent visibles" : "redeviennent floues") : "1 page du site " + (ouvrir ? "devient visible" : "redevient floue") }] : [];
    return P.concat(ouvrir ? M : F, ouvrir ? F : M);
  }
  const etatDe = (v, E) => (E.vente == null || !E.prep ? "inconnu" : !plan(v, true, E).length ? "ouverte" : !E.vente && VT[v].pages.every(([u]) => voilee(E.prep, u)) ? "fermee" : "partie");
  /** Joue les étapes une par une et s'arrête à la première qui échoue. */
  async function executer(etapes, faire) {
    const passe = []; for (const x of etapes) { try { await faire(x); passe.push(x); } catch (e) { if (AUTH.test(e.message)) throw e; return { passe, echec: x, erreur: e.message, reste: etapes.slice(passe.length + 1) }; } }
    return { passe, echec: null, reste: [] };
  }

  // ---------- Les contrôles du serveur ----------
  /** Un contrôle sans liste « ventes » vaut pour les deux. Une vente est prête si le serveur le dit ET qu'aucun contrôle bloquant n'est rouge (ou d'un
   *  état inconnu) ET qu'elle a au moins un contrôle. Même règle que le serveur (pret.ts, ventePrete) : un orange avertit sans refuser. */
  function lecture(j) {
    const C = (Array.isArray(j && j.controles) ? j.controles : []).filter((c) => c && (c.texte || c.cle)).map((c) => ({ cle: String(c.cle || ""), etat: ETATS[c.etat] ? c.etat : "", bloquant: c.bloquant === true, texte: String(c.texte || c.cle), aide: String(c.aide || ""),
      ventes: Array.isArray(c.ventes) && c.ventes.length ? c.ventes.map(String).filter((v) => VENTES.some((x) => x[0] === v)) : VENTES.map((x) => x[0]) }));
    C.sort((x, y) => (ETATS[x.etat] || INCONNU)[2] - (ETATS[y.etat] || INCONNU)[2] || Number(y.bloquant) - Number(x.bloquant));
    const V = VENTES.map(([v, nom]) => { const L = C.filter((c) => c.ventes.includes(v)), bloquent = L.filter((c) => c.bloquant && c.etat !== "vert" && c.etat !== "orange");
      return { v, nom, reste: bloquent.length, raisons: bloquent.map((c) => c.texte), surveille: L.filter((c) => c.etat !== "vert").length - bloquent.length, pret: !!j && !!j.ventes && j.ventes[v] === true && !bloquent.length && L.length > 0 }; });
    return { C, V, pret: !!j && j.pret === true && V.every((x) => x.pret) };
  }
  /** Appel du serveur. Rend la réponse, ou { panne } si le contrôle ne répond pas. Laisse passer les erreurs de connexion (elles ouvrent l'écran de connexion). */
  async function appel() {
    try { const r = await fetch(A.SB_URL + "/functions/v1/paiement", { method: "POST", headers: { apikey: A.SB_KEY, Authorization: "Bearer " + (await A.jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ action: ACTION }) });
      const j = await r.json().catch(() => null), err = String((j && j.error) || "");
      if (r.status === 401 || r.status === 403 || /^(AUTH|MFA_REQUIRED|AUTH_REQUIRED)$/.test(err)) throw new Error(err === "MFA_REQUIRED" ? "MFA_REQUIRED" : "AUTH_REQUIRED");
      if (!r.ok || !j || j.ok !== true || !Array.isArray(j.controles)) return { panne: !j || /inconnu|unknown|introuvable/i.test(err) || r.status === 404 || r.status === 400 ? "absent" : err || "erreur " + r.status };
      return j; }
    catch (e) { if (AUTH.test(e.message)) throw e; return { panne: e.message }; }
  }
  // Pour les interrupteurs d'ouverture ailleurs dans l'admin : { abonnements: { pret, raisons }, boutique: { pret, raisons } }, ou null si le contrôle
  // ne répond pas (on ne grise pas sur une supposition). Gardé deux minutes : plusieurs pages le demandent.
  let memo = null, memoLe = 0;
  async function ventes(force) {
    if (!force && memo && Date.now() - memoLe < 120e3) return memo;
    const j = await appel(); if (!j || j.panne) return null;
    const o = {}; lecture(j).V.forEach((x) => { o[x.v] = { pret: x.pret, raisons: x.raisons }; }); memo = o; memoLe = Date.now(); return o;
  }
  /** Grise un bouton ou une case d'ouverture quand la vente n'est pas prête, et écrit pourquoi juste après. Ne touche jamais à une fermeture. */
  async function garder(bouton, vente) {
    if (!bouton) return; let v = null; try { v = await ventes(false); } catch (e) { return; }   // pas connecté : la page affichée s'en occupe déjà
    if (!v || !v[vente] || v[vente].pret || !bouton.isConnected) return;
    bouton.disabled = true; bouton.title = "Pas encore possible : voir Ouverture de la vente";
    const p = document.createElement("p"); p.className = "err tiny pr-garde"; p.innerHTML = "Ouverture impossible pour l'instant : " + esc(v[vente].raisons.length ? v[vente].raisons.length + " point(s) à régler d'abord" : "le serveur ne donne pas son accord") + '. <a href="#pret">Voir « Ouverture de la vente »</a>';
    (bouton.closest(".row, label, p") || bouton).insertAdjacentElement("afterend", p);
  }
  A.pret = { lecture, ventes, garder, voilee, flouter, plan, etatDe, executer };   // lu par tests/pret.test.js

  // ---------- État réel ----------
  const doux = (p) => Promise.resolve(p).catch((e) => { if (AUTH.test(e.message)) throw e; return null; });
  const val = (c, k) => ((c.data || []).find((r) => r.cle === k) || {}).valeur;
  const relire = async () => (A.cache.config = await A.admin("config.get"));
  const LOCAL = "rt-admin-ouverture", lireMem = (c) => { const s = val(c, "admin.ouverture"); if (s) return Object.assign({}, s); let l = null; try { l = JSON.parse(localStorage.getItem(LOCAL) || "null"); } catch (e) { l = null; } return Object.assign({}, l); };
  // L'état d'avant l'ouverture, pour que fermer remette comme avant. Sur le serveur s'il connaît la clé, et toujours dans ce navigateur.
  async function garderMem(M) { try { localStorage.setItem(LOCAL, JSON.stringify(M)); } catch (e) { /* navigation privée */ } await doux(A.admin("config.set", { cle: "admin.ouverture", valeur: M })); }
  async function lireEtats() {
    const [c, abo, bq] = await Promise.all([doux(relire()), doux(A.lireAbos()), doux(A.bq.charger(true))]);
    const prep = c ? (val(c, "pub.site") || {}).preparation || { pages: A.prep.DEPART, exclues: [] } : null, v = c && val(c, "pub.boutique"), cb = v || (bq && bq.config) ? Object.assign({}, bq && bq.config, v) : null;
    return { mem: c ? lireMem(c) : {}, E: { boutique: { vente: cb ? cb.actif === true : null, auto: cb ? cb.auto || {} : null, prep }, abonnements: { vente: abo && abo.paiement ? abo.paiement.actif === true : null, auto: {}, prep } } };
  }
  const gestes = (v, ouvrir) => async (x) => {
    if (x.k === "vente") return A.admin(VT[v].action, { actif: ouvrir });
    if (x.k === "mails") return A.admin("boutique.auto.set", { auto: Object.fromEntries(x.cles.map((k) => [k, ouvrir])) });
    const site = val(await relire(), "pub.site") || {}, f = flouter(site.preparation || { pages: A.prep.DEPART, exclues: [] }, x.urls, !ouvrir);   // relu juste avant : enregistrer remplace tout le réglage
    if (f.bloque) throw new Error("« " + f.bloque + " » est réglé pour toute la rubrique. Change-le dans Pages en préparation.");
    return A.admin("config.set", { cle: "pub.site", valeur: Object.assign({}, site, { preparation: f.prep }) });
  };

  // ---------- Page ----------
  A.SECTIONS.pret = "Ouverture de la vente";
  const liste = (P) => "<ul>" + P.map((x) => "<li>" + esc(x.t) + (x.noms ? "<ul>" + x.noms.map((n) => "<li>" + esc(n) + "</li>").join("") + "</ul>" : "") + "</li>").join("") + "</ul>";
  let bilan = "";
  async function basculer(v, ouvrir) {
    const { E, mem } = await lireEtats(), e = E[v], avant = mem[v], P = plan(v, ouvrir, e, avant), V = VT[v];
    if (ouvrir && (e.vente == null || !e.prep || !e.auto)) return A.toast("L'état actuel est illisible : rien n'a été changé. Réessaie dans un moment.", "err");
    if (!P.length) { A.toast("C'est déjà fait : rien à changer", "ok"); return A.rendus.pret(true); }
    const lib = ouvrir ? "Ouvrir la vente" : "Fermer la vente";
    if (!(await A.confirmer(lib + " : " + V.nom, "Voici tout ce qui va changer, dans cet ordre :</p>" + liste(P) + "<p>" +
      (ouvrir ? (v === "boutique" ? "Les étiquettes d'expédition ne changent pas : elles se règlent à part. " : "Les mails d'abonnement suivent la vente tout seuls. Un compte créé après l'ouverture aura 15 jours d'essai ; les comptes d'avant gardent leur accès. L'offre Fondateur commence, et sa date de début restera notée. ") + "Tu pourras refermer quand tu veux : tout reviendra comme avant."
        : (v === "boutique" ? "Les clients qui attendent une commande ne recevront plus ces mails. " : "Les accès déjà payés restent ouverts. ") + (avant ? "Tout revient comme avant l'ouverture." : "L'état d'avant n'a pas été gardé : les pages redeviennent floues et les mails s'éteignent.")), lib, !ouvrir))) return;
    if (ouvrir && (!avant || etatDe(v, e) === "fermee")) { mem[v] = { le: new Date().toISOString(), voilees: V.pages.map((p) => p[0]).filter((u) => voilee(e.prep, u)), mails: V.mails.map((m) => m[0]).filter((k) => e.auto[k] === true) }; await garderMem(mem); }
    const r = await executer(P, gestes(v, ouvrir));
    if (!ouvrir && !r.echec) { delete mem[v]; await garderMem(mem); }
    A.cache.abos = undefined; A.cache.config = null; A.bq.oublier(); memo = null;
    bilan = r.echec ? A.encadre("urg", esc(V.nom + (r.passe.length ? " : seule une partie est passée." : " : rien n'a changé.")), (r.passe.length ? "Passé : " + esc(r.passe.map((x) => x.t).join(" ; ")) + ".<br>" : "") + "Pas passé : " + esc([r.echec].concat(r.reste).map((x) => x.t).join(" ; ")) + ".<br>Raison : " + esc(r.erreur) + (r.passe.length ? "<br>Tu peux réessayer ou refermer avec l'interrupteur ci-dessous." : ""))
      : A.encadre("ok", esc(V.nom + (ouvrir ? " : la vente est ouverte." : " : la vente est fermée.")), esc(r.passe.map((x) => x.t).join(" ; ")) + ".");
    await A.rendus.pret(true);
  }
  A.rendus.pret = async function (force) {
    const el = $("sec-pret"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Vérification en cours…</p>';
    const [j, { E }] = await Promise.all([appel(), lireEtats()]); if (A.courant() !== "pret") return;
    const L = lecture(j.panne ? null : j), verdict = (v) => L.V.find((x) => x.v === v), noms = ["boutique", "abonnements"], S = Object.fromEntries(noms.map((v) => [v, etatDe(v, E[v])]));
    const manque = L.C.filter((c) => c.bloquant && c.etat !== "vert" && c.etat !== "orange"), ok = L.C.filter((c) => c.etat === "vert"), autres = L.C.filter((c) => !manque.includes(c) && !ok.includes(c));
    const etatLigne = (nom, h) => "<dt>" + nom + "</dt><dd>" + h + "</dd>", illisible = badge("illisible", "orange");
    const carte = (v) => { const V = VT[v], e = E[v], s = S[v], x = verdict(v), on = s === "ouverte" || (s !== "fermee" && e.vente === true), n = V.mails.filter(([k]) => (e.auto || {})[k] === true).length;
      const bloque = !on && (j.panne || !x.pret || s === "inconnu"), raison = j.panne ? "le contrôle ne répond pas" : s === "inconnu" ? "l'état actuel est illisible" : x.reste ? x.reste + (x.reste > 1 ? " points obligatoires manquent" : " point obligatoire manque") : "le serveur ne donne pas son accord";
      return '<div class="card"><div class="card-head"><h3>' + esc(V.nom) + "</h3>" + { ouverte: badge("ouverte", "green"), fermee: badge("fermée", "gray"), partie: badge("ouverte en partie", "orange"), inconnu: badge("état illisible", "orange") }[s] + "</div>" +
        '<div class="rg-e"><button type="button" class="btn inter pr-int' + (on ? " on" : "") + '" role="switch" aria-checked="' + on + '" data-v="' + v + '"' + (bloque ? " disabled" : "") + "><b>" + (on ? "Vente ouverte" : "Vente fermée") + "</b><span>" + (on ? "clique ici pour refermer" : bloque ? "pas encore possible" : "clique ici pour ouvrir") + '</span><i aria-hidden="true"></i></button></div>' +
        (bloque ? A.dit("Ouverture impossible : " + raison + ".", "mal") : s === "partie" ? A.dit("Tout n'est pas dans le même état. " + (on ? "Finis l'ouverture, ou referme avec l'interrupteur." : "L'interrupteur remet tout d'accord."), "mal", on && x.pret ? '<button type="button" class="btn sm" data-finir="' + v + '">Finir l\'ouverture</button>' : "") : "") +
        '<dl class="kv">' + etatLigne("Paiement", e.vente == null ? illisible : e.vente ? badge("possible", "green") : badge("impossible", "gray")) +
        V.pages.map(([u, nom]) => etatLigne("Page " + esc(nom), !e.prep ? illisible : voilee(e.prep, u) ? badge("floue", "gray") : badge("visible", "green"))).join("") +
        etatLigne("Mails automatiques", !e.auto ? illisible : V.mails.length ? badge(n + " allumés sur " + V.mails.length, n === V.mails.length ? "green" : "gray") : '<span class="mut">suivent la vente tout seuls</span>') + "</dl></div>"; };
    const point = (c) => { const e = ETATS[c.etat] || INCONNU; return '<li class="pr-i pr-' + e[1] + '"><details><summary><i class="pr-r" title="' + esc(e[0]) + '">' + (c.etat === "vert" ? "✓" : "") + "</i><b>" + esc(c.texte) + "</b></summary><div>" + (POURQUOI[c.cle] ? "<p>" + esc(POURQUOI[c.cle]) + "</p>" : "") + (c.aide ? "<p>À faire : " + esc(c.aide) + "</p>" : "") +
      '<small class="mut">' + (c.ventes.length === VENTES.length ? "pour les deux ventes" : c.ventes[0] === "boutique" ? "pour la boutique" : "pour les tarifs") + "</small></div></details></li>"; };
    const bloc = (titre, C, resume, ouvert) => (C.length ? A.replier({ titre, resume, ouvert, cle: "pret-" + titre, corps: '<ul class="pr-l">' + C.map(point).join("") + "</ul>" }) : "");
    const toutes = noms.every((v) => S[v] === "ouverte"), une = noms.filter((v) => S[v] === "ouverte").map((v) => VT[v].nom);
    el.innerHTML = (bilan ? bilan : j.panne ? A.encadre("urg", "Le contrôle n'est pas disponible.", (j.panne === "absent" ? "La partie serveur de cette page n'est pas encore en ligne." : "Le serveur a répondu : " + esc(j.panne) + ".") + " Tant qu'il ne répond pas, rien ne peut s'ouvrir. Refermer reste possible.")
      : toutes ? A.encadre("ok", "Tout est ouvert : boutique et tarifs.", "Pages visibles, paiements possibles, mails allumés.")
      : !L.C.length ? A.encadre("urg", "Le serveur n'a rendu aucun contrôle.", "Rien ne peut s'ouvrir pour l'instant.")
      : manque.length ? A.encadre("urg", "Il manque " + manque.length + (manque.length > 1 ? " points obligatoires" : " point obligatoire") + " avant de tout ouvrir.", (une.length ? "Déjà ouvert : " + esc(une.join(", ")) + ". " : "") + "Touche un point de la liste pour voir quoi faire.")
      : A.encadre("ok", L.pret ? "Tout est prêt : tu peux ouvrir quand tu veux." : "Tous les points obligatoires sont remplis.", "Un interrupteur change tout d'un coup, après une confirmation. Tu peux revenir en arrière.")) +
      (L.C.length ? '<div class="pr-av"><p><b>' + ok.length + "</b> points prêts sur " + L.C.length + '</p><div class="vz-duo" role="img" aria-label="' + ok.length + " prêts, " + autres.length + " à surveiller, " + manque.length + ' manquants"><i style="flex:' + ok.length + ';background:var(--g3)"></i><i style="flex:' + autres.length + ';background:var(--g-orange)"></i><i style="flex:' + manque.length + ';background:var(--g-rouge)"></i></div><div class="vz-leg"><span><i style="background:var(--g3)"></i>' + ok.length + ' prêts</span><span><i style="background:var(--g-orange)"></i>' + autres.length + ' à surveiller</span><span><i style="background:var(--g-rouge)"></i>' + manque.length + " manquants</span></div></div>" : "") +
      '<div class="grid-2">' + noms.map(carte).join("") + "</div>" +
      bloc("Ce qui manque", manque, manque.length + (manque.length > 1 ? " points obligatoires" : " point obligatoire"), true) + bloc("À surveiller", autres, "n'empêche pas de vendre") + bloc("Déjà prêt", ok, ok.length + " sur " + L.C.length) +
      '<div class="barre-liste"><span class="mut tiny">Vérifié par le serveur à ' + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + '. Rien ne se coche à la main.</span><span class="sp"></span><button type="button" class="btn sm" id="prRelire">Revérifier</button></div>';
    bilan = "";
    el.querySelector("#prRelire").onclick = (ev) => { ev.currentTarget.disabled = true; A.rendus.pret(true).catch(A.erreur); };
    const agir = (b, v, ouvrir) => { b.onclick = async () => { b.disabled = true; try { await basculer(v, ouvrir); } catch (e) { A.erreur(e); } finally { b.disabled = false; } }; };
    el.querySelectorAll(".pr-int:not([disabled])").forEach((b) => agir(b, b.dataset.v, b.getAttribute("aria-checked") !== "true"));
    el.querySelectorAll("[data-finir]").forEach((b) => agir(b, b.dataset.finir, true));
  };
});
