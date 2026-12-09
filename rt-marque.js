/* © 2026 Referee Tracker. Tous droits réservés.
   b189 — Socle des marques : tout ce qui dépend de la marque affichée (nom, couleurs, logo, icônes, signature)
   est regroupé ici. La marque est choisie d'après l'adresse du site :
     - app.referee-tracker.fr (et toute autre adresse)  → Referee Tracker
     - otm.referee-tracker.fr                            → OTM Tracker (officiels de table de marque), habillage à définir
   Après la connexion, la marque suit le profil (b191) : un OTM seul voit OTM Tracker, quelle que soit l'adresse.
   En local (localhost / 127.0.0.1), « ?marque=otm » permet d'essayer l'autre marque.
   Chargé sans « defer », juste avant les scripts de l'app : RT_MARQUE existe donc avant app.js. */
(function () {
  "use strict";

  const MARQUES = {
    rt: {
      id: "rt",
      nom: "Referee Tracker",                 // nom long : titres, messages, PDF
      nomCourt: "Referee",                    // nom court (icône de l'écran d'accueil, manifest.json)
      nomMajuscules: "REFEREE TRACKER",       // en-tête des PDF
      entete: ["Referee", "Tracker"],         // titre du bandeau : 1er mot + 2e mot (le 2e est mis en couleur par style.css)
      fichier: "referee-tracker",             // début des noms de fichiers exportés
      signature: "L'équipe Referee Tracker",  // fin des messages envoyés aux arbitres
      couleurs: {
        principale: "#0B1F3B",                // barre du téléphone (theme-color) et fond de l'icône
        marine: "#0A1F44",                    // --navy-900 de style.css
        accent: "#E4002B",                    // --red de style.css
        or: "#F5B400"                         // --gold de style.css
      },
      logo: "./img/logo-icon.png",            // logo du bandeau
      icones: {
        favicon: "./favicon-32.png",
        apple: "./apple-touch-icon.png",
        i192: "./img/icon-192.png",
        i512: "./img/icon-512.png"
      },
      manifeste: "./manifest.json"
    },
    // OTM Tracker : valeurs PROVISOIRES, identiques à Referee Tracker. À DÉFINIR (nom court, couleurs, logo, icônes, manifeste).
    otm: {
      id: "otm",
      aDefinir: true,
      nom: "Referee Tracker",                 // à définir : « OTM Tracker »
      nomCourt: "Referee",                    // à définir
      nomMajuscules: "REFEREE TRACKER",       // à définir
      entete: ["Referee", "Tracker"],         // à définir
      fichier: "referee-tracker",             // à définir
      signature: "L'équipe Referee Tracker",  // à définir
      couleurs: { principale: "#0B1F3B", marine: "#0A1F44", accent: "#E4002B", or: "#F5B400" },   // à définir
      logo: "./img/logo-icon.png",            // à définir
      icones: { favicon: "./favicon-32.png", apple: "./apple-touch-icon.png", i192: "./img/icon-192.png", i512: "./img/icon-512.png" },   // à définir
      manifeste: "./manifest.json"            // à définir
    }
  };

  /* b191 — ordre de choix : essai en local (?marque=otm), puis la marque retenue à la dernière connexion
     (« rt_marque », posée d'après le profil : OTM seul → otm), puis l'adresse du site. */
  function choisir_() {
    const hote = String(location.hostname || "").toLowerCase();
    if (hote === "localhost" || hote === "127.0.0.1") {
      const essai = new URLSearchParams(location.search).get("marque");
      if (essai && MARQUES[essai]) return essai;
    }
    try { const memo = localStorage.getItem("rt_marque"); if (memo && MARQUES[memo]) return memo; } catch (e) {}
    if (/^otm\./.test(hote)) return "otm";
    return "rt";
  }

  const geler_ = o => { Object.values(o).forEach(v => { if (v && typeof v === "object") geler_(v); }); return Object.freeze(o); };
  Object.keys(MARQUES).forEach(k => geler_(MARQUES[k]));

  /* Applique la marque à la page. On ne touche qu'à ce qui diffère de la page telle qu'elle est :
     pour Referee Tracker, rien ne change (mêmes adresses, même cache). */
  const chemin_ = u => String(u || "").split("?")[0].replace(/^\.\//, "");
  const meta_ = (nom, valeur) => { const m = document.querySelector('meta[name="' + nom + '"]'); if (m && m.content !== valeur) m.content = valeur; };
  const lien_ = (sel, adresse) => { const l = document.querySelector(sel); if (l && adresse && chemin_(l.getAttribute("href")) !== chemin_(adresse)) l.setAttribute("href", adresse); };

  function appliquer_(marque) {
    window.RT_MARQUE = marque;
    if (document.title !== marque.nom) document.title = marque.nom;
    meta_("author", marque.nom);
    meta_("copyright", "© 2026 " + marque.nom);
    meta_("apple-mobile-web-app-title", marque.nom);
    meta_("theme-color", marque.couleurs.principale);
    lien_('link[rel="manifest"]', marque.manifeste);
    lien_('link[rel="icon"]', marque.icones.favicon);
    lien_('link[rel="apple-touch-icon"]', marque.icones.apple);
    const logo = document.querySelector(".brand-logo");
    if (logo && chemin_(logo.getAttribute("src")) !== chemin_(marque.logo)) logo.setAttribute("src", marque.logo);
    const h1 = document.querySelector(".brand-text h1");
    if (h1) {
      const [mot1, mot2] = marque.entete;
      const span = h1.querySelector("span");
      if (h1.firstChild && h1.firstChild.nodeType === 3 && h1.firstChild.nodeValue !== mot1) h1.firstChild.nodeValue = mot1;
      if (span && span.textContent !== mot2) span.textContent = mot2;
    }
  }
  appliquer_(MARQUES[choisir_()]);

  /* b191 — après la connexion, l'app indique la marque du compte (OTM seul → « otm », sinon « rt »).
     Retenue sur l'appareil pour la prochaine ouverture ; l'essai local ?marque= reste prioritaire. */
  window.rtMarqueSuivre = function (id) {
    if (!MARQUES[id]) return;
    try { localStorage.setItem("rt_marque", id); } catch (e) {}
    const hote = String(location.hostname || "").toLowerCase();
    if ((hote === "localhost" || hote === "127.0.0.1") && new URLSearchParams(location.search).get("marque")) return;
    if (window.RT_MARQUE !== MARQUES[id]) appliquer_(MARQUES[id]);
  };
})();
