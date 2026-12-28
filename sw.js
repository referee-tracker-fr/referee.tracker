/* Referee Tracker — service worker : notifications push (PWA iPhone / Android / desktop)
   + b66 : cache de l'application (ouverture instantanée, lecture hors-ligne de la coquille).
   Les données (matchs, paiements) restent gérées par le site (localStorage) : rien d'autre n'est intercepté. */
const VERSION = "2026-12-28-b301";                  // même valeur que <meta name="rt-version"> (rt-deploy.sh la remplace)
const CACHE = "rt-" + VERSION;
const COQUILLE = ["./", "./index.html", "./rt-garde.js?v=" + VERSION, "./rt-marque.js?v=" + VERSION, "./app.js?v=" + VERSION, "./nouveautes.js?v=" + VERSION, "./rt-format.js?v=" + VERSION, "./rt-auth.js?v=" + VERSION, "./rt-decouverte.js?v=" + VERSION, "./rt-abonnement.js?v=" + VERSION, "./rt-fiches-zone.js?v=" + VERSION, "./rt-stats.js?v=" + VERSION, "./rt-xlsx.js?v=" + VERSION, "./rt-equipement.js?v=" + VERSION,
  "./style.css?v=" + VERSION, "./manifest.json?v=" + VERSION, "./favicon-32.png?v=" + VERSION, "./apple-touch-icon.png?v=" + VERSION,
  "./img/logo-icon.png?v=" + VERSION, "./img/icon-192.png", "./img/icon-512.png",
  // b211 — habillage OTM Tracker, lisible hors ligne aussi
  "./img/otm/logo-icon.png?v=" + VERSION, "./img/otm/favicon-32.png?v=" + VERSION, "./manifest-otm.json?v=" + VERSION,
  // b70 — polices et bibliothèques auto-hébergées (plus aucune requête tierce)
  "./fonts/fonts.css?v=2026-12-28-b301", "./fonts/montserrat-latin-500-normal.woff2", "./fonts/montserrat-latin-600-normal.woff2", "./fonts/montserrat-latin-700-normal.woff2", "./fonts/montserrat-latin-800-normal.woff2",
  "./fonts/jetbrains-mono-latin-500-normal.woff2", "./fonts/jetbrains-mono-latin-700-normal.woff2", "./vendor/leaflet.css", "./vendor/leaflet.js", "./vendor/chart.umd.min.js"];

/* b300 — un fichier servi par un serveur d'une autre version (mise en ligne en cours) n'est jamais gardé : l'app restait sur un mélange de deux versions. */
const bonneVersion = (r, v) => { const s = r.headers.get("X-RT-Version"); return !s || !/-b\d+$/.test(v || "") || s === v; };
self.addEventListener("install", e => {
  // b283 — sans les fichiers vitaux, la nouvelle version ne remplace pas l'ancienne (réseau instable pendant une mise à jour).
  const prendre = (c, u) => fetch(new Request(u, { cache: "reload" })).then(r => { if (!r.ok || !bonneVersion(r, VERSION)) throw new Error("pas prêt : " + u); return c.put(u, r); });
  const vital = u => /index\.html|\.js\?|style\.css/.test(u);
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(COQUILLE.map(u => vital(u) ? prendre(c, u) : prendre(c, u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("rt-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const memeOrigine = url.origin === self.location.origin;
  const police = memeOrigine && /^\/(fonts|vendor)\//.test(url.pathname);   // b70 : auto-hébergées
  if (!memeOrigine) return;                       // Supabase, Apps Script, API : jamais interceptés
  if (memeOrigine && url.searchParams.has("verif")) return;  // contrôle de version de l'app : toujours réseau
  // 1) Fichiers versionnés (?v=) et polices : cache d'abord (contenu immuable pour une version donnée).
  if (req.mode !== "navigate" && ((memeOrigine && url.searchParams.has("v")) || police)) {
    e.respondWith(caches.match(req, { ignoreVary: true }).then(hit => hit || fetch(req).then(r => {
      if (r && (r.ok || r.type === "opaque") && bonneVersion(r, url.searchParams.get("v"))) { const copie = r.clone(); caches.open(CACHE).then(c => c.put(req, copie)); }   // b283 — copie faite avant de rendre la réponse, sinon rien n'était gardé
      return r;
    })));
    return;
  }
  // 2) Pages et autres fichiers du site : réseau d'abord, cache en secours (hors-ligne).
  // b82 — pages : on revalide toujours auprès du serveur (sinon une ancienne version de l'admin peut rester affichée).
  // b163 — une adresse avec d'autres paramètres que ?v= (lien signé du questionnaire, ?recu=…) n'est jamais gardée en cache.
  const sansSecret = [...url.searchParams.keys()].every(k => k === "v");
  const page = req.mode === "navigate";
  const secours = () => caches.match(req, { ignoreSearch: page }).then(hit => hit || (page ? caches.match("./index.html") : undefined));
  const reseau = fetch(req, page ? { cache: "no-cache" } : undefined).then(r => {
    if (r && r.ok && sansSecret) { const copie = r.clone(); caches.open(CACHE).then(c => c.put(req, copie)); }
    return r;
  });
  // b283 — gymnase mal couvert : au bout de 6 s sans réponse, la page gardée s'ouvre (s'il y en a une ; sinon on attend le réseau).
  const tard = page ? new Promise(ok => setTimeout(ok, 6000)).then(secours).then(hit => hit || reseau) : reseau;
  e.respondWith(Promise.race([reseau, tard]).catch(secours));
});
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : "" }; }
  const titre = d.title || "Referee Tracker";
  e.waitUntil(self.registration.showNotification(titre, {
    body: d.body || "",
    icon: "./apple-touch-icon.png",
    badge: "./favicon-32.png",
    tag: d.tag || "rt",
    renotify: true,
    data: { url: d.url || "./" }
  }));
});
/* b211 — appui sur une notification : ouvrir CE dont elle parle (match, paiement, brief), pas seulement l'accueil.
   Avant : l'app déjà ouverte était mise au premier plan avec navigate(), qui ne change pas la page sur iPhone, et que la
   page ne relisait pas. Maintenant : la page ouverte reçoit l'adresse (message) ; si l'app était fermée, elle s'ouvre sur
   l'adresse, et la cible est aussi gardée 2 minutes (l'iPhone peut ouvrir l'app sur l'accueil : la page la redemande). */
