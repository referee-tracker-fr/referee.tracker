/* Banc de l'admin : planning, publicités, aperçus des mails (revue du 26/12/2026, lot 4), EN AJOUT. Tout est INVENTÉ, rien ne part nulle part.
   ?ads=absent = aucune régie reliée ; ?ads=erreur = Meta refuse ; ?ads=ancien = serveur pas à jour ; ?depot=ancien = dépôt des visuels pas en ligne ; ?clubs=non = aucun club.
   Mêmes formes de réponse que SUPABASE/edge/admin/ads.ts. */
(function () {
  "use strict";
  const P = new URLSearchParams(location.search), suivant = window.fetch, J = 864e5, now = Date.now(), jour = (n) => new Date(now + n * J).toISOString().slice(0, 10);
  const rendre = (o, st) => new Response(o === null ? null : JSON.stringify(o), { status: st || 200, headers: { "Content-Type": "application/json" } }), c = (depense, impressions, clics, inscriptions) => ({ depense, impressions, clics, inscriptions });
  const ligne = (id, n, canal, statut, titre, plus) => Object.assign({ id, date: jour(n), heure: "12:00", canal, statut, titre, texte: "", lien: "", budget: 0 }, plus);
  const club = (id, nom, lieu, etat, n, plus) => Object.assign({ id, nom, lieu, contact: "contact" + id + "@exemple.fr", moyen: "mail", etat, note: "", le: n == null ? "" : jour(n) }, plus);
  const clubs = [club("k1", "BC Exemple Nord", "CD67", "a_contacter"), club("k2", "Union Inventée <b>Est</b>", "CD67", "a_contacter", null, { contact: "12 rue des Essais", moyen: "courrier" }), club("k3", "Basket Club du Banc", "CD68", "contacte", -4), club("k4", "AS Démonstration", "CD67", "contacte", -23, { note: "Voir avec le responsable des officiels" }),
    club("k5", "Étoile de Test", "CD54", "contacte", -40, { relances: 2 }), club("k6", "Élan Fictif", "CD57", "repondu", -3, { note: "Veut une affiche pour la salle" }), club("k7", "Stade Imaginaire", "CD67", "relais", -30)];
  window.__banc.clubs = P.get("clubs") === "non" ? [] : clubs;
  if (!localStorage.getItem("rt_admin_comm")) localStorage.setItem("rt_admin_comm", JSON.stringify({ clubs: window.__banc.clubs, liste: [ligne("b1", 1, "instagram", "idee", "Montrer le bilan de fin de saison <b>à échapper</b>"), ligne("b2", 3, "mail_arbitres", "pret", "Rappel : relire ton profil"), ligne("b3", -2, "site", "publie", "Nouvelle page OTM"),
    ligne("b4", -20, "pub_meta", "publie", "Rentrée des arbitres", { budget: 100 }), ligne("b5", -12, "pub_tiktok", "publie", "Essai TikTok", { budget: 40, depense: 38.5, impressions: 5200, clics: 61 })] }));
  const campagnes = [Object.assign({ plateforme: "pub_meta", id: "1", nom: "Rentrée des arbitres", etat: "active", debut: jour(-20), fin: null, avant: c(40, 9000, 120, 8) }, c(82.4, 21400, 390, 24)),
    Object.assign({ plateforme: "pub_google", id: "2", nom: "Recherche : suivi arbitre", etat: "active", debut: jour(-60), fin: null, avant: c(55, 3100, 210, 12) }, c(61.15, 3900, 260, 19)), Object.assign({ plateforme: "pub_google", id: "3", nom: "Feuille de marque <i>test</i>", etat: "pause", debut: jour(-15), fin: jour(-5), avant: c(0, 0, 0, 0) }, c(12, 800, 22, 1))];
  const ADS = P.get("ads") || "", ok = (k) => ({ etat: "ok", devise: "EUR", n: campagnes.filter((x) => (k === "google") === (x.plateforme === "pub_google")).length });
  const mail = (t) => "<!doctype html><body style='font-family:sans-serif;padding:24px'><h1>" + t + "</h1><p>Mail d'exemple du banc.</p><script>parent.document.title='FUITE'<\/script></body>";
  window.fetch = async function (url, init) {
    const u = String(url && url.url ? url.url : url), m = ((init && init.method) || "GET").toUpperCase(); let b = {}; try { b = init && typeof init.body === "string" ? JSON.parse(init.body) : {}; } catch (e) { b = {}; }
    if (/\/functions\/v1\/admin$/.test(u) && b.action === "ads.lire") return ADS === "ancien" ? rendre({ ok: false, error: "Action inconnue" }, 400)
      : ADS === "absent" ? rendre({ ok: true, sources: { google: { etat: "absent", manque: ["GOOGLE_ADS_CLIENT"] }, meta: { etat: "absent", manque: ["META_ADS_JETON", "META_ADS_COMPTE"] } }, campagnes: [] })
      : ADS === "erreur" ? rendre({ ok: true, sources: { google: ok("google"), meta: { etat: "erreur", erreur: "Meta refuse la clé (secret META_ADS_JETON à refaire)" } }, campagnes: campagnes.slice(1) }) : rendre({ ok: true, sources: { google: ok("google"), meta: ok("meta") }, campagnes });
    if (/\/functions\/v1\/admin$/.test(u) && b.action === "com.depot") return P.get("depot") === "ancien" ? rendre({ ok: false, error: "Action inconnue" }, 400) : rendre({ ok: true, envoi: "https://jlstedchnmdteazuqbly.supabase.co/storage/v1/object/upload/sign/com/banc?token=banc", adresse: "https://jlstedchnmdteazuqbly.supabase.co/storage/v1/object/public/com/banc." + ({ "image/png": "png", "video/mp4": "mp4" }[b.type] || "jpg") });
    if (m === "PUT" && /\/upload\/sign\/com\//.test(u)) { (window.__banc.depots = window.__banc.depots || []).push({ taille: init.body.size, type: init.body.type }); return rendre({ Key: "com/banc" }); }
    if (/\/functions\/v1\/boutique$/.test(u) && b.action === "admin.apercu") return rendre({ ok: true, mails: ["lancee", "fabrication", "relais", "livraison", "nouvelles", "retard", "avis", "incident", "remboursement", "annulation", "sav"].map((t, i) => Object.assign({ type: t, sujet: "Objet du mail " + t, texte: "Texte inventé." }, i % 2 ? {} : { html: mail(t) })) });
    if (/\/rest\/v1\/rpc\/rt_automatismes$/.test(u)) { const r = await suivant(url, init); if (!r.ok) return r; const j = await r.json(); if (Array.isArray(j.taches) && !j.taches.some((t) => t.nom === "com-publier")) j.taches.push({ nom: "com-publier", actif: P.get("com") !== "arret", statut: "succeeded", dernier: new Date(now - 12e4).toISOString() }); return rendre(j); }
    return suivant(url, init);
  };
})();
