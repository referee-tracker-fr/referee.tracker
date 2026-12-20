/* © 2026 Referee Tracker. Tous droits réservés. */
/* =====================================================
   b210 — APP DES STORES (App Store / Google Play, coquille Capacitor) : les outils propres au téléphone.
   DANS LE NAVIGATEUR, CE FICHIER NE FAIT RIEN : RT_NATIF.actif est faux, chaque outil répond « false » tout de suite
   et le code habituel de l'app continue comme avant.
   Dans l'app des stores (Capacitor), il remplace ce que le navigateur intégré ne sait pas faire :
   1. fichiers : enregistrer / partager (feuille de partage du téléphone) et ouvrir (lecteur du téléphone) ;
   2. liens : pages du site dans le navigateur intégré ; Waze, Booking, téléphone, SMS, mail, agenda hors de l'app ;
   3. notifications natives (Apple, Google) à la place des notifications web ;
   4. bouton « retour » d'Android : ferme la fenêtre ouverte, sinon revient à l'Accueil, sinon met l'app en arrière-plan ;
   5. session : copie dans les réglages de l'app (le système peut vider le stockage du navigateur intégré) ;
   6. version trop ancienne : écran « Mets à jour l'app » (réglage pub.stores).
   Extensions Capacitor utilisées (si une manque, l'outil se rabat sur le comportement normal) :
   Filesystem, Share, Browser, App, AppLauncher, Preferences, PushNotifications, FileOpener (communauté).
   Chargé AVANT rt-auth.js et app.js (index.html). Aucun secret ici.
   ===================================================== */