const CIBLE_NOTIF_ = "./__rt-cible-notif";
self.addEventListener("notificationclick", e => {
  e.notification.close();
  let cible = (e.notification.data && e.notification.data.url) || "./";
  try { if (new URL(cible, self.location.href).origin !== self.location.origin) cible = "./"; } catch (err) { cible = "./"; }   // b163 — une notification n'ouvre que l'app
  e.waitUntil(caches.open("cible-notif").then(c => c.put(CIBLE_NOTIF_, new Response(JSON.stringify({ url: cible, t: Date.now() })))).catch(() => {})
    .then(() => self.clients.matchAll({ type: "window", includeUncontrolled: true }))
    .then(liste => {
      const c = liste.find(x => "focus" in x && /^\/(index\.html)?$/.test(new URL(x.url).pathname));   // b283 — l'app, pas l'admin ni une page légale
      if (c) { c.postMessage({ type: "rt-notif-ouvrir", url: cible }); return caches.open("cible-notif").then(k => k.delete(CIBLE_NOTIF_)).catch(() => {}).then(() => c.focus()); }
      return self.clients.openWindow(cible);
    }));
});
/* b211 — la page qui démarre demande la dernière notification touchée (moins de 2 minutes), une seule fois. */
self.addEventListener("message", e => {
  if (!e.data || e.data.type !== "rt-notif-cible?" || !e.source) return;
  e.waitUntil(caches.open("cible-notif").then(c => c.match(CIBLE_NOTIF_).then(r => r ? r.json() : null).then(d => c.delete(CIBLE_NOTIF_).then(() => d)))
    .catch(() => null)
    .then(d => e.source.postMessage({ type: "rt-notif-cible", url: d && Date.now() - d.t < 120000 ? d.url : null })));
});
/* b48 — l'OS a renouvelé l'abonnement : on en reprend un avec la même clé et on prévient
   la page (qui l'enregistre côté Supabase avec sa session). */
self.addEventListener("pushsubscriptionchange", e => {
  const ancien = e.oldSubscription;
  const cle = (ancien && ancien.options && ancien.options.applicationServerKey) || null;
  e.waitUntil((cle ? self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle }) : Promise.resolve(null))
    .catch(() => null)
    .then(() => self.clients.matchAll({ type: "window", includeUncontrolled: true }))
    .then(liste => { liste.forEach(c => c.postMessage({ type: "rt-push-changed" })); }));
});