(function () {
  "use strict";
  const C = window.Capacitor;
  let actif = false;
  try { actif = !!(C && typeof C.isNativePlatform === "function" && C.isNativePlatform()); } catch (e) { actif = false; }
  if (!actif) { window.RT_NATIF = { actif: false, plateforme: "web", fichier: () => false, apercu: () => false, pdf: () => false, ouvrirLien: () => false }; return; }

  const plateforme = (typeof C.getPlatform === "function" && C.getPlatform()) || "";
  document.documentElement.classList.add("rt-store", "rt-natif", "rt-natif-" + plateforme);
  const SITE = "https://app.referee-tracker.fr/";
  const NOS_SITES = /^(app|www)\.referee-tracker\.fr$/i;
  const ext = nom => { const p = C.Plugins || {}; if (p[nom]) return p[nom]; try { return typeof C.isPluginAvailable === "function" && C.isPluginAvailable(nom) && typeof C.registerPlugin === "function" ? C.registerPlugin(nom) : null; } catch (e) { return null; } };
  // Message à l'écran : la bulle de l'app si elle existe (créée avec Mon profil), sinon la barre d'état.
  const dire = (m, err) => {
    try {
      if (typeof toast === "function" && document.getElementById("rtToast")) toast(m, !!err);
      else if (typeof setStatus === "function") setStatus(m, err ? "error" : "ok");
    } catch (e) {}
  };
  // Même app = même schéma et même hôte (capacitor://localhost sur iPhone, https://localhost sur Android).
  // (URL.origin vaut « null » pour un schéma inconnu comme capacitor: : on ne s'y fie pas.)
  const memeApp = u => u.protocol === location.protocol && u.host === location.host;
  const annule = e => /cancel|annul|abort|dismiss/i.test(String((e && (e.message || e.errorMessage || e.code)) || e || ""));

  /* ---------- 1. Fichiers ---------- */
  const nomPropre = (nom, defaut) => (String(nom || defaut || "document").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 120) || "document");
  const TYPES = { pdf: "application/pdf", csv: "text/csv", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", json: "application/json", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", txt: "text/plain" };
  // Type du fichier : celui du contenu s'il est précis, sinon celui de l'extension du nom (le lecteur du téléphone en a besoin).
  const typeDe = (nom, blob) => { const t = blob && blob.type ? blob.type.split(";")[0] : ""; return (t && t !== "application/octet-stream" ? t : "") || TYPES[(String(nom).split(".").pop() || "").toLowerCase()] || t || "application/octet-stream"; };
  function base64De(blob) {
    return new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).slice(String(r.result).indexOf(",") + 1)); r.onerror = () => ko(r.error || new Error("Lecture du fichier impossible")); r.readAsDataURL(blob); });
  }
  // Écrit le fichier dans le cache de l'app (effacé par le système quand il veut) et renvoie son adresse file://.
  async function ecrire(blob, nom) {
    const FS = ext("Filesystem"); if (!FS) throw new Error("Enregistrement de fichier indisponible");
    const data = await base64De(blob);
    const r = await FS.writeFile({ path: "rt-fichiers/" + nomPropre(nom), data, directory: "CACHE", recursive: true });
    return r && r.uri;
  }
  // Feuille de partage du téléphone : Enregistrer dans Fichiers, Mail, WhatsApp, Imprimer (iPhone)…
  async function partager(blob, nom) {
    const SH = ext("Share"); if (!SH) throw new Error("Partage indisponible sur cet appareil");
    const uri = await ecrire(blob, nom);
    try { await SH.share({ title: nomPropre(nom), files: [uri], dialogTitle: "Enregistrer ou partager" }); }
    catch (e) { if (!annule(e)) throw e; }
  }
  // Lecteur du téléphone (Aperçu sur iPhone, lecteur PDF par défaut sur Android). Sans l'extension : feuille de partage.
  async function lire(blob, nom) {
    const FO = ext("FileOpener");
    if (!FO) return partager(blob, nom);
    const uri = await ecrire(blob, nom);
    try { await FO.open({ filePath: uri, contentType: typeDe(nom, blob), openWithDefault: true }); }
    catch (e) { if (!annule(e)) return partager(blob, nom); }
  }
  const lancer = (travail, quoi) => { travail.catch(e => dire(quoi + " : " + ((e && e.message) || e), true)); return true; };
  // Renvoie true si l'app des stores s'en occupe ; false = le code habituel du navigateur continue.
  const fichier = (blob, nom) => (blob ? lancer(partager(blob, nom), "Partage impossible") : false);
  const apercu = (blob, nom) => (blob ? lancer(lire(blob, nom), "Ouverture impossible") : false);
  const pdf = (doc, nom) => { if (!doc || typeof doc.output !== "function") return false; return fichier(doc.output("blob"), nom); };

  // Message à envoyer (invitation d'un collègue) : feuille de partage du téléphone.
  const texte = t => { const SH = ext("Share"); return SH ? lancer(SH.share({ text: String(t) }).catch(e => { if (!annule(e)) throw e; }), "Partage impossible") : false; };

  /* ---------- 2. Liens ---------- */
  const EXT_FICHIER = /\.(pdf|png|jpe?g|webp|csv|xlsx|txt)$/i;
  async function navigateur(url) {
    const B = ext("Browser");
    if (B) { await B.open({ url }); return; }
    await externe(url, true);
  }
  // Hors de l'app : Waze, Booking, Maps (appli si installée), téléphone, SMS, mail.
  async function externe(url, dernierRecours) {
    const L = ext("AppLauncher");
    if (L) { await L.openUrl({ url }); return; }
    if (!dernierRecours && /^https?:/i.test(url) && ext("Browser")) { await ext("Browser").open({ url }); return; }
    window.location.href = url;   // Capacitor ouvre lui-même hors de l'app ce qui n'est pas l'app
  }
  async function fichierDistant(url, nom) {
    const r = await fetch(url, url.indexOf("blob:") === 0 ? undefined : { credentials: "omit" });
    if (!r.ok) throw new Error("Fichier introuvable (" + r.status + ")");
    await lire(await r.blob(), nom);
  }
  function ouvrirLien(url, opts) {
    let u; try { u = new URL(String(url || ""), location.href); } catch (e) { return false; }
    const o = opts || {};
    const nom = o.nom || decodeURIComponent((u.pathname.split("/").pop() || "document")).slice(0, 120);
    if (u.protocol === "blob:" || u.protocol === "data:") return lancer(fichierDistant(u.href, o.nom || "document.pdf"), "Ouverture impossible");
    if (/^(tel|sms|mailto|webcal):$/i.test(u.protocol)) return lancer(externe(u.href), "Ouverture impossible");
    if (!/^https?:$/i.test(u.protocol) && !memeApp(u)) return false;
    if (memeApp(u)) {
      // Fichier embarqué dans l'app (guide PDF…) : lu sur place, marche sans réseau.
      if (o.fichier || EXT_FICHIER.test(u.pathname)) return lancer(fichierDistant(u.href, nom), "Ouverture impossible");
      // Page de l'app (confidentialité, conditions…) : version en ligne, dans le navigateur intégré.
      return lancer(navigateur(SITE + u.pathname.replace(/^\/+/, "") + u.search + u.hash), "Ouverture impossible");
    }
    if (o.fichier || EXT_FICHIER.test(u.pathname)) return lancer(fichierDistant(u.href, nom).catch(() => navigateur(u.href)), "Ouverture impossible");
    if (NOS_SITES.test(u.hostname)) return lancer(navigateur(u.href), "Ouverture impossible");
    return lancer(externe(u.href), "Ouverture impossible");
  }
  // Tous les liens de l'app passent par ici (capture) : rien d'autre à changer dans les écrans.
  // preventDefault seulement : les autres écouteurs du lien (suivi des relances…) continuent de tourner.
  document.addEventListener("click", ev => {
    if (ev.defaultPrevented || ev.button > 0) return;
    const a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null; if (!a) return;
    const href = a.getAttribute("href") || "";
    if (!href || href.charAt(0) === "#" || /^javascript:/i.test(href)) return;
    let u; try { u = new URL(href, location.href); } catch (e) { return; }
    if (/^(tel|sms|mailto|webcal):$/i.test(u.protocol)) { if (ext("AppLauncher")) { ev.preventDefault(); ouvrirLien(u.href); } return; }
    if (memeApp(u) && a.target !== "_blank" && !a.hasAttribute("download") && !EXT_FICHIER.test(u.pathname)) return;   // navigation dans l'app
    if (ouvrirLien(u.href, { nom: a.getAttribute("download") || "" })) ev.preventDefault();
  }, true);

  /* ---------- 3. Notifications natives ---------- */
  // Rappels de match programmés par le téléphone (extension LocalNotifications) : marchent sans compte ni serveur.
  const LN = ext("LocalNotifications");
  const idDe = s => { let h = 0; for (const ch of String(s)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0; return Math.abs(h) % 2000000000 + 1; };
  let rappelsFaits = "";
  async function rappels(liste) {
    if (!LN || coupe()) return false;
    let p = {}; try { p = await LN.checkPermissions(); } catch (e) { return false; }
    if (p.display !== "granted") return false;
    const voulus = (liste || []).slice(0, 60).map(x => ({ id: idDe(x.cle), title: String(x.titre).slice(0, 80), body: String(x.texte).slice(0, 160), schedule: { at: x.quand, allowWhileIdle: true }, extra: { url: x.url || "" }, channelId: "rt" }));
    const empreinte = JSON.stringify(voulus.map(x => [x.id, x.schedule.at.getTime(), x.title, x.body]));
    if (empreinte === rappelsFaits) return true;
    try {
      const en = await LN.getPending(); if (en && en.notifications && en.notifications.length) await LN.cancel({ notifications: en.notifications.map(n => ({ id: n.id })) });
      if (voulus.length) await LN.schedule({ notifications: voulus });
      rappelsFaits = empreinte; return true;
    } catch (e) { return false; }
  }
  if (LN) {
    try {
      LN.addListener("localNotificationActionPerformed", a => ouvrirCible((a && a.notification && a.notification.extra && a.notification.extra.url) || ""));
      if (plateforme === "android" && typeof LN.createChannel === "function") LN.createChannel({ id: "rt", name: "Rappels de match", description: "La veille et 2 h avant le rendez-vous", importance: 4, visibility: 1 }).catch(() => {});
    } catch (e) {}
  }
  const PN = ext("PushNotifications");
  const PREFIXE = plateforme === "ios" ? "apns:" : "fcm:";
  let attenteJeton = null;
  const coupe = () => { try { return localStorage.getItem("rt_push_off") === "1"; } catch (e) { return false; } };
  const memo = () => { try { return localStorage.getItem("rt_push_endpoint") || ""; } catch (e) { return ""; } };
  const ouvrirCible = (url, essai) => {
    if (!url) return;
    if (typeof window.rtOuvrirLienNotif_ === "function") { window.rtOuvrirLienNotif_(String(url), false); return; }
    if ((essai || 0) < 60) setTimeout(() => ouvrirCible(url, (essai || 0) + 1), 250);   // app.js pas encore prêt
  };
  async function enregistrerJeton(jeton) {
    if (typeof PUSH === "undefined" || typeof SB === "undefined" || !SB.actif || coupe()) return;
    const ancien = memo(), neuf = PREFIXE + jeton;
    if (ancien === neuf) {
      let dernier = 0; try { dernier = Number(localStorage.getItem("rt_push_verif") || 0); } catch (e) {}
      if (Date.now() - dernier < 6 * 3600 * 1000) return;   // vérifié il y a moins de 6 h (comme le web)
      try { const l = await SB.get("push_subscriptions?select=endpoint&endpoint=eq." + encodeURIComponent(neuf)); if (Array.isArray(l) && l.length) { localStorage.setItem("rt_push_verif", String(Date.now())); return; } } catch (e) { return; }
    }
    // dejaRecree = true : un jeton natif ne se « recrée » pas comme un abonnement web.
    try { await PUSH._enregistrer({ endpoint: neuf, keys: { p256dh: "natif", auth: "natif" } }, true); }
    catch (e) { if (/non rattaché/i.test(String(e && e.message))) throw new Error("Ce téléphone reçoit déjà les notifications d'un autre compte : déconnecte-le d'abord sur ce téléphone."); throw e; }
    if (ancien && ancien !== neuf) { try { await SB.write("DELETE", "push_subscriptions?endpoint=eq." + encodeURIComponent(ancien)); } catch (e) {} }
  }
  // Demande le jeton au téléphone ; il arrive par l'écouteur « registration » (une seule demande à la fois).
  function jeton() {
    if (!PN) return Promise.reject(new Error("Notifications indisponibles"));
    if (attenteJeton) return attenteJeton;
    let ok, ko;
    const p = new Promise((a, b) => { ok = a; ko = b; });
    const t = setTimeout(() => { if (attenteJeton === p) attenteJeton = null; ko(new Error("Le téléphone n'a pas répondu, réessaie dans un instant")); }, 20000);
    p._ok = v => { clearTimeout(t); if (attenteJeton === p) attenteJeton = null; ok(v); };
    p._ko = e => { clearTimeout(t); if (attenteJeton === p) attenteJeton = null; ko(e); };
    attenteJeton = p;
    Promise.resolve().then(() => PN.register()).catch(e => p._ko(e));
    return p;
  }
  if (PN) {
    try {
      PN.addListener("registration", t => { const v = t && t.value; if (attenteJeton && attenteJeton._ok) attenteJeton._ok(v); else enregistrerJeton(v).catch(() => {}); });
      PN.addListener("registrationError", e => { if (attenteJeton && attenteJeton._ko) attenteJeton._ko(new Error((e && e.error) || "Enregistrement refusé par le téléphone")); });
      // Appui sur une notification (app ouverte, en arrière-plan ou fermée) : l'écran dont elle parle (b209).
      PN.addListener("pushNotificationActionPerformed", a => { const d = (a && a.notification && a.notification.data) || {}; ouvrirCible(d.url || d.lien || ""); });
      // App au premier plan : Android n'affiche rien tout seul ; un message dans l'app (l'iPhone affiche la bannière).
      PN.addListener("pushNotificationReceived", n => { if (plateforme !== "ios" && n) dire([n.title, n.body].filter(Boolean).join(" : ") || "Nouvelle notification"); });
      if (plateforme === "android" && typeof PN.createChannel === "function") PN.createChannel({ id: "rt", name: "Convocations et paiements", description: "Nouvelle convocation, annulation, paiement, rappel de la veille", importance: 4, visibility: 1 }).catch(() => {});
    } catch (e) { /* extension absente ou ancienne : pas de notifications natives */ }
  }
  const push = {
    dispo: () => !!(PN || LN),
    async etat() {
      if (!PN && LN) {   // sans notifications du serveur (pas encore branchées) : les rappels du téléphone
        let p = {}; try { p = await LN.checkPermissions(); } catch (e) {}
        if (p.display === "denied") return { ok: false, refuse: true, texte: "Refusées dans les réglages du téléphone : Réglages, Notifications, Referee Tracker." };
        return { ok: p.display === "granted" && !coupe(), refuse: false, texte: "Pas encore activées sur ce téléphone." };
      }
      if (!PN) return { ok: false, refuse: false, texte: "Notifications indisponibles sur cet appareil." };
      let p = {}; try { p = await PN.checkPermissions(); } catch (e) {}
      if (p.receive === "denied") return { ok: false, refuse: true, texte: "Refusées dans les réglages du téléphone : Réglages, Notifications, Referee Tracker." };
      const m = memo();
      return { ok: p.receive === "granted" && m.indexOf(PREFIXE) === 0 && !coupe(), refuse: false, texte: "Pas encore activées sur ce téléphone." };
    },
    async activer() {
      if (!PN && !LN) throw new Error("Notifications indisponibles sur cet appareil");
      try { localStorage.removeItem("rt_push_off"); localStorage.removeItem("rt_push_plus_tard"); } catch (e) {}
      if (LN) {
        let q = await LN.checkPermissions();
        if (q.display !== "granted") q = await LN.requestPermissions();
        if (q.display !== "granted") throw new Error("Autorisation refusée : Réglages du téléphone, Notifications, Referee Tracker");
        rappelsFaits = ""; try { if (typeof window.rappelsMatchs_ === "function") window.rappelsMatchs_(); } catch (e) {}
        if (!PN) return true;
      }
      let p = await PN.checkPermissions();
      if (p.receive !== "granted") p = await PN.requestPermissions();
      if (p.receive !== "granted") throw new Error("Autorisation refusée : Réglages du téléphone, Notifications, Referee Tracker");
      const v = await jeton();
      try { localStorage.removeItem("rt_push_verif"); } catch (e) {}
      await enregistrerJeton(v);
      return true;
    },
    async desactiver() {
      try { if (LN) { const en = await LN.getPending(); if (en && en.notifications && en.notifications.length) await LN.cancel({ notifications: en.notifications.map(n => ({ id: n.id })) }); rappelsFaits = ""; } } catch (e) {}
      const m = memo();
      if (m) { try { await SB.write("DELETE", "push_subscriptions?endpoint=eq." + encodeURIComponent(m)); } catch (e) {} }
      try { if (PN && typeof PN.unregister === "function") await PN.unregister(); } catch (e) {}
      try { localStorage.removeItem("rt_push_endpoint"); localStorage.removeItem("rt_push_verif"); } catch (e) {}
      return true;
    },
    // À l'ouverture et au retour sur l'app : jeton redemandé sans rien afficher (il peut changer) si l'arbitre a dit oui.
    async resync(raison) {
      try {
        if (!PN || typeof SB === "undefined" || !SB.actif || coupe()) return;
        const p = await PN.checkPermissions(); if (p.receive !== "granted") return;
        if (raison === "force") { try { localStorage.removeItem("rt_push_verif"); } catch (e) {} }
        else {
          let dernier = 0; try { dernier = Number(localStorage.getItem("rt_push_verif") || 0); } catch (e) {}
          if (memo().indexOf(PREFIXE) === 0 && Date.now() - dernier < 6 * 3600 * 1000) return;   // vérifié il y a moins de 6 h
        }
        await enregistrerJeton(await jeton());
      } catch (e) { /* silencieux, comme le web */ }
    },
    async detail() {
      const m = memo(); if (!m) return { ok: false, texte: "" };
      let tous = []; try { tous = await SB.get("push_subscriptions?select=endpoint,created_at&limit=20"); } catch (e) { tous = null; }
      if (tous === null) return { ok: true, texte: "Vérification serveur impossible (hors ligne ?)" };
      const present = Array.isArray(tous) && tous.some(x => x.endpoint === m);
      return { ok: present, texte: (present ? "Enregistré côté serveur" : "Abonnement absent côté serveur — appuie sur Activer") + " · " + tous.length + " appareil" + (tous.length > 1 ? "s" : "") };
    }
  };

  /* ---------- 4. Bouton « retour » d'Android ---------- */
  // 1) une fenêtre, une feuille, un menu ouverts : on la ferme (les écrans de l'app se ferment déjà avec « Échap ») ;
  // 2) une fenêtre obligatoire (accord, consentement) : rien ; 3) un autre onglet : l'Accueil ; 4) l'Accueil : arrière-plan.
  // Le geste a-t-il changé l'écran ? Vrai changement = un élément ajouté ou retiré, ou un attribut qui change de valeur.
  // Un simple texte réécrit à l'identique (compteur du panneau des notifications, refait à chaque « Échap ») ne compte pas.
  function changeEcran(geste) {
    const obs = new MutationObserver(() => {});
    obs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ["class", "hidden", "open", "style", "aria-hidden"] });
    try { geste(); } catch (e) {}
    const element = l => [...l].some(x => x.nodeType === 1);
    const vrais = obs.takeRecords().filter(r => r.type === "childList" ? (element(r.addedNodes) || element(r.removedNodes)) : r.target.getAttribute(r.attributeName) !== r.oldValue);
    obs.disconnect();
    return vrais.length > 0;
  }
  function retour() {
    // a) « Échap » : la plupart des fenêtres de l'app se ferment ainsi (Mon profil, notifications, brief, recherche…).
    if (changeEcran(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true })))) return;
    // b) Fenêtres à remplir obligatoirement (même liste que l'accord IA) : « retour » ne fait rien.
    const visible = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
    if ([...document.querySelectorAll("#rtOnb, #rtTour, #rtFiche, #rtMaintenance, #rtMfa, .rt-consent")].some(visible)) return;
    // c) Appui à côté : menus qui se ferment ainsi (menu « Plus » du téléphone).
    if (changeEcran(() => document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })))) return;
    if (typeof state !== "undefined" && state.activeTab && state.activeTab !== "accueil" && typeof setActiveTab === "function") { setActiveTab("accueil"); try { window.scrollTo({ top: 0 }); } catch (e) {} return; }
    const A = ext("App");
    if (A && typeof A.minimizeApp === "function") A.minimizeApp().catch(() => A.exitApp && A.exitApp());
    else if (A && typeof A.exitApp === "function") A.exitApp();
  }
  if (plateforme === "android") { try { const A = ext("App"); if (A) A.addListener("backButton", d => { if (d && d.canGoBack && window.history.length > 1) { window.history.back(); return; } retour(); }); } catch (e) {} }

  /* ---------- 5. Session : copie dans les réglages de l'app ---------- */
  // Le système peut vider le stockage du navigateur intégré (téléphone plein) : la session est recopiée à chaque
  // changement, et remise en place au démarrage si elle a disparu. Une déconnexion efface aussi la copie.
  const COPIES = ["rt_sb_session", "rt_session_email", "rt_session_since", "rt_derniere_activite"];
  const PR = ext("Preferences");
  if (PR && window.Storage) {
    const S = Storage.prototype, set0 = S.setItem, rem0 = S.removeItem, clr0 = S.clear;
    const copier = (k, v) => { try { (v == null ? PR.remove({ key: "rt." + k }) : PR.set({ key: "rt." + k, value: String(v) })).catch(() => {}); } catch (e) {} };
    const local = s => { try { return s === window.localStorage; } catch (e) { return false; } };
    S.setItem = function (k, v) { set0.call(this, k, v); if (local(this) && COPIES.indexOf(String(k)) >= 0) copier(String(k), v); };
    S.removeItem = function (k) { rem0.call(this, k); if (local(this) && COPIES.indexOf(String(k)) >= 0) copier(String(k), null); };
    S.clear = function () { clr0.call(this); if (local(this)) COPIES.forEach(k => copier(k, null)); };
    (async () => {
      let present = true; try { present = !!window.localStorage.getItem("rt_sb_session"); } catch (e) { return; }
      if (present) { COPIES.forEach(k => { try { const v = window.localStorage.getItem(k); if (v != null) copier(k, v); } catch (e) {} }); return; }   // 1re ouverture après mise à jour : copie faite
      let deja = ""; try { deja = sessionStorage.getItem("rt_natif_restaure") || ""; } catch (e) {}
      if (deja) return;
      const s = await PR.get({ key: "rt.rt_sb_session" }).catch(() => null);
      if (!s || !s.value) return;
      for (const k of COPIES) { const r = await PR.get({ key: "rt." + k }).catch(() => null); if (r && r.value != null) set0.call(window.localStorage, k, r.value); }
      try { sessionStorage.setItem("rt_natif_restaure", "1"); } catch (e) {}
      location.reload();   // une seule fois : l'app redémarre avec la session retrouvée
    })().catch(() => {});
  }

  /* ---------- 7. Achat Apple (iPhone seulement) ---------- */
  // Module natif RTAchats (CapacitorView.swift). Le reçu signé par Apple est vérifié par notre serveur (fonction achat-apple),
  // qui ouvre la formule ; la transaction n'est « terminée » chez Apple qu'après cet enregistrement (sinon Apple la représente).
  const RA = plateforme === "ios" ? ext("RTAchats") : null;
  const PRODUITS_APPLE = { essentiel: "fr.refereetracker.app.saison.essentiel", pro: "fr.refereetracker.app.saison.pro", elite: "fr.refereetracker.app.saison.elite" };
  async function serveurAchat(jws) {
    const t = await SB.token(); if (!t) throw new Error("Reconnecte-toi, puis réessaie.");
    const r = await fetch(SB_URL + "/functions/v1/achat-apple", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ jws }) });
    const o = await r.json().catch(() => ({}));
    if (!r.ok || !o.ok) throw new Error("Achat reçu, mais pas encore enregistré (" + (o.error || r.status) + "). Il sera repris automatiquement : ne paie pas une deuxième fois.");
    return o;
  }
  const achats = RA ? {
    PRODUITS: PRODUITS_APPLE,
    async produits() { const r = await RA.produits({ ids: Object.values(PRODUITS_APPLE) }); return (r && r.produits) || []; },
    async acheter(formule) {
      const compte = typeof rtSubDuJeton_ === "function" ? rtSubDuJeton_() : "";
      if (!compte) throw new Error("Reconnecte-toi, puis réessaie.");
      const r = await RA.acheter({ id: PRODUITS_APPLE[formule], compte });
      if (!r || r.etat !== "achete") return (r && r.etat) || "annule";
      await serveurAchat(r.jws);
      try { await RA.terminer({ transaction: r.transaction }); } catch (e) {}
      return "achete";
    },
    async restaurer() { const r = await RA.recus(); const l = (r && r.jws) || []; if (l.length) await serveurAchat(l); return l.length; }
  } : null;
  if (RA) {
    try { RA.addListener("recu", async d => { try { const o = await serveurAchat(d && d.jws); if (o.transactions && o.transactions[0]) RA.terminer({ transaction: o.transactions[0] }).catch(() => {}); if (window.rtAbonnement) window.rtAbonnement.charger(); } catch (e) {} }); } catch (e) {}
  }

  /* ---------- 6. Version trop ancienne ---------- */
  // Les anciennes versions restent sur les téléphones. Réglage « pub.stores » de config_globale :
  // { "min_build": 215, "lien_android": "https://play.google.com/…", "lien_ios": "https://apps.apple.com/…" }. Absent = rien.
  const tropVieille = (version, min) => { const m = /-b(\d+)$/.exec(String(version || "")); return !!m && Number(min) > 0 && Number(m[1]) < Number(min); };
  const lienStore = v => { const l = String((v && v["lien_" + plateforme]) || ""); return /^https:\/\/(play\.google\.com|apps\.apple\.com)\//.test(l) ? l : ""; };
  function majObligatoire(v) {
    if (document.getElementById("rtMajStore")) return;
    const d = document.createElement("div"); d.id = "rtMajStore"; d.className = "rt-consent"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
    d.innerHTML = '<div class="rt-consent-box"><h2>Mets à jour l\'app</h2><p>Cette version est trop ancienne pour fonctionner correctement. Installe la nouvelle depuis ' + (plateforme === "ios" ? "l'App Store" : "Google Play") + ' : tes données sont en sécurité.</p></div>';
    const l = lienStore(v);
    if (l) { const b = document.createElement("button"); b.type = "button"; b.className = "rt-btn"; b.textContent = "Mettre à jour"; b.addEventListener("click", () => ouvrirLien(l)); d.firstChild.appendChild(b); }
    document.body.appendChild(d);
  }
  const reglageStores = () => SB.get("config_globale?select=valeur&cle=eq.pub.stores&limit=1").then(l => (l && l[0] && l[0].valeur) || {}).catch(() => ({}));
  const verifierVersion = () => reglageStores().then(v => { if (tropVieille(window.RT_VERSION, v.min_build)) majObligatoire(v); });
  // Le moteur refuse cette version (SITE_OBSOLETE) : recharger ne servirait à rien, les fichiers sont dans l'app.
  const versionRefusee = () => reglageStores().then(majObligatoire);

  window.RT_NATIF = { actif: true, plateforme, SITE, texte, rappels, achats, pushServeur: !!PN, tropVieille, verifierVersion, versionRefusee, fichier, apercu, pdf, ouvrirLien, push, _retour: retour };
})();
