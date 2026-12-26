/* Referee Tracker — interface d'administration « super admin » (b69).
   Accès : compte présent dans la table `admins` + double authentification (TOTP, session aal2).
   Toutes les lectures et écritures passent par l'Edge Function « admin » (clé service côté serveur), qui journalise chaque action.
   Vanilla JS, aucune dépendance. Trois espaces (Application, Arbitres, REF CLIPS) : voir SECTIONS et le menu de admin.html. Banc local : tests/banc-admin/. */
"use strict";
(function () {
  const SB_URL = "https://jlstedchnmdteazuqbly.supabase.co";
  const SB_KEY = "sb_publishable_B1w244FrkzbIn-SZ-T_z8w_4HVg9stb";   // clé publique (publiable par conception)
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const voir = (id) => ["vLogin", "vMfa", "vAdmin"].forEach((v) => $(v).classList.toggle("hidden", v !== id));
  const fmt = (d) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—");
  const fmtD = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—");
  const euro = (n) => (Number(n) || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + " %" : "—");
  // b71 — minutes d'utilisation → « 1 h 05 » / « 12 min »
  // b200 — arrondi (avant : « 12.5 min » ou « 1 h 15.5 »)
  const minutesTxt = (m) => { m = Math.round(Number(m) || 0); if (!m) return "—"; if (m < 60) return m + " min"; return Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0"); };
  const depuis = (d) => { if (!d) return "jamais"; const h = (Date.now() - new Date(d)) / 36e5; return h < 1 ? "il y a " + Math.round(h * 60) + " min" : h < 48 ? "il y a " + Math.round(h) + " h" : "il y a " + Math.round(h / 24) + " j"; };
  const heures = (d) => (d ? (Date.now() - new Date(d)) / 36e5 : Infinity);
  // b219 — historique « avant → après » : seulement les champs qui ont changé, avec leur nom de Paramètres quand il est connu.
  function changements(cle, avant, apres) {
    if (!avant || !apres || typeof avant !== "object" || typeof apres !== "object" || Array.isArray(avant)) return resumeValeur(avant);
    const sch = ((OUTILS.reglages && OUTILS.reglages.schemas) || []).find((x) => x.cle === cle), nom = (k) => ((sch && sch.groupes.flatMap((g) => g[1]).find((c) => c.k === k)) || {}).l || k;
    const court = (x) => (x == null || x === "" ? "vide" : x === true ? "oui" : x === false ? "non" : typeof x === "object" ? (Array.isArray(x) ? x.length + " élément(s)" : "…") : String(x).length > 40 ? String(x).slice(0, 40) + "…" : String(x));
    // Un niveau d'objets imbriqués est déplié (« cd67 › Loisir : 17 → 18 ») ; au-delà, « … ».
    const plat = (o) => { const r = {}; Object.keys(o || {}).forEach((k) => { const v = o[k]; if (v && typeof v === "object" && !Array.isArray(v)) Object.keys(v).forEach((j) => (r[k + " › " + j] = v[j])); else r[k] = v; }); return r; };
    const Av = plat(avant), Ap = plat(apres), K = [...new Set(Object.keys(Av).concat(Object.keys(Ap)))].filter((k) => JSON.stringify(Av[k]) !== JSON.stringify(Ap[k]));
    return K.length ? K.slice(0, 8).map((k) => "<b>" + esc(nom(k)) + "</b> : " + esc(court(Av[k])) + " → " + esc(court(Ap[k]))).join("<br>") + (K.length > 8 ? "<br>et " + (K.length - 8) + " autre(s)" : "") : '<span class="mut">aucun changement</span>';
  }
  // Adresse e-mail plausible (sans ?, &, espace…) avant d'en faire un lien mailto : une adresse piégée ne peut pas ajouter un destinataire caché.
  const mailSur = (m) => /^[^\s@?&#=<>"',;]+@[^\s@?&#=<>"',;]+\.[a-z]{2,}$/i.test(String(m || ""));
  // Nom lisible d'un appareil d'après son navigateur (« iPhone · Safari ») au lieu de la chaîne technique complète.
  function appareilCourt(ua) {
    const u = String(ua || ""), os = /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Android" : /Macintosh|Mac OS X/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : /Linux/.test(u) ? "Linux" : "";
    const nav = /Edg\//.test(u) ? "Edge" : /Firefox|FxiOS/.test(u) ? "Firefox" : /Chrome|CriOS/.test(u) ? "Chrome" : /Safari/.test(u) ? "Safari" : "";
    return [os, nav].filter(Boolean).join(" · ") || "appareil";
  }
  // b158 — historique des réglages lisible : une ligne par rubrique (« cd67 : Loisir 18 · U11-U13 20 … ») au lieu du JSON brut
  const resumeValeur = (v) => {
    const court = (x) => (x == null ? "—" : typeof x === "object" ? (Array.isArray(x) ? x.length + " élément(s)" : Object.keys(x).length + " réglage(s)") : String(x));
    if (!v || typeof v !== "object") return esc(court(v));
    const L = Object.entries(v), lignes = L.slice(0, 4).map(([k, x]) => '<div><b>' + esc(k) + "</b> : " + esc(x && typeof x === "object" && !Array.isArray(x)
      ? Object.entries(x).slice(0, 4).map(([a, y]) => a + " " + court(y)).join(" · ") + (Object.keys(x).length > 4 ? " …" : "") : court(x)) + "</div>");
    return lignes.join("") + (L.length > 4 ? '<div class="mut">+ ' + (L.length - 4) + " autre(s)</div>" : "");
  };
  // b157 — dernière activité réelle : le plus récent entre la dernière identification et la dernière utilisation de l'app (session restée ouverte)
  const vuLe = (u) => { const a = (u.usage || {}).derniere_activite, b = u.derniere_connexion; return !a ? b || "" : !b ? a : (new Date(a) > new Date(b) ? a : b); };
  const vuTxt = (d) => (d ? fmt(d) + " · " + depuis(d) : "jamais");
  /* b172 — le nom officiel de la fédération contient déjà le prénom (« REBHOLZ CLEMENT ») : on ne le répète pas.
     shortcut: un nom de famille identique au prénom (« Martin MARTIN ») est réduit au prénom ; à affiner si le cas se présente. */
  const sansAcc_ = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const nomFamille = (p) => { const pre = new Set(sansAcc_(p && p.prenom).split(/[\s-]+/).filter(Boolean));
    return String((p && p.nom_ffbb) || "").trim().split(/\s+/).filter((w) => !sansAcc_(w).split("-").filter(Boolean).every((x) => pre.has(x))).join(" "); };
  const nomSansDoublon = (t) => { const vus = new Set(); return String(t || "").trim().split(/\s+/).filter((w) => {
    const parts = sansAcc_(w).split("-").filter(Boolean), neuf = parts.some((x) => !vus.has(x)); parts.forEach((x) => vus.add(x)); return neuf; }).join(" "); };
  const nomDe = (p, email) => (p && (p.prenom || p.nom_ffbb)) ? [p && p.prenom, nomFamille(p)].filter(Boolean).join(" ") : (email || "—");
  const zonesTxt = (z) => { z = z || {}; return [z.cd, z.ligue, z.cf ? "CF" : ""].filter(Boolean).join(" · ") || "—"; };
  // b163 (audit sécurité) — une cellule qui commence par = + - @ (sauf un vrai nombre) est lue comme une formule par Excel :
  // on la neutralise avec une apostrophe. Un arbitre choisit son prénom, ses contacts, ses messages : ils finissent dans ces exports.
  const csvCel = (c) => { let v = String(c == null ? "" : c); if (/^[=+\-@\t\r]/.test(v) && !/^[+-]?\d[\d\s.,]*$/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const csv = (lignes, nom) => {
    const t = lignes.map((l) => l.map(csvCel).join(";")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + t], { type: "text/csv;charset=utf-8" })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const copier = (t) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error("Presse-papiers indisponible"))).then(() => toast("Copié ✓", "ok"), (e) => toast(e.message, "err"));

  // ---------- session / auth (conservé b62) ----------
  // b121 — compte admin dédié (adresse « it » du domaine) : session à part (STORE_ADMIN), sans toucher à celle de l'app.
  // b125 — plus de repli sur la session de l'app : un compte arbitre non admin rendait l'admin vide, sans sortie possible.
  const STORE_ADMIN = "rt_admin_session";
  const cleSession = () => STORE_ADMIN;
  const session = () => { try { return JSON.parse(localStorage.getItem(cleSession()) || "null"); } catch (e) { return null; } };
  const sauver = (s, cle) => { try { localStorage.setItem(cle || cleSession(), JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600) })); } catch (e) {} };
  const claims = (t) => { try { let b = t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "="; return JSON.parse(atob(b)); } catch (e) { return {}; } };
  // b200 — un seul renouvellement de session à la fois : les lectures parties ensemble attendent le même (avant : chacune renouvelait)
  let renouvellement = null;
  async function jeton() {
    const s = session();
    if (!s || !s.refresh_token) throw new Error("AUTH_REQUIRED");
    if (s.expires_at - Math.floor(Date.now() / 1000) > 60) return s.access_token;
    if (!renouvellement) renouvellement = (async () => {
      const r = await fetch(SB_URL + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error("AUTH_REQUIRED");
      sauver(j); return j.access_token;
    })().finally(() => { renouvellement = null; });
    return renouvellement;
  }
  async function auth(chemin, methode, corps) {
    const t = await jeton();
    const r = await fetch(SB_URL + "/auth/v1/" + chemin, { method: methode || "GET", headers: { apikey: SB_KEY, Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: corps ? JSON.stringify(corps) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) throw new Error("AUTH_REQUIRED");
    if (!r.ok) throw new Error(j.msg || j.error_description || j.message || "Erreur " + r.status);
    return j;
  }
  let enCours = 0;
  async function admin(action, extra) {
    enCours++; $("chargement").classList.remove("hidden");
    try {
      const t = await jeton();
      const r = await fetch(SB_URL + "/functions/v1/admin", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ action }, extra || {})) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 || r.status === 403) throw new Error("AUTH_REQUIRED");
      if (!r.ok || j.ok === false) throw new Error(j.error || "Erreur " + r.status);
      return j;
    } finally { if (--enCours <= 0) { enCours = 0; $("chargement").classList.add("hidden"); } }
  }
  // b195 — catalogue de la boutique : géré par la fonction « boutique » (elle contrôle chaque fiche et facture d'après elles).
  // Une fiche refusée renvoie la liste des erreurs à afficher (e.erreurs).
  async function boutiqueFn(action, extra) {
    enCours++; $("chargement").classList.remove("hidden");
    try {
      const t = await jeton();
      const r = await fetch(SB_URL + "/functions/v1/boutique", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ action }, extra || {})) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 || r.status === 403) throw new Error("AUTH_REQUIRED");
      if (!r.ok || j.ok === false) { const e = new Error(j.error === "FICHE" ? (j.erreurs || []).join(" ") : j.error || "Erreur " + r.status); e.erreurs = j.erreurs || null; throw e; }
      return j;
    } finally { if (--enCours <= 0) { enCours = 0; $("chargement").classList.add("hidden"); } }
  }

  // ---------- double authentification ----------
  let facteur = null;
  async function preparerMfa() {
    const u = await auth("user");
    $("qui").textContent = u.email || "";
    const verifies = (u.factors || []).filter((f) => f.factor_type === "totp" && f.status === "verified");
    if (claims(session().access_token).aal === "aal2") return true;
    voir("vMfa"); setTimeout(() => { try { $("code").focus(); } catch (e) {} }, 60);
    if (verifies.length) { facteur = verifies[0].id; $("mfaEnroll").classList.add("hidden"); }
    else {
      for (const f of (u.factors || []).filter((f) => f.status !== "verified")) { try { await auth("factors/" + f.id, "DELETE"); } catch (e) {} }
      const e = await auth("factors", "POST", { factor_type: "totp", friendly_name: "Admin Referee Tracker" });
      facteur = e.id;
      // b74 — QR généré en local depuis l'URI otpauth (le SVG brut de Supabase ne s'affichait pas dans un <img>).
      let src = "";
      try { const q = qrcode(0, "M"); q.addData(e.totp.uri); q.make(); src = q.createDataURL(6, 12); }
      catch (x) { src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(String(e.totp.qr_code || "").replace(/^data:image\/svg\+xml;utf-8,/, "")); }
      $("qr").innerHTML = '<img alt="QR code" width="240" height="240" style="background:#fff;padding:8px;border-radius:8px" src="' + esc(src) + '">';
      $("secret").textContent = e.totp.secret;
      $("mfaEnroll").classList.remove("hidden");
      $("mfaTxt").textContent = "Puis saisis le code à 6 chiffres :";
    }
    return false;
  }
  let mfaEnCours = false;   // b200 — le code part une seule fois (validation automatique au 6e chiffre puis Entrée l'envoyaient deux fois)
  $("btnCode").addEventListener("click", async () => {
    if (mfaEnCours) return;
    $("mfaMsg").textContent = "";
    mfaEnCours = true; $("btnCode").disabled = true;
    try {
      const code = $("code").value.replace(/\D/g, "");
      if (code.length !== 6) throw new Error("6 chiffres attendus");
      const ch = await auth("factors/" + facteur + "/challenge", "POST", {});
      const s = await auth("factors/" + facteur + "/verify", "POST", { challenge_id: ch.id, code });
      sauver(s);
      demarrer();
    } catch (e) { $("mfaMsg").textContent = e.message; }
    finally { mfaEnCours = false; $("btnCode").disabled = false; }
  });
  $("code").addEventListener("keydown", (e) => { if (e.key === "Enter") $("btnCode").click(); });
  $("code").addEventListener("input", (e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); e.target.value = v; if (v.length === 6) $("btnCode").click(); });   // b157 — validé tout seul au 6e chiffre

  // ---------- UI génériques ----------
  let toastT = null;
  function toast(txt, type) { const t = $("toast"); t.textContent = txt; t.className = "toast " + (type || ""); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add("hidden"), 3200); }
  function erreur(e) { const m = $("msg"); m.textContent = e && e.message ? e.message : String(e); m.classList.remove("hidden"); if (/AUTH_REQUIRED/.test(m.textContent)) sortir("Session expirée ou compte sans accès admin : reconnecte-toi."); }
  function effacerMsg() { $("msg").classList.add("hidden"); }
  let dlgAnnuler = null;   // callback d'annulation du dialogue courant (✕ ou Échap)
  function dialogue(titre, html, apres) { dlgAnnuler = null; $("dlgTitre").textContent = titre; $("dlgBody").innerHTML = html; if (!$("dlg").open) $("dlg").showModal(); if (apres) apres($("dlgBody")); }
  const fermerDlg = () => { dlgAnnuler = null; try { $("dlg").close(); } catch (e) {} };
  const annulerDlg = () => { const f = dlgAnnuler; fermerDlg(); if (f) f(); };
  $("dlgClose").addEventListener("click", annulerDlg);
  $("dlg").addEventListener("cancel", (e) => { e.preventDefault(); annulerDlg(); });
  function confirmer(titre, texte, libelle, danger) {
    return new Promise((res) => {
      dialogue(titre, "<p>" + texte + '</p><div class="dlg-actions"><button class="btn" id="cNon">Annuler</button><button class="btn ' + (danger ? "danger" : "pri") + '" id="cOui">' + esc(libelle || "Confirmer") + "</button></div>", (b) => {
        b.querySelector("#cNon").onclick = () => { fermerDlg(); res(false); };
        b.querySelector("#cOui").onclick = () => { fermerDlg(); res(true); };
        dlgAnnuler = () => res(false);
      });
    });
  }
  function saisir(titre, texte, placeholder, valide, libelle, valeur) {   // b236 : valeur = déjà remplie (facultatif)
    return new Promise((res) => {
      dialogue(titre, "<p>" + texte + '</p><input id="sVal" placeholder="' + esc(placeholder || "") + '" value="' + esc(valeur || "") + '" autocomplete="off"><p id="sErr" class="err tiny"></p><div class="dlg-actions"><button class="btn" id="sNon">Annuler</button><button class="btn pri" id="sOui">' + esc(libelle || "Valider") + "</button></div>", (b) => {
        const inp = b.querySelector("#sVal"); inp.focus();
        const go = () => { const v = inp.value.trim(); const err = valide ? valide(v) : null; if (err) { b.querySelector("#sErr").textContent = err; return; } fermerDlg(); res(v); };
        b.querySelector("#sNon").onclick = () => { fermerDlg(); res(null); };
        b.querySelector("#sOui").onclick = go; inp.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
        dlgAnnuler = () => res(null);
      });
    });
  }
  const badge = (txt, cl) => '<span class="badge ' + (cl || "") + '">' + esc(txt) + "</span>";
  const badgeStatut = (s) => ({ actif: badge("actif", "green"), inscrit: badge("inscrit", "orange"), moteur_pret: badge("moteur prêt", "gold"), suspendu: badge("suspendu", "red"),
    attente: badge("attente", "blue"), recue: badge("reçue", "orange"), moteur_attribue: badge("moteur en route", "blue"), moteur_cree: badge("moteur créé", "gold"), prete: badge("prête", "green"), erreur: badge("erreur", "red"),
    Ouvert: badge("Ouvert", "red"), "En cours": badge("En cours", "orange"), "Fermé": badge("Fermé", "green") }[s] || badge(s || "—"));
  const ouiNon = (v) => (v ? badge("oui", "green") : badge("non", "gray"));
  const API_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/;
  // b285 — MOTEUR CENTRAL (bascule annoncée par Clément le 26/12). Un arbitre servi par le programme commun du serveur a pour adresse de moteur
  // celle de « mc-api », et son état publié porte moteur = "central" (MOTEUR-CENTRAL/base/43-etat.sql). L'admin acceptait seulement une adresse Google.
  const MC_URL = SB_URL + "/functions/v1/mc-api", apiOk = (u) => API_RE.test(u) || u === MC_URL;
  /** Vrai pour un moteur de la liste (x.etat), un profil (x.api_url, x.moteur_etat) ou un compte (x.profil). */
  const estCentral = (x) => { const p = (x && x.profil) || x || {}, e = p.etat || p.moteur_etat || {}; return e.moteur === "central" || p.central === true || p.api_url === MC_URL; };
  const RECEP_RE = /^[a-z0-9._-]+@referee-tracker\.fr$/;

  // Tableau triable + filtrable. cols: [{t: titre, k: clé de tri (fn ou nom), r: rendu(row) → html, cl}] ; rows: objets ; recherche sur texte(row).
  function tableau(cible, cols, rows, opts) {
    opts = opts || {}; let tri = opts.tri || null, sens = opts.sens || 1;
    const texte = opts.texte || ((r) => JSON.stringify(r).toLowerCase());
    const val = (r, c) => (typeof c.k === "function" ? c.k(r) : r[c.k]);
    function rendre() {
      const q = (opts.recherche ? opts.recherche() : "").toLowerCase().trim();
      let l = rows.filter((r) => !q || texte(r).includes(q));
      if (opts.filtre) l = l.filter(opts.filtre);
      if (tri) { const c = cols.find((x) => x.t === tri); if (c) l.sort((a, b) => { const x = val(a, c), y = val(b, c); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "fr")) * sens; }); }
      cible.innerHTML = '<div class="tbl"><table><thead><tr>' + cols.map((c) => '<th data-tri="' + esc(c.t) + '" class="' + (c.cl || "") + (tri === c.t ? (sens > 0 ? " asc" : " desc") : "") + '">' + esc(c.t) + "</th>").join("") + "</tr></thead><tbody>" +
        (l.length ? l.map((r, i) => '<tr data-i="' + rows.indexOf(r) + '"' + (opts.clic ? ' class="clic"' : "") + ">" + cols.map((c) => '<td class="' + (c.cl || "") + '">' + c.r(r) + "</td>").join("") + "</tr>").join("") : '<tr><td colspan="' + cols.length + '" class="vide">' + esc(opts.vide || "Aucun résultat") + "</td></tr>") +
        "</tbody></table></div>" + '<p class="mut tiny tbl-foot">' + l.length + " / " + rows.length + " ligne(s)</p>";
      cible.querySelectorAll("th[data-tri]").forEach((th) => th.addEventListener("click", () => { if (tri === th.dataset.tri) sens = -sens; else { tri = th.dataset.tri; sens = 1; } rendre(); }));
      if (opts.clic) cible.querySelectorAll("tr.clic").forEach((tr) => tr.addEventListener("click", (ev) => { if (ev.target.closest("button,a,input,label")) return; opts.clic(rows[Number(tr.dataset.i)]); }));
      if (opts.action) cible.querySelectorAll("button[data-act]").forEach((b) => b.addEventListener("click", () => opts.action(b.dataset.act, rows[Number(b.closest("tr").dataset.i)], b)));
    }
    rendre(); const t = { rendre, cible }; tablesVues.add(t); return t;
  }
  const tablesVues = new Set();   // b200 — tous les tableaux dessinés : la recherche filtre ceux de la page affichée
  function barres(serie, cl) { // [{l: libellé, v: valeur}] → barres verticales CSS
    const max = Math.max(1, ...serie.map((s) => s.v));
    const dense = serie.length > 14, pas = Math.ceil(serie.length / 8);   // b268 : 31 barres avec chiffre et date chacune = illisible
    return '<div class="bars' + (dense ? " dense" : "") + '">' + serie.map((s, i) => '<div class="b ' + (cl || "") + '" title="' + esc(s.l + " : " + s.v) + '">' + (dense ? "" : "<b>" + esc(s.v) + "</b>") + '<i style="height:' + Math.max(2, Math.round((s.v / max) * 100)) + '%"></i><span>' + (dense && i % pas ? "" : esc(s.l)) + "</span></div>").join("") + "</div>";
  }
  function hbarres(serie, fmtV, cl) { // barres horizontales
    const max = Math.max(1, ...serie.map((s) => s.v));
    return '<div class="hbars">' + serie.map((s) => '<span class="lbl" title="' + esc(s.l) + '">' + esc(s.l) + '</span><span class="trk"><i class="' + (s.cl || cl || "") + '" style="width:' + Math.round((s.v / max) * 100) + '%"></i></span><span class="val">' + esc(fmtV ? fmtV(s.v) : s.v) + "</span>").join("") + "</div>";
  }

  // ---------- navigation ----------
  // Une page = une adresse (#moteurs, #paiements…), un titre ici, une <section id="sec-…"> dans admin.html et un rendu (rendus.x).
  const SECTIONS = { accueil: "Accueil", services: "Abonnements et services", dons: "Dons solidaires", usage: "Temps d'écran", seo: "Référencement", site: "Site vitrine", messages: "Envois aux arbitres", communication: "Dans l'app", config: "Paramètres", tickets: "Tickets", sante: "Santé", moteurs: "Moteurs", journal: "Journal d'audit",
    arbitres: "Arbitres", fiches: "Fiches par zone", inscriptions: "Inscriptions", agenda: "Matchs à venir", paiements: "Paiements", alertes: "Alertes", qualite: "Qualité des données", tech: "Performances & erreurs", appstats: "Utilisation", cockpit: "Indicateurs", analyses: "Analyses", userstats: "Tableau des arbitres", assistant: "Assistant IA", synthese: "Synthèse et rapports", suivi: "Arbitres à relancer", docs: "Registre des documents", bord: "Tableau de bord comparé", finance: "Finance : grand livre, trésorerie, objectif", apps: "Applications", rapports: "Rapports de la semaine et du mois",
    boutique: "Commandes de la boutique", atelier: "À faire (atelier)", bqsav: "Service client de la boutique", catalogue: "Catalogue", bqstock: "Stock", bqpromos: "Codes promo", bqreglages: "Réglages de la boutique" };
  // b203 — MENU PAR MODULES (remplace les 3 « espaces ») : une entrée du menu = un module ; ses pages sont des onglets en haut de l'écran.
  // Les adresses ne changent pas : le module se déduit de la page. { g } = titre de groupe dans le menu.
  const MODULES = [
    // b246 (D39, prototype ETUDES-2026-12-20/admin-v2 validé par Clément) : 9 groupes, une entrée par métier, façon Shopify.
    // Les adresses des pages ne changent pas ; seuls leur rangement et les noms changent. Les icônes sont dessinées par ICONES (clé ou couleur « # »).
    // b261 (retours de Clément du 23/12) — pas de titre de groupe au-dessus de l'accueil ; KPI et Assistant IA en haut ; « Boutique » au lieu de « Ventes » ;
    // l'Atelier n'est plus un sous-menu du flocage ; les tickets ont leur propre entrée pour ne pas être oubliés.
    { id: "accueil", ic: "accueil", nom: "Accueil", pages: ["accueil"] },
    // b269 (retours du 24/12) — Activité et Temps d'écran réunis (le second est un sous-menu du premier) ; le tableau des arbitres part dans
    // Referee Tracker ; « Rapports » (jour, semaine, mois, Excel et PowerPoint) arrive ici, à la place de « Semaine et mois » de l'assistant.
    { id: "kpi", ic: "analyses", nom: "KPI et analyses", pages: ["bord", "cockpit", "analyses", "appstats", "usage", "rapports"] },
    { id: "ia", ic: "ia", nom: "Assistant IA", pages: ["synthese", "assistant"] },
    { g: "Boutique" },
    { id: "ventes", ic: "commandes", nom: "Commandes", pages: ["boutique"] },
    { id: "clients", ic: "abonnes", nom: "Clients", pages: ["clients"] },
    { id: "factures", ic: "facture", nom: "Factures clients", pages: ["factures"] },
    { id: "sav", ic: "mails", nom: "Service client", pages: ["bqsav", "retours"] },
    { id: "promos", ic: "promos", nom: "Codes promo", pages: ["bqpromos"] },
    { id: "expedition", ic: "expedition", nom: "Expédition", pages: ["colis", "bqexped"] },
    { g: "Catalogue et stock" },
    { id: "catalogue", ic: "catalogue", nom: "Catalogue", pages: ["catalogue", "bqstock"] },
    { id: "stock", ic: "inventaire", nom: "Inventaire", pages: ["articles", "mouvements"] },
    { id: "codes", ic: "codes", nom: "Scanner et étiquettes", pages: ["station", "materiel"] },
    { g: "Production et achats" },
    { id: "production", ic: "production", nom: "Atelier", pages: ["atelier", "of"] },
    { id: "achats", ic: "achats", nom: "Fournisseurs", pages: ["bqfourn", "bons"] },
    { g: "Logiciels" },
    { id: "rt", ic: "#257de0", nom: "Referee Tracker", pages: ["apps", "arbitres", "inscriptions", "fiches", "userstats", "abos", "suivi", "moteurs", "qualite", "agenda", "paiements", "alertes", "messages"] },
    { id: "otm", ic: "#0FB5AE", nom: "OTM Tracker", pages: ["otm", "otmoff", "otmact", "otmniv", "otmabo", "otmsav"] },
    { id: "clips", ic: "#f2a600", nom: "REF CLIPS", pages: ["rcaccueil", "rcusage", "rcarbitres", "rccodes", "rcvideos", "rctech", "rcsignal"] },
    { id: "tickets", ic: "tickets", nom: "Tickets", pages: ["tickets"] },
    { g: "Argent" },
    // b282 (retour de Clément du 26/12 : « revoir toute la rubrique comptabilité ») — une seule rubrique, rangée comme les logiciels de comptabilité
    // (Pennylane, QuickBooks, Indy) : tableau de bord, recettes, dépenses, déclarations, trésorerie, documents. Avant : deux modules qui se recoupaient.
    { id: "compta", ic: "finance", nom: "Comptabilité", pages: ["ca", "recettes", "charges", "services", "compta", "cloture", "finance", "docs", "dons"] },
    { id: "pret", ic: "controle", nom: "Prêt à vendre", pages: ["pret"] },   // b283 : l'état de la bascule vers la vraie vente, donné par le serveur
    { g: "Site web" },
    { id: "site", ic: "site", nom: "Site web", pages: ["site", "sitetxt", "seo"] },
    // b268 — la communication est un thème à elle seule (retour du 23/12). b281 (retour du 26/12) : UN seul planning, qui montre tout avec une
    // couleur par type ; les pages qui n'étaient que ce planning filtré (réseaux, e-mails prévus, WhatsApp et SMS) sont retirées.
    { g: "Communication" },
    { id: "comm", ic: "communication", nom: "Planning", pages: ["comm"] },
    { id: "reseaux", ic: "abonnes", nom: "Publications à valider", pages: ["compub"] },
    { id: "pubs", ic: "promos", nom: "Ads (publicités)", pages: ["compubs"] },
    { id: "emailing", ic: "mails", nom: "E-mails et app", pages: ["commails", "communication"] },
    { id: "clubs", ic: "catalogue", nom: "Clubs", pages: ["comclubs"] },
    { g: "Contrôle" },
    { id: "config", ic: "controle", nom: "Centre de contrôle", pages: ["config", "auto", "bqreglages"] },
    { id: "tech", ic: "tech", nom: "Santé technique", pages: ["sante", "tech", "journal"] }
  ];
  // b246 — icônes du menu (traits simples, même style que le prototype) ; une clé inconnue affiche la clé telle quelle.
  const ICONES = {
    accueil: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z", communication: "M4 5h16v10H9l-5 4zM8 9h8M8 12h5", tickets: "M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM10 7v12", analyses: "M4 20V11M10 20V5M16 20v-6M22 20H2",
    commandes: "M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z", expedition: "M2 6h11v10H2zM13 10h4l4 3v3h-8M5 19a1.6 1.6 0 1 0 .1 0M17 19a1.6 1.6 0 1 0 .1 0",
    achats: "M3 4h2l2.5 11h11L21 7H6.5M9 20h.1M18 20h.1", inventaire: "M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10",
    codes: "M4 5v14M7 5v14M10 5v14M14 5v14M16 5v14M20 5v14", finance: "M17 6.5A7 7 0 1 0 17 17.5M4 10h9M4 14h9",
    declarer: "M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8", controle: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4",
    mails: "M3 5h18v14H3zM3 6l9 7 9-7", abonnes: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6",
    catalogue: "M3 12V4h8l10 10-8 8zM7.5 8h.1", promos: "M19 5L5 19M7 7h.1M17 17h.1", production: "M4 20h16M6 20V10h12v10M9 10V6h6v4M12 3v3",
    facture: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6", ia: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z", site: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18", tech: "M3 12h4l3-7 4 14 3-7h4",
  };
  const icone = (k) => k && k[0] === "#" ? '<i class="nav-pt" style="background:' + esc(k) + '" aria-hidden="true"></i>'
    : ICONES[k] ? '<svg class="nav-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONES[k] + '"/></svg>' : '<i aria-hidden="true">' + esc(k) + "</i>";

  // b261 — une ligne sous le titre pour les pages dont Clément a demandé « c'est quoi ? » (jamais plus d'une phrase ou deux).
  const AIDE = {
    factures: "Les factures de tes clients de la boutique (numérotées par Stripe) et les avoirs. Tes factures d'achat se déposent dans Comptabilité › Dépenses.",
    bqpromos: "Codes de réduction de la boutique (vêtements, sifflets). Ils ne s'appliquent pas encore aux abonnements.",
    colis: "Une commande arrive ici quand toutes ses pièces sont floquées. Avec Boxtal branché, « Expédier » crée et imprime l'étiquette.",
    bqexped: "La marche à suivre tant que Boxtal n'est pas branché : l'étiquette s'achète sur le site du transporteur.",
    bqstock: "Ce que le site peut encore vendre pour les sifflets et cordons. Le textile est fabriqué à la commande.",
    articles: "Ce que tu as physiquement en stock : quantités, seuils, valeur.",
    mouvements: "Le journal de chaque entrée et sortie de stock (réception, fabrication, expédition, rebut). Il sert à retrouver une erreur et à justifier le stock.",
    materiel: "Les planches d'étiquettes à imprimer et le réglage de la douchette.",
    atelier: "Chaque commande payée passe par 4 étapes : commander chez le fournisseur, recevoir, floquer, expédier.",
    of: "Une carte par pièce à presser : réglages, 3 contrôles, puis « Floquée » ou « Ratée » (une pièce ratée est recommandée toute seule).",
    bons: "Tes commandes chez les fournisseurs : envoyées, reçues, en retard.",
    inscriptions: "Les demandes d'accès à l'app tant qu'elle est sur liste. Cette page disparaîtra à l'ouverture au public.",
    abos: "Qui paie quoi : formule, état, prochaine échéance.",
    suivi: "Les arbitres qui n'ont pas ouvert l'app ou dont l'essai se termine : à relancer.",
    paiements: "Les indemnités que les arbitres attendent de leurs comités (leurs données, pas tes recettes).",
    alertes: "Ce que le moteur n'a pas réussi à lire dans les convocations. Pour corriger : la fiche de l'arbitre.",
    ca: "Tout ce qui rentre (boutique, abonnements, App Store) et tout ce qui sort, sur la période choisie.",
    recettes: "Le chiffre d'affaires mois par mois et le livre des recettes (chaque facture, chaque avoir).",
    charges: "Ce que tu paies : cotisations URSSAF à prévoir, frais par poste, dépenses notées.",
    docs: "Les pièces et les exports pour l'expert-comptable.",
    moteurs: "Chaque arbitre a un moteur qui lit ses convocations toutes les 5 minutes. Vert : à l'heure. Orange : en retard. Rouge : arrêté.",
    bord: "Les chiffres de la marque, période contre période : chiffre d'affaires, abonnements, boutique, charges, résultat.",
    tickets: "Les problèmes et idées envoyés par les arbitres depuis l'app.",
    sante: "Un moteur par arbitre lit ses convocations : ici, lesquels tournent et lesquels sont en retard.",
    tech: "Chiffres techniques de toute la plateforme (Referee Tracker et OTM Tracker) : moteurs, base, erreurs, coût de l'IA.",
    journal: "Chaque action faite dans l'admin, par qui et quand. Rien ne s'efface.",
    rapports: "Les chiffres du jour, de la semaine ou du mois, comparés à la période d'avant. À télécharger en Excel ou en PowerPoint.",
  };
  // Nom court de chaque page dans les onglets de son module.
  const ONGLETS = { fiches: "Fiches par zone", compub: "À valider", commails: "E-mails", recettes: "Recettes", charges: "Dépenses", comm: "Planning", mails: "Mails automatiques", retours: "Retours et échanges", clients: "Clients", materiel: "Régler la douchette", colis: "Colis", of: "Flocage des pièces", articles: "Stock", mouvements: "Mouvements", station: "Scanner", bons: "Bons passés", bqfourn: "Fiches fournisseurs", bqexped: "Envoyer à la main (secours)", abos: "Abonnements", apps: "Vue d'ensemble", config: "Réglages", auto: "Automatismes", journal: "Journal d'audit", site: "Pages du site", sitetxt: "Modifier une page", seo: "Référencement", assistant: "Poser une question", synthese: "Synthèse du jour", rapports: "Rapports", ca: "Tableau de bord", compta: "Déclarations", cloture: "Clôture du mois", finance: "Trésorerie", bord: "Chiffres clés", docs: "Documents", suivi: "À relancer", boutique: "Commandes", atelier: "Commandes à fabriquer", bqsav: "Demandes des clients", catalogue: "Produits", bqstock: "Quantités en vente", bqpromos: "Codes promo", bqreglages: "Boutique", accueil: "Aujourd'hui", cockpit: "Indicateurs", analyses: "Analyses", arbitres: "Arbitres et OTM", inscriptions: "Inscriptions", userstats: "Tableau des arbitres", qualite: "Qualité des données", appstats: "Utilisation de l'app", usage: "Temps d'écran",
    agenda: "Matchs à venir", paiements: "Paiements", alertes: "Alertes", messages: "Envois", communication: "Dans l'app", tickets: "Tickets", sante: "Santé", moteurs: "Moteurs", tech: "Performances & erreurs", services: "Abonnements et services", dons: "Dons solidaires",
    rcaccueil: "Vue d'ensemble", rcusage: "Utilisation", rcarbitres: "Utilisateurs", rccodes: "Codes et thèmes", rcvideos: "Vidéos et exports", rctech: "Versions et erreurs", rcsignal: "Signalements", otm: "Vue d'ensemble", otmoff: "Officiels de table", otmact: "Activité", otmniv: "Niveaux et rôles", otmabo: "Abonnements", otmsav: "Tickets" };
  // b253 (D39, retour « logiciels pauvres, un onglet par sujet ») — une sous-page n'apparaît dans le menu que lorsque son sujet (ou elle-même) est ouvert.
  const SOUS_PAGES = { abos: ["suivi"], moteurs: ["qualite", "agenda"], appstats: ["usage"], arbitres: ["inscriptions"], colis: ["bqexped"], station: ["materiel"], charges: ["services"] };
  const parentDe = (p) => Object.keys(SOUS_PAGES).find((k) => SOUS_PAGES[k].includes(p));
  const liensPages = (mod, sec, span) => { const ouvert = parentDe(sec) || sec, lien = (p, cls) => '<a href="#' + esc(p) + '" data-page="' + esc(p) + '" class="' + cls + (p === sec ? " active" : "") + (p === ouvert && p !== sec ? " ouvert" : "") + '"' + (p === sec ? ' aria-current="page"' : "") + ">" + (span ? "<span>" : "") + esc(ONGLETS[p] || SECTIONS[p]) + (span ? "</span>" : "") + '<b class="nav-count"></b></a>';
    return mod.pages.filter((p) => !parentDe(p)).map((p) => lien(p, "") + (p === ouvert ? (SOUS_PAGES[p] || []).map((q) => lien(q, "sous2")).join("") : "")).join(""); };
  const estPage = (k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(SECTIONS, k);
  const moduleDe = (sec) => MODULES.find((m) => m.pages && m.pages.includes(sec)) || MODULES.find((m) => m.pages);
  // Pastilles du menu : ce qui attend une action, page par page. Le module affiche le total de ses pages.
  // « arbitres » est un simple effectif : il reste sur son onglet et ne gonfle pas la pastille du module.
  const compteurs = {}, COMPTE_INFO = { arbitres: true };
  function compter(page, n) { compteurs[page] = n || ""; majCompteurs(); }
  function majCompteurs() {
    MODULES.forEach((m) => { if (!m.pages) return; const b = document.querySelector('#nav a[data-mod="' + m.id + '"] .nav-count'); if (!b) return;
      b.textContent = m.pages.reduce((t, p) => t + (COMPTE_INFO[p] ? 0 : Number(compteurs[p]) || 0), 0) || ""; });
    // b255 — un sujet replié porte aussi les compteurs de ses sous-pages (ex. Abonnements : les abonnés à relancer)
    document.querySelectorAll("#sousNav a[data-page], #nav .nav-sous a[data-page]").forEach((a) => { const p = a.dataset.page; let n = Number(compteurs[p]) || 0;
      if (SOUS_PAGES[p] && !a.parentElement.querySelector('a.sous2[data-page="' + SOUS_PAGES[p][0] + '"]')) n += SOUS_PAGES[p].reduce((t, q) => t + (COMPTE_INFO[q] ? 0 : Number(compteurs[q]) || 0), 0);
      a.querySelector(".nav-count").textContent = n || ""; });
    // b281 : une rubrique pliée montre le total de ses modules, pour qu'aucune alerte ne soit cachée
    document.querySelectorAll("#nav button.nav-g").forEach((b) => { b.querySelector(".nav-count").textContent = [...b.nextElementSibling.querySelectorAll("a[data-mod] > .nav-count")].reduce((t, x) => t + (Number(x.textContent) || 0), 0) || ""; });
    document.dispatchEvent(new Event("rt-compteurs"));   // b216 : tuiles « Mes activités » de l'accueil
  }
  function dessinerMenu() {
    const caches = regle("admin.interface").masques || [], vus = MODULES.filter((m) => m.g || m.id === "accueil" || m.id === "config" || !caches.includes(m.id));   // b213 : modules masqués par réglage
    // b281 (retour de Clément du 26/12) — chaque rubrique est un bouton qui se plie : les 8 rubriques tiennent à l'écran sans défiler.
    // Ouverte : la rubrique de la page affichée (naviguer) et celles que Clément a ouvertes (gardées dans ce navigateur). Pliée, elle porte le total de ses compteurs.
    const lien = (m) => '<a href="#' + esc(m.pages[0]) + '" data-mod="' + esc(m.id) + '" title="' + esc(m.nom) + '">' + icone(m.ic) + "<span>" + esc(m.nom) + '</span><b class="nav-count"></b></a>';
    const G = [{ g: "", L: [] }]; vus.forEach((m) => { if (m.g) G.push({ g: m.g, L: [] }); else G[G.length - 1].L.push(m); });
    let ouvertes = []; try { ouvertes = JSON.parse(localStorage.getItem("rt_admin_menu") || "[]"); } catch (e) { ouvertes = []; }
    $("nav").innerHTML = G.filter((x) => x.L.length).map((x) => (!x.g ? x.L.map(lien).join("")
      : '<button type="button" class="nav-g" data-g="' + esc(x.g) + '" aria-expanded="' + ouvertes.includes(x.g) + '"><span>' + esc(x.g) + '</span><b class="nav-count"></b><i class="nav-chev" aria-hidden="true"></i></button><div class="nav-bloc' + (ouvertes.includes(x.g) ? "" : " plie") + '" data-g="' + esc(x.g) + '">' + x.L.map(lien).join("") + "</div>")).join("");
    $("nav").querySelectorAll("button.nav-g").forEach((b) => (b.onclick = () => plierRubrique(b.dataset.g)));
  }
  // ouvrir = true / false ; absent = inverser. La mémoire ne garde que les rubriques ouvertes à la main.
  function plierRubrique(g, ouvrir, memoriser) {
    const b = [...document.querySelectorAll("#nav button.nav-g")].find((x) => x.dataset.g === g), bloc = b && b.nextElementSibling; if (!bloc) return;
    const o = ouvrir == null ? bloc.classList.contains("plie") : ouvrir; bloc.classList.toggle("plie", !o); b.setAttribute("aria-expanded", String(o));
    if (memoriser === false) return;
    try { const L = new Set(JSON.parse(localStorage.getItem("rt_admin_menu") || "[]")); if (o) L.add(g); else L.delete(g); localStorage.setItem("rt_admin_menu", JSON.stringify([...L])); } catch (e) { /* stockage refusé : le menu marche quand même */ }
  }
  // b213 — réglages décrits dans admin-reglages.js, lus partout par regle("admin.atelier").stock_bas (valeurs d'origine si rien n'est enregistré).
  const REGLES = {}, regle = (cle) => REGLES[cle] || {};
  const cache = {}; let courant = null;
  /* b200 — après une modification d'un compte (fiche, inscription, suspension, alertes…) : toutes les listes qui peuvent
     en dépendre sont relues à la prochaine visite, et la page affichée est rafraîchie (la fiche ouverte reste ouverte). */
  const invalider = (rafraichir) => {
    ["arbitres", "inscriptions", "userstats", "moteurs", "tickets", "alertesG", "paiements", "journal", "kpi", "analyses", "agenda", "usage"].forEach((k) => { cache[k] = null; });
    if (rafraichir !== false && courant && rendus[courant] && courant !== "accueil") Promise.resolve().then(() => rendus[courant](true)).catch(erreur);
  };
  const rendus = {};
  async function naviguer(force) {
    const h = (location.hash || "#accueil").slice(1).split("/"); const sec = estPage(h[0]) && rendus[h[0]] ? h[0] : "accueil";   // b203 : une adresse inconnue (« #toString »…) ramène à l'accueil
    const avant = courant; courant = sec; effacerMsg(); if (!$("drawer").classList.contains("hidden")) fermerDrawer();   // b86 : changer de section ferme la fiche
    // b203 — le module de la page est allumé dans le menu ; ses pages s'affichent en onglets (rien si le module n'a qu'une page)
    const mod = moduleDe(sec), sn = $("sousNav");
    document.querySelectorAll("#nav a").forEach((a) => { const on = a.dataset.mod === mod.id; a.classList.toggle("active", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    sn.innerHTML = mod.pages.length > 1 ? liensPages(mod, sec, false) : "";
    sn.classList.toggle("hidden", mod.pages.length < 2);
    // b245 (D38) — comme les logiciels de gestion (Shopify, Erplain, QuickBooks) : le module ouvert se déplie dans le menu de gauche
    // avec ses pages ; sur grand écran, ce sous-menu remplace la rangée d'onglets (gardée sur tablette et téléphone).
    document.querySelectorAll("#nav .nav-sous").forEach((x) => x.remove());
    const lienMod = document.querySelector('#nav a[data-mod="' + mod.id + '"]');
    // b281 : la rubrique de la page s'ouvre ; les autres se replient, sauf celles que Clément a ouvertes lui-même (gardées en mémoire)
    { let gardees = []; try { gardees = JSON.parse(localStorage.getItem("rt_admin_menu") || "[]"); } catch (e) { gardees = []; }
      const active = lienMod && lienMod.parentElement.classList.contains("nav-bloc") ? lienMod.parentElement.dataset.g : "";
      document.querySelectorAll("#nav .nav-bloc").forEach((x) => plierRubrique(x.dataset.g, x.dataset.g === active || gardees.includes(x.dataset.g), false)); }
    if (lienMod && mod.pages.length > 1) lienMod.insertAdjacentHTML("afterend", '<div class="nav-sous">' + liensPages(mod, sec, true) + "</div>");
    const ongletActif = sn.querySelector("a.active");   // sur téléphone, la rangée d'onglets défile : l'onglet ouvert reste visible
    if (ongletActif) sn.scrollLeft += ongletActif.getBoundingClientRect().left - sn.getBoundingClientRect().left - 16;
    majCompteurs();
    document.querySelectorAll(".sec").forEach((s) => s.classList.toggle("active", s.id === "sec-" + sec));
    $("topTitre").textContent = mod.nom; { const z = $("aidePage"); if (z) { z.textContent = AIDE[sec] || ""; z.hidden = !AIDE[sec]; } }   // b246 : toujours le nom court du module (la page est dans le sous-menu)
    $("recherche").value = recherches[sec] || "";
    try { await rendus[sec](force, h.slice(1)); } catch (e) { erreur(e); }
    if (avant !== sec && courant === sec) animerSection($("sec-" + sec));
  }
  /* b120 — motion design de l'admin : à l'arrivée sur une page, les blocs montent en cascade,
     les grands chiffres défilent, les barres se remplissent. Jamais aux actualisations ; rien si « réduire les animations ». */
  const MOINS_ANIM = matchMedia("(prefers-reduced-motion: reduce)");
  function animerSection(el) {
    if (!el || MOINS_ANIM.matches || regle("admin.interface").animations === false) return;
    el.classList.remove("entre"); void el.offsetWidth; el.classList.add("entre");
    clearTimeout(el._entre); el._entre = setTimeout(() => el.classList.remove("entre"), 1000);
    el.querySelectorAll(".vz-v, .tile .v, .tuile .v").forEach((n) => {
      const t = n.firstChild; if (!t || t.nodeType !== 3) return;
      const brut = t.nodeValue, m = brut.match(/^(\D*?)(-?\d(?:[\d\s\u202f\u00a0]*\d)?(?:,\d+)?)(.*)$/); if (!m) return;
      const cible = Number(m[2].replace(/[\s\u202f\u00a0]/g, "").replace(",", ".")); if (!isFinite(cible) || Math.abs(cible) < 2) return;
      const dec = (m[2].split(",")[1] || "").length, t0 = performance.now();
      const pas = (now) => { if (!t.isConnected) return; const k = Math.min(1, (now - t0) / 650), e = 1 - Math.pow(1 - k, 3);
        t.nodeValue = m[1] + (cible * e).toLocaleString("fr-FR", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3];
        if (k < 1) requestAnimationFrame(pas); else t.nodeValue = brut; };
      requestAnimationFrame(pas);
    });
  }
  window.addEventListener("hashchange", () => naviguer(false));
  $("btnRefresh").addEventListener("click", () => naviguer(true));
  const recherches = {};
  // b200 — la recherche filtre tous les tableaux de la page affichée (avant : seulement le dernier dessiné, parfois celui d'une autre page)
  $("recherche").addEventListener("input", () => { recherches[courant] = $("recherche").value; const sec = $("sec-" + courant);
    tablesVues.forEach((t) => { if (!t.cible.isConnected) { tablesVues.delete(t); return; } if (sec && sec.contains(t.cible)) t.rendre(); }); });
  document.addEventListener("keydown", (e) => { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $("recherche").focus(); $("recherche").select(); } if (e.key === "Escape" && !$("drawer").classList.contains("hidden")) fermerDrawer(); });
  const rechercheCourante = () => $("recherche").value;

  // thème
  const initTheme = () => { try { const t = localStorage.getItem("rt_theme"); if (t) document.documentElement.dataset.theme = t; } catch (e) {} };
  $("btnTheme").addEventListener("click", () => { const d = document.documentElement; const sombre = d.dataset.theme === "dark" || (!d.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches); d.dataset.theme = sombre ? "light" : "dark"; try { localStorage.setItem("rt_theme", d.dataset.theme); } catch (e) {} });

  // panneau latéral
  function ouvrirDrawer(titre, html) { $("drawerTitre").textContent = titre; $("drawerBody").innerHTML = html; $("drawer").classList.remove("hidden"); $("voile").classList.remove("hidden"); $("drawer").setAttribute("aria-hidden", "false"); }
  function fermerDrawer() { $("drawer").classList.add("hidden"); $("voile").classList.add("hidden"); $("drawer").setAttribute("aria-hidden", "true"); }
  $("drawerClose").addEventListener("click", fermerDrawer); $("voile").addEventListener("click", fermerDrawer);

  // =====================================================================
  // 2. ARBITRES
  // =====================================================================
  let filtreStatut = "", filtreOfficiel = "";   // b226 : filtre arbitre / OTM
  const selArb = new Set();   // b236 : arbitres cochés pour une action groupée (gardés tant que la page est ouverte)
  rendus.arbitres = async function (force, params) {
    const el = $("sec-arbitres");
    if (force || !cache.arbitres) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.arbitres = (await admin("arbitres.liste")).data || []; }
    if (params && params[0] === "otm") filtreOfficiel = "otm-tous";   // lien « Voir les OTM » de la page Applications
    const l = cache.arbitres; compter("arbitres", l.length);
    const off = (u) => (OUTILS.officielDe ? OUTILS.officielDe(u) : null), offConnu = l.some((u) => off(u) !== null);
    const OFF = { arbitre: ["Arbitre", "blue"], otm: ["OTM", "teal"], "les-deux": ["Arbitre + OTM", "teal"] };
    const statut = (u) => (u.banni ? "suspendu" : (u.profil || {}).statut || (u.invite ? "inscrit" : "actif"));   // b200 : même règle pour les compteurs et le filtre
    el.innerHTML = '<div class="toolbar"><span class="pill' + (filtreStatut === "" ? " on" : "") + '" data-f="">Tous</span>' +
      ["actif", "moteur_pret", "inscrit", "suspendu"].map((s) => '<span class="pill' + (filtreStatut === s ? " on" : "") + '" data-f="' + s + '">' + esc(s.replace("_", " ")) + " (" + l.filter((u) => statut(u) === s).length + ")</span>").join("") +
      (offConnu ? '<select id="fOff" aria-label="Type d\'officiel"><option value="">Tous les officiels</option><option value="arbitre"' + (filtreOfficiel === "arbitre" ? " selected" : "") + '>Arbitres seuls</option><option value="otm-tous"' + (filtreOfficiel === "otm-tous" ? " selected" : "") + '>Tous les OTM</option><option value="otm"' + (filtreOfficiel === "otm" ? " selected" : "") + '>OTM seuls</option><option value="les-deux"' + (filtreOfficiel === "les-deux" ? " selected" : "") + ">Arbitres et OTM</option></select>" : "") +
      '<span class="sp"></span><input id="invEmail" type="email" placeholder="E-mail d\'un nouvel arbitre" style="width:240px"><button class="btn sm" id="btnCreate">Créer sans mail</button><button class="btn sm" id="btnInvite">Inviter</button><button class="btn sm" id="btnCsvArb">CSV</button></div><p class="mut tiny" style="margin:0 0 6px">Clique sur une ligne pour ouvrir la fiche (profil, matchs, alertes, tickets, compte).</p><div id="tblArb"></div>';
    el.querySelectorAll(".pill").forEach((p) => p.addEventListener("click", () => { filtreStatut = p.dataset.f; rendus.arbitres(false); }));
    if ($("fOff")) $("fOff").onchange = (e) => { filtreOfficiel = e.target.value; rendus.arbitres(false); };
    [...selArb].forEach((id) => { if (!l.some((u) => u.id === id)) selArb.delete(id); });
    if (!$("arbSel")) $("tblArb").insertAdjacentHTML("beforebegin", '<div id="arbSel" class="toolbar arb-sel" hidden></div>');
    const barre = () => { const b = $("arbSel"), n = selArb.size; b.hidden = !n; if (!n) return;
      b.innerHTML = "<b>" + n + " arbitre(s) choisi(s)</b>" + '<button class="btn sm" data-g="code">Envoyer le code de 1re connexion</button><button class="btn sm" data-g="offrir">Offrir une formule…</button><button class="btn sm" data-g="suspendre">Suspendre</button><button class="btn sm" data-g="reactiver">Réactiver</button><span class="sp"></span><button class="btn sm" data-g="vider">Tout décocher</button>'; };
    tableau($("tblArb"), [
      { t: "✓", r: (u) => '<input type="checkbox" data-sel="' + esc(u.id) + '"' + (selArb.has(u.id) ? " checked" : "") + ' aria-label="Choisir ' + esc((u.profil || {}).prenom || u.email) + '">' },
      { t: "Arbitre", k: (u) => nomDe(u.profil || {}, ""), cl: "nw", r: (u) => "<strong>" + esc((u.profil || {}).prenom || "—") + "</strong> " + esc(nomFamille(u.profil || {})) + (u.admin ? " " + badge("admin", "navy") : "") + (u.mfa ? " " + badge("2FA") : "") },
      { t: "E-mail", k: "email", cl: "nw col-moyen", r: (u) => '<span class="ellip" title="' + esc(u.email) + '">' + esc(u.email) + "</span>" },
      { t: "Réception", k: (u) => (u.profil || {}).adresse_reception || "", cl: "nw col-large", r: (u) => { const a = (u.profil || {}).adresse_reception; return a ? '<span class="mono" title="' + esc(a) + '">' + esc(a.split("@")[0]) + '<span class="mut">@…</span></span>' : "—"; } },
      { t: "Statut", k: statut, r: (u) => badgeStatut(statut(u)) },
      ...(offConnu ? [{ t: "Officiel", k: (u) => off(u) || "", r: (u) => (off(u) ? badge(OFF[off(u)][0], OFF[off(u)][1]) : "—") }] : []),
      { t: "Niveau", k: (u) => (u.profil || {}).niveau || "", cl: "col-moyen", r: (u) => esc((u.profil || {}).niveau || "—") },
      { t: "Zones", k: (u) => zonesTxt((u.profil || {}).zones), cl: "nw col-large", r: (u) => esc(zonesTxt((u.profil || {}).zones)) },
      { t: "Moteur", k: (u) => ((u.profil || {}).api_url ? 1 : 0), r: (u) => ouiNon((u.profil || {}).api_url) },
      { t: "Dernière activité", k: (u) => vuLe(u), r: (u) => esc(vuTxt(vuLe(u))) },
      { t: "Matchs", k: "matchs", cl: "num right", r: (u) => u.matchs },
      { t: "Convoc. 7/30 j", k: (u) => (u.convocations || {}).j30 || 0, cl: "num right col-large", r: (u) => ((u.convocations || {}).j7 || 0) + " / " + ((u.convocations || {}).j30 || 0) },
      { t: "Usage 7 j", k: (u) => (u.usage || {}).minutes_7j || 0, cl: "num right col-large", r: (u) => minutesTxt((u.usage || {}).minutes_7j) },
      { t: "Synchro", k: (u) => u.derniere_synchro || "", cl: "nw col-large", r: (u) => '<span class="' + ((u.profil || {}).api_url && heures(u.derniere_synchro) > 48 ? "err" : "") + '" title="' + esc(fmt(u.derniere_synchro)) + '">' + esc(depuis(u.derniere_synchro)) + "</span>" },
      { t: "Push", k: (u) => (u.push || {}).n || 0, cl: "col-large", r: (u) => (u.push && u.push.n ? badge(u.push.n + " app." + (u.push.echecs ? " · " + u.push.echecs + " éch." : ""), u.push.echecs ? "orange" : "green") : badge("—", "gray")) },
      { t: "CGU", k: (u) => (u.consentement || {}).version || "", cl: "col-large", r: (u) => (u.consentement ? badge("✓ " + String(u.consentement.version || "").slice(2), "green") : badge("non", "red")) },
      { t: "Offres", k: (u) => (comm(u).offres ? 1 : 0) + (comm(u).whatsapp ? 1 : 0), cl: "col-large", r: (u) => (comm(u).offres ? badge("e-mail", "green") : badge("non", "gray")) + (comm(u).whatsapp ? " " + badge("WhatsApp", "green") : "") },
    ], l, { recherche: rechercheCourante, tri: "Arbitre", filtre: (u) => (!filtreStatut || statut(u) === filtreStatut) && (!filtreOfficiel || (filtreOfficiel === "otm-tous" ? ["otm", "les-deux"].includes(off(u)) : off(u) === filtreOfficiel)), clic: (u) => ouvrirFiche(u.id),
      texte: (u) => [u.email, (u.profil || {}).prenom, (u.profil || {}).nom_ffbb, (u.profil || {}).adresse_reception, (u.profil || {}).niveau, zonesTxt((u.profil || {}).zones), statut(u)].join(" ").toLowerCase() });
    barre();
    $("tblArb").onchange = (e) => { const c = e.target.closest("[data-sel]"); if (!c) return; if (c.checked) selArb.add(c.dataset.sel); else selArb.delete(c.dataset.sel); barre(); };
    const thSel = $("tblArb").querySelector('th[data-tri="✓"]'); if (thSel) thSel.title = "Coche des arbitres pour une action groupée";
    $("arbSel").onclick = async (e) => {
      const g = e.target.closest("[data-g]"); if (!g) return; const quoi = g.dataset.g;
      if (quoi === "vider") { selArb.clear(); barre(); $("tblArb").querySelectorAll("[data-sel]").forEach((c) => (c.checked = false)); return; }
      const L = l.filter((u) => selArb.has(u.id)), noms = L.map((u) => nomDe(u.profil || {}, u.email)).join(", ");
      let faire, titre;
      if (quoi === "code") { titre = "Envoyer le code de première connexion"; faire = (u) => admin("code.regenerer", { user_id: u.id }); }
      if (quoi === "suspendre") { titre = "Suspendre"; faire = (u) => admin("user.suspendre", { user_id: u.id }); }
      if (quoi === "reactiver") { titre = "Réactiver"; faire = (u) => admin("user.reactiver", { user_id: u.id }); }
      if (quoi === "offrir") {
        const choix = await new Promise((res) => dialogue("Offrir une formule à " + L.length + " arbitre(s)", '<label>Formule <select id="gF"><option value="elite">Élite</option><option value="pro">Pro</option><option value="essentiel">Essentiel</option></select></label> <label>Jusqu\'au <input type="date" id="gJ" value="' + aboFinSaison(new Date()) + '"></label><p class="mut tiny">Aucun prélèvement. Un arbitre qui paie au mois est refusé (résilie d\'abord son abonnement).</p><div class="dlg-actions"><button class="btn" id="gN">Annuler</button><button class="btn pri" id="gO">Continuer</button></div>',
          (z) => { z.querySelector("#gN").onclick = () => { fermerDlg(); res(null); }; z.querySelector("#gO").onclick = () => { const v = { f: z.querySelector("#gF").value, j: z.querySelector("#gJ").value }; fermerDlg(); res(v.j ? v : null); }; }));
        if (!choix) return; titre = "Offrir " + PACKS[choix.f] + " jusqu'au " + choix.j.split("-").reverse().join("/");
        faire = (u) => rpcAdmin("rt_admin_offrir", { p_user: u.id, p_action: "offrir", p_formule: choix.f, p_jusqu_au: choix.j, p_clips: false });
      }
      if (!faire || !(await confirmer(titre, "<b>" + L.length + " arbitre(s)</b> : " + esc(noms) + ".<br>Chaque compte est traité l'un après l'autre et tracé dans le journal." + (quoi === "code" ? " Un mail part à chacun." : ""), "Lancer", quoi === "suspendre"))) return;
      const rates = []; let n = 0;
      for (const u of L) { try { await faire(u); n++; } catch (x) { rates.push(nomDe(u.profil || {}, u.email) + " : " + x.message); } }
      dialogue(titre, "<p><b>" + n + " fait(s)</b>" + (rates.length ? ", " + rates.length + " refusé(s) :</p><ul>" + rates.map((r) => "<li>" + esc(r) + "</li>").join("") + "</ul>" : ".</p>"));
      selArb.clear(); cache.abos = undefined; rendus.arbitres(true).catch(erreur);
    };
    $("btnCsvArb").addEventListener("click", () => csv([["prenom", "nom_ffbb", "email", "adresse_reception", "statut", "niveau", "zones", "moteur", "derniere_connexion", "matchs", "derniere_synchro", "push", "cgu"]].concat(l.map((u) => { const p = u.profil || {}; return [p.prenom, p.nom_ffbb, u.email, p.adresse_reception, statut(u), p.niveau, zonesTxt(p.zones), p.api_url ? "oui" : "non", u.derniere_connexion, u.matchs, u.derniere_synchro, (u.push || {}).n || 0, (u.consentement || {}).version]; })), "arbitres.csv"));
    $("btnInvite").addEventListener("click", async () => {
      const email = $("invEmail").value.trim(); if (!email) return toast("Saisis un e-mail", "err");
      if (!(await confirmer("Inviter", "Envoyer une invitation (mail immédiat) à <strong>" + esc(email) + "</strong> ?", "Inviter"))) return;
      try { await admin("user.inviter", { email }); toast("Invitation envoyée", "ok"); rendus.arbitres(true); } catch (e) { erreur(e); }
    });
    $("btnCreate").addEventListener("click", async () => {
      const email = $("invEmail").value.trim(); if (!email) return toast("Saisis un e-mail", "err");
      if (!(await confirmer("Créer sans mail", "Créer le compte <strong>" + esc(email) + "</strong> SANS envoyer de mail ? Tu enverras le lien mot de passe depuis sa fiche.", "Créer"))) return;
      try { await admin("user.creer", { email }); toast("Compte créé, aucun mail envoyé", "ok"); rendus.arbitres(true); } catch (e) { erreur(e); }
    });
    if (params && params[0] && /^[0-9a-f-]{36}$/i.test(params[0])) { history.replaceState(null, "", "#arbitres"); ouvrirFiche(params[0]); }
  };

  // ---- fiche arbitre (panneau latéral) ----
  async function ouvrirFiche(userId, saison) {
    ouvrirDrawer("Fiche arbitre", '<p class="mut">Chargement…</p>');
    let f; try { f = await admin("arbitre.fiche", { user_id: userId, saison: saison || undefined }); } catch (e) { $("drawerBody").innerHTML = '<p class="err">' + esc(e.message) + "</p>"; return; }
    const p = f.profil || {}, u = f.user || {}, z = p.zones || {}, fn = p.fonctions || {};
    $("drawerTitre").textContent = nomDe(p, u.email) + " — " + u.email;
    const nonTraitees = f.alertes ? f.alertes.non_traitees : 0;
    // b236 — « Son app » : ce que l'arbitre voit, reconstitué depuis ses données (lecture seule, sans se connecter à sa place).
    function vueArbitre(f, p, u, fn) {
      const auj = jourIso(), M = (f.matchs || []).filter((m) => m.date_match), avenir = M.filter((m) => m.date_match >= auj).sort((a, b) => (a.date_match + (a.heure_rdv || "")).localeCompare(b.date_match + (b.heure_rdv || "")));
      const passes = M.filter((m) => m.date_match < auj), du = passes.filter((m) => m.statut_paiement !== "Reçu").reduce((t, m) => t + Math.max(0, (Number(m.indemnite_totale) || 0) - (Number(m.montant_recu) || 0)), 0);
      const retard = passes.filter((m) => m.statut_paiement !== "Reçu" && m.date_attendue && m.date_attendue < auj).length, eur2 = (x) => x.toFixed(2).replace(".", ",") + " €";
      const carte = (titre, corps) => '<div class="card vue-a"><h3>' + esc(titre) + "</h3>" + corps + "</div>", m1 = avenir[0], FN = { ia: "Assistant IA", evaluations: "Progression", elicence: "e-Licence", classements: "Classements" };
      return '<p class="mut tiny">Reconstitué depuis ses données (50 derniers matchs), en lecture seule : la mise en page de l\'app peut différer.</p><div id="fVueAcces"><p class="mut tiny">Accès : lecture…</p></div><div class="grid-2">' +
        carte("Prochain match", m1 ? "<p><b>" + esc(fmtD(m1.date_match)) + "</b> " + esc(m1.heure_rdv || "") + "<br>" + esc([m1.recevant, m1.visiteur_evenement].filter(Boolean).join(" – ") || m1.libelle_competition || "Match") + '<br><span class="mut">' + esc([m1.salle, m1.ville].filter(Boolean).join(", ")) + (m1.mon_role ? " · " + esc(m1.mon_role) : "") + (m1.collegue_nom ? " · avec " + esc(m1.collegue_nom) : "") + "</span></p>" + (avenir.length > 1 ? '<ul class="an-l">' + avenir.slice(1, 5).map((m) => "<li>" + esc(fmtD(m.date_match)) + " · " + esc(m.recevant || m.libelle_competition || "") + "</li>").join("") + "</ul>" : "") : '<p class="mut">Aucun match à venir dans l\'app.</p>') +
        carte("Son argent", "<p>À recevoir : <b>" + esc(eur2(du)) + "</b>" + (retard ? " " + badge(retard + " en retard", "red") : "") + '</p><p class="mut tiny">' + passes.length + " match(s) passé(s) dans la liste · " + passes.filter((m) => m.statut_paiement === "Reçu").length + " payé(s)</p>") +
        carte("Ses alertes", f.alertes && f.alertes.total ? "<p>" + badge(f.alertes.total + " alerte(s)", "orange") + ' <span class="mut tiny">(onglet Alertes)</span></p>' : '<p class="mut">Aucune alerte.</p>') +
        carte("Son téléphone", '<dl class="kv"><dt>Dernière activité</dt><dd>' + esc(u.derniere_connexion ? depuis(u.derniere_connexion) : "—") + "</dd><dt>Moteur (convocations)</dt><dd>" + esc((p.moteur_etat || {}).version || (p.api_url ? "branché" : "aucun")) + "</dd><dt>Notifications</dt><dd>" + ((f.push || []).length ? badge((f.push || []).length + " appareil(s)", "green") : badge("aucune", "gray")) + "</dd></dl>") +
        carte("Ses fonctions", '<p class="tiny">' + Object.keys(FN).map((k) => (fn[k] === false ? badge(FN[k] + " : non", "gray") : badge(FN[k], "green"))).join(" ") + "</p>") + "</div>";
    }
    const matchsHtml = (f.matchs || []).length ? '<div class="tbl"><table><thead><tr><th>Date</th><th>Rencontre</th><th>Rôle</th><th class="right">Indemnité</th><th>Paiement</th><th>Alertes</th></tr></thead><tbody>' +
      f.matchs.map((m) => "<tr><td>" + esc(m.date_match) + ' <span class="mut tiny">' + esc(m.heure_rdv || "") + "</span></td><td>" + esc(m.libelle_competition || "") + '<br><span class="mut">' + esc(m.recevant || "") + " – " + esc(m.visiteur_evenement || "") + "</span></td><td>" + esc(m.mon_role || "") + '</td><td class="num right">' + esc(m.indemnite_totale != null ? m.indemnite_totale + " €" : "—") + "</td><td>" + badge(m.statut_paiement || "—", { "Reçu": "green", "Bénévole": "gray", "En attente": "orange", "En retard": "red" }[m.statut_paiement] || "") + '</td><td class="warn tiny">' + esc([m.warning_general, m.warning_finance, m.warning_fbi].filter((w) => w && !/^\s*INFO\s*:/i.test(w)).join(" · ")) + (m.alerte_traitee_sig ? " " + badge("traitée", "green") : "") + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">Aucun match</p>';
    // b86 — complétude de la fiche (ce qui manque et pourquoi)
    const ME = p.moteur_etat || {}, MA = ME.adresse || {};
    const crit = [["Nom officiel", !!p.nom_ffbb], ["Niveau", !!p.niveau], ["Zones de paiement", !!(z.cd || z.ligue)], ["Adresse de réception", !!p.adresse_reception], ["Moteur relié", !!p.api_url],
      ["E-mail fédération", !!(p.email_ffbb || ME.email_ffbb)], ["Téléphone (WhatsApp)", !!p.telephone], ["Fournisseur de mail", !!p.fournisseur_mail], ["Adresse de départ", !!MA.renseignee], ["Adresse localisée", !!MA.localisee],
      ["Carburant du véhicule", !!((ME.vehicules || []).slice(-1)[0] || {}).carburant], ["Onboarding terminé", !!p.onboarding_fait], ["CGU acceptées", !!(f.consentements && f.consentements.length)], ["Notifications", !!(f.push && f.push.length)], ["Double authentification", !!u.mfa]];
    const nOk = crit.filter((c) => c[1]).length;
    const completHtml = '<div class="card"><div class="card-head"><h3>Complétude de la fiche</h3><span class="sub">' + nOk + " / " + crit.length + " (" + Math.round(nOk / crit.length * 100) + ' %)</span></div><div class="complet">' + crit.map((c) => '<span class="' + (c[1] ? "" : "non") + '">' + (c[1] ? "✓ " : "✗ ") + esc(c[0]) + "</span>").join("") + '</div><p class="mut tiny" style="margin-top:8px">Téléphone : facultatif à l\'inscription. Fournisseur de mail : vide pour un compte créé à la main (Clément). E-mail fédération et adresse de départ : lus dans le moteur (onglet Moteur).</p></div>';
    const alertesHtml = f.alertes && f.alertes.total ? hbarres(Object.entries(f.alertes.par_type).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ l: k, v })), null, "red") + '<p class="mut tiny" style="margin-top:8px">' + f.alertes.total + " alerte(s) au total · <b>" + nonTraitees + "</b> à traiter (" + (f.alertes.regler || 0) + " à régler, " + (f.alertes.avant || 0) + " avant le match) · " + (f.alertes.infos || 0) + " info(s), visibles dans l'onglet Alertes de l'arbitre</p>" : '<p class="vide">Aucune alerte</p>';
    const ticketsHtml = (f.tickets || []).length ? '<div class="tbl"><table><thead><tr><th>Date</th><th>Type</th><th>Gravité</th><th>Description</th><th>Statut</th></tr></thead><tbody>' + f.tickets.map((t) => "<tr><td>" + fmt(t.created_at) + "</td><td>" + esc(t.categorie) + "</td><td>" + esc(t.gravite) + "</td><td>" + esc((t.description || "").slice(0, 160)) + (t.reponse ? '<br><i class="mut">↳ ' + esc(t.reponse.slice(0, 160)) + "</i>" : "") + "</td><td>" + badgeStatut(t.statut || "Ouvert") + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">Aucun ticket</p>';
    const sel = (id, lab, opts, val) => '<label class="f">' + lab + '<select id="' + id + '">' + opts.map((o) => '<option value="' + esc(o[0]) + '"' + (o[0] === val ? " selected" : "") + ">" + esc(o[1]) + "</option>").join("") + "</select></label>";
    const inp = (id, lab, val, ph, type) => '<label class="f">' + lab + '<input id="' + id + '" type="' + (type || "text") + '" value="' + esc(val || "") + '" placeholder="' + esc(ph || "") + '"></label>';
    const chk = (id, lab, val) => '<label class="chk"><input type="checkbox" id="' + id + '"' + (val ? " checked" : "") + ">" + lab + "</label>";
    $("drawerBody").innerHTML =
      '<div class="row" style="margin-bottom:10px">' + badgeStatut(u.banni ? "suspendu" : p.statut || "actif") + (u.mfa ? badge("2FA", "green") : badge("sans 2FA", "gray")) + (u.invite ? badge("invitation non confirmée", "orange") : "") +
        badge("créé " + fmtD(u.cree)) + badge("vu le " + vuTxt(vuLe(u))) + badge((f.evaluations || 0) + " évaluation(s)") + (f.consentements && f.consentements.length ? badge("CGU " + f.consentements[0].version, "green") : badge("CGU non acceptées", "red")) +
        (f.push || []).map((x) => badge("notifications · " + appareilCourt(x.appareil) + (x.echecs ? " · " + x.echecs + " éch." : ""), x.echecs >= 3 ? "orange" : "green")).join("") +
        (nonTraitees ? badge(nonTraitees + " alerte(s) non traitée(s)", "orange") : "") + "</div>" +
      '<div class="row" style="margin-bottom:12px"><button class="btn sm" id="fLien">Lien mot de passe</button><button class="btn sm" id="fMail">Changer l\'adresse de connexion</button><button class="btn sm" id="fExport">Exporter ses données (RGPD)</button><button class="btn sm" id="fFusion">Fusionner un doublon dans ce compte…</button><button class="btn sm" id="fCode">Régénérer le code 1re connexion</button>' +
        '<button class="btn sm" id="fSusp">' + (u.banni ? "Réactiver" : "Suspendre") + "</button>" + '<button class="btn sm" id="fPing">Tester le moteur</button><span id="fPingRes" class="mut tiny"></span></div>' +
      '<div class="tabs"><button class="on" data-tab="profil">Profil</button><button data-tab="vue">Son app</button><button data-tab="matchs">Matchs (' + (f.matchs || []).length + ')</button><button data-tab="alertes">Alertes (' + (f.alertes ? f.alertes.total : 0) + ')</button><button data-tab="tickets">Tickets (' + (f.tickets || []).length + ")</button><button data-tab=\"abo\">Abonnement</button><button data-tab=\"bout\">Boutique</button><button data-tab=\"histo\">Historique</button><button data-tab=\"notes\">Notes & message</button><button data-tab=\"moteur\">Moteur</button><button data-tab=\"danger\">Compte</button></div>" +
      '<div class="tabpane on" data-pane="profil"><div id="fCompte"><p class="mut">Compte : chargement…</p></div>' +   // b200 — conteneur de l'onglet Profil (il manquait : le profil restait affiché sous les autres onglets)
      // b88l — carte « Identité » lisible en 5 secondes (avant le formulaire d'édition)
      (function () {
        const v = (ME.vehicules || []).slice(-1)[0] || {}, tel = p.telephone || "", wa = waNum(tel);
        const lig = [["Nom", nomDe(p, "—")], ["E-mail de connexion", u.email], ["E-mail fédération", p.email_ffbb || ME.email_ffbb || "—"],
          ["Téléphone", tel ? esc(tel) + (wa ? ' · <a href="https://wa.me/' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' : "") + ' · <a href="tel:' + esc(tel) + '">Appeler</a>' : "—"],
          ["Domicile (départ des trajets)", MA.renseignee ? esc([MA.code_postal, MA.ville].filter(Boolean).join(" ")) + (MA.localisee ? "" : " · non localisé") : "—"],
          ["Véhicule", v.nom ? esc(v.nom + (v.conso ? " · " + v.conso + " L/100" : "") + (v.carburant ? " · " + v.carburant : "")) : "—"],
          ["Niveau", esc(p.niveau || "—")], ["Zones", esc([z.cd, z.ligue, z.cf ? "Championnat de France" : ""].filter(Boolean).join(" · ") || "—")],
          ["Reçoit ses convocations sur", esc(p.adresse_reception || "—")], ["Matchs dans l'app", String((f.matchs || []).length) + ((f.matchs || []).length >= 50 ? "+" : "")]]
          .concat((() => { const li = (cache.arbitres || []).find((x) => x.id === userId), o = li && OUTILS.officielDe ? OUTILS.officielDe(li) : null;   // b226 : arbitre, OTM ou les deux (d'après les matchs)
            return o ? [["Officiel", { arbitre: "Arbitre", otm: "OTM seul (app OTM Tracker)", "les-deux": "Arbitre et OTM (" + li.matchs_otm + " match(s) de table)" }[o]]] : []; })());
        return '<div class="card fiche-id"><div class="card-head"><h3>Identité</h3></div><dl class="kv">' + lig.map(([k, x]) => "<dt>" + k + "</dt><dd>" + (k === "Nom" || k === "E-mail de connexion" || k === "E-mail fédération" ? esc(x) : x) + "</dd>").join("") + "</dl></div>";
      })() +
      '<details class="card"><summary><b>Modifier le profil</b></summary><div class="form-grid">' +
        inp("pPrenom", "Prénom", p.prenom) + inp("pNom", "Nom officiel", p.nom_ffbb) + inp("pEmailF", "E-mail fédération", p.email_ffbb, ME.email_ffbb ? "moteur : " + ME.email_ffbb : "non renseigné", "email") + inp("pTel", "Téléphone", p.telephone) + inp("pNiveau", "Niveau", p.niveau, "ex. Départemental, Région, CF") +
        sel("pStatut", "Statut", [["inscrit", "inscrit"], ["moteur_pret", "moteur prêt"], ["actif", "actif"], ["suspendu", "suspendu"]], p.statut || (u.invite ? "inscrit" : "actif")) +   // b200 : même défaut que la liste
        inp("pCd", "Zone CD", z.cd, "CD67") + inp("pLigue", "Ligue", z.ligue, "LRGEB") + '<label class="f">Championnat de France<span style="padding-top:8px">' + chk("pCf", "Oui", z.cf) + "</span></label>" +
        inp("pRecep", "Adresse de réception", p.adresse_reception, "prenom@referee-tracker.fr") + '</div><label class="f" style="margin-top:10px">URL du moteur (Apps Script /exec)<input id="pApi" value="' + esc(p.api_url || "") + '" placeholder="https://script.google.com/macros/s/…/exec" class="mono"></label>' +
        '<div class="subtab">Fonctions activées</div><div class="row">' + ["ia", "evaluations", "elicence", "classements"].map((k) => chk("fn_" + k, LIB_FN[k] || k, fn[k] !== false)).join("") + "</div>" +
        '<div class="row" style="margin-top:12px"><button class="btn pri" id="pSave">Enregistrer le profil</button><span id="pMsg" class="mut"></span></div></details>' +
        completHtml + (f.inscription ? '<div class="card"><div class="card-head"><h3>Inscription</h3>' + badgeStatut(f.inscription.statut) + "</div><dl class=\"kv\"><dt>Date</dt><dd>" + fmt(f.inscription.created_at) + "</dd><dt>Fichiers</dt><dd>" + (Array.isArray(f.inscription.fichiers) ? f.inscription.fichiers.length : 0) + (f.inscription.fichiers_ok ? " ✓" : "") + "</dd><dt>Erreur</dt><dd class=\"" + (f.inscription.statut === "prete" ? "mut" : "err") + "\">" + (f.inscription.erreur && f.inscription.statut === "prete" ? "ancienne erreur, corrigée (" + esc(f.inscription.erreur.slice(0, 60)) + "…)" : esc(f.inscription.erreur || "—")) + "</dd><dt>Traitée le</dt><dd>" + fmt(f.inscription.traite_le) + "</dd></dl></div>" : "") +
        '<dl class="kv card"><dt>Identifiant</dt><dd class="mono">' + esc(u.id) + "</dd><dt>Code 1re connexion</dt><dd>" + (p.code_premiere_utilise ? badge("utilisé", "green") : p.code_premiere_expire ? badge("expire " + fmt(p.code_premiere_expire), new Date(p.code_premiere_expire) < new Date() ? "red" : "gold") : badge("aucun", "gray")) + "</dd><dt>Onboarding</dt><dd>" + ouiNon(p.onboarding_fait) + "</dd><dt>E-mail connexion</dt><dd>" + esc(p.email_connexion || u.email) + "</dd><dt>Fournisseur mail</dt><dd>" + esc(p.fournisseur_mail || "—") + "</dd></dl></div>" +
      '<div class="tabpane" data-pane="vue" id="fVue">' + vueArbitre(f, p, u, fn) + "</div>" +
      '<div class="tabpane" data-pane="matchs"><div class="toolbar"><span class="mut">50 derniers · consultation journalisée</span><span class="sp"></span><button class="btn sm" id="fSolder" title="Historique importé jamais pointé (saisons passées)">Solder l\'historique…</button><select id="fSaison"><option value="">Toutes saisons</option>' + (f.saisons || []).map((s) => '<option value="' + esc(s) + '"' + (s === saison ? " selected" : "") + ">" + esc(s) + "</option>").join("") + "</select></div>" + matchsHtml + "</div>" +
      '<div class="tabpane" data-pane="alertes"><div class="card">' + alertesHtml + '</div><div class="card" id="alZ"><p class="mut">Chargement des alertes…</p></div></div>' +
      '<div class="tabpane" data-pane="tickets">' + ticketsHtml + '<p style="margin-top:8px"><a href="#tickets/' + esc(u.id) + '" id="fTickets">Ouvrir dans Tickets →</a></p></div>' +
      '<div class="tabpane" data-pane="abo"><div id="fAbo"><p class="mut">Chargement…</p></div></div><div class="tabpane" data-pane="bout"><div id="fBout"><p class="mut">Chargement…</p></div></div><div class="tabpane" data-pane="histo"><div id="fHisto"><p class="mut">Chargement…</p></div></div>' +
      '<div class="tabpane" data-pane="notes"><div class="grid-2"><div class="card"><div class="card-head"><h3>Notes internes</h3><span class="sub">visibles par toi seul · jamais par l\'arbitre</span></div>' +
        '<div class="row"><select id="nCat"><option value="retour">Retour client</option><option value="demande">Demande</option><option value="bug">Bug</option><option value="suivi" selected>Suivi</option><option value="autre">Autre</option></select></div><textarea id="nTxt" rows="3" placeholder="Ex. : souhaite un export par mois ; a signalé un écart sur un match du 12/10…" style="width:100%;margin-top:8px;font-family:inherit"></textarea><div class="row" style="margin-top:8px"><button class="btn pri sm" id="nAdd">Ajouter la note</button></div><div id="nListe" style="margin-top:12px"><p class="mut">Chargement…</p></div></div>' +
        '<div class="card"><div class="card-head"><h3>Écrire à cet arbitre</h3><span class="sub">e-mail au design Referee Tracker et/ou notification</span></div>' +
        '<label class="f">Sujet<input id="mSujet" maxlength="120" placeholder="Ex. : Ton écart du 12/10 est corrigé"></label><label class="f" style="margin-top:8px">Message<textarea id="mTxt" rows="6" style="font-family:inherit" placeholder="Le message commence automatiquement par « Bonjour Prénom, »."></textarea></label>' +
        '<div class="row" style="margin-top:8px"><select id="mCanal" aria-label="Canal d\'envoi"><option value="les2">E-mail + notification</option><option value="mail">E-mail seulement</option><option value="push">Notification seulement</option></select><button class="btn pri sm" id="mEnv">Envoyer</button>' + (waNum(p.telephone) ? '<button class="btn sm wa-btn" id="mWa" title="' + esc(p.telephone) + '">WhatsApp</button>' : '<span class="mut tiny">WhatsApp : aucun numéro</span>') + '<button class="btn sm" id="mStop" title="L\'arbitre a répondu STOP ou ne veut plus de nouveautés">Retirer des offres (STOP)</button><span class="mut tiny" id="mStopEtat">' + (((p.communications || {}).offres === true) ? "offres : oui" : "offres : non") + " · WhatsApp : " + (((p.communications || {}).whatsapp === true) ? "oui" : "non") + '</span></div></div></div></div>' +
      '<div class="tabpane" data-pane="moteur"><div class="card" id="mtZ"><p class="mut">Ouvre cet onglet pour piloter le moteur.</p></div></div>' +
      '<div class="tabpane" data-pane="danger"><div class="card danger-zone"><h3>Supprimer le compte</h3><p>Supprime définitivement : matchs, évaluations, tickets, appareils push, consentements, profil, inscription, fichiers Storage import/, puis le compte de connexion. Irréversible.</p><button class="btn danger" id="fSuppr">Supprimer le compte…</button></div></div>';
    const body = $("drawerBody");
    if (OUTILS.compte) OUTILS.compte.remplir(body.querySelector("#fCompte"), { userId }).catch(erreur);   // b215 — compte unique (D10)
    body.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => { body.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === b)); body.querySelectorAll(".tabpane").forEach((x) => x.classList.toggle("on", x.dataset.pane === b.dataset.tab)); if (b.dataset.tab === "moteur") rendMoteur(); if (b.dataset.tab === "alertes") rendAlertes(); const suite = { abo: rendAbo, bout: rendBoutique, histo: rendHisto }[b.dataset.tab]; if (suite) suite().catch((e) => { const z = body.querySelector({ abo: "#fAbo", bout: "#fBout", histo: "#fHisto" }[b.dataset.tab]); if (z) z.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; }); }));
    // ---------- b212 : tout ce qui concerne l'arbitre au même endroit (abonnement, commandes de la boutique, historique) ----------
    // Une commande est la sienne par son compte, sinon par une de ses adresses e-mail.
    const sesMails = new Set([u.email, p.email_connexion, p.email_ffbb].filter(Boolean).map((x) => String(x).toLowerCase()));
    const sesCommandes = async () => { try { const d = await chargerBoutique(false); return { c: (d.commandes || []).filter((x) => x.user_id === userId || sesMails.has(String(x.email || "").toLowerCase())), sav: (d.sav || []).filter((x) => sesMails.has(String(x.email || "").toLowerCase())) }; }
      catch (e) { if (bqAbsente(e)) return null; throw e; } };
    const rendAbo = async () => {
      const z = body.querySelector("#fAbo"); if (cache.abos === undefined) cache.abos = await OUTILS.lireAbos();
      const D = cache.abos, a = D && (D.liste || []).find((x) => x.user_id === userId);
      z.innerHTML = D ? aboCarteHtml(Object.assign({}, D, { liste: a ? [a] : [] }), true) : aboCarteHtml(null);
    };
    const rendBoutique = async () => {
      const z = body.querySelector("#fBout"), d = await sesCommandes(); if (!d) return bqPasInstallee(z);
      try { await chargerCatalogue(false); } catch (e) { /* noms écrits dans la commande */ }
      const paye = d.c.reduce((t, x) => t + (x.statut === "remboursee" ? 0 : (Number(x.total) || 0) - (Number(x.rembourse) || 0)), 0);
      z.innerHTML = '<div class="card"><div class="card-head"><h3>Commandes</h3><span class="sub">' + d.c.length + " commande(s) · " + esc(eurC(paye)) + "</span></div>" + (d.c.length ? '<div class="tbl"><table><thead><tr><th>Commande</th><th>Articles</th><th class="right">Total</th><th>Statut</th><th></th></tr></thead><tbody>' +
        d.c.map((x) => "<tr><td><b>" + esc(refCmd(x.session)) + "</b><br><span class=\"mut tiny\">" + esc(fmt(x.cree_le)) + "</span></td><td>" + (x.lignes || []).map((l) => esc(bqLigneTxt(l))).join("<br>") + '</td><td class="num right">' + esc(eurC(x.total)) + "</td><td>" + bqBadge(x.statut) + '</td><td><button class="btn sm" data-cmd="' + esc(x.session) + '">Ouvrir</button></td></tr>').join("") + "</tbody></table></div>" : '<p class="vide">Aucune commande</p>') + "</div>" +
        (d.sav.length ? '<div class="card"><div class="card-head"><h3>Service client</h3></div><ul class="an-l">' + d.sav.map((x) => "<li>SAV-" + esc(x.id) + " · " + esc(SAV_MOTIFS[x.motif] || x.motif) + " " + savBadge(x.statut) + '<br><span class="mut tiny">' + esc(String(x.message || "").slice(0, 160)) + "</span></li>").join("") + '</ul><a class="btn sm" href="#bqsav">Ouvrir le service client</a></div>' : "");
      z.querySelectorAll("[data-cmd]").forEach((b) => (b.onclick = () => { bqAOuvrir = b.dataset.cmd; if (courant === "boutique") { fermerDrawer(); rendus.boutique(false).catch(erreur); } else location.hash = "#boutique"; }));
    };
    const rendHisto = async () => {
      const z = body.querySelector("#fHisto"), H = [], plus = (le, ic, t, d) => { const x = new Date(le); if (le && !isNaN(x)) H.push({ le: x, ic, t, d: d || "" }); };
      const pannes = [], lire = (nom, f2, defaut) => f2().catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; pannes.push(nom); return defaut; });
      const [jl, notes, d] = await Promise.all([lire("journal", () => admin("journal.liste", { user_id: userId }), {}), lire("notes", () => admin("notes.liste", { user_id: userId }), {}), lire("boutique", sesCommandes, null)]);
      plus(u.cree, "◉", "Compte créé"); if (f.inscription) { plus(f.inscription.created_at, "✚", "Demande d'inscription"); plus(f.inscription.traite_le, "✓", "Inscription traitée"); }
      (f.consentements || []).forEach((x) => plus(x.accepte_le || x.created_at || x.at, "✓", "Conditions acceptées", x.version));
      (f.matchs || []).forEach((m) => plus(m.date_match, "▦", [m.recevant, m.visiteur_evenement].filter(Boolean).join(" – ") || m.libelle_competition || "Match", [m.libelle_competition, m.indemnite_totale != null ? m.indemnite_totale + " €" : "", m.statut_paiement].filter(Boolean).join(" · ")));
      (f.tickets || []).forEach((t) => plus(t.created_at, "✉", "Ticket : " + (t.categorie || "demande"), String(t.description || "").slice(0, 120)));
      (notes.data || []).forEach((n) => plus(n.cree || n.cree_le, "✎", "Note interne", n.texte));
      (jl.data || []).forEach((x) => { if (!/fiche|liste|consult/.test(x.action)) plus(x.at, "⚙", "Action de l'admin", x.action); });
      ((d || {}).c || []).forEach((x) => { plus(x.cree_le, "⬢", "Commande " + refCmd(x.session) + " · " + eurC(x.total), (x.lignes || []).map(bqLigneTxt).join(", ")); plus(x.livree_le, "⬢", "Commande " + refCmd(x.session) + " livrée"); });
      ((d || {}).sav || []).forEach((x) => plus(x.cree_le, "⬢", "Service client SAV-" + x.id, String(x.message || "").slice(0, 120)));
      H.sort((a, b) => b.le - a.le); const jourde = (x) => x.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
      let mois = ""; z.innerHTML = (pannes.length ? '<p class="warn tiny">Pas lu : ' + esc(pannes.join(", ")) + "</p>" : "") + (H.length ? '<ul class="hi">' + H.map((h) => { const m = jourde(h.le), tete = m !== mois ? '<li class="hi-m">' + esc(m) + "</li>" : ""; mois = m;
        return tete + '<li><i aria-hidden="true">' + h.ic + "</i><time>" + esc(h.le.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })) + (h.le > new Date() ? " · à venir" : "") + "</time><div><b>" + esc(h.t) + "</b>" + (h.d ? "<small>" + esc(h.d) + "</small>" : "") + "</div></li>"; }).join("") + '</ul><p class="mut tiny">Les 50 derniers matchs et les 100 dernières actions de l\'admin au plus.</p>' : '<p class="vide">Rien pour l\'instant</p>');
    };
    // ---------- b85 : traiter les alertes de l'arbitre (mêmes règles que son app ; le moteur est prévenu) ----------
    let alFiltre = "actives";
    const rendAlertes = async () => {
      const z = body.querySelector("#alZ"); if (!z) return;
      let l = []; try { l = (await admin("alertes.liste", { user_id: userId })).data || []; } catch (e) { z.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; return; }
      const nAct = l.filter((a) => !a.traitee).length, vue = l.filter((a) => alFiltre === "toutes" || (alFiltre === "actives" ? !a.traitee : a.traitee));
      z.innerHTML = '<div class="card-head"><h3>Alertes de l\'arbitre</h3><span class="sub">' + nAct + " à traiter · " + (l.length - nAct) + " traitée(s) · même affichage que dans son app</span></div>" +
        '<div class="toolbar"><select id="alF"><option value="actives">À traiter</option><option value="traitees">Traitées</option><option value="toutes">Toutes</option></select><label class="chk"><input type="checkbox" id="alTous">Tout cocher</label><span class="sp"></span>' +
        '<button class="btn sm pri" id="alOk">Marquer la sélection traitée</button><button class="btn sm" id="alRet">Rétablir la sélection</button>' + (nAct ? '<button class="btn sm" id="alAll">Tout marquer traité (' + nAct + ")</button>" : "") + '<button class="btn sm" id="alMaj">↻</button></div>' +
        (vue.length ? '<div class="tbl"><table><thead><tr><th></th><th>Date</th><th>Mission</th><th>Type</th><th>Alerte</th><th>État</th></tr></thead><tbody>' + vue.map((a) => '<tr><td><input type="checkbox" class="alC" value="' + esc(a.uid) + '"></td><td class="tiny">' + esc(a.date || "—") + "</td><td>" + esc(a.libelle || a.format || "") + '<br><span class="mut tiny">' + esc(a.rencontre || "") + "</span></td><td>" + ({ regler: badge("À régler", "red"), avant: badge("Avant le match", "orange"), infos: badge("Info", "gray") }[a.section] || "") + '<br><span class="tiny">' + esc(a.titre || "") + '</span></td><td class="warn tiny">' + a.alertes.map(esc).join("<br>") + "</td><td>" + (a.traitee ? badge("traitée", "green") : badge("active", "orange")) + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">' + (alFiltre === "actives" ? "Aucune alerte à traiter" : "Rien à afficher") + "</p>");
      z.querySelector("#alF").value = alFiltre;
      z.querySelector("#alF").onchange = (e) => { alFiltre = e.target.value; rendAlertes(); };
      z.querySelector("#alMaj").onclick = rendAlertes;
      z.querySelector("#alTous").onchange = (e) => z.querySelectorAll(".alC").forEach((c) => { c.checked = e.target.checked; });
      const coches = () => [...z.querySelectorAll(".alC:checked")].map((c) => c.value);
      const go = async (btn, corps, txt) => {
        btn.disabled = true;
        try { const r = await admin("alertes.traiter", { user_id: userId, ...corps }); toast(r.n + " alerte(s) " + txt + (r.moteur ? " · moteur prévenu (≤ 10 min)" : ""), "ok"); invalider(); rendAlertes(); }
        catch (e) { btn.disabled = false; toast(e.message, "err"); }
      };
      z.querySelector("#alOk").onclick = (e) => { const u = coches(); if (!u.length) return toast("Coche au moins une alerte", "err"); go(e.target, { uids: u }, "marquée(s) traitée(s)"); };
      z.querySelector("#alRet").onclick = (e) => { const u = coches(); if (!u.length) return toast("Coche au moins une alerte", "err"); go(e.target, { uids: u, retablir: true }, "rétablie(s)"); };
      const all = z.querySelector("#alAll");
      if (all) all.onclick = async (e) => { if (!(await confirmer("Tout marquer traité", "Marquer les <strong>" + nAct + "</strong> alertes de " + esc(nomDe(p, u.email)) + " comme traitées ? Elles disparaissent de son onglet Alertes (réversible ici).", "Tout marquer"))) return; go(e.target, { tout: true }, "marquée(s) traitée(s)"); };
    };
    // ---------- b81 : piloter le moteur de l'arbitre (commandes exécutées au prochain passage, ≤ 10 min) ----------
    const LIB_CMD = { synchro: "Relever ses mails + synchroniser", carburant: "Relever le prix du carburant", diagnostic: "Diagnostic complet", declencheurs: "Réinstaller les déclencheurs", adresse: "Changer l'adresse de départ", tarifs: "Changer les tarifs", vehicule: "Ajouter un véhicule", vehicule_set: "Modifier un véhicule", alertes: "Alertes traitées / rétablies", profil: "Profil modifié" };
    const BADGE_CMD = { en_attente: ["en attente", "orange"], en_cours: ["en cours", "gold"], ok: ["fait", "green"], erreur: ["erreur", "red"], annulee: ["annulée", ""] };
    const rendMoteur = async () => {
      const z = body.querySelector("#mtZ"); if (!z) return;
      if (!p.api_url) { z.innerHTML = '<p class="vide">Aucun moteur pour ce compte.</p>'; return; }
      let l = []; try { l = (await admin("commandes.liste", { user_id: userId })).data || []; } catch (e) { z.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; return; }
      const resTxt = (c) => { if (c.action === "diagnostic" && c.statut === "ok") { try { const d = JSON.parse(c.resultat); return '<pre class="code tiny">' + esc(JSON.stringify(d, null, 1)) + "</pre>"; } catch (e) {} } return esc(c.resultat || ""); };
      const E = p.moteur_etat || null, A = (E && E.adresse) || {}, T = (E && E.tarifs) || {}, V = E && Array.isArray(E.vehicules) ? E.vehicules : [];
      const bat = E && E.battement ? depuis(E.battement) : "inconnu", central = estCentral(p);
      // b169 — temps de calcul du moteur (quota Google : 90 min de déclencheurs par jour ; alerte dès 60 min)
      const tempsMoteurHtml = (T) => { const mn = (x) => (x && isFinite(x.ms) ? Math.round(x.ms / 60000) : null), jr = (d) => String(d || "").split("-").reverse().slice(0, 2).join("/");
        if (central) return "sans objet : le moteur central n'a pas la limite de 90 min de Google";
        if (!T || mn(T) == null) return "pas encore mesuré (moteur antérieur à b169)";
        return "aujourd'hui " + mn(T) + " min en " + esc(T.n) + " passage(s)" + (T.hier && mn(T.hier) != null ? " · le " + esc(jr(T.hier.d)) + " : " + mn(T.hier) + " min" : "") + " · limite Google : 90 min par jour" + (Math.max(mn(T), mn(T.hier) || 0) >= 60 ? " " + badge("à surveiller", "red") : ""); };
      const etatHtml = '<div class="card-head"><h3>Qu\'est-ce que le moteur ?</h3></div><p class="mut tiny" style="margin-top:0">' + (central ? badge("moteur central", "blue") + " Cet arbitre est servi par le moteur central, le programme commun du serveur : chaque convocation reçue sur <b>" + esc(p.adresse_reception || "son adresse Referee Tracker") + "</b> est lue dès son arrivée, puis le match, les km, les indemnités, l'agenda et les alertes sont écrits dans la base. Les rappels et les recalculs passent chaque heure. Son état s'affiche ici une fois par heure, ou tout de suite avec « Diagnostic complet »."
          : 'Le moteur est le programme (Google Apps Script) propre à cet arbitre : toutes les 10 minutes il lit les convocations reçues sur <b>' + esc(p.adresse_reception || "son adresse Referee Tracker") + '</b>, crée les matchs, calcule les km, les indemnités, le carburant, l\'agenda et les alertes, puis envoie tout à l\'app. Ses réglages (adresse de départ, véhicules, tarifs) vivent dans le moteur : ils s\'affichent ici dès qu\'il publie son état (1 fois par heure, ou tout de suite avec « Diagnostic complet »).') + "</p>" +
        (E ? '<div class="subtab">État publié par le moteur</div><dl class="kv-mini"><dt>Version</dt><dd>' + esc(E.version || "?") + ' · publié ' + depuis(E.publie) + '</dd><dt>Dernier passage</dt><dd>' + esc(bat) + '</dd><dt>Temps de calcul</dt><dd>' + tempsMoteurHtml(E.temps) + '</dd><dt>Adresse de départ</dt><dd>' + (A.renseignee ? esc([A.code_postal, A.ville].filter(Boolean).join(" ")) + (A.localisee ? " " + badge("localisée", "green") : " " + badge("non localisée", "red")) : badge("non renseignée", "red")) + "</dd>" +
          '<dt>Tarifs</dt><dd>indemnité ' + esc(T.indemnite_km ?? "?") + ' €/km · usure ' + esc(T.usure_km ?? "?") + ' €/km</dd><dt>Carburant</dt><dd>' + (E.carburant ? esc(String(E.carburant.carburant || "").toUpperCase()) + " " + esc(E.carburant.prix) + " €/L (médiane de " + esc(E.carburant.n) + " station(s), " + esc(E.carburant.rayon_km) + " km)" : "aucun relevé") + "</dd>" +
          '<dt>Déclencheurs</dt><dd>' + (central ? "sans objet : les tâches sont faites par le serveur, chaque heure" : esc((Array.isArray(E.declencheurs) ? E.declencheurs : []).join(", ") || "aucun")) + "</dd><dt>" + (central ? "Données" : "Classeur") + "</dt><dd>" + esc((E.compteurs || {}).matchs ?? "?") + " match(s) · " + esc((E.compteurs || {}).mails_traites ?? "?") + " mail(s) traité(s)</dd>" +
          (E.rattrapage_b84 ? '<dt>Rattrapage b84</dt><dd class="tiny mono">' + esc(String(E.rattrapage_b84).slice(0, 260)) + "</dd>" : "") + "</dl>" +
          '<div class="subtab">Véhicules du moteur</div>' + (V.length ? '<div class="tbl"><table><thead><tr><th>Véhicule</th><th>Conso</th><th>CV</th><th>Depuis</th><th>Carburant</th></tr></thead><tbody>' + V.map((v, i) => "<tr><td>" + esc(v.nom) + "</td><td>" + esc(v.conso) + (v.carburant === "electrique" ? " kWh" : " L") + "/100</td><td>" + esc(v.cv) + "</td><td>" + esc(v.depuis) + '</td><td><select data-vcarb="' + i + '">' + CARBS_ADM.map(([k, l]) => '<option value="' + k + '"' + ((v.carburant || "") === k ? " selected" : "") + ">" + esc(l) + "</option>").join("") + "</select></td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">Aucun véhicule publié</p>')
          : '<p class="warn">Le moteur n\'a pas encore publié son état (version antérieure à b86 ou pas encore passé). Lance « Diagnostic complet » : le résultat s\'affiche dans l\'historique ci-dessous.</p>');
      z.innerHTML = etatHtml + '<div class="card-head" style="margin-top:14px"><h3>Piloter le moteur</h3><span class="sub">exécuté au prochain passage du moteur (' + (central ? "5" : "10") + ' min au plus)</span></div>' +
        '<div class="row" style="flex-wrap:wrap;gap:6px">' + ["synchro", "carburant", "diagnostic", "declencheurs"].map((k) => '<button class="btn sm" data-cmd="' + k + '"' + (central && SANS_OBJET_MC.includes(k) ? ' disabled title="Sans objet avec le moteur central : chaque mail est lu à son arrivée, il n\'y a pas de déclencheur"' : "") + ">" + LIB_CMD[k] + "</button>").join("") + '<button class="btn sm" id="mtMaj">↻ Actualiser</button></div>' +
        '<div class="subtab">Adresse de départ (calcul des km et du carburant)</div><div class="form-grid"><label class="f">Adresse<input id="mtAdr" maxlength="120"></label><label class="f">Code postal<input id="mtCp" maxlength="5" inputmode="numeric"></label><label class="f">Ville<input id="mtVille" maxlength="60"></label></div><button class="btn sm" data-cmd="adresse">Envoyer au moteur</button>' +
        '<div class="subtab">Tarifs de l\'arbitre</div><div class="form-grid"><label class="f">Indemnité km (€/km)<input id="mtIk" inputmode="decimal" placeholder="0,40"></label><label class="f">Usure (€/km)<input id="mtUs" inputmode="decimal" placeholder="0,19"></label></div><button class="btn sm" data-cmd="tarifs">Envoyer au moteur</button>' +
        '<div class="subtab">Nouveau véhicule (les matchs passés gardent l\'ancien)</div><div class="form-grid"><label class="f">Nom<input id="mtVn" maxlength="60" placeholder="Peugeot 208"></label><label class="f">Conso (L/100 km)<input id="mtVc" inputmode="decimal"></label><label class="f">CV fiscaux<input id="mtVcv" inputmode="numeric"></label><label class="f">Depuis (JJ/MM/AAAA)<input id="mtVd" placeholder="01/11/2026"></label><label class="f">Carburant<select id="mtVcarb">' + CARBS_ADM.filter((x) => x[0]).map(([k, l]) => '<option value="' + k + '">' + esc(l) + "</option>").join("") + '</select></label></div><button class="btn sm" data-cmd="vehicule">Envoyer au moteur</button>' +
        '<div class="subtab">Historique des commandes</div>' + (l.length ? '<div class="tbl"><table><thead><tr><th>Déposée</th><th>Commande</th><th>État</th><th>Résultat</th><th></th></tr></thead><tbody>' + l.map((c) => "<tr><td class=\"tiny\">" + fmt(c.cree) + "</td><td>" + esc(LIB_CMD[c.action] || c.action) + "</td><td>" + badge(...(BADGE_CMD[c.statut] || [c.statut, ""])) + '</td><td class="tiny">' + resTxt(c) + "</td><td>" + (c.statut === "en_attente" ? '<button class="btn sm" data-annul="' + c.id + '">Annuler</button>' : "") + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">Aucune commande</p>');
      if (E) { const sv = (id, v) => { const x = z.querySelector("#" + id); if (x && v != null && v !== "") x.value = String(v).replace(".", ","); };
        sv("mtCp", A.code_postal); sv("mtVille", A.ville); sv("mtIk", T.indemnite_km); sv("mtUs", T.usure_km); }
      z.querySelectorAll("[data-vcarb]").forEach((sel) => sel.addEventListener("change", async () => {
        if (!sel.value) return;
        try { await admin("commande.creer", { user_id: userId, action_moteur: "vehicule_set", params: { index: Number(sel.dataset.vcarb), carburant: sel.value } }); toast("Carburant envoyé au moteur (≤ 10 min)", "ok"); rendMoteur(); } catch (e) { toast(e.message, "err"); }
      }));
      z.querySelector("#mtMaj").onclick = rendMoteur;
      z.querySelectorAll("[data-annul]").forEach((b) => b.addEventListener("click", async () => { if (b.disabled) return; b.disabled = true; try { await admin("commande.annuler", { id: Number(b.dataset.annul) }); toast("Commande annulée", "ok"); rendMoteur(); } catch (e) { b.disabled = false; toast(e.message, "err"); } }));
      z.querySelectorAll("[data-cmd]").forEach((b) => b.addEventListener("click", async () => {
        const a = b.dataset.cmd, v = (id) => (z.querySelector("#" + id).value || "").trim(); let params = {};
        if (a === "adresse") params = { adresse: v("mtAdr"), code_postal: v("mtCp"), ville: v("mtVille") };
        if (a === "tarifs") params = { indemnite_km: v("mtIk").replace(",", "."), usure_km: v("mtUs").replace(",", ".") };
        if (a === "vehicule") params = { nom: v("mtVn"), conso: v("mtVc").replace(",", "."), cv: v("mtVcv"), depuis: v("mtVd"), carburant: v("mtVcarb") };
        if (["adresse", "tarifs", "vehicule"].includes(a) && !(await confirmer(LIB_CMD[a], "Envoyer cette modification au moteur de <strong>" + esc(nomDe(p, u.email)) + "</strong> ? Elle sera appliquée dans les 10 minutes et journalisée.", "Envoyer"))) return;
        b.disabled = true;
        try { await admin("commande.creer", { user_id: userId, action_moteur: a, params }); toast("Commande envoyée : exécution dans les 10 min", "ok"); rendMoteur(); } catch (e) { b.disabled = false; toast(e.message, "err"); }
      }));
    };
    body.querySelector("#fSaison").addEventListener("change", (e) => ouvrirFiche(userId, e.target.value));
    // b85 — saisons passées importées sans pointage (ex. historique d'un nouvel arbitre) : « Reçu » en une fois, à la demande de l'arbitre.
    body.querySelector("#fSolder").addEventListener("click", async (e) => {
      const bt = e.currentTarget; if (bt.disabled) return; bt.disabled = true;   // b200 : bloqué dès le clic (avant : seulement après la question)
      const d = new Date(), y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1, avant = y + "/" + (y + 1);
      let c; try { c = await admin("paiements.solder", { user_id: userId, saison_avant: avant, motif: "comptage", compter: true }); } catch (er) { bt.disabled = false; return toast(er.message, "err"); }
      if (!c.n) { bt.disabled = false; return toast("Rien à solder : toutes les saisons avant " + avant + " sont pointées", "ok"); }
      const motif = prompt(c.n + " match(s) des saisons avant " + avant + " ne sont pas marqués payés (" + String(c.total).replace(".", ",") + " €).\nIls passeront en « Reçu » (montant = indemnité). À faire seulement si l'arbitre confirme qu'ils sont payés.\n\nMotif (journalisé), ex. : confirmé par l'arbitre le " + d.toLocaleDateString("fr-FR") + " :");
      if (!motif || motif.trim().length < 5) { bt.disabled = false; return; }
      try { const r = await admin("paiements.solder", { user_id: userId, saison_avant: avant, motif: motif.trim() }); toast(r.n + " match(s) passé(s) en « Reçu » · le moteur les reprend au prochain passage", "ok"); invalider(); ouvrirFiche(userId, saison); } catch (er) { bt.disabled = false; toast(er.message, "err"); }
    });
    // b77 — notes internes + message direct
    const CAT_NOTE = { retour: ["Retour client", "gold"], demande: ["Demande", "blue"], bug: ["Bug", "red"], suivi: ["Suivi", "gray"], autre: ["Autre", "gray"] };
    async function chargerNotes() {
      const z = body.querySelector("#nListe"); if (!z) return;
      try { const j = await admin("notes.liste", { user_id: userId }); const l = j.data || [];
        z.innerHTML = l.length ? '<ul class="notes">' + l.map((n) => '<li><div class="row">' + badge((CAT_NOTE[n.categorie] || [n.categorie])[0], (CAT_NOTE[n.categorie] || [0, ""])[1]) + '<time class="mut tiny">' + fmt(n.cree) + '</time><span class="sp"></span><button class="btn sm" data-note="' + n.id + '">Supprimer</button></div><p>' + esc(n.texte).replace(/\n/g, "<br>") + "</p></li>").join("") + "</ul>" : '<p class="vide">Aucune note pour l\'instant.</p>';
        z.querySelectorAll("[data-note]").forEach((x) => x.addEventListener("click", async () => { if (!(await confirmer("Supprimer la note", "Supprimer définitivement cette note ?", "Supprimer", true))) return; try { await admin("note.supprimer", { id: Number(x.dataset.note) }); chargerNotes(); } catch (e) { toast(e.message, "err"); } }));
      } catch (e) { z.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; }
    }
    chargerNotes();
    body.querySelector("#nAdd").addEventListener("click", async (ev) => { const bt = ev.currentTarget, t = body.querySelector("#nTxt").value.trim(); if (t.length < 2) return toast("Note vide", "err"); if (bt.disabled) return; bt.disabled = true;   // b200 : pas de note en double
      try { await admin("note.ajouter", { user_id: userId, texte: t, categorie: body.querySelector("#nCat").value }); body.querySelector("#nTxt").value = ""; toast("Note ajoutée", "ok"); chargerNotes(); } catch (e) { toast(e.message, "err"); } finally { bt.disabled = false; } });
    { const st = body.querySelector("#mStop"); if (st) st.addEventListener("click", async () => { if (!(await confirmer("Retirer des nouveautés et offres", "Plus aucun message promotionnel (e-mail et WhatsApp) ne sera envoyé à " + esc(p.prenom || "cet arbitre") + ". Les informations de service continuent. Il pourra se réinscrire depuis Mon profil.", "Retirer"))) return;
      try { await admin("communications.retirer", { user_id: userId, canal: "tout" }); body.querySelector("#mStopEtat").textContent = "offres : non · WhatsApp : non"; p.communications = { ...(p.communications || {}), offres: false, whatsapp: false }; cache.arbitres = null; toast("Retiré : plus de nouveautés ni d'offres", "ok"); } catch (e) { toast(e.message, "err"); } }); }
    { const w = body.querySelector("#mWa"); if (w) w.addEventListener("click", () => { const sujet = body.querySelector("#mSujet").value.trim(), texte = body.querySelector("#mTxt").value.trim(); window.open(waLien(p.telephone, "Bonjour " + (p.prenom || "") + ",\n\n" + (sujet ? "*" + sujet + "*\n\n" : "") + texte + "\n\n— Referee Tracker"), "_blank", "noopener"); }); }
    body.querySelector("#mEnv").addEventListener("click", async () => {
      const sujet = body.querySelector("#mSujet").value.trim(), texte = body.querySelector("#mTxt").value.trim(), canal = body.querySelector("#mCanal").value;
      if (sujet.length < 3 || texte.length < 3) return toast("Sujet et message obligatoires", "err");
      const bt = body.querySelector("#mEnv"); if (bt.disabled) return; bt.disabled = true;   // b200 : pas de double envoi
      if (!(await confirmer("Envoyer le message", "Envoyer « " + esc(sujet) + " » à <strong>" + esc(nomDe(p, u.email)) + "</strong> ?", "Envoyer"))) { bt.disabled = false; return; }
      try { const j = await admin("message.envoyer", { cible: userId, sujet, texte, canal }); toast("Envoyé · " + j.mails + " e-mail · " + j.pushs + " notification", "ok"); body.querySelector("#mTxt").value = ""; cache.journal = null; } catch (e) { toast(e.message, "err"); } finally { bt.disabled = false; }
    });
    body.querySelector("#fTickets").addEventListener("click", fermerDrawer);
    body.querySelector("#pSave").addEventListener("click", async () => {
      const v = (id) => body.querySelector("#" + id).value.trim(); const msg = body.querySelector("#pMsg");
      const api = v("pApi"), recep = v("pRecep").toLowerCase();
      if (api && !apiOk(api)) { msg.textContent = "Adresse du moteur invalide : celle d'un moteur Google (https://script.google.com/macros/s/…/exec) ou celle du moteur central"; msg.className = "err"; return; }
      if (recep && !RECEP_RE.test(recep)) { msg.textContent = "Adresse de réception invalide (…@referee-tracker.fr)"; msg.className = "err"; return; }
      const fonctions = {}; ["ia", "evaluations", "elicence", "classements"].forEach((k) => (fonctions[k] = body.querySelector("#fn_" + k).checked));
      if (body.querySelector("#pSave").disabled) return; body.querySelector("#pSave").disabled = true;   // b200 : pas de double enregistrement
      msg.textContent = "Enregistrement…"; msg.className = "mut";
      try {
        const rProf = await admin("profil.set", { user_id: userId, prenom: v("pPrenom"), nom_ffbb: v("pNom"), email_ffbb: v("pEmailF"), telephone: v("pTel"), niveau: v("pNiveau"), statut: v("pStatut"), zones: { cd: v("pCd"), ligue: v("pLigue"), cf: body.querySelector("#pCf").checked }, adresse_reception: recep, api_url: api, fonctions });
        msg.textContent = "Enregistré ✓"; msg.className = "ok"; toast("Profil enregistré" + (rProf && rProf.moteur ? " · envoyé au moteur (appliqué sous 10 min)" : ""), "ok"); invalider();
      } catch (e) { msg.textContent = e.message; msg.className = "err"; } finally { body.querySelector("#pSave").disabled = false; }
    });
    body.querySelector("#fLien").addEventListener("click", async () => { if (!(await confirmer("Lien mot de passe", "Envoyer à <strong>" + esc(u.email) + "</strong> le mail « définis ton mot de passe » ?", "Envoyer"))) return; try { await admin("user.lien", { user_id: userId }); toast("Lien envoyé", "ok"); } catch (e) { toast(e.message, "err"); } });
    // b236 — adresse de connexion (demande de support) et export RGPD (demande reçue par mail)
    body.querySelector("#fMail").addEventListener("click", async () => {
      const v = await saisir("Changer l'adresse de connexion", "Adresse actuelle : <strong>" + esc(u.email) + "</strong>. Nouvelle adresse :", "", (x) => (/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(x.trim()) ? null : "Adresse invalide"), "Continuer");
      if (v == null) return; const nv = v.trim().toLowerCase();
      if (!(await confirmer("Changer l'adresse de connexion", "<strong>" + esc(u.email) + "</strong> → <strong>" + esc(nv) + "</strong>.<br>L'arbitre se connectera avec la nouvelle adresse (même mot de passe). Les deux adresses reçoivent un court message de sécurité. L'adresse de réception des convocations ne change pas.", "Changer"))) return;
      try { const j = await admin("user.email", { user_id: userId, email: nv }); toast("Adresse changée" + (j.prevenus && j.prevenus.nouveau ? " · arbitre prévenu" : " · message non parti, préviens-le toi-même"), "ok"); invalider(); fermerDrawer(); }
      catch (e) { toast(/Action inconnue/.test(e.message) ? "Le serveur ne sait pas encore changer une adresse : la fonction « admin » doit être mise à jour." : e.message, "err"); }
    });
    (async () => {   // b236 — « Son app » : son accès, même règle que la page Abonnements
      const z = body.querySelector("#fVueAcces"); if (!z) return;
      const D = await OUTILS.lireAbos(), a = D && (D.liste || []).find((x) => x.user_id === userId), ac = OUTILS.compte ? OUTILS.compte.acces(a, !!(D && D.paiement && D.paiement.actif === true)) : null;
      z.innerHTML = ac ? '<div class="card vue-a"><h3>Son accès</h3><p>' + badge(ac.arbitre ? "app complète" : "app en lecture seule", ac.arbitre ? "green" : "orange") + " " + badge(ac.clips ? "REF CLIPS" : "sans REF CLIPS", ac.clips ? "green" : "gray") + '</p><p class="mut tiny">' + esc(ac.pourquoi) + "</p></div>" : "";
    })().catch(() => {});
    body.querySelector("#fFusion").addEventListener("click", async () => {   // b236 — fusion de deux comptes : essai à blanc, puis phrase de confirmation
      const autres = (cache.arbitres || (cache.arbitres = (await admin("arbitres.liste")).data || [])).filter((a) => a.id !== userId && !a.admin);
      const NOMS_T = { matchs: "matchs", commandes_moteur: "commandes du moteur", tickets: "tickets", admin_notes: "notes", connexions: "jours de connexion", usage_detail: "mesures d'usage", app_env: "appareils", consentements: "acceptations des CGU", push_subscriptions: "appareils à notifications", contacts: "contacts", hotels: "hôtels", indispos: "indisponibilités", rapports: "rapports", virements: "virements", boutique_commandes: "commandes boutique", inscriptions: "demandes d'inscription" };
      dialogue("Fusionner un doublon dans le compte de " + nomDe(p, u.email), '<p class="tiny">Les données du doublon passent sur ce compte (<b>' + esc(u.email) + "</b>), puis le doublon est supprimé. Profil, formule et moteur restent ceux de ce compte.</p>" +
        '<label>Compte en double <select id="fuD"><option value="">— choisir —</option>' + autres.map((a) => '<option value="' + esc(a.id) + '">' + esc(nomDe(a.profil || {}, a.email)) + " · " + esc(a.email) + "</option>").join("") + '</select></label> <button class="btn sm" id="fuEssai">Faire l\'essai à blanc</button><div id="fuRes"></div>', (z) => {
        z.querySelector("#fuEssai").onclick = async () => {
          const doublon = z.querySelector("#fuD").value, out = z.querySelector("#fuRes"); if (!doublon) return toast("Choisis le compte en double", "err");
          out.innerHTML = '<p class="mut tiny">Essai en cours…</p>';
          let j; try { j = await admin("comptes.fusionner", { garder: userId, doublon, essai: true }); }
          catch (e) { out.innerHTML = '<p class="err tiny">' + esc(/Action inconnue/.test(e.message) ? "La fusion n'est pas encore installée sur le serveur (fonction « admin » à mettre à jour)." : e.message) + "</p>"; return; }
          const T = Object.entries((j.rapport && j.rapport.tables) || {}), refus = T.filter(([, v]) => v.refus);
          out.innerHTML = '<div class="tbl"><table><thead><tr><th>Données</th><th class="right">Passent</th><th class="right">Déjà là (restent)</th><th></th></tr></thead><tbody>' +
            (T.length ? T.map(([k, v]) => "<tr><td>" + esc(NOMS_T[k] || k) + '</td><td class="num right">' + v.deplaces + '</td><td class="num right">' + v.conflits + "</td><td>" + (v.refus ? badge("refusé : " + v.refus, "red") : "") + "</td></tr>").join("") : '<tr><td colspan="4" class="vide">Le doublon n\'a aucune donnée à reprendre.</td></tr>') + "</tbody></table></div>" +
            '<p class="tiny">' + j.fichiers + " fichier(s) (PDF) passeront aussi." + (j.moteur_doublon ? " " + badge("le doublon a un moteur Google : à retirer à la main ensuite", "orange") : "") + "</p>" +
            (refus.length ? '<p class="err tiny">Une règle de la base refuse ce déplacement : la fusion ne peut pas se faire (rien n\'a changé).</p>'
              : '<label class="tiny">Pour fusionner, tape exactement <code>' + esc(j.attendu) + '</code><br><input id="fuOk" autocomplete="off" style="width:100%"></label><div class="dlg-actions"><button class="btn danger" id="fuGo">Fusionner pour de vrai</button></div>');
          const go = out.querySelector("#fuGo"); if (go) go.onclick = async () => {
            const v = out.querySelector("#fuOk").value.trim(); if (v !== j.attendu) return toast("Phrase incorrecte", "err"); go.disabled = true;
            try { const r = await admin("comptes.fusionner", { garder: userId, doublon, essai: false, confirmation: v }); fermerDlg(); fermerDrawer(); invalider(); cache.arbitres = null;
              dialogue("Fusion faite", "<p>Le doublon" + (r.doublon ? " (" + esc(r.doublon) + ")" : "") + " est fusionné dans le compte de " + esc(nomDe(p, u.email)) + " puis supprimé. " + r.fichiers_deplaces + " fichier(s) déplacé(s). Tout est noté dans le journal.</p>");
              if (courant === "arbitres") rendus.arbitres(true).catch(erreur); }
            catch (e) { go.disabled = false; toast(e.message, "err"); } };
        };
      });
    });
    body.querySelector("#fExport").addEventListener("click", async () => {
      if (!(await confirmer("Exporter ses données", "Préparer le fichier de <u>toutes</u> les données de <strong>" + esc(nomDe(p, u.email)) + "</strong> (droit d'accès RGPD, réponse sous 30 jours). Le fichier est téléchargé ici : à transmettre à l'arbitre par un moyen sûr. Rien n'est envoyé automatiquement.", "Préparer le fichier"))) return;
      const bt = body.querySelector("#fExport"); bt.disabled = true; bt.textContent = "Préparation…";
      try { const j = await admin("arbitre.exporter", { user_id: userId });
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(j.export, null, 2)], { type: "application/json" }));
        a.download = "export-rgpd-" + String(p.prenom || "arbitre").normalize("NFD").replace(/[^A-Za-z0-9]+/g, "-") + "-" + jourIso() + ".json"; a.click(); toast("Fichier prêt (tracé dans le journal)", "ok"); }
      catch (e) { toast(/Action inconnue/.test(e.message) ? "Le serveur ne sait pas encore exporter : la fonction « admin » doit être mise à jour." : e.message, "err"); }
      finally { bt.disabled = false; bt.textContent = "Exporter ses données (RGPD)"; }
    });
    body.querySelector("#fCode").addEventListener("click", async () => { if (!(await confirmer("Code de première connexion", "Régénérer le code (l'ancien devient invalide) et l'envoyer par mail à <strong>" + esc(p.email_connexion || u.email) + "</strong> ?", "Régénérer et envoyer"))) return; try { await admin("code.regenerer", { user_id: userId }); toast("Code envoyé", "ok"); invalider(); ouvrirFiche(userId, saison); } catch (e) { toast(e.message, "err"); } });
    body.querySelector("#fSusp").addEventListener("click", async () => { const s = !u.banni; if (!(await confirmer(s ? "Suspendre" : "Réactiver", (s ? "Suspendre l'accès de " : "Réactiver ") + "<strong>" + esc(u.email) + "</strong> ?", s ? "Suspendre" : "Réactiver", s))) return; try { await admin(s ? "user.suspendre" : "user.reactiver", { user_id: userId }); toast(s ? "Compte suspendu" : "Compte réactivé", "ok"); invalider(); ouvrirFiche(userId, saison); } catch (e) { toast(e.message, "err"); } });
    body.querySelector("#fPing").addEventListener("click", async () => { const r = body.querySelector("#fPingRes"); r.textContent = "Test en cours…"; try { const j = await admin("sante.ping", { user_id: userId }); r.innerHTML = j.ping ? badge("OK · " + j.latence_ms + " ms", "green") : badge("KO · HTTP " + (j.http || "—") + " · " + (j.detail || "") , "red"); } catch (e) { r.innerHTML = badge(e.message, "red"); } });
    body.querySelector("#fSuppr").addEventListener("click", async () => {
      const attendu = "SUPPRIMER " + (p.prenom || u.email || "").trim();
      if (!(await confirmer("Supprimer le compte", "Tu vas supprimer <strong>" + esc(nomDe(p, u.email)) + "</strong> (" + esc(u.email) + ") et <u>toutes</u> ses données. Cette action est irréversible et journalisée.", "Continuer", true))) return;
      const v = await saisir("Confirmation finale", "Saisis exactement <code>" + esc(attendu) + "</code> pour confirmer.", attendu, (x) => (x === attendu ? null : "Texte incorrect"), "Supprimer définitivement");
      if (v == null) return;
      try { const j = await admin("user.supprimer", { user_id: userId, confirmation: v }); toast("Compte supprimé", "ok"); fermerDrawer(); invalider(); dialogue("Compte supprimé", '<pre class="code">' + esc(JSON.stringify(j.supprime || {}, null, 1)) + "</pre>"); } catch (e) { toast(e.message, "err"); }
    });
  }

  // =====================================================================
  // 3. INSCRIPTIONS
  // =====================================================================
  let filtreInsc = "";
  rendus.inscriptions = async function (force) {
    const el = $("sec-inscriptions");
    if (force || !cache.inscriptions) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.inscriptions = (await admin("inscriptions.liste")).data || []; }
    const l = cache.inscriptions; compter("inscriptions", l.filter((i) => i.statut === "recue" || i.statut === "erreur" || i.statut === "attente").length || "");
    el.innerHTML = '<div class="toolbar"><span class="pill' + (!filtreInsc ? " on" : "") + '" data-f="">Toutes (' + l.length + ")</span>" + ["attente", "recue", "moteur_attribue", "moteur_cree", "prete", "erreur"].map((s) => '<span class="pill' + (filtreInsc === s ? " on" : "") + '" data-f="' + s + '">' + esc(({ attente: "En attente", recue: "Reçues", moteur_attribue: "Moteur en route", moteur_cree: "Moteur créé", prete: "Prêtes", erreur: "En erreur" })[s] || s) + " (" + l.filter((i) => i.statut === s).length + ")</span>").join("") +
      '<span class="sp"></span><button class="btn sm" id="btnCmdFile">Copier la commande file d\'attente</button><button class="btn sm" id="btnCsvInsc">Export CSV</button></div>' +
      '<p class="mut tiny">Places : <code>pub.beta</code> (Configuration) — au-delà de <em>max</em>, les demandes arrivent en « attente » et tu les acceptes ici une par une. Parcours : inscription reçue → <code>zsh rt-beta.sh --file-attente</code> crée le moteur → « Marquer moteur créé » (api_url) → « Envoyer le code » (statut prête). Une erreur de route Cloudflare se lève avec « Route faite ».</p><div id="tblInsc"></div>';
    el.querySelectorAll(".pill").forEach((p) => p.addEventListener("click", () => { filtreInsc = p.dataset.f; rendus.inscriptions(false); }));
    $("btnCmdFile").addEventListener("click", () => copier("zsh rt-beta.sh --file-attente"));
    $("btnCsvInsc").addEventListener("click", () => csv([["date", "email", "prenom", "nom_ffbb", "zones", "niveau", "fichiers", "fichiers_ok", "statut", "erreur", "api_url", "adresse_reception"]].concat(l.map((i) => [i.created_at, i.email, i.prenom, i.nom_ffbb, zonesTxt(i.zones), i.niveau, i.fichiers, i.fichiers_ok ? "oui" : "non", i.statut, i.erreur, i.api_url, i.adresse_reception])), "inscriptions.csv"));
    tableau($("tblInsc"), [
      { t: "Date", k: "created_at", r: (i) => fmt(i.created_at) },
      { t: "E-mail", k: "email", r: (i) => '<span class="ellip" title="' + esc(i.email) + '">' + esc(i.email) + "</span>" },
      { t: "Prénom", k: "prenom", r: (i) => "<strong>" + esc(i.prenom || "—") + "</strong>" },
      { t: "Nom officiel", k: "nom_ffbb", r: (i) => esc(i.nom_ffbb || "—") },
      { t: "Zones", k: (i) => zonesTxt(i.zones), cl: "nw col-moyen", r: (i) => esc(zonesTxt(i.zones)) },
      { t: "Fichiers", k: "fichiers", cl: "right col-moyen", r: (i) => '<span class="num">' + esc(i.fichiers) + "</span> " + (i.fichiers_ok ? badge("ok", "green") : i.fichiers ? badge("à vérifier", "orange") : "") },
      { t: "Statut", k: "statut", r: (i) => badgeStatut(i.statut) + (i.api_url ? " " + badge("moteur", "green") : "") },
      // b122 — une inscription terminée (« prête ») peut garder le texte d'une ancienne tentative ratée : on ne l'affiche plus comme une erreur.
      { t: "Erreur", k: "erreur", r: (i) => i.erreur && i.statut === "prete" ? '<span class="mut tiny" title="' + esc(i.erreur) + '">ancienne erreur, corrigée</span>' : '<span class="err tiny">' + esc(i.erreur || "") + "</span>" },
      { t: "", cl: "actions", r: (i) => (i.statut === "attente" ? '<button class="btn sm pri" data-act="accepter">Accepter</button>' : '<button class="btn sm" data-act="cmd" title="Commande + JSON">Commande</button>') + (i.statut !== "prete" ? '<button class="btn sm" data-act="moteur">Moteur créé</button>' : "") + (i.user_id ? '<button class="btn sm" data-act="code">Envoyer le code</button>' : "") + (i.erreur ? '<button class="btn sm" data-act="route">Route faite</button>' : "") + (i.statut !== "erreur" ? '<button class="btn sm danger" data-act="rejeter">Rejeter</button>' : "") + (i.user_id ? '<button class="btn sm" data-act="fiche">Fiche</button>' : "") },
    ], l, { recherche: rechercheCourante, tri: "Date", sens: -1, filtre: (i) => !filtreInsc || i.statut === filtreInsc, texte: (i) => [i.email, i.prenom, i.nom_ffbb, i.statut, i.erreur, zonesTxt(i.zones)].join(" ").toLowerCase(),
      action: async (act, i) => {
        try {
          if (act === "cmd") {
            const json = JSON.stringify({ id: i.id, user_id: i.user_id, email: i.email, prenom: i.prenom, nom_ffbb: i.nom_ffbb, zones: i.zones, niveau: i.niveau, fournisseur_mail: i.fournisseur_mail, adresse_reception: i.adresse_reception, fichiers: i.fichiers });
            dialogue("Commande de provisionnement — " + i.email, '<p>Dans le terminal (dossier du script) :</p><pre class="code">zsh rt-beta.sh --file-attente</pre><p>Ligne d\'inscription :</p><pre class="code">' + esc(json) + '</pre><div class="dlg-actions"><button class="btn" id="cp1">Copier la commande</button><button class="btn pri" id="cp2">Copier le JSON</button></div>', (b) => { b.querySelector("#cp1").onclick = () => copier("zsh rt-beta.sh --file-attente"); b.querySelector("#cp2").onclick = () => copier(json); });
          } else if (act === "moteur") {
            const api = await saisir("Marquer le moteur créé", "Adresse du moteur de <strong>" + esc(i.prenom || i.email) + '</strong>. Moteur central : colle <code class="tiny">' + esc(MC_URL) + "</code>. Moteur Google : son URL /exec.", "https://script.google.com/macros/s/…/exec", (v) => (apiOk(v) ? null : "Attendu : l'adresse du moteur central, ou https://script.google.com/macros/s/<id>/exec"), "Enregistrer");
            if (!api) return; await admin("inscription.moteur", { id: i.id, api_url: api }); toast("Moteur enregistré (profil moteur_pret)", "ok"); invalider();
          } else if (act === "code") {
            if (!(await confirmer("Envoyer le code", "Générer et envoyer le code de première connexion à <strong>" + esc(i.email) + "</strong> ? L'inscription passera en « prête ».", "Envoyer"))) return;
            await admin("code.regenerer", { user_id: i.user_id }); toast("Code envoyé", "ok"); invalider();
          } else if (act === "route") {
            if (!(await confirmer("Route Cloudflare manuelle", "Confirmer que la route e-mail Cloudflare de <strong>" + esc(i.adresse_reception || i.email) + "</strong> a été créée à la main ? L'erreur sera effacée.", "Route faite"))) return;
            await admin("inscription.route_ok", { id: i.id }); toast("Erreur effacée", "ok"); invalider();
          } else if (act === "rejeter") {
            const motif = await saisir("Rejeter l'inscription", "Motif (facultatif) du rejet de <strong>" + esc(i.email) + "</strong>. Le compte n'est pas supprimé (voir sa fiche pour cela).", "Doublon, demande invalide…", null, "Rejeter");
            if (motif === null) return; await admin("inscription.rejeter", { id: i.id, motif }); toast("Inscription rejetée", "ok"); invalider();
          } else if (act === "accepter") {
            if (!(await confirmer("Accepter la demande", "Créer le compte de <strong>" + esc(i.email) + "</strong> (adresse de réception, route, mail « nous configurons ton compte ») ? Elle passera dans la file « reçue ».", "Accepter"))) return;
            await admin("inscription.accepter", { id: i.id }); toast("Demande acceptée : compte créé", "ok"); invalider();
          } else if (act === "fiche") ouvrirFiche(i.user_id);
        } catch (e) { toast(e.message, "err"); }
      } });
  };

  // =====================================================================
  // b86 — NOUVELLES SECTIONS (espace Application / espace Arbitres)
  // =====================================================================
  // b182 (campagne pirate) : libellé et sous-titre échappés aussi (le prénom choisi par un arbitre y passe : « X en retard »)
  const tuileB = (v, l, cl, sub) => '<div class="tile ' + esc(cl || "") + '"><b>' + esc(v) + "</b><span>" + esc(l) + "</span>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</div>";
  const hm = (m) => { m = Math.round(Number(m) || 0); return m >= 60 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") : m + " min"; };
  const ficheDe = (uid) => (uid ? ouvrirFiche(uid) : null);

  // =====================================================================
  // b87 — INDICATEURS (cockpit) : application, arbitres, qualité des données — une seule requête kpi.complet
  // =====================================================================
  const kpiCharger = async (force) => { if (force || !cache.kpi || Date.now() - cache.kpi.t > 5 * 60000) cache.kpi = { t: Date.now(), d: await admin("kpi.complet") }; return cache.kpi.d; };
  const ent = (n) => (Number(n) || 0).toLocaleString("fr-FR");
  const pc1 = (v) => (v == null ? "—" : String(v).replace(".", ",") + " %");
  const etat = (v, bon, moyen, inverse) => { if (v == null) return "gray"; return inverse ? (v <= bon ? "green" : v <= moyen ? "orange" : "red") : (v >= bon ? "green" : v >= moyen ? "orange" : "red"); };
  const carte = (t, sub, html, cl) => '<div class="card' + (cl ? " " + cl : "") + '"><div class="card-head"><h3>' + t + "</h3>" + (sub ? '<span class="sub">' + sub + "</span>" : "") + "</div>" + html + "</div>";
  const entete = (d, id) => '<div class="toolbar"><span class="mut tiny">Calculé ' + esc(depuis(d.genere)) + " · saison " + esc(d.saison) + ' · recalcul automatique toutes les 5 min</span><span class="sp"></span><button class="btn sm" id="' + id + 'Csv">Export CSV</button><button class="btn sm" id="' + id + 'Maj">↻ Recalculer</button></div>';

  // =====================================================================
  // b91 — COCKPIT D'EXPLOITATION (inspiré des consoles SAP : tuiles KPI, moniteur d'alertes, vue système)
  // =====================================================================
  let cockpitAuto = null;
  function spark(vals, cl) {   // micro-graphique SVG (30 points)
    const v = (vals || []).map((x) => Number(x) || 0); if (!v.length) return "";
    const max = Math.max(1, ...v), w = 150, hh = 30, st = w / Math.max(1, v.length - 1);
    const pts = v.map((x, i) => (i * st).toFixed(1) + "," + (hh - 2 - (x / max) * (hh - 4)).toFixed(1)).join(" ");
    return '<svg class="spark ' + (cl || "") + '" viewBox="0 0 ' + w + " " + hh + '" preserveAspectRatio="none"><polyline points="0,' + hh + " " + pts + " " + w + "," + hh + '" class="a"/><polyline points="' + pts + '" class="l"/></svg>';
  }
  function tendance(vals, n) {   // n derniers jours vs n précédents
    const v = (vals || []).map((x) => Number(x) || 0), a = v.slice(-n).reduce((t, x) => t + x, 0), b = v.slice(-2 * n, -n).reduce((t, x) => t + x, 0);
    if (!a && !b) return ""; if (!b) return '<span class="tdc up">▲ nouveau</span>';
    const d = Math.round(((a - b) / b) * 100); return '<span class="tdc ' + (d > 0 ? "up" : d < 0 ? "down" : "") + '">' + (d > 0 ? "▲ +" : d < 0 ? "▼ " : "= ") + d + " % vs " + n + " j préc.</span>";
  }
  const fTuile = (o) => '<div class="ft ' + (o.etat ? "ft-" + o.etat : "") + (o.lien ? " clic" : "") + '"' + (o.lien ? ' data-lien="' + o.lien + '"' : "") + ' title="' + esc(o.aide || "") + '"><div class="ft-h"><b>' + esc(o.titre) + "</b><span>" + esc(o.sous || "") + '</span></div><div class="ft-k"><em>' + esc(o.val) + "</em>" + (o.unite ? "<small>" + esc(o.unite) + "</small>" : "") + "</div>" + (o.tdc || "") + (o.spark || "") + '<div class="ft-f">' + esc(o.pied || "") + "</div></div>";
  const fGroupe = (titre, tuiles) => '<section class="fg"><h3>' + esc(titre) + '</h3><div class="fg-t">' + tuiles.join("") + "</div></section>";
  const SEV = { 1: ["Critique", "red"], 2: ["Élevée", "orange"], 3: ["Moyenne", "gold"], 4: ["Info", "gray"] };
  // b205 — SEUILS D'ALERTE de l'admin : avant écrits en dur un peu partout, maintenant réglables dans Paramètres › Technique
  // (clé admin.seuils, lisible par un administrateur seulement). Sans réglage enregistré, ce sont les valeurs d'origine.
  // Ils ne changent que ce que l'admin affiche : le rappel aux arbitres et la surveillance des moteurs gardent leurs délais sur le serveur.
  const SEUILS_DEFAUT = { moteur_marche_min: 90, moteur_critique_min: 360, moteur_retard_min: 75, moteur_arrete_min: 180, sans_convoc_jours: 21 };
  const SEUILS_BORNES = { moteur_marche_min: [30, 720], moteur_critique_min: [60, 2880], moteur_retard_min: [30, 720], moteur_arrete_min: [60, 2880], sans_convoc_jours: [7, 90] };
  const SEUILS = Object.assign({}, SEUILS_DEFAUT);
  function seuilsAppliquer(v) { Object.keys(SEUILS_DEFAUT).forEach((k) => { const n = Math.round(Number(v && v[k])), B = SEUILS_BORNES[k]; SEUILS[k] = Number.isFinite(n) && n >= B[0] && n <= B[1] ? n : SEUILS_DEFAUT[k]; });
    if (SEUILS.moteur_critique_min <= SEUILS.moteur_marche_min) SEUILS.moteur_critique_min = SEUILS_DEFAUT.moteur_critique_min > SEUILS.moteur_marche_min ? SEUILS_DEFAUT.moteur_critique_min : SEUILS.moteur_marche_min * 2;
    if (SEUILS.moteur_arrete_min <= SEUILS.moteur_retard_min) SEUILS.moteur_arrete_min = SEUILS_DEFAUT.moteur_arrete_min > SEUILS.moteur_retard_min ? SEUILS_DEFAUT.moteur_arrete_min : SEUILS.moteur_retard_min * 2; }
  let seuilsLus = null;
  const seuilsLire = (force) => (seuilsLus && !force ? seuilsLus : (seuilsLus = sbRest("config_globale?select=valeur&cle=eq.admin.seuils").then((l) => seuilsAppliquer(l && l[0] && l[0].valeur), () => { seuilsLus = null; })));
  const enMarche = (m) => m.minutes != null && m.minutes <= SEUILS.moteur_marche_min;
  rendus.cockpit = async function (force) {
    const el = $("sec-cockpit");
    if (force || !cache.cockpit) { if (!cache.cockpit) el.innerHTML = '<p class="mut">Chargement du cockpit…</p>';
      // b200 — les 3 lectures partent ensemble (avant : l'une après l'autre)
      const [ck, stock, pubApp] = await Promise.all([rpcAdmin("rt_cockpit"), rpcAdmin("rt_stock_etat").catch(() => null),
        sbRest("config_globale?select=valeur&cle=eq.pub.app").then((l) => (l && l[0] && l[0].valeur) || {}, () => ({})), seuilsLire()]);
      cache.cockpit = Object.assign(ck || {}, { stock, pubApp }); }
    const C = cache.cockpit, S = C.series || [], col = (k) => S.map((d) => d[k]), som = (k, n) => col(k).slice(-n).reduce((t, x) => t + (Number(x) || 0), 0);
    const M = C.moteurs || [], F = C.file || {}, B = C.base || {}, E = C.env || {}, P = {}; (C.perf || []).forEach((p) => (P[p.metrique] = p));
    const vNum = (v) => Number((String(v || "").match(/b(\d+)/i) || [])[1]) || 0;   // b200 : « b184 » est plus récent que « b98 » (avant : tri alphabétique)
    const vRef = M.map((m) => m.version).filter(Boolean).sort((a, b) => vNum(a) - vNum(b) || String(a).localeCompare(String(b))).pop() || "";
    const enLigne = M.filter(enMarche), horsLigne = M.filter((m) => !enMarche(m));   // b205 : seuil réglable (Paramètres › Technique)
    const dispo = M.length ? Math.round(M.reduce((t, m) => t + (m.dispo_7j ?? 0), 0) / M.length) : null;
    const err7 = som("erreurs", 7), fin = C.finances || {}, reste = (fin.du || 0) - (fin.recu || 0), recouv = fin.du ? Math.round((100 * fin.recu) / fin.du) : null;
    const eur = (v) => Math.round(v || 0).toLocaleString("fr-FR");
    const nNotifOk = (E.notifications || {}).granted || 0, kpiActifs = S.length ? S[S.length - 1].actifs : 0;
    // ---- moniteur d'alertes (règles)
    const AL = [];
    horsLigne.forEach((m) => AL.push({ s: m.minutes == null || m.minutes > SEUILS.moteur_critique_min ? 1 : 2, d: "Moteurs", m: "Moteur sans nouvelles depuis " + (m.minutes == null ? "toujours" : hm(m.minutes)), o: m.prenom, l: "#moteurs" }));
    { const vieux = M.filter((m) => vRef && m.version && vNum(m.version) < vNum(vRef));   // b150 — une seule ligne au lieu d'une par moteur
      if (vieux.length) AL.push({ s: 3, d: "Moteurs", m: vieux.length + " moteur" + (vieux.length > 1 ? "s" : "") + " pas à jour (dernière version : " + vRef + ")", o: vieux.map((m) => m.prenom).filter(Boolean).slice(0, 4).join(", ") + (vieux.length > 4 ? "…" : ""), l: "#moteurs" }); }
    if (err7) AL.push({ s: err7 > 50 ? 2 : 3, d: "Application", m: err7 + " erreur(s) JavaScript sur 7 jours", o: (C.erreurs || []).length + " type(s)", l: "#cockpit" });
    if (F.tickets_bloquants) AL.push({ s: 1, d: "Support", m: F.tickets_bloquants + " ticket(s) bloquant(s) ouvert(s)", o: "Tickets", l: "#tickets" });
    else if (F.tickets_ouverts) AL.push({ s: 3, d: "Support", m: F.tickets_ouverts + " ticket(s) ouvert(s)", o: "Tickets", l: "#tickets" });
    if (F.inscriptions_erreur) AL.push({ s: 1, d: "Inscriptions", m: F.inscriptions_erreur + " inscription(s) en erreur", o: "Inscriptions", l: "#inscriptions" });
    if (F.inscriptions_attente) AL.push({ s: 2, d: "Inscriptions", m: F.inscriptions_attente + " demande(s) à traiter", o: "Inscriptions", l: "#inscriptions" });
    if (F.commandes_erreur_7j) AL.push({ s: 2, d: "Moteurs", m: F.commandes_erreur_7j + " commande(s) moteur en erreur (7 j)", o: "Commandes", l: "#moteurs" });
    if (F.commandes_attente > 3) AL.push({ s: 3, d: "Moteurs", m: F.commandes_attente + " commande(s) en attente", o: "Commandes", l: "#moteurs" });
    if (F.push_echecs) AL.push({ s: 3, d: "Notifications", m: F.push_echecs + " appareil(s) push en échec répété", o: "Push", l: "#sante" });
    if (F.paiements_retard_30j) AL.push({ s: 2, d: "Paiements", m: F.paiements_retard_30j + " paiement(s) en retard de plus de 30 jours", o: F.paiements_retard + " en retard au total", l: "#paiements" });
    if (F.a_verifier) AL.push({ s: 3, d: "Paiements", m: F.a_verifier + " paiement(s) à vérifier", o: "", l: "#paiements" });
    if (F.warnings) AL.push({ s: 4, d: "Qualité", m: F.warnings + " avertissement(s) finance sur la saison", o: "", l: "#qualite" });
    if (F.sans_km) AL.push({ s: 3, d: "Qualité", m: F.sans_km + " match(s) sans kilométrage", o: "", l: "#qualite" });
    const ST = C.stock || [], stLibres = ST.filter((x) => x.statut === "libre").length;
    if (C.stock) { const seuil = Number((C.pubApp || {}).stock_seuil ?? 2); if (stLibres <= Math.max(0, seuil - 1) || stLibres === 0 || stLibres < seuil) AL.push({ s: stLibres ? 2 : 1, d: "Inscriptions", m: (stLibres ? "Plus que " + stLibres + " moteur libre" : "Plus aucun moteur libre") + " en réserve : les inscriptions passeront en file d'attente", o: "zsh rt-beta.sh --stock 5", l: "#inscriptions" });
      ST.filter((x) => x.statut === "erreur").forEach((x) => AL.push({ s: 1, d: "Inscriptions", m: "Mise en route du moteur " + x.nom + " en échec" + (x.erreur ? " : " + x.erreur.slice(0, 120) : ""), o: x.arbitre || "", l: "#inscriptions" }));
      ST.filter((x) => x.statut === "attribue" && x.attribue_le && Date.now() - Date.parse(x.attribue_le) > 3600000).forEach((x) => AL.push({ s: 2, d: "Inscriptions", m: "Moteur " + x.nom + " attribué depuis plus d'1 h sans être prêt", o: x.arbitre || "", l: "#inscriptions" })); }
    if (som("alertes", 7)) AL.push({ s: 4, d: "Moteurs", m: som("alertes", 7) + " mail(s) non reconnu(s) sur 7 jours", o: "", l: "#alertes" });
    if (P.api && P.api.moyenne_ms > 1500) AL.push({ s: 3, d: "Performance", m: "Base lente : " + P.api.moyenne_ms + " ms en moyenne", o: "", l: "#cockpit" });
    if (P.chargement && P.chargement.moyenne_ms > 4000) AL.push({ s: 3, d: "Performance", m: "Chargement lent : " + (P.chargement.moyenne_ms / 1000).toFixed(1) + " s", o: "", l: "#cockpit" });
    AL.sort((a, b) => a.s - b.s);
    cache.cockpitAL = AL;   // b100 — repris par la page Accueil
    const etatG = AL.some((a) => a.s === 1) ? ["Critique", "red"] : AL.some((a) => a.s === 2) ? ["Attention", "orange"] : ["Opérationnel", "green"]; cache.cockpitEtat = etatG;
    // ---- rendu
    el.innerHTML =
      '<div class="ck-bar"><span class="sema ' + etatG[1] + '"></span><div><b>État global : ' + etatG[0] + '</b><span class="mut tiny">' + AL.filter((a) => a.s <= 2).length + " alerte(s) critique(s) ou élevée(s) · " + AL.length + " au total · saison " + esc(C.saison) + " · " + fmt(C.genere) + '</span></div><label class="ck-auto"><input type="checkbox" id="ckAuto"' + (cockpitAuto ? " checked" : "") + '> Actualisation auto (1 min)</label><button class="btn" id="ckXlsx">⬇ Excel</button></div>' +
      fGroupe("Santé du système", [
        fTuile({ titre: "Moteurs en ligne", sous: "passage < " + hm(SEUILS.moteur_marche_min), val: enLigne.length + " / " + M.length, etat: horsLigne.length ? (horsLigne.some((m) => m.minutes == null || m.minutes > SEUILS.moteur_critique_min) ? "err" : "warn") : "ok", pied: horsLigne.length ? "Hors ligne : " + horsLigne.map((m) => m.prenom).join(", ") : "Tous les moteurs répondent", lien: "#moteurs" }),
        fTuile({ titre: "Disponibilité", sous: "moteurs, 7 jours", val: dispo == null ? "—" : dispo, unite: "%", etat: dispo == null ? "" : dispo >= 95 ? "ok" : dispo >= 80 ? "warn" : "err", pied: "heures couvertes / heures écoulées", lien: "#moteurs", aide: "Mesure démarrée en b91" }),
        fTuile({ titre: "Mails traités", sous: "24 h", val: som("mails", 1), tdc: tendance(col("mails"), 7), spark: spark(col("mails")), pied: "7 j : " + som("mails", 7), lien: "#moteurs" }),
        fTuile({ titre: "Erreurs application", sous: "7 jours", val: err7, etat: err7 > 50 ? "err" : err7 ? "warn" : "ok", tdc: tendance(col("erreurs"), 7), spark: spark(col("erreurs"), "red"), pied: (C.erreurs || []).length + " type(s) distinct(s)" }),
        fTuile({ titre: "Chargement de l'app", sous: "moyenne 7 j", val: P.chargement ? (P.chargement.moyenne_ms / 1000).toFixed(1) : "—", unite: "s", etat: !P.chargement ? "" : P.chargement.moyenne_ms > 4000 ? "warn" : "ok", spark: spark(col("chargement_ms")), pied: P.chargement ? P.chargement.n + " mesures · max " + (P.chargement.max_ms / 1000).toFixed(1) + " s" : "mesure démarrée en b91" }),
        fTuile({ titre: "Réponse base", sous: "moyenne 7 j", val: P.api ? P.api.moyenne_ms : "—", unite: "ms", etat: !P.api ? "" : P.api.moyenne_ms > 1500 ? "warn" : "ok", spark: spark(col("api_ms")), pied: P.api ? P.api.n + " requêtes · " + (P.api.lents || 0) + " lentes" : "mesure démarrée en b91" }),
        fTuile({ titre: "Réponse moteurs", sous: "Apps Script, 7 j", val: P.moteur ? (P.moteur.moyenne_ms / 1000).toFixed(1) : "—", unite: "s", etat: !P.moteur ? "" : P.moteur.moyenne_ms > 8000 ? "warn" : "ok", pied: P.moteur ? P.moteur.n + " appels · " + ((P.moteur_echec || {}).n || 0) + " échec(s)" : "mesure démarrée en b91" }),
        fTuile({ titre: "Base de données", sous: "Supabase", val: B.taille_mo ?? "—", unite: "Mo", etat: (B.taille_mo || 0) > 400 ? "warn" : "ok", pied: "stockage " + (B.stockage_mo ?? 0) + " Mo · " + (B.fichiers ?? 0) + " fichier(s)", aide: "Plan gratuit : 500 Mo de base, 1 Go de stockage" }),
      ]) +
      fGroupe("Audience", [
        fTuile({ titre: "Actifs aujourd'hui", sous: "arbitres", val: kpiActifs, tdc: tendance(col("actifs"), 7), spark: spark(col("actifs")), pied: "30 jours d'historique", lien: "#appstats" }),
        fTuile({ titre: "Temps d'utilisation", sous: "7 jours", val: minutesTxt(som("minutes", 7)), tdc: tendance(col("minutes"), 7), spark: spark(col("minutes")), pied: "30 j : " + minutesTxt(som("minutes", 30)), lien: "#appstats" }),
        fTuile({ titre: "Comptes", sous: "authentification", val: B.comptes_auth ?? 0, pied: (B.connexions_auth_24h ?? 0) + " connexion(s) par code sur 24 h", lien: "#arbitres" }),
        fTuile({ titre: "App installée", sous: "écran d'accueil", val: (E.installee ?? 0) + " / " + (E.mesures ?? 0), etat: E.mesures && E.installee < E.mesures / 2 ? "warn" : "", pied: "arbitres mesurés sur 30 j", aide: "Mesure démarrée en b91" }),
        fTuile({ titre: "Notifications", sous: "autorisées", val: nNotifOk + " / " + (E.mesures ?? 0), etat: E.mesures && nNotifOk < E.mesures / 2 ? "warn" : "", pied: "refusées : " + ((E.notifications || {}).denied || 0) }),
      ]) +
      fGroupe("Activité", [
        fTuile({ titre: "Matchs importés", sous: "7 jours", val: som("matchs", 7), tdc: tendance(col("matchs"), 7), spark: spark(col("matchs"), "gold"), pied: "saison : " + (fin.matchs ?? 0) + " matchs", lien: "#userstats" }),
        fTuile({ titre: "Mails non reconnus", sous: "7 jours", val: som("alertes", 7), etat: som("alertes", 7) > 5 ? "warn" : "", spark: spark(col("alertes"), "orange"), pied: "convocations à rattacher", lien: "#alertes" }),
        fTuile({ titre: "Inscriptions", sous: "30 jours", val: som("inscriptions", 30), spark: spark(col("inscriptions")), pied: (F.inscriptions_attente || 0) + " à traiter", etat: F.inscriptions_erreur ? "err" : F.inscriptions_attente ? "warn" : "", lien: "#inscriptions" }),
        fTuile({ titre: "Moteurs en réserve", sous: "inscriptions automatiques", val: C.stock ? stLibres + " / " + ST.length : "—", etat: !C.stock ? "" : stLibres >= 3 ? "ok" : stLibres >= 1 ? "warn" : "err", pied: C.stock ? ST.filter((x) => x.statut === "pret").length + " attribué(s) et prêt(s)" : "", lien: "#inscriptions", aide: "Recharger : zsh rt-beta.sh --stock 5" }),
        fTuile({ titre: "Tickets", sous: "ouverts", val: F.tickets_ouverts ?? 0, etat: F.tickets_bloquants ? "err" : F.tickets_ouverts ? "warn" : "ok", pied: (F.tickets_bloquants || 0) + " bloquant(s) · " + som("tickets", 30) + " sur 30 j", lien: "#tickets" }),
        fTuile({ titre: "Kilomètres", sous: "saison", val: eur(fin.km), unite: "km", pied: fin.matchs ? Math.round((fin.km || 0) / fin.matchs) + " km A/R par match" : "", lien: "#userstats" }),
      ]) +
      fGroupe("Finances des arbitres", [
        fTuile({ titre: "Indemnités", sous: "saison", val: eur(fin.du), unite: "€", pied: "dues sur les matchs de la saison", lien: "#userstats" }),
        fTuile({ titre: "Recouvrement", sous: "reçu / dû", val: recouv == null ? "—" : recouv, unite: "%", etat: recouv == null ? "" : recouv >= 70 ? "ok" : recouv >= 40 ? "warn" : "err", pied: eur(fin.recu) + " € reçus", lien: "#paiements" }),
        fTuile({ titre: "Reste à recevoir", sous: "saison", val: eur(reste), unite: "€", etat: F.paiements_retard_30j ? "warn" : "", pied: (F.paiements_retard || 0) + " en retard · " + (F.paiements_retard_30j || 0) + " de plus de 30 j", lien: "#paiements" }),
        fTuile({ titre: "À vérifier", sous: "paiements", val: F.a_verifier ?? 0, etat: F.a_verifier ? "warn" : "ok", pied: "écarts à trancher", lien: "#paiements" }),
      ]) +
      fGroupe("Qualité des données", [
        fTuile({ titre: "Avertissements", sous: "finance, saison", val: F.warnings ?? 0, etat: F.warnings ? "warn" : "ok", lien: "#qualite" }),
        fTuile({ titre: "Sans kilométrage", sous: "matchs saison", val: F.sans_km ?? 0, etat: F.sans_km ? "warn" : "ok", lien: "#qualite" }),
        fTuile({ titre: "Commandes moteur", sous: "en attente / erreur 7 j", val: (F.commandes_attente ?? 0) + " / " + (F.commandes_erreur_7j ?? 0), etat: F.commandes_erreur_7j ? "err" : "ok", lien: "#moteurs" }),
        fTuile({ titre: "Push en échec", sous: "appareils", val: F.push_echecs ?? 0, etat: F.push_echecs ? "warn" : "ok", lien: "#sante" }),
      ]) +
      '<details class="card ck-card pli"><summary class="card-head"><h2>Moniteur d\'alertes</h2>' + (AL.length ? Object.keys(SEV).map((k) => [k, AL.filter((x) => String(x.s) === String(k)).length]).filter((x) => x[1]).map(([k, n]) => badge(n + " " + SEV[k][0].toLowerCase(), SEV[k][1])).join(" ") : badge("aucune alerte", "green")) + '<span class="sub">clique pour déplier</span></summary><div id="ckAl"></div></details>' +
      '<div class="card ck-card"><div class="card-head"><h2>Vue système : moteurs</h2><span class="sub">bande = heures de la journée où le moteur a publié son état (heure de Paris)</span></div><div id="ckMo"></div></div>' +
      '<div class="grid-2"><div class="card ck-card"><div class="card-head"><h2>Erreurs applicatives</h2><span class="sub">7 jours · messages anonymisés</span></div><div id="ckEr"></div></div>' +
      '<div class="card ck-card"><div class="card-head"><h2>Performances</h2><span class="sub">7 jours</span></div><div id="ckPf"></div></div>' +
      '<div class="card ck-card"><div class="card-head"><h2>Environnement des arbitres</h2><span class="sub">30 jours</span></div>' +
        '<div class="subtab">Versions de l\'app (7 j)</div>' + (Object.keys(E.versions || {}).length ? hbarres(Object.entries(E.versions).map(([l, v]) => ({ l, v }))) : '<p class="vide">Mesure démarrée en b91</p>') +
        '<div class="subtab">Systèmes</div>' + hbarres(Object.entries(E.systemes || {}).map(([l, v]) => ({ l, v }))) + '<div class="subtab">Navigateurs</div>' + hbarres(Object.entries(E.navigateurs || {}).map(([l, v]) => ({ l, v }))) + "</div>" +
      '<div class="card ck-card"><div class="card-head"><h2>Base de données</h2><span class="sub">' + (B.taille_mo ?? "—") + " Mo sur 500 Mo (plan gratuit)</span></div>" + '<div class="ck-jauge"><i style="width:' + Math.min(100, ((B.taille_mo || 0) / 500) * 100).toFixed(1) + '%"></i></div><div id="ckDb"></div></div></div>';
    el.querySelectorAll(".ft.clic").forEach((x) => x.addEventListener("click", () => (location.hash = x.dataset.lien)));
    tableau($("ckAl"), [
      { t: "Sévérité", k: "s", r: (a) => badge(SEV[a.s][0], SEV[a.s][1]) }, { t: "Domaine", k: "d", r: (a) => esc(a.d) },
      { t: "Alerte", k: "m", r: (a) => "<strong>" + esc(a.m) + "</strong>" }, { t: "Objet", k: "o", r: (a) => esc(a.o || "") },
      { t: "", cl: "actions", r: () => '<button class="btn sm" data-act="go">Ouvrir →</button>' }], AL, { action: (act, a) => { if (location.hash === a.l) naviguer(true); else location.hash = a.l; } });   // b200 : même page = on la rafraîchit (avant : rien ne se passait)
    const bande = (m) => { const h = new Date().getHours(), mk = Number(m.heures_masque) || 0; return '<span class="ck-h" title="' + (m.heures_24h || 0) + ' heure(s) couvertes aujourd\'hui">' + Array.from({ length: 24 }, (_, i) => '<i class="' + (i > h ? "f" : (mk >> i) & 1 ? "on" : "") + '" title="' + i + 'h"></i>').join("") + "</span>"; };
    tableau($("ckMo"), [
      { t: "", k: "minutes", r: (m) => '<span class="sema ' + (enMarche(m) ? "green" : m.minutes != null && m.minutes <= SEUILS.moteur_critique_min ? "orange" : "red") + '"></span>' },
      { t: "Arbitre", k: "prenom", r: (m) => "<strong>" + esc(m.prenom) + "</strong>" },
      { t: "Version", k: "version", cl: "col-moyen", r: (m) => esc(m.version || "—") + (vRef && m.version && vNum(m.version) < vNum(vRef) ? " " + badge("ancienne", "orange") : "") },
      { t: "Dernier passage", k: (m) => m.minutes ?? 1e9, r: (m) => (m.minutes == null ? "—" : "il y a " + hm(m.minutes)) },
      { t: "Aujourd'hui", k: "heures_24h", r: bande },
      { t: "Dispo 7 j", k: (m) => m.dispo_7j ?? -1, cl: "num right", r: (m) => (m.dispo_7j == null ? "—" : m.dispo_7j + " %") },
      { t: "Mails 24 h", k: "mails_24h", cl: "num right", r: (m) => esc(m.mails_24h ?? 0) },
      { t: "Mails total", k: "mails_total", cl: "num right", r: (m) => esc(m.mails_total ?? "—") },
      { t: "Matchs", k: "matchs_total", cl: "num right", r: (m) => esc(m.matchs_total ?? "—") },
      { t: "Tâches planifiées", k: "declencheurs", cl: "num right", r: (m) => esc(m.declencheurs ?? 0) },
      { t: "IA du mois", k: "ia_mois", cl: "num right", r: (m) => Number(m.ia_mois || 0).toFixed(2) + " $" }], M, {});
    tableau($("ckEr"), [{ t: "Message", k: "message", r: (e) => '<span class="mono tiny">' + esc(e.message) + "</span>" }, { t: "Fichier", k: "source", r: (e) => esc(e.source || "—") }, { t: "Version", k: "version", cl: "col-moyen", r: (e) => esc(e.version || "—") }, colN("Fois", "n"), colN("Arbitres", "utilisateurs"), { t: "Dernière", k: "dernier", r: (e) => fmt(e.dernier) }], C.erreurs || [], {});
    const LIBP = { chargement: "Chargement de l'app", api: "Requêtes base", fonctions: "Fonctions serveur", api_echec: "Requêtes base en échec", moteur: "Appels moteur", moteur_echec: "Appels moteur en échec" };
    tableau($("ckPf"), [{ t: "Mesure", k: "metrique", r: (p) => esc(LIBP[p.metrique] || p.metrique) }, colN("Mesures", "n"), { t: "Moyenne", k: "moyenne_ms", cl: "num right", r: (p) => (p.moyenne_ms >= 1000 ? (p.moyenne_ms / 1000).toFixed(1) + " s" : (p.moyenne_ms ?? 0) + " ms") }, { t: "Max", k: "max_ms", cl: "num right", r: (p) => (p.max_ms >= 1000 ? (p.max_ms / 1000).toFixed(1) + " s" : p.max_ms + " ms") }, { t: "Lentes", k: "lents", cl: "num right", r: (p) => esc(p.lents || 0) + " (" + pct(p.lents || 0, p.n) + ")" }], C.perf || [], {});
    tableau($("ckDb"), [{ t: "Table", k: "table", r: (t) => '<span class="mono">' + esc(t.table) + "</span>" }, colN("Lignes", "lignes"), { t: "Taille", k: "taille_ko", cl: "num right", r: (t) => (t.taille_ko >= 1024 ? (t.taille_ko / 1024).toFixed(1) + " Mo" : t.taille_ko + " Ko") }], B.tables || [], {});
    $("ckAuto").onchange = (e) => { clearInterval(cockpitAuto); cockpitAuto = e.target.checked ? setInterval(() => { if (courant === "cockpit" && document.visibilityState === "visible") rendus.cockpit(true).catch(() => {}); }, 60000) : null; };
    $("ckXlsx").onclick = () => {
      window.rtXlsx("Referee-Tracker-cockpit-" + new Date().toISOString().slice(0, 10), [
        { nom: "Alertes", lignes: [["Sévérité", "Domaine", "Alerte", "Objet"]].concat(AL.map((a) => [SEV[a.s][0], a.d, a.m, a.o])) },
        { nom: "Moteurs", lignes: window.rtXlsxLignes(M) }, { nom: "Séries 30 j", lignes: window.rtXlsxLignes(S) },
        { nom: "Erreurs 7 j", lignes: window.rtXlsxLignes(C.erreurs || []) }, { nom: "Performances 7 j", lignes: window.rtXlsxLignes(C.perf || []) },
        { nom: "Base", lignes: window.rtXlsxLignes(B.tables || []) }, { nom: "File de travail", lignes: [["Indicateur", "Valeur"]].concat(Object.entries(F)) }]);
      toast("Export Excel téléchargé", "ok");
    };
  };

  // =====================================================================
  // b90 — UTILISATION DE L'APPLICATION (rt_stats_app) et STATISTIQUES PAR ARBITRE (rt_stats_users)
  // =====================================================================
  async function rpcAdmin(nom, args) {
    const r = await fetch(SB_URL + "/rest/v1/rpc/" + nom, { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json" }, body: JSON.stringify(args || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(/acces_refuse/.test(JSON.stringify(j)) ? "AUTH_REQUIRED" : (j.message || "Erreur " + r.status));
    return j;
  }
  const ONGLETS_LIB = { accueil: "Accueil", matchs: "Matchs", paiements: "Paiements", stats: "Analyse", estimation: "Estimation", alertes: "Alertes", reglement: "Règlement (chat)", rapports: "Rapports", export: "Export", progression: "Progression", qcm: "QCM", contacts: "Contacts", procedures: "Procédures", elicence: "e-Licence", equipement: "Équipement", hotel: "Hôtels", indispos: "Indisponibilités", monespace: "Mon espace" };
  const ACTIONS_LIB = { virement: "Virement saisi", virement_km: "Virement + km corrigés", virement_ouvert: "Panneau virement ouvert", export_csv: "Export CSV", rapport_envoye: "Rapport envoyé", sms_collegue: "SMS au collègue", relance_sms: "Relance club (SMS)", relance_mail: "Relance club (mail)", banniere_profil: "Bannière → profil", banniere_guide: "Bannière → guide" };
  const NIV_LIB = { club: "Arbitre club", dep3: "Départemental groupe 3", dep2: "Départemental groupe 2", dep1: "Départemental groupe 1", ear: "EAR", reg_j: "Région jeunes", reg3: "Région 3", reg2: "Région 2", reg1: "Région 1", fed_bleu: "Fédéral Bleu", fed_rouge: "Fédéral Rouge", nat_bleu: "National Bleu", nat_rouge: "National Rouge", hn: "Haut niveau", fiba: "International FIBA", ecole: "École d'arbitrage", stagiaire_dep: "Stagiaire départemental", departemental: "Départemental", stagiaire_reg: "Stagiaire régional", regional3: "Régional 3", regional2: "Régional 2", jpr: "JPR", regional1: "Régional 1", cf_jeunes: "CF Jeunes", cf: "Championnat de France", haut_niveau: "Haut niveau" };
  const libN = (k) => NIV_LIB[k] || k;
  const colN = (t, k) => ({ t, k, cl: "num right", r: (x) => esc(x[k] ?? 0) });
  const libO = (k) => ONGLETS_LIB[k] || k, libA = (k) => ACTIONS_LIB[k] || k.replace(/_/g, " ");
  const jj = (d) => { const x = new Date(d); return String(x.getDate()).padStart(2, "0") + "/" + String(x.getMonth() + 1).padStart(2, "0"); };
  rendus.appstats = async function (force) {
    const el = $("sec-appstats");
    if (force || !cache.appstats) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.appstats = await rpcAdmin("rt_stats_app"); }
    const S = cache.appstats, K = S.kpi || {}, J = S.jours || [], J30 = J.slice(-30), W = S.semaines || [], A = S.appareils || {}, O = S.onglets || [], H = S.heures || [], AC = S.actions || [];
    const totApp = (A.telephone || 0) + (A.ordinateur || 0) + (A.tablette || 0), totO = O.reduce((t, o) => t + (o.minutes || 0), 0);
    el.innerHTML = '<div class="row tech-actions"><span class="mut tiny">Saison ' + esc(S.saison) + " · données du " + fmt(S.genere) + '</span><button class="btn pri" id="appXlsx">⬇ Exporter en Excel</button></div>' +
      '<div class="subtab">Audience</div><div class="tiles">' +
      tuileB(K.comptes ?? 0, "Comptes", "", (K.jamais_connectes ?? 0) + " jamais connecté(s)") +
      tuileB(K.actifs_1j ?? 0, "Actifs aujourd'hui", "green", "") +
      tuileB(K.actifs_7j ?? 0, "Actifs 7 jours", "green", pct(K.actifs_7j, K.comptes) + " des comptes") +
      tuileB(K.actifs_30j ?? 0, "Actifs 30 jours", "green", "fidélité 7 j / 30 j : " + pct(K.actifs_7j, K.actifs_30j)) +
      tuileB(K.retention_7j == null ? "—" : K.retention_7j + " %", "Rétention", (K.retention_7j ?? 100) < 50 ? "orange" : "green", "inscrits depuis 14 j+, revenus cette semaine") +
      tuileB(pct(K.accueil_termine, K.comptes), "Accueil terminé", "", (K.accueil_termine ?? 0) + " / " + (K.comptes ?? 0)) + "</div>" +
      '<div class="subtab">Engagement</div><div class="tiles">' +
      tuileB(minutesTxt(K.minutes_30j || 0), "Temps d'utilisation 30 j", "", "tous arbitres") +
      tuileB((K.minutes_par_jour_actif ?? 0) + " min", "Par jour d'utilisation", "", "durée moyenne d'une journée active") +
      tuileB(K.jours_actifs_moyens_30j ?? 0, "Jours actifs / arbitre", "", "moyenne sur 30 jours") +
      tuileB(K.push_abonnes ?? 0, "Notifications activées", "", pct(K.push_abonnes, K.comptes) + " des comptes") + "</div>" +
      '<div class="subtab">Activité du service</div><div class="tiles">' +
      tuileB(K.matchs_saison ?? 0, "Matchs de la saison", "", "toutes instances") +
      tuileB(K.matchs_importes_7j ?? 0, "Matchs importés 7 j", "green", "convocations lues par les moteurs") +
      tuileB(K.alertes_7j ?? 0, "Mails non reconnus 7 j", (K.alertes_7j ?? 0) ? "orange" : "gray", "") + "</div>" +
      '<div class="grid-2">' +
      '<div class="card"><div class="card-head"><h2>Arbitres actifs par jour</h2><span class="sub">30 derniers jours</span></div>' + barres(J30.map((d, i) => ({ l: i % 5 === 4 ? jj(d.jour) : "", v: d.actifs }))) + "</div>" +
      '<div class="card"><div class="card-head"><h2>Minutes d\'utilisation par semaine</h2><span class="sub">12 semaines</span></div>' + barres(W.map((w) => ({ l: jj(w.semaine), v: w.minutes }))) + "</div>" +
      '<div class="card"><div class="card-head"><h2>Matchs importés par jour</h2><span class="sub">30 derniers jours</span></div>' + barres(J30.map((d, i) => ({ l: i % 5 === 4 ? jj(d.jour) : "", v: d.matchs })), "gold") + "</div>" +
      '<div class="card"><div class="card-head"><h2>Heures d\'utilisation</h2><span class="sub">minutes cumulées sur 30 j</span></div>' + (H.some((h) => h.minutes) ? barres(H.map((h) => ({ l: h.heure % 3 === 0 ? h.heure + "h" : "", v: h.minutes }))) : '<p class="vide">Mesure démarrée avec la version b90</p>') + "</div>" +
      '<div class="card"><div class="card-head"><h2>Appareils</h2><span class="sub">part du temps d\'utilisation (30 j)</span></div>' + hbarres([{ l: "Téléphone", v: A.telephone || 0 }, { l: "Ordinateur", v: A.ordinateur || 0 }, { l: "Tablette", v: A.tablette || 0 }], (v) => minutesTxt(v) + " (" + pct(v, totApp) + ")") + "</div>" +
      '<div class="card"><div class="card-head"><h2>Matchs de la saison par niveau</h2></div>' + hbarres((S.niveaux || []).map((n) => ({ l: n.niveau || "—", v: n.matchs }))) + "</div>" +
      "</div>" +
      '<div class="card"><div class="card-head"><h2>Onglets les plus utilisés</h2><span class="sub">30 jours · ' + (O.length ? "temps passé et ouvertures" : "mesure démarrée avec la version b90") + '</span></div>' + (O.length ? hbarres(O.slice(0, 12).map((o) => ({ l: libO(o.onglet), v: o.minutes })), (v) => minutesTxt(v) + " (" + pct(v, totO) + ")") + '<div id="appO"></div>' : "") + "</div>" +
      '<div class="card"><div class="card-head"><h2>Actions clés</h2><span class="sub">30 jours</span></div><div id="appA"></div></div>';
    if (O.length) tableau($("appO"), [{ t: "Onglet", k: (o) => libO(o.onglet), r: (o) => esc(libO(o.onglet)) }, colN("Ouvertures", "visites"), colN("Minutes", "minutes"), colN("Arbitres", "utilisateurs"), { t: "Part du temps", k: "minutes", r: (o) => pct(o.minutes, totO) }], O, {});
    tableau($("appA"), [{ t: "Action", k: (a) => libA(a.action), r: (a) => esc(libA(a.action)) }, colN("Nombre", "nombre"), colN("Arbitres", "utilisateurs")], AC, {});
    $("appXlsx").onclick = () => {
      window.rtXlsx("Referee-Tracker-utilisation-" + new Date().toISOString().slice(0, 10), [
        { nom: "Indicateurs", lignes: [["Indicateur", "Valeur"]].concat(Object.entries(K).map(([k, v]) => [k.replace(/_/g, " "), v])) },
        { nom: "Par jour", lignes: [["Jour", "Arbitres actifs", "Minutes", "Nouveaux comptes", "Matchs importés", "Mails non reconnus"]].concat(J.map((d) => [d.jour, d.actifs, d.minutes, d.nouveaux, d.matchs, d.alertes])) },
        { nom: "Par semaine", lignes: [["Semaine du", "Arbitres actifs", "Minutes"]].concat(W.map((w) => [w.semaine, w.actifs, w.minutes])) },
        { nom: "Onglets 30 j", lignes: [["Onglet", "Ouvertures", "Minutes", "Arbitres"]].concat(O.map((o) => [libO(o.onglet), o.visites, o.minutes, o.utilisateurs])) },
        { nom: "Heures 30 j", lignes: [["Heure", "Minutes"]].concat(H.map((h) => [h.heure + "h", h.minutes])) },
        { nom: "Actions 30 j", lignes: [["Action", "Nombre", "Arbitres"]].concat(AC.map((a) => [libA(a.action), a.nombre, a.utilisateurs])) },
        { nom: "Appareils 30 j", lignes: [["Appareil", "Minutes"], ["Téléphone", A.telephone || 0], ["Ordinateur", A.ordinateur || 0], ["Tablette", A.tablette || 0]] },
        { nom: "Niveaux", lignes: [["Niveau", "Matchs"]].concat((S.niveaux || []).map((n) => [n.niveau, n.matchs])) }]);
      toast("Export Excel téléchargé", "ok");
    };
  };
  const US_COLS = { prenom: "Prénom", nom: "Nom FFBB", statut: "Statut", niveau: "Niveau", comite: "Comité", ligue: "Ligue", cf: "Championnat de France", inscrit_le: "Inscrit le", accueil_termine: "Accueil terminé", derniere_activite: "Dernière activité", jours_actifs_30j: "Jours actifs 30 j", minutes_30j: "Minutes 30 j", appareil_principal: "Appareil principal", onglet_prefere: "Onglet préféré", matchs_saison: "Matchs saison", f5x5: "5x5", f3x3: "3x3", a_venir: "À venir", km_saison: "Km saison", indemnites_saison: "Indemnités saison (€)", recu_saison: "Reçu (€)", reste_a_recevoir: "Reste à recevoir (€)", en_retard: "Paiements en retard", delai_paiement_moyen_j: "Délai de paiement moyen (j)", matchs_historique: "Matchs (historique)", saisons: "Saisons suivies", dernier_match_importe: "Dernier match importé" };
  rendus.userstats = async function (force) {
    const el = $("sec-userstats");
    if (force || !cache.userstats) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.userstats = await rpcAdmin("rt_stats_users"); }
    const U = cache.userstats.arbitres || [], som = (k) => U.reduce((t, u) => t + (Number(u[k]) || 0), 0);
    const delais = U.filter((u) => u.delai_paiement_moyen_j != null), eur = (v) => Math.round(v).toLocaleString("fr-FR") + " €";
    el.innerHTML = '<div class="row tech-actions"><span class="mut tiny">Saison ' + esc(cache.userstats.saison) + " · données du " + fmt(cache.userstats.genere) + '</span><button class="btn pri" id="usXlsx">⬇ Exporter en Excel</button></div>' +
      '<div class="tiles">' + tuileB(U.length, "Arbitres", "", U.filter((u) => u.matchs_saison > 0).length + " avec des matchs cette saison") +
      tuileB(som("matchs_saison"), "Matchs saison", "", som("f5x5") + " en 5x5 · " + som("f3x3") + " en 3x3") + tuileB(som("a_venir"), "Matchs à venir", "green", "") +
      tuileB(Math.round(som("km_saison")).toLocaleString("fr-FR") + " km", "Kilomètres saison", "", U.filter((u) => u.matchs_saison).length ? Math.round(som("km_saison") / Math.max(1, som("matchs_saison"))) + " km A/R par match" : "") +
      tuileB(eur(som("indemnites_saison")), "Indemnités saison", "", "reçu " + eur(som("recu_saison"))) +
      tuileB(eur(som("reste_a_recevoir")), "Reste à recevoir", som("en_retard") ? "orange" : "gray", som("en_retard") + " paiement(s) en retard") +
      tuileB(delais.length ? Math.round(delais.reduce((t, u) => t + u.delai_paiement_moyen_j, 0) / delais.length) + " j" : "—", "Délai de paiement moyen", "", "entre le match et l'argent reçu") + "</div>" +
      '<div class="grid-2"><div class="card"><div class="card-head"><h2>Matchs de la saison</h2></div>' + hbarres(U.filter((u) => u.matchs_saison).sort((a, b) => b.matchs_saison - a.matchs_saison).map((u) => ({ l: u.prenom, v: u.matchs_saison }))) + "</div>" +
      '<div class="card"><div class="card-head"><h2>Reste à recevoir</h2></div>' + hbarres(U.filter((u) => u.reste_a_recevoir > 0).sort((a, b) => b.reste_a_recevoir - a.reste_a_recevoir).map((u) => ({ l: u.prenom, v: Math.round(u.reste_a_recevoir), cl: u.en_retard ? "orange" : "" })), (v) => v + " €") + "</div>" +
      '<div class="card"><div class="card-head"><h2>Utilisation sur 30 jours</h2><span class="sub">minutes</span></div>' + hbarres(U.slice().sort((a, b) => b.minutes_30j - a.minutes_30j).map((u) => ({ l: u.prenom, v: u.minutes_30j })), (v) => minutesTxt(v)) + "</div>" +
      '<div class="card"><div class="card-head"><h2>Profils</h2></div>' + hbarres(Object.entries(U.reduce((m, u) => { const k = (u.comite || "?") + (u.cf ? " · CF" : ""); m[k] = (m[k] || 0) + 1; return m; }, {})).map(([l, v]) => ({ l, v }))) + "</div></div>" +
      '<div class="card"><div class="card-head"><h2>Détail par arbitre</h2><span class="sub">clique sur une colonne pour trier</span></div><div id="usT"></div></div>';
    const fv = (v) => (v === true ? "oui" : v === false ? "non" : v == null || v === "" ? '<span class="mut">—</span>' : /^\d{4}-\d{2}-\d{2}T/.test(String(v)) ? fmt(v) : esc(v));
    tableau($("usT"), Object.keys(US_COLS).map((k) => ({ t: US_COLS[k], k, r: (u) => (k === "onglet_prefere" && u[k] ? esc(libO(u[k])) : k === "niveau" && u[k] ? esc(libN(u[k])) : fv(u[k])) })), U, { recherche: rechercheCourante });
    $("usXlsx").onclick = () => { window.rtXlsx("Referee-Tracker-arbitres-" + new Date().toISOString().slice(0, 10), [{ nom: "Arbitres " + String(cache.userstats.saison || "").replace("/", "-"), lignes: [Object.values(US_COLS)].concat(U.map((u) => Object.keys(US_COLS).map((k) => (k === "onglet_prefere" && u[k] ? libO(u[k]) : k === "niveau" && u[k] ? libN(u[k]) : u[k])))) }]); toast("Export Excel téléchargé", "ok"); };
  };

  // =====================================================================
  // b89 — STATISTIQUES TECHNIQUES (RPC rt_stats_tech, admin + double authentification) + export Excel
  // =====================================================================
  const TECH_FEUILLES = [
    ["moteurs", "Moteurs", { prenom: "Arbitre", statut: "Statut", version: "Version moteur", battement: "Dernier battement", minutes_depuis_battement: "Minutes depuis battement", moteur_relie: "Moteur relié", ia_mois: "Mois IA", ia_cout_mois: "Coût IA du mois ($)", carburant_prix: "Prix carburant local (€/L)", adresse_localisee: "Domicile localisé", push_appareils: "Appareils push", push_echecs: "Échecs push", onboarding_fait: "Accueil terminé" }],
    ["matchs", "Matchs & qualité", { prenom: "Arbitre", total: "Lignes", f5x5: "5x5", f3x3: "3x3", alertes: "Alertes", annules: "Annulés", warning_general: "Avertissements", warning_finance: "Avertissements finance", a_trancher: "À trancher", sans_km: "Sans km", maj_7j: "Mis à jour 7 j", crees_30j: "Créés 30 j", derniere_maj: "Dernière mise à jour" }],
    ["paiements", "Paiements", { prenom: "Arbitre", du: "Dû (€)", recu: "Reçu (€)", en_retard: "En retard", a_verifier: "À vérifier", recus: "Matchs reçus" }],
    ["usage", "Usage 30 j", { prenom: "Arbitre", minutes_30j: "Minutes", jours_actifs_30j: "Jours actifs", minutes_tel: "Téléphone (min)", minutes_pc: "Ordinateur (min)", minutes_tablette: "Tablette (min)", derniere: "Dernière activité" }],
    ["commandes", "Commandes moteur 30 j", { action: "Action", statut: "Statut", nombre: "Nombre", delai_moyen_s: "Délai moyen (s)", derniere: "Dernière" }],
    ["tickets", "Tickets", { statut: "Statut", gravite: "Gravité", nombre: "Nombre" }],
    ["journal", "Journal admin 30 j", { action: "Action", nombre_30j: "Nombre", derniere: "Dernière" }]];
  rendus.tech = async function (force) {
    const el = $("sec-tech");
    if (force || !cache.tech) { el.innerHTML = '<p class="mut">Chargement…</p>'; [cache.tech] = await Promise.all([rpcAdmin("rt_stats_tech"), seuilsLire()]); }
    const T = cache.tech, M = T.moteurs || [], somme = (l, k) => l.reduce((t, x) => t + (Number(x[k]) || 0), 0);
    const actifs = M.filter((m) => m.moteur_relie), lents = actifs.filter((m) => !(m.minutes_depuis_battement < SEUILS.moteur_marche_min));
    const P = T.paiements || [], Mt = T.matchs || [], C = T.commandes || [];
    const echecsCmd = C.filter((c) => /erreur|echec|échec/i.test(c.statut)).reduce((t, c) => t + c.nombre, 0);
    el.innerHTML = '<div class="row tech-actions"><span class="mut tiny">Données du ' + fmt(T.genere) + '</span><button class="btn pri" id="techXlsx">⬇ Exporter en Excel</button></div>' +
      '<div class="tiles">' +
      tuileB(actifs.length - lents.length + " / " + actifs.length, "Moteurs à l'heure", lents.length ? "orange" : "green", lents.length ? lents.map((m) => m.prenom).join(", ") + " en retard" : "battement < " + hm(SEUILS.moteur_marche_min)) +
      tuileB(somme(M, "ia_cout_mois").toFixed(2) + " $", "Coût IA du mois", "", "tous moteurs") +
      tuileB(somme(Mt, "total"), "Lignes en base", "", somme(Mt, "crees_30j") + " créées sur 30 j") +
      tuileB(somme(Mt, "warning_finance") + somme(Mt, "warning_general"), "Avertissements ouverts", somme(Mt, "warning_finance") ? "orange" : "gray", somme(Mt, "sans_km") + " match(s) sans km") +
      tuileB(Math.round(somme(P, "recu")) + " / " + Math.round(somme(P, "du")) + " €", "Reçu / dû", "", somme(P, "en_retard") + " en retard · " + somme(P, "a_verifier") + " à vérifier") +
      tuileB(somme(C, "nombre"), "Commandes moteur 30 j", echecsCmd ? "red" : "gray", echecsCmd + " en échec") +
      tuileB(somme(M, "push_appareils"), "Appareils push", somme(M, "push_echecs") ? "orange" : "gray", somme(M, "push_echecs") + " échec(s) cumulés") +
      tuileB(somme(T.usage || [], "minutes_30j"), "Minutes d'usage 30 j", "", (T.usage || []).filter((u) => u.jours_actifs_30j > 0).length + " arbitre(s) actif(s)") +
      "</div>" + TECH_FEUILLES.map(([k, titre]) => '<div class="card"><div class="card-head"><h2>' + esc(titre) + '</h2></div><div id="tech-' + k + '"></div></div>').join("");
    TECH_FEUILLES.forEach(([k, , lib]) => {
      const rows = T[k] || [];
      tableau($("tech-" + k), Object.keys(lib).map((c) => ({ t: lib[c], k: c, r: (x) => { const v = x[c]; if (v === true) return "oui"; if (v === false) return "non"; if (v == null || v === "") return '<span class="mut">—</span>'; return /^\d{4}-\d{2}-\d{2}T/.test(String(v)) ? fmt(v) : esc(v); } })), rows, { recherche: rechercheCourante });
    });
    $("techXlsx").onclick = () => {
      if (typeof window.rtXlsx !== "function") return toast("Export indisponible : recharge la page", "err");
      window.rtXlsx("Referee-Tracker-stats-techniques-" + new Date().toISOString().slice(0, 10), TECH_FEUILLES.map(([k, titre, lib]) => ({ nom: titre, lignes: [Object.values(lib)].concat((T[k] || []).map((x) => Object.keys(lib).map((c) => x[c]))) })));
      toast("Export Excel téléchargé", "ok");
    };
  };

  rendus.qualite = async function (force) {
    const el = $("sec-qualite"); if (force || !cache.kpi) el.innerHTML = '<p class="mut">Calcul des indicateurs…</p>';
    const d = await kpiCharger(force), Q = d.qualite, I = Q.indicateurs || [];
    const score = I.length ? Math.max(0, Math.round(100 - I.reduce((t, x) => t + Math.min(x.pct, 100), 0) / I.length)) : 100;
    el.innerHTML = entete(d, "kq") +
      '<div class="tiles">' + tuileB(score + " / 100", "Score de qualité", etat(score, 90, 70), "100 = aucune donnée manquante") + tuileB(Q.doublons_uid, "Doublons de match", Q.doublons_uid ? "red" : "green", "même identifiant en double") + tuileB(Q.matchs_alerte_format, "Lignes « Alerte »", "", "messages du moteur, hors matchs") + "</div>" +
      carte("Contrôles", "part des matchs concernés · plus c'est bas, mieux c'est", '<div class="tbl"><table><thead><tr><th>Contrôle</th><th class="num right">Matchs</th><th class="num right">Part</th><th>Conséquence</th></tr></thead><tbody>' +
        I.map((x) => "<tr><td>" + esc(x.lib) + '</td><td class="num right">' + ent(x.n) + '</td><td class="num right">' + badge(pc1(x.pct), x.pct <= 2 ? "green" : x.pct <= 10 ? "orange" : "red") + '</td><td class="tiny mut">' + esc(x.aide) + "</td></tr>").join("") + "</tbody></table></div>" +
        '<p class="mut tiny">Les corrections se font dans la fiche de l\'arbitre (onglets Matchs, Alertes, Moteur) ou par le moteur au prochain passage.</p>');
    el.querySelector("#kqMaj").onclick = () => rendus.qualite(true);
    el.querySelector("#kqCsv").onclick = () => csv([["Contrôle", "Matchs", "Part %", "Conséquence"], ...I.map((x) => [x.lib, x.n, x.pct, x.aide])], "qualite-donnees-" + new Date().toISOString().slice(0, 10) + ".csv");
  };

  // ---- Connexions & usage
  let usageJours = 30;
  rendus.usage = async function (force) {
    const el = $("sec-usage");
    if (force || !cache.usage || cache.usage.j !== usageJours) { el.innerHTML = '<p class="mut">Chargement…</p>'; const j = usageJours, d = await admin("usage.detail", { jours: j });
      if (j !== usageJours || courant !== "usage") return;   // b200 — période changée pendant le chargement : la réponse la plus récente gagne
      cache.usage = { j, d }; }
    const d = cache.usage.d, J = d.jours || [], U = d.par_arbitre || [];
    const tot = J.reduce((t, x) => t + x.minutes, 0), tel = J.reduce((t, x) => t + x.tel, 0), pc = J.reduce((t, x) => t + x.pc, 0), tab = J.reduce((t, x) => t + x.tab, 0);
    // b200 — graphique par jour sans trou : les jours sans activité valent 0 (avant : sautés)
    const Jp = (() => { const m = new Map(J.map((x) => [x.jour, x])), o = []; for (let i = usageJours - 1; i >= 0; i--) { const k = jourIso(Date.now() - i * 864e5); o.push(m.get(k) || { jour: k, minutes: 0, tel: 0, pc: 0, tab: 0, utilisateurs: 0 }); } return o; })();
    const actifsJ = Math.round(J.reduce((t, x) => t + x.utilisateurs, 0) / usageJours * 10) / 10;   // b200 : moyenne sur toute la période (le serveur ne renvoie que les jours avec activité)
    // b268 (retour du 23/12 : « plus de couleurs, d'autres graphiques, savoir si l'arbitre revient ») — la fidélité se lit avec le repère des
    // applis grand public : part des arbitres de la période qui ouvrent l'app un jour donné (actifs par jour ÷ arbitres connectés).
    const fidelite = U.length ? Math.round(actifsJ / U.length * 100) : 0, sem = usageJours / 7, absents = U.filter((x) => x.derniere && Date.now() - new Date(x.derniere).getTime() > 7 * 864e5).length;
    const reg = [["Réguliers", (x) => x.jours / sem >= 3, "#16A34A"], ["Occasionnels", (x) => x.jours / sem >= 1 && x.jours / sem < 3, "#F2B705"], ["Rares", (x) => x.jours / sem < 1, "#E0313C"]];
    const lab = Jp.map((x) => x.jour.slice(8, 10) + "/" + x.jour.slice(5, 7));
    el.innerHTML = '<div class="toolbar"><label class="f" style="flex-direction:row;align-items:center;gap:8px">Période <select id="usJ" aria-label="Période">' + [7, 30, 90].map((n) => '<option value="' + n + '"' + (n === usageJours ? " selected" : "") + ">" + n + " jours</option>").join("") + "</select></label></div>" +
      VZ.hero([
        { v: hm(tot), l: "Temps d'écran total", s: usageJours + " jours", c: "navy", ic: "◷" },
        { v: VZ.n(U.length), l: "Arbitres connectés", s: actifsJ.toLocaleString("fr-FR") + " par jour en moyenne", c: "blue", ic: "◉" },
        { v: fidelite + " %", l: "Reviennent chaque jour", s: "repère des applis : 20 % est bon", c: fidelite >= 20 ? "green" : fidelite >= 10 ? "gold" : "red", ic: "↻" },
        { v: U.length ? hm(tot / U.length) : "—", l: "Temps moyen par arbitre", s: "sur la période", c: "violet", ic: "⌀" },
        { v: VZ.n(absents), l: "Pas revenus depuis 7 jours", s: absents ? "à relancer" : "tout le monde est revenu", c: absents ? "red" : "green", ic: "⏳" }]) +
      '<div class="vz-g2">' + VZ.carte("Temps d'écran par jour", "en minutes, par appareil", VZ.aire([{ nom: "Téléphone", v: Jp.map((x) => x.tel), c: "#2563EB" }, { nom: "Ordinateur", v: Jp.map((x) => x.pc), c: "#F2B705" }, { nom: "Tablette", v: Jp.map((x) => x.tab), c: "#7C3AED" }], lab)) +
        VZ.carte("Sur quel appareil", "part du temps", tel + pc + tab ? VZ.anneau([{ l: "Téléphone", v: tel, c: "#2563EB" }, { l: "Ordinateur", v: pc, c: "#F2B705" }, { l: "Tablette", v: tab, c: "#7C3AED" }], hm(tot), "au total") : '<p class="vide">Pas encore de données</p>') + "</div>" +
      '<div class="vz-g2">' + VZ.carte("Par jour de la semaine", "minutes cumulées", barres(["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((l, i2) => ({ l, v: (d.semaine || [])[i2] || 0 })))) +
        VZ.carte("Régularité des arbitres", "régulier = 3 jours par semaine ou plus", U.length ? VZ.barresH(reg.map((r) => ({ l: r[0], v: U.filter(r[1]).length, c: r[2] }))) : '<p class="vide">Pas encore de données</p>') + "</div>" +
      '<div class="card"><div class="card-head"><h3>Par arbitre</h3><span class="sub">clic = fiche</span></div><div id="usgT"></div></div>';
    el.querySelector("#usJ").onchange = (e) => { usageJours = Number(e.target.value); rendus.usage(true); };
    tableau(el.querySelector("#usgT"), [
      { t: "Arbitre", k: "prenom", r: (x) => esc(x.prenom || "—") }, { t: "Total", k: "minutes", cl: "num right", r: (x) => hm(x.minutes) },
      { t: "Téléphone", k: "tel", cl: "num right", r: (x) => hm(x.tel) }, { t: "Ordinateur", k: "pc", cl: "num right", r: (x) => hm(x.pc) }, { t: "Tablette", k: "tab", cl: "num right", r: (x) => hm(x.tab) },
      { t: "Jours actifs", k: "jours", cl: "num right", r: (x) => esc(x.jours) }, { t: "Moyenne / jour actif", k: (x) => x.minutes / Math.max(1, x.jours), cl: "num right", r: (x) => hm(x.minutes / Math.max(1, x.jours)) },
      { t: "Dernière activité", k: "derniere", r: (x) => esc(depuis(x.derniere)) },
    ], U, { recherche: rechercheCourante, tri: "Total", sens: -1, clic: (x) => ficheDe(x.user_id) });
  };

  // ---- Communication (bandeau, textes des e-mails, historique des envois)
  // ---- b89 — Bannières par arbitre (table annonces) : publier, cibler, suivre « vu / masqué », retirer
  async function sbRest(chemin, methode, corps) {
    const r = await fetch(SB_URL + "/rest/v1/" + chemin, { method: methode || "GET", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json", Prefer: "return=minimal" }, body: corps ? JSON.stringify(corps) : undefined });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || "Erreur " + r.status); }
    return r.status === 204 || r.status === 201 ? null : r.json();
  }
  const ANN_MODELES = {
    sans_match: { t: "Bonjour {prenom} ! Aucun match n'est encore arrivé dans ton espace. Pour que tout se remplisse tout seul, transfère tes convocations vers {adresse} (en gardant une copie). Le guide de démarrage t'explique tout en 5 minutes.", a: "guide", l: "Ouvrir le guide" },
    dispo: { t: "{prenom}, pense à mettre à jour tes indisponibilités pour les prochaines semaines : ça évite les désignations impossibles.", a: "", l: "" },
    profil: { t: "{prenom}, ton profil est incomplet (adresse de départ, véhicule) : sans lui, les km et les frais ne peuvent pas être calculés.", a: "profil", l: "Compléter mon profil" } };
  async function bannieres(box) {
    const [, annL] = await Promise.all([   // b200 — ensemble
      cache.arbitres ? null : admin("arbitres.liste").then((j) => { cache.arbitres = j.data || []; }),
      sbRest("annonces?select=id,user_id,texte,action,lib_action,style,cree_le,expire_le,masque_le&order=cree_le.desc&limit=200")]);
    const A = cache.arbitres.filter((a) => a.profil && a.profil.statut !== "suspendu" && !a.banni);
    const ann = annL || [];
    const nom = (id) => { const a = cache.arbitres.find((x) => x.id === id); return a ? nomDe(a.profil, a.email) : id.slice(0, 8); };
    box.innerHTML = '<div class="card-head"><h3>Bannières dans l\'app</h3><span class="sub">un message affiché en haut de l\'accueil de chaque arbitre ciblé, jusqu\'à ce qu\'il clique « OK »</span></div>' +
      '<div class="ann-f"><label>Destinataires<select id="annCible"><option value="tous">Tous les arbitres (' + A.length + ')</option><option value="sans">Sans aucun match (' + A.filter((a) => !a.matchs).length + ')</option><option value="choix">Choisir…</option></select></label>' +
      '<label>Modèle<select id="annMod"><option value="">— texte libre —</option><option value="sans_match">Relance : aucun match reçu</option><option value="dispo">Rappel : indisponibilités</option><option value="profil">Rappel : profil incomplet</option></select></label>' +
      '<label>Style<select id="annStyle"><option value="info">Information</option><option value="alerte">Important</option></select></label>' +
      '<label>Fin d\'affichage<input id="annFin" type="date"></label></div>' +
      '<div id="annChoix" class="ann-choix hidden">' + A.map((a) => '<label><input type="checkbox" value="' + esc(a.id) + '"> ' + esc(nomDe(a.profil, a.email)) + ' <span class="mut tiny">' + (a.matchs || 0) + " match(s)</span></label>").join("") + "</div>" +
      '<div id="annIa"></div>' +
      '<label class="ann-t">Message <span class="mut tiny">{prenom} et {adresse} sont remplacés pour chaque arbitre</span><textarea id="annTxt" rows="3" maxlength="400"></textarea></label>' +
      '<div class="row"><label>Bouton<select id="annAct"><option value="">Aucun</option><option value="profil">Ouvrir le profil</option><option value="guide">Ouvrir le guide</option><option value="import">Importer mes PDF (historique)</option><option value="paiements">Onglet Paiements</option><option value="matchs">Onglet Matchs</option></select></label><input id="annLib" placeholder="Texte du bouton" maxlength="40"><button class="btn pri" id="annGo">Publier</button></div>' +
      '<details class="pli"><summary class="subtab">Bannières publiées · cliquer pour afficher</summary><div id="annT"></div></details>';
    const $b = (id) => box.querySelector("#" + id);
    $b("annCible").onchange = () => $b("annChoix").classList.toggle("hidden", $b("annCible").value !== "choix");
    $b("annMod").onchange = () => { const m = ANN_MODELES[$b("annMod").value]; if (!m) return; $b("annTxt").value = m.t; $b("annAct").value = m.a; $b("annLib").value = m.l; if ($b("annMod").value === "sans_match") { $b("annCible").value = "sans"; $b("annChoix").classList.add("hidden"); } };
    assistantIA($b("annIa"), { format: "banniere", max: 3, appliquer: (r) => { if (r.texte) $b("annTxt").value = r.texte; } });   // b136
    $b("annGo").onclick = async () => {
      const txt = $b("annTxt").value.trim(), c = $b("annCible").value;
      if (txt.length < 5) return toast("Écris le message", "err");
      const cibles = c === "tous" ? A : c === "sans" ? A.filter((a) => !a.matchs) : A.filter((a) => box.querySelector('#annChoix input[value="' + a.id + '"]:checked'));
      if (!cibles.length) return toast("Aucun destinataire", "err");
      if (!(await confirmer("Publier la bannière", "Afficher ce message à <strong>" + cibles.length + "</strong> arbitre(s) ?<br><br><em>" + esc(txt.slice(0, 200)) + "</em>", "Publier"))) return;
      const fin = $b("annFin").value ? new Date($b("annFin").value + "T23:59:00").toISOString() : null, act = $b("annAct").value;
      const lignes = cibles.map((a) => ({ user_id: a.id, texte: txt.replace(/\{prenom\}/g, a.profil.prenom || "").replace(/\{adresse\}/g, a.profil.adresse_reception || "ton adresse Referee Tracker"), action: act || null, lib_action: act ? ($b("annLib").value.trim() || "Ouvrir") : null, style: $b("annStyle").value, expire_le: fin }));
      const bt = $b("annGo"); if (bt.disabled) return; bt.disabled = true;   // b200 — pas de double publication
      try { await sbRest("annonces", "POST", lignes); toast(lignes.length + " bannière(s) publiée(s)", "ok"); bannieres(box); } catch (e) { erreur(e); bt.disabled = false; }
    };
    tableau($b("annT"), [
      { t: "Arbitre", k: (x) => nom(x.user_id), r: (x) => esc(nom(x.user_id)) },
      { t: "Message", k: "texte", r: (x) => '<span class="tiny">' + esc(x.texte.slice(0, 140)) + (x.texte.length > 140 ? "…" : "") + "</span>" },
      { t: "Publiée", k: "cree_le", r: (x) => fmt(x.cree_le) },
      { t: "État", k: (x) => (x.masque_le ? 2 : x.expire_le && new Date(x.expire_le) < new Date() ? 1 : 0), r: (x) => (x.masque_le ? badge("lue le " + fmtD(x.masque_le), "green") : x.expire_le && new Date(x.expire_le) < new Date() ? badge("expirée", "gray") : badge("affichée", "gold")) },
      { t: "", cl: "actions", r: () => '<button class="btn sm danger" data-act="suppr">Retirer</button>' },
    ], ann, { action: async (act, x) => { if (act !== "suppr") return; if (!(await confirmer("Retirer la bannière", "Retirer la bannière de " + esc(nom(x.user_id)) + " ?", "Retirer"))) return; try { await sbRest("annonces?id=eq." + x.id, "DELETE"); toast("Bannière retirée", "ok"); bannieres(box); } catch (e) { erreur(e); } } });
  }

  // b104 — CAMPAGNE E-MAIL « configuration du compte » : simulation (rien ne part), puis envoi par groupe après confirmation.
  async function rpcP(nom, corps) {
    const r = await fetch(SB_URL + "/rest/v1/rpc/" + nom, { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json" }, body: JSON.stringify(corps || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(/acces_refuse/.test(JSON.stringify(j)) ? "AUTH_REQUIRED" : (j.message || "Erreur " + r.status));
    return j;
  }
  const CA_SEG = { A: ["Compte jamais ouvert", "« Ton espace t'attend »"], B: ["Pas de transfert automatique", "« Passe tes convocations en automatique »"], C: ["Configuration à terminer", "« Encore 2 minutes pour des calculs justes »"], D: ["Derniers réglages", "« Encore N réglages »"] };
  function campagneCarte(box) {
    box.innerHTML = '<div class="card ca"><div class="card-head"><h3>Campagne « configuration du compte »</h3><span class="sub">e-mail personnalisé selon où bloque chaque arbitre</span></div>' +
      '<div class="ca-seg">' + Object.keys(CA_SEG).map((k) => '<label class="ca-s"><input type="checkbox" value="' + k + '" checked><b>' + k + "</b><span>" + esc(CA_SEG[k][0]) + '<br><em>' + esc(CA_SEG[k][1]) + "</em></span></label>").join("") + "</div>" +
      '<div class="row"><button class="btn" id="caSim">1. Simuler (rien ne part)</button><button class="btn pri" id="caEnv" disabled>2. Envoyer les groupes cochés</button></div>' +
      '<div id="caRes" class="ca-res"><p class="mut tiny">Commence par une simulation : elle liste qui recevrait quel e-mail. Exécution par ton moteur principal, en 10 minutes au plus. Un arbitre qui a tout fait ne reçoit rien. Limite Google : 100 destinataires par jour.</p></div></div>';
    const segs = () => [...box.querySelectorAll(".ca-s input:checked")].map((i) => i.value);
    const suivre = async (id, quoi) => {
      const res = box.querySelector("#caRes"), t0 = Date.now();
      res.innerHTML = '<p class="mut">' + quoi + " déposée (n° " + id + ") · en attente du moteur principal… <span class=\"tiny\">(10 min max, tu peux quitter la page)</span></p>";
      const tour = async () => {
        let e = null; try { e = await rpcP("rt_campagne_etat", { cid: id }); } catch (x) {}
        if (e && (e.statut === "ok" || e.statut === "erreur")) {
          const lignes = String(e.resultat || "").replace(/^[^:]*:\s*/, "").split(" · ").filter(Boolean);
          res.innerHTML = '<p><b>' + esc(String(e.resultat || "").split(" — ")[0]) + "</b> · " + lignes.length + ' e-mail(s)</p><ul class="ca-l">' + lignes.map((l) => "<li>" + esc(l) + "</li>").join("") + "</ul>";
          // b200 — « Envoyer » ne s'ouvre qu'après une simulation réussie, et seulement si aucun envoi n'a déjà eu lieu depuis cette carte
          if (e.statut === "ok" && !(e.params && e.params.envoyer) && !caEnvoye && caSimule === id) box.querySelector("#caEnv").disabled = false;
          return;
        }
        if (Date.now() - t0 < 20 * 60000) setTimeout(tour, 20000); else res.innerHTML += '<p class="err">Pas de réponse du moteur principal après 20 min.</p>';
      };
      tour();
    };
    // b200 — l'envoi part vers les groupes SIMULÉS (et non ceux cochés au moment du clic) ; changer une case referme « Envoyer »
    let caSimule = null, caSegs = [], caEnvoye = false;
    box.querySelectorAll(".ca-s input").forEach((i) => i.addEventListener("change", () => { caSimule = null; box.querySelector("#caEnv").disabled = true; }));
    box.querySelector("#caSim").onclick = async (ev) => { const s = segs(); if (!s.length) return toast("Coche au moins un groupe", "err");
      const bt = ev.currentTarget; if (bt.disabled) return; bt.disabled = true;
      try { box.querySelector("#caEnv").disabled = true; const id = await rpcP("rt_campagne", { segments: s, envoyer: false }); caSimule = id; caSegs = s; suivre(id, "Simulation"); } catch (e) { toast(e.message, "err"); } finally { bt.disabled = false; } };
    box.querySelector("#caEnv").onclick = async (ev) => { const s = caSegs; if (!s.length || !caSimule || caEnvoye) return toast("Refais une simulation avant d'envoyer", "err");
      const bt = ev.currentTarget; bt.disabled = true;
      if (!(await confirmer("Envoyer la campagne", "Envoyer l'e-mail aux arbitres des groupes " + esc(s.join(", ")) + " (liste de la simulation n° " + esc(caSimule) + ") ? Cette action est définitive.", "Envoyer"))) { bt.disabled = false; return; }
      try { const id = await rpcP("rt_campagne", { segments: s, envoyer: true }); caEnvoye = true; suivre(id, "Envoi"); } catch (e) { toast(e.message, "err"); bt.disabled = false; } };
  }
  // b132 — MAIL « LES GRANDES NOUVEAUTÉS » : rédaction, aperçu, simulation, test à soi, puis envoi (2 par mois maximum).
  // Envoi par la fonction Supabase admin-nouveautes (désinscription en un clic dans chaque mail). Brouillon gardé sur cet appareil.
  // b136 — ASSISTANT IA DE RÉDACTION, le même partout (message, notification, bandeau, bannière, mail des nouveautés).
  // On choisit des modifications du catalogue (nouveautes.js › RT_MODIFS) dans l'ordre d'importance et/ou on écrit une consigne ;
  // l'IA (fonction Supabase admin-ia, mode « redaction ») propose le texte, qui remplit le formulaire. Rien n'est envoyé.
  async function iaRediger(format, consigne, contexte) {
    const r = await fetch(SB_URL + "/functions/v1/admin-ia", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ mode: "redaction", format, consigne, contexte }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) throw new Error("AUTH_REQUIRED");
    if (!r.ok || j.success === false) throw new Error(j.error || "Erreur " + r.status);
    return j.result || {};
  }
  const MODIFS = () => (window.RT_MODIFS || []).slice().sort((a, b) => (b.grande ? 1 : 0) - (a.grande ? 1 : 0) || String(b.date).localeCompare(String(a.date)));
  // opts : { format: "mail"|"notification"|"bandeau"|"banniere"|"nouveautes" ou fonction qui le renvoie, max, titre, appliquer(resultat, modifsChoisies), remplir(modifsChoisies) facultatif }
  function assistantIA(box, opts) {
    const choix = [], max = opts.max || 5;
    box.innerHTML = '<details class="ia-r-box"' + (opts.ouvert ? " open" : "") + '><summary><span class="ia-r-ico">✦</span>' + esc(opts.titre || "Rédiger avec l'IA") + '<span class="mut tiny"> · choisis des modifications et/ou écris ta consigne</span></summary>' +
      '<div class="ia-r-pick"><select class="ia-r-sel" aria-label="Modification à demander à l\'IA"><option value="">+ Ajouter une modification…</option>' + MODIFS().map((m) => '<option value="' + esc(m.id) + '">' + (m.grande ? "★ " : "") + esc(m.titre) + " · " + esc(fmtD(new Date(m.date + "T00:00:00"))) + "</option>").join("") + '</select><span class="mut tiny">' + max + " maximum, dans l'ordre d'importance</span></div>" +
      '<ol class="ia-r-liste"></ol>' +
      '<label class="f">Consigne (facultatif)<textarea class="ia-r-cons" rows="2" maxlength="1500" placeholder="Ex. : ton motivant, rappeler de mettre à jour son niveau…"></textarea></label>' +
      '<div class="row"><button class="btn pri ia-r-go" type="button">✦ Rédiger</button>' + (opts.remplir ? '<button class="btn ia-r-brut" type="button">Remplir sans IA</button>' : "") + '<span class="mut tiny ia-r-etat"></span></div></details>';
    const liste = box.querySelector(".ia-r-liste"), etat = box.querySelector(".ia-r-etat");
    const rendre = () => { liste.innerHTML = choix.map((m, i) => '<li><b>' + (i === 0 && opts.format === "nouveautes" ? "En vedette · " : "") + esc(m.titre) + '</b><span class="sp"></span>' +
        '<button type="button" class="btn sm" data-h="' + i + '" title="Monter"' + (i ? "" : " disabled") + ">↑</button><button type=\"button\" class=\"btn sm\" data-b=\"" + i + '" title="Descendre"' + (i < choix.length - 1 ? "" : " disabled") + '>↓</button><button type="button" class="btn sm" data-x="' + i + '" title="Retirer">✕</button></li>').join("");
      liste.querySelectorAll("[data-h]").forEach((b) => (b.onclick = () => { const i = +b.dataset.h; [choix[i - 1], choix[i]] = [choix[i], choix[i - 1]]; rendre(); }));
      liste.querySelectorAll("[data-b]").forEach((b) => (b.onclick = () => { const i = +b.dataset.b; [choix[i + 1], choix[i]] = [choix[i], choix[i + 1]]; rendre(); }));
      liste.querySelectorAll("[data-x]").forEach((b) => (b.onclick = () => { choix.splice(+b.dataset.x, 1); rendre(); })); };
    box.querySelector(".ia-r-sel").onchange = (e) => { const m = (window.RT_MODIFS || []).find((x) => x.id === e.target.value); e.target.value = "";
      if (!m) return; if (choix.some((x) => x.id === m.id)) return toast("Déjà choisie", "err"); if (choix.length >= max) return toast(max + " modifications maximum", "err"); choix.push(m); rendre(); };
    const brut = box.querySelector(".ia-r-brut"); if (brut) brut.onclick = () => { if (!choix.length) return toast("Choisis au moins une modification", "err"); opts.remplir(choix.slice()); etat.textContent = "Rempli avec les textes du catalogue."; };
    box.querySelector(".ia-r-go").onclick = async (ev) => {
      const cons = box.querySelector(".ia-r-cons").value.trim(), fmt = typeof opts.format === "function" ? opts.format() : opts.format;
      if (!cons && !choix.length) return toast("Choisis une modification ou écris une consigne", "err");
      const ctx = choix.map((m, i) => (i + 1) + ". " + m.titre + " : " + m.texte).join("\n");
      ev.target.disabled = true; etat.textContent = "L'IA rédige… (10 à 30 s)";
      try { const r = await iaRediger(fmt, cons, ctx); opts.appliquer(r, choix.slice()); etat.textContent = "Texte proposé : relis-le avant d'envoyer."; }
      catch (e) { etat.textContent = ""; erreur(e); } finally { ev.target.disabled = false; }
    };
    // b157 — remis à zéro après un envoi (modifications choisies, consigne, état)
    return { vider: () => { choix.length = 0; rendre(); box.querySelector(".ia-r-cons").value = ""; etat.textContent = ""; } };
  }
  // b139 — BILAN COMPTA MENSUEL : envoyé tout seul le 1er du mois (fonction Supabase bilan-mensuel + minuteur).
  // Ici : l'activer / le couper, voir l'aperçu, s'envoyer un exemple. Rien n'est validé mois par mois.
  async function bilanApi(action, extra) {
    const r = await fetch(SB_URL + "/functions/v1/bilan-mensuel", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ action }, extra || {})) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) throw new Error("AUTH_REQUIRED");
    if (!r.ok || j.ok === false) throw new Error(j.error || "Erreur " + r.status);
    return j;
  }
  function bilanCarte(box) {
    const moisDef = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); })();   // b151 — en heure locale (toISOString reculait d'un mois)
    box.innerHTML = '<div class="card bm"><div class="card-head"><h3>Bilan compta mensuel</h3><span class="sub" id="bmEtat">automatique, le 1er du mois à 8 h</span></div>' +
      '<p class="mut tiny">Chaque arbitre actif qui a eu de l\'activité reçoit son bilan du mois écoulé : matchs, indemnités, reçu, reste à percevoir, retards, matchs à venir. Il part tout seul, sans validation de ta part ; chaque arbitre peut l\'arrêter en un clic. Ce n\'est pas une offre : il ne compte pas dans les 2 communications du mois.</p>' +
      // b158 — trois lignes aérées au lieu d'une ligne surchargée : voir un mois · s'envoyer un exemple · activer / couper
      '<div class="bm-l"><label class="f">Mois<input type="month" id="bmMois" value="' + moisDef + '"></label><button class="btn" id="bmVoir">Aperçu</button></div>' +
      '<div class="bm-l"><label class="f bm-to">Adresse de l\'exemple<input id="bmTo" class="nm-to" type="email" placeholder="vide : adresse admin"></label><button class="btn" id="bmEx">M\'envoyer un exemple</button></div>' +
      '<div class="bm-l bm-fin"><button class="btn pri" id="bmAct">…</button></div>' +
      '<iframe id="bmVue" class="nm-vue" title="Aperçu du bilan" sandbox="" hidden></iframe></div>';
    const z = (id) => box.querySelector("#" + id);
    let actif = false;
    const maj = (j) => { if (!j) return; actif = !!j.actif; z("bmAct").textContent = actif ? "Couper l'envoi automatique" : "Activer l'envoi automatique";
      z("bmAct").className = "btn " + (actif ? "bd-off" : "pri"); z("bmEtat").innerHTML = (actif ? badge("activé", "green") : badge("coupé", "gray")) + " · le 1er du mois à 8 h · " + (j.destinataires ?? "?") + " arbitre(s) concernés le mois choisi"; };
    bilanApi("apercu", { mois: moisDef }).then(maj).catch(() => {});
    z("bmVoir").onclick = async () => { try { const j = await bilanApi("apercu", { mois: z("bmMois").value }); maj(j); z("bmVue").hidden = false; z("bmVue").srcdoc = j.html; } catch (e) { erreur(e); } };
    z("bmEx").onclick = async () => { const a = z("bmTo").value.trim(); if (!(await confirmer("Envoyer un exemple", "Envoyer un bilan d'exemple marqué [EXEMPLE] à <strong>" + esc(a || "l'adresse admin") + "</strong> seulement ?", "Envoyer"))) return;
      try { const j = await bilanApi("exemple", { mois: z("bmMois").value, to: a }); toast("Exemple envoyé à " + j.envoye_a, "ok"); } catch (e) { erreur(e); } };
    z("bmAct").onclick = async () => { const v = !actif;
      if (!(await confirmer(v ? "Activer le bilan mensuel" : "Couper le bilan mensuel", v ? "Le bilan partira <strong>automatiquement</strong> le 1er de chaque mois à tous les arbitres actifs concernés, sans validation. Activer ?" : "Plus aucun bilan ne partira tant que tu ne le réactives pas. Couper ?", v ? "Activer" : "Couper"))) return;
      try { await bilanApi("activer", { actif: v }); maj({ actif: v, destinataires: "?" }); toast(v ? "Bilan mensuel activé" : "Bilan mensuel coupé", "ok"); } catch (e) { erreur(e); } };
  }
  // b140 — STATISTIQUES DES MAILS : totaux tirés de nos propres envois (aucun suivi d'ouverture ni de clic → rien à déclarer comme traceur).
  const LIB_MAIL = { "nouveautes.envoyer": "Mail des nouveautés", "bilan.envoye": "Bilan mensuel", "rappel_convoc.envoye": "Rappel « aucune convocation »", "message.envoyer": "Messages de l'admin", "campagne.envoyer": "Campagne configuration" };
  function statsMailsCarte(box) {
    box.innerHTML = '<div class="card"><div class="card-head"><h3>Statistiques des mails</h3><span class="sub">30 derniers jours · anonymes</span></div><div id="smZ"><p class="mut">Chargement…</p></div>' +
      '<div id="smSuivi"></div></div>';
    // b272 (décision du 24/12 : « on prend tout ce que le RGPD nous autorise ») — ouvertures et clics par type de mail, en totaux, sans personne.
    // Règles et sources : SUPABASE/edge/suivi-mail/LISEZMOI.md (recommandation CNIL sur les pixels de suivi). Tant que le serveur n'est pas installé, une ligne le dit.
    const LIB_SUIVI = { commande: "Commande reçue", lancee: "Commande lancée", fabrication: "En fabrication", expediee: "Expédiée", relais: "Colis au point relais", livree: "Livrée", retard: "Petit retard", remboursement: "Remboursement", annulation: "Annulation", retractation: "Rétractation reçue", etiquette_retour: "Étiquette de retour", echange: "Échange lancé", sav_accuse: "Service client : accusé", sav_reponse: "Service client : réponse", compte_existant: "Compte déjà existant",
      inscription_attente: "Liste d'attente", inscription_recue: "Demande reçue", inscription_guides: "Guide et manuel", compte_pret: "Compte prêt", bilan_mensuel: "Bilan mensuel", rappel_convoc: "Rappel « aucune convocation »", rappel_brief: "Rappel la veille d'un match", message_service: "Messages de service", nouveautes: "Nouveautés", message_promo: "Messages de promotion", avis: "Demande d'avis", panier: "Relance de panier", anniversaire: "Anniversaire", campagne: "Campagne" };
    rpcAdmin("rt_mail_resultats").then((r) => { const T = (r && r.types) || [], z = box.querySelector("#smSuivi"), p = (a, b) => (b ? Math.round((a / b) * 100) + " %" : "—"); if (!z) return;
      z.innerHTML = '<h4 class="an-s">Ouvertures et clics</h4>' + (T.length ? '<div class="tbl"><table><thead><tr><th>Mail</th><th class="num right">Envoyés</th><th class="num right">Ouverts</th><th class="num right">Clics</th></tr></thead><tbody>' +
          T.map((x) => "<tr><td>" + esc(LIB_SUIVI[x.type] || x.type) + '</td><td class="num right">' + esc(x.envoyes) + '</td><td class="num right"><b>' + p(x.ouvertures, x.envoyes) + '</b> <span class="mut tiny">' + esc(x.ouvertures) + '</span></td><td class="num right"><b>' + p(x.clics, x.envoyes) + '</b> <span class="mut tiny">' + esc(x.clics) + "</span></td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">Aucun mail suivi sur 30 jours.</p>') +
        '<p class="mut tiny">' + esc(r.inactifs_180j || 0) + " adresse(s) n'ouvrent plus rien depuis 6 mois · accord pour les mails de nouveautés et d'offres : " + esc((r.accords || {}).oui || 0) + " oui, " + esc((r.accords || {}).non || 0) + " non. On ne garde que le jour de la dernière ouverture : ni l'heure, ni l'appareil, ni qui a cliqué.</p>"; })
      .catch((e) => { const z = box.querySelector("#smSuivi"); if (z) z.innerHTML = '<p class="mut tiny">' + (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message) ? esc(e.message) : "Ouvertures et clics : le suivi n'est pas encore installé sur le serveur (prêt, à mettre en ligne avec ton accord).") + "</p>"; });
    rpcAdmin("rt_stats_mails").then((j) => {
      const L = j.envois || [], R = j.refus || {};
      const lignes = L.length ? L.map((x) => "<tr><td>" + esc(LIB_MAIL[x.type] || x.type) + "</td><td>" + x.mails_30j + "</td><td>" + (x.echecs_30j ? badge(x.echecs_30j, "orange") : "0") + "</td><td>" + x.mails_total + "</td><td>" + (x.dernier ? esc(new Date(x.dernier).toLocaleDateString("fr-FR")) : "—") + "</td></tr>").join("")
        : '<tr><td colspan="5" class="mut">Aucun envoi pour l\'instant.</td></tr>';
      box.querySelector("#smZ").innerHTML = '<div class="tbl"><table><thead><tr><th>Mail</th><th>Envoyés 30 j</th><th>Échecs</th><th>Total</th><th>Dernier</th></tr></thead><tbody>' + lignes + "</tbody></table></div>" +
        '<p class="mut tiny">Désinscriptions sur ' + j.arbitres + " arbitres : nouveautés et offres " + (R.nouveautes_offres || 0) + " · bilan " + (R.bilan || 0) + " · rappel convocations " + (R.rappel || 0) + "</p>";
    }).catch((e) => { box.querySelector("#smZ").innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
  }
  // b140 — AVIS DES TESTEURS BÊTA (page avis.html, fonction « retours »).
  function avisCarte(box) {
    box.innerHTML = '<div class="card"><div class="card-head"><h3>Avis des testeurs bêta</h3><span class="sub" id="avEtat"></span></div><div id="avZ"><p class="mut">Chargement…</p></div></div>';
    rpcAdmin("rt_retours_beta").then((L) => {
      L = Array.isArray(L) ? L : [];
      const moy = (k) => { const v = L.map((x) => x.reponses && x.reponses[k]).filter((n) => typeof n === "number"); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : "—"; };
      box.querySelector("#avEtat").textContent = L.length + " réponse(s) · note moyenne " + moy("note") + " / 5 · recommandation " + moy("recommande") + " / 10";
      box.querySelector("#avZ").innerHTML = L.length ? L.map((x) => { const r = x.reponses || {};
        const ligne = (lib, v) => v ? "<p><b>" + lib + " :</b> " + esc(v) + "</p>" : "";
        return '<details class="av"><summary><b>' + esc(x.prenom || "?") + "</b> · " + (r.note ?? "—") + "/5 · reco " + (r.recommande ?? "—") + "/10" + (x.temoignage_ok ? " · " + badge("témoignage publiable", "green") : "") + ' <span class="mut tiny">' + esc(new Date(x.maj_le).toLocaleDateString("fr-FR")) + "</span></summary>" +
          ligne("Ce qui aide", r.utile) + ligne("Ce qui manque", r.manque) + ligne("Bugs", r.bugs) + ligne("Témoignage", r.temoignage) + "</details>"; }).join("")
        : '<p class="mut">Aucune réponse pour l\'instant. Le questionnaire est proposé dans l\'app, à la connexion, à partir du 01/12/2026.</p>';
    }).catch((e) => { box.querySelector("#avZ").innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
  }
  async function nvMail(action, contenu, to, id, quand) {
    const r = await fetch(SB_URL + "/functions/v1/admin-nouveautes", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ action, contenu, to, id, quand }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) throw new Error("AUTH_REQUIRED");
    if (!r.ok || j.ok === false) throw new Error(j.error || "Erreur " + r.status);
    return j;
  }
  function nouveautesCarte(box) {
    const CLE = "rt_admin_mail_nouveautes";
    // b161 — plus de brouillon gardé dans le navigateur : le formulaire s'ouvre toujours vide (les anciens textes restaient affichés)
    let d = null; try { localStorage.removeItem(CLE); } catch (e) {}
    d = d || { sujet: "Les grandes nouveautés de Referee Tracker", periode: "", vedette: { titre: "", texte: "", bouton: "", lien: "" }, items: [{}, {}, {}, {}].map(() => ({ titre: "", texte: "" })) };
    const ch = (id, lib, val, max, zone) => '<label class="nm-f"><span>' + lib + "</span>" + (zone ? '<textarea id="' + id + '" maxlength="' + max + '" rows="2">' + esc(val || "") + "</textarea>" : '<input id="' + id + '" maxlength="' + max + '" value="' + esc(val || "") + '">') + "</label>";
    box.innerHTML = '<div class="card nm"><div class="card-head"><h3>Mail « Les grandes nouveautés »</h3><span class="sub" id="nmQuota">2 envois maximum par mois</span></div>' +
      '<p class="mut tiny">Seulement les vraies grandes nouveautés (1 en vedette + jusqu\'à 4). Envoyé aux arbitres qui acceptent les nouveautés et offres, avec un lien de désinscription. Rien ne part sans ta confirmation.</p>' +
      '<div class="nm-ia"></div>' +
      '<div class="nm-g">' + ch("nmSujet", "Sujet du mail", d.sujet, 120) + ch("nmPer", "Période (en haut à droite)", d.periode, 60) + "</div>" +
      '<fieldset class="nm-v"><legend>En vedette</legend><div class="nm-g">' + ch("nmVt", "Titre", d.vedette.titre, 80) + ch("nmVb", "Texte du bouton (facultatif)", d.vedette.bouton, 40) + "</div>" + ch("nmVx", "Texte", d.vedette.texte, 400, true) + ch("nmVl", "Lien du bouton (adresse referee-tracker.fr)", d.vedette.lien, 300) + "</fieldset>" +
      d.items.map((x, i) => '<fieldset class="nm-i"><legend>Nouveauté ' + (i + 1) + ' <span class="mut tiny">(facultative)</span></legend>' + ch("nmT" + i, "Titre", x.titre, 80) + ch("nmX" + i, "Texte", x.texte, 300, true) + "</fieldset>").join("") +
      // b151 — trois étapes bien séparées : vérifier → s'envoyer un test → envoyer aux arbitres (maintenant ou programmé)
      '<div class="nm-etapes">' +
      '<div class="nm-etape"><span class="nm-num">1</span><div><b>Vérifier</b><div class="row nm-act"><button class="btn" id="nmApercu">Aperçu</button><button class="btn" id="nmSim">Simuler (rien ne part)</button></div></div></div>' +
      '<div class="nm-etape"><span class="nm-num">2</span><div><b>M\'envoyer un test</b><div class="row nm-act"><input id="nmTo" class="nm-to" type="email" placeholder="Adresse du test (vide : adresse admin)" aria-label="Adresse du test"><button class="btn" id="nmTest">Envoyer un test</button></div></div></div>' +
      '<div class="nm-etape nm-etape--envoi"><span class="nm-num">3</span><div><b>Envoyer aux arbitres</b>' +
      '<div class="nm-prog"><label class="f">Programmer l\'envoi le<input type="datetime-local" id="nmQuand"></label><button class="btn" id="nmProg">Programmer</button><span class="mut tiny">Parti automatiquement à l\'heure choisie (à 10 min près). Tu peux l\'annuler d\'ici là.</span></div>' +
      '<div class="nm-maint"><span class="mut tiny">ou tout de suite :</span><button class="btn pri" id="nmEnv">Envoyer aux arbitres maintenant</button></div></div></div>' +
      '</div>' +
      '<div id="nmProgL"></div><div id="nmRes"></div><iframe id="nmVue" class="nm-vue" title="Aperçu du mail" sandbox="" hidden></iframe></div>';
    const val = (id) => box.querySelector("#" + id).value.trim();
    const lire = () => { const c = { sujet: val("nmSujet"), periode: val("nmPer"), vedette: { titre: val("nmVt"), texte: val("nmVx"), bouton: val("nmVb"), lien: val("nmVl") }, items: d.items.map((x, i) => ({ titre: val("nmT" + i), texte: val("nmX" + i) })) };
      return c; };
    const res = box.querySelector("#nmRes"), env = box.querySelector("#nmEnv");
    // b136 — les 5 modifications choisies (dans l'ordre) remplissent le mail : la 1re en vedette, les suivantes en cartes
    const poser = (id, v) => { const e = box.querySelector("#" + id); if (e && v !== undefined && v !== null) e.value = String(v); };
    const remplirMail = (sujet, ved, items, choix) => { if (sujet) poser("nmSujet", sujet); poser("nmVt", ved.titre); poser("nmVx", ved.texte);
      const clip = choix[0] && choix[0].id === "ref-clips"; poser("nmVb", ved.bouton || (clip ? "Découvrir REF CLIPS" : "")); poser("nmVl", clip ? "https://clips.referee-tracker.fr/" : "");
      for (let i = 0; i < 4; i++) { poser("nmT" + i, (items[i] || {}).titre || ""); poser("nmX" + i, (items[i] || {}).texte || ""); }
      if (!box.querySelector("#nmPer").value) poser("nmPer", new Date().toLocaleDateString("fr-FR", { month: "long", year: "numeric" }).replace(/^./, (c) => c.toUpperCase()));
      lire(); box.querySelector("#nmApercu").click(); };
    const iaNm = assistantIA(box.querySelector(".nm-ia"), { format: "nouveautes", max: 5, ouvert: true, titre: "Créer le mail à partir des modifications",
      remplir: (c) => remplirMail("", c[0], c.slice(1), c),
      appliquer: (r, c) => remplirMail(r.sujet, r.vedette || {}, r.items || [], c) });
    let nbDest = null;   // b137 — nombre d'arbitres de la dernière simulation (refaite toute seule avant l'envoi si besoin)
    const quota = (j) => { if (!j || !j.max) return; const q = box.querySelector("#nmQuota"), plein = j.envois_ce_mois >= j.max;
      q.innerHTML = '<span class="nm-cpt' + (plein ? " plein" : "") + '">' + j.envois_ce_mois + " / " + j.max + "</span> envoi" + (j.envois_ce_mois > 1 ? "s" : "") + " ce mois-ci" + (j.prevus_ce_mois ? " · " + j.prevus_ce_mois + " programmé" + (j.prevus_ce_mois > 1 ? "s" : "") : "");
      const z = box.querySelector("#nmProgL"); const L = j.programmes || [];
      z.innerHTML = L.length ? '<div class="nm-pl"><b>Envois programmés</b>' + L.map((x) => '<div class="nm-pi"><span>' + esc(new Date(x.quand).toLocaleString("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })) + "</span><span>" + esc(x.sujet) + '</span><button class="btn sm" data-annul="' + x.id + '">Annuler</button></div>').join("") + "</div>" : "";
      z.querySelectorAll("[data-annul]").forEach((b) => (b.onclick = async () => { if (!(await confirmer("Annuler l'envoi programmé", "Annuler cet envoi ? Rien ne partira.", "Annuler l'envoi"))) return; try { quota(await nvMail("annuler", null, null, b.dataset.annul)); toast("Envoi annulé", "ok"); } catch (e) { erreur(e); } }));
      if (window.majCompteurEnvois) window.majCompteurEnvois(j); };
    nvMail("etat").then(quota).catch(() => {});   // b137 — compteur affiché dès l'ouverture
    // b138/b142 — une fois programmé OU envoyé, le formulaire est vidé (brouillon local effacé aussi)
    const viderForm = () => { box.querySelectorAll(".nm-g input, .nm fieldset input, .nm fieldset textarea, #nmQuand").forEach((x) => { if (x.id !== "nmSujet") x.value = ""; });
      box.querySelector("#nmSujet").value = "Les grandes nouveautés de Referee Tracker"; box.querySelector("#nmVue").hidden = true; lire(); try { localStorage.removeItem(CLE); } catch (e) {} if (iaNm) iaNm.vider(); };
    box.querySelector("#nmProg").onclick = async () => { const v = box.querySelector("#nmQuand").value; if (!v) return toast("Choisis la date et l'heure", "err"); const c = lire(), quand = new Date(v);
      if (!(await confirmer("Programmer l'envoi", "Envoyer « " + esc(c.sujet) + " » aux arbitres le <strong>" + esc(quand.toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" })) + "</strong> ? Tu pourras l'annuler jusqu'à l'heure prévue.", "Programmer"))) return;
      try { quota(await nvMail("programmer", c, null, null, quand.toISOString())); toast("Envoi programmé", "ok");
        viderForm(); } catch (e) { erreur(e); } };
    box.querySelector("#nmApercu").onclick = async () => { try { const j = await nvMail("apercu", lire()); quota(j); const f = box.querySelector("#nmVue"); f.hidden = false; f.srcdoc = j.html; } catch (e) { erreur(e); } };
    box.querySelector("#nmSim").onclick = async () => { try { const j = await nvMail("simuler", lire()); quota(j);
      res.innerHTML = '<p><b>' + j.destinataires.length + " arbitre(s)</b> le recevraient" + (j.exclus ? " · " + j.exclus + " ont refusé les nouveautés" : "") + ' :</p><p class="tiny">' + j.destinataires.map(esc).join(" · ") + "</p>";
      nbDest = j.destinataires.length; } catch (e) { erreur(e); } };
    const to = box.querySelector("#nmTo"); try { to.value = localStorage.getItem(CLE + "_to") || ""; } catch (e) {}
    box.querySelector("#nmTest").onclick = async () => { const a = to.value.trim(); try { localStorage.setItem(CLE + "_to", a); } catch (e) {}
      if (!(await confirmer("Envoyer un test", "Envoyer le mail marqué [TEST] à <strong>" + esc(a || "l'adresse admin") + "</strong> seulement ?", "Envoyer le test"))) return;
      try { const j = await nvMail("test", lire(), a); toast("Test envoyé à " + j.envoye_a, "ok"); } catch (e) { erreur(e); } };
    env.onclick = async () => { const c = lire(); if (env.disabled) return; let prevus = 0;
      try { const j = await nvMail("simuler", c); quota(j); nbDest = j.destinataires.length; prevus = Number(j.prevus_ce_mois) || 0; if (j.envois_ce_mois >= j.max) return toast("Limite de " + j.max + " envois atteinte ce mois-ci", "err"); if (!nbDest) return toast("Aucun arbitre n'accepte les nouveautés", "err"); } catch (e) { return erreur(e); }
      // b200 — un envoi programmé ce mois-ci compte aussi : prévenir s'il sera refusé à cause de cet envoi immédiat
      const j0 = { envois: 0 }; try { const et = await nvMail("etat"); j0.envois = Number(et.envois_ce_mois) || 0; j0.max = Number(et.max) || 2; prevus = prevus || Number(et.prevus_ce_mois) || 0; } catch (e) { j0.max = 2; }
      const bloquePrevu = prevus && j0.envois + 1 + prevus > j0.max;
      if (!(await confirmer("Envoyer le mail", "Envoyer « " + esc(c.sujet) + " » maintenant à <strong>" + nbDest + " arbitre(s)</strong> ? Cette action est définitive et compte pour un des " + j0.max + " envois du mois." + (bloquePrevu ? "<br><strong>Attention :</strong> " + prevus + " envoi(s) déjà programmé(s) ce mois-ci ne pourra(ont) plus partir (limite atteinte). Annule-le(s) d'abord si tu préfères les garder." : ""), "Envoyer"))) return;
      env.disabled = true; const lib = env.textContent; env.textContent = "Envoi en cours…"; res.innerHTML = '<p class="nm-cours"><span class="nm-spin"></span>Envoi en cours, 4 arbitres à la fois : ne ferme pas la page (environ 30 s).</p>';
      try { const j = await nvMail("envoyer", c); quota(j); res.innerHTML = '<p class="nm-ok"><b>Envoyé à ' + j.envoyes + " arbitre(s)</b>" + (j.echecs.length ? " · échec : " + j.echecs.map(esc).join(", ") : "") + "</p>"; toast("Mail envoyé", "ok"); viderForm(); }
      catch (e) { res.innerHTML = '<p class="err">Envoi impossible : ' + esc(e.message) + "</p>"; erreur(e); } finally { env.textContent = lib; env.disabled = false; } };
  }
  // ---------- b84 : bandeau affiché en haut de l'app de tous les arbitres (maintenance, sauvegarde, nouveauté) ----------
  const MODELES_BANDEAU = [["", "— Modèle —", "info"], ["maint", "Maintenance prévue ce soir de 22 h à 23 h : l'app peut être indisponible quelques minutes.", "alerte"], ["sauv", "Sauvegarde en cours : tes données sont protégées, certaines mises à jour peuvent prendre quelques minutes de plus.", "info"], ["nouv", "Nouvelle version disponible : recharge l'app pour en profiter.", "succes"], ["inc", "Incident en cours sur la lecture des convocations : nous corrigeons, rien n'est perdu.", "alerte"]];
  // b134 — sortie de « Messages » : vit maintenant dans « Dans l'app », avec les autres affichages dans l'app.
  async function bandeauCarte(z) {
    if (!z) return; const rendBandeau = () => bandeauCarte(z);
    // b200 — si les réglages ne se lisent pas, on n'affiche pas le formulaire : republier aurait effacé les autres textes (dont la maintenance)
    let v = {}; try { if (!cache.config) cache.config = await admin("config.get"); v = ((cache.config.data || []).find((r) => r.cle === "pub.textes") || {}).valeur || {}; }
    catch (e) { z.innerHTML = '<div class="card-head"><h2>Bandeau dans l\'app</h2></div><p class="err">Réglages illisibles pour l\'instant (' + esc(e.message) + ') : rien n\'est modifiable ici. Clique sur « Actualiser » dans un moment.</p>'; return; }
    const actif = String(v.bandeau || "").trim(), dt = (x) => (x ? String(x).slice(0, 16) : "");
    z.innerHTML = '<div class="card-head"><h2>Bandeau dans l\'app</h2><span class="sub">' + (() => { if (!actif) return "aucun bandeau affiché";   // b135 — état réel selon les dates (un bandeau expiré n'est plus « en ligne »)
      const txt = "« " + esc(actif.slice(0, 80)) + (actif.length > 80 ? "…" : "") + " »", deb = Date.parse(v.bandeau_debut || ""), fin = Date.parse(v.bandeau_fin || ""), now = Date.now();
      if (fin && fin < now) return badge("terminé", "gray") + " le " + esc(new Date(fin).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })) + " : " + txt;
      if (deb && deb > now) return badge("programmé", "orange") + " à partir du " + esc(new Date(deb).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })) + " : " + txt;
      return badge("en ligne", "green") + " " + txt; })() + "</span></div>" +
      '<div class="form-grid"><label class="f">Modèle<select id="bdMod">' + MODELES_BANDEAU.map((m, i) => '<option value="' + i + '">' + esc(m[0] ? m[1].slice(0, 60) + "…" : m[1]) + "</option>").join("") + '</select></label>' +
      '<label class="f">Style<select id="bdSty">' + [["info", "Information (bleu)"], ["succes", "Bonne nouvelle (vert)"], ["alerte", "Alerte (orange)"]].map(([k, l]) => '<option value="' + k + '"' + ((v.bandeau_style || "info") === k ? " selected" : "") + ">" + l + "</option>").join("") + "</select></label></div>" +
      '<label class="f">Texte (300 caractères max)<textarea id="bdTxt" rows="2" maxlength="300" style="font-family:inherit">' + esc(actif) + "</textarea></label>" +
      '<div class="form-grid"><label class="f">Afficher à partir du (vide = tout de suite)<input type="datetime-local" id="bdDeb" value="' + esc(dt(v.bandeau_debut)) + '"></label><label class="f">Jusqu\'au (vide = sans fin)<input type="datetime-local" id="bdFin" value="' + esc(dt(v.bandeau_fin)) + '"></label></div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn pri" id="bdPub">Publier ou programmer</button>' + (actif ? '<button class="btn bd-off" id="bdOff">Retirer pour tous maintenant</button>' : "") + '</div>' +
      '<p class="mut tiny bd-aide"><b>Programmer :</b> remplis « Afficher à partir du » et/ou « Jusqu\'au », puis « Publier ou programmer ». <b>Retirer :</b> « Retirer pour tous maintenant » l\'enlève de l\'app de tous les arbitres à leur prochaine ouverture (ou rechargement). Le mode maintenance complet se règle dans Configuration.</p>';
    z.querySelector(".card-head").insertAdjacentHTML("afterend", '<div class="bd-ia"></div>');   // b136
    assistantIA(z.querySelector(".bd-ia"), { format: "bandeau", max: 3, appliquer: (r) => { if (r.texte) z.querySelector("#bdTxt").value = r.texte; } });
    z.querySelector("#bdMod").addEventListener("change", (e) => { const m = MODELES_BANDEAU[Number(e.target.value)]; if (m && m[0]) { z.querySelector("#bdTxt").value = m[1]; z.querySelector("#bdSty").value = m[2]; } });
    const ecrire = async (nv) => { const bts = z.querySelectorAll("#bdPub, #bdOff"); if ([...bts].some((b) => b.disabled)) return; bts.forEach((b) => (b.disabled = true));
      try { await admin("config.set", { cle: "pub.textes", valeur: Object.assign({}, v, nv) }); cache.config = null; cache.journal = null; toast(nv.bandeau ? "Bandeau publié" : "Bandeau retiré", "ok"); rendBandeau(); } catch (e) { toast(e.message, "err"); bts.forEach((b) => (b.disabled = false)); } };
    // b200 — confirmation avant de publier (comme pour retirer)
    z.querySelector("#bdPub").addEventListener("click", async () => { const t = z.querySelector("#bdTxt").value.trim(); if (t.length < 5) return toast("Texte trop court", "err");
      const deb = z.querySelector("#bdDeb").value || "", fin = z.querySelector("#bdFin").value || "";
      if (fin && deb && fin <= deb) return toast("La fin doit être après le début", "err");
      const quand = deb ? "à partir du " + new Date(deb).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "tout de suite";
      if (!(await confirmer("Publier le bandeau", "Afficher ce bandeau dans l'app de <strong>tous les arbitres</strong> " + esc(quand) + (fin ? " jusqu'au " + esc(new Date(fin).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })) : "") + " ?<br><em>« " + esc(t) + " »</em>", "Publier"))) return;
      ecrire({ bandeau: t, bandeau_style: z.querySelector("#bdSty").value, bandeau_debut: deb, bandeau_fin: fin }); });
    const off = z.querySelector("#bdOff"); if (off) off.addEventListener("click", async () => { if (!(await confirmer("Retirer le bandeau", "Retirer le bandeau de l'app de <strong>tous les arbitres</strong> maintenant ?", "Retirer pour tous"))) return; ecrire({ bandeau: "", bandeau_debut: "", bandeau_fin: "" }); });
  }

  // b134 — « Dans l'app » (ex-Communication) : seulement ce qui s'AFFICHE dans l'app des arbitres
  // (bandeau automatique de version, bandeau d'information, bannières personnelles). Tout ce qui PART (mails, notifications) est dans « Envois ».
  rendus.communication = async function (force) {
    const el = $("sec-communication");
    if (force || !cache.config) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.config = await admin("config.get"); }
    const tx = ((cache.config.data || []).find((r) => r.cle === "pub.textes") || {}).valeur || {};
    el.innerHTML = '<div class="card" id="coBand"></div>' +
      '<p class="mut tiny co-maint">Mode maintenance : ' + (tx.maintenance ? badge("ACTIVÉ", "red") : badge("désactivé", "green")) + ' · <a href="#config" id="coCfgT">réglages des textes de l\'app</a></p>' +
      '<div class="card" id="coAnn"><p class="mut">Chargement des bannières…</p></div>';
    bandeauCarte($("coBand"));
    el.querySelector("#coCfgT").onclick = () => { cfgCle = "pub.textes"; };
    bannieres(el.querySelector("#coAnn")).catch((e) => { el.querySelector("#coAnn").innerHTML = '<p class="err">Bannières : ' + esc(e.message) + "</p>"; });
    // b161 — bandeau automatique « Nouvelle version » supprimé de l'app : plus de carte ici.
  };

  // ---- Moteurs (tous les arbitres)
  // b122 — un moteur publie son état une fois par heure (Code.gs publierEtatMoteur_) : « en retard » seulement après 75 min
  // sans nouvelles, « arrêté » après 3 h (avant : 30 min → la moitié des moteurs paraissaient lents alors qu'ils tournaient).
  const santeMoteur = (x) => { if (x.battement_min == null) return x.sante; return x.battement_min < SEUILS.moteur_retard_min ? "ok" : x.battement_min < SEUILS.moteur_arrete_min ? "lent" : "arrete"; };
  const moteursNorm = (l) => { (l || []).forEach((x) => { x.sante = santeMoteur(x); }); return l || []; };
  // b236 — erreurs des moteurs (7 j, tous arbitres) avec le message du moteur ; « Relancer » renvoie la même commande.
  const RELANCABLES = ["synchro", "carburant", "diagnostic", "declencheurs", "adresse", "tarifs", "vehicule", "vehicule_set"];
  const SANS_OBJET_MC = ["synchro", "declencheurs"];   // commandes sans objet pour un arbitre servi par le moteur central (il répond « sans objet »)
  async function erreursMoteurs(z, l, vMax, aMaj) {
    const maj = aMaj ? '<p class="tiny">' + badge(aMaj + " moteur(s) à mettre à jour", "orange") + " vers b" + vMax + ' : sur le Mac, <code>zsh rt-beta.sh --maj-tous</code> (avec ton accord de mise en ligne).</p>' : "";
    let L; try { L = (await admin("commandes.erreurs")).data || []; } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; z.innerHTML = '<div class="card">' + maj + '<p class="mut tiny">' + (/Action inconnue/.test(e.message) ? "Détail des erreurs : la fonction « admin » doit être mise à jour." : esc(e.message)) + "</p></div>"; return; }
    const nom = (id) => { const m = l.find((x) => x.user_id === id); return m ? nomDe({ prenom: m.prenom, nom_ffbb: m.nom }) : "?"; };
    const msg = (r) => { const t = typeof r === "string" ? r : r && (r.erreur || r.error || r.message) ? r.erreur || r.error || r.message : r ? JSON.stringify(r) : ""; return String(t).slice(0, 300); };
    z.innerHTML = '<div class="card"><div class="card-head"><h3>Erreurs des 7 derniers jours</h3><span class="sub">' + L.length + " commande(s) en erreur</span></div>" + maj +
      (L.length ? '<div class="tbl"><table><thead><tr><th>Date</th><th>Arbitre</th><th>Commande</th><th>Message du moteur</th><th></th></tr></thead><tbody>' + L.map((c, i) => "<tr><td>" + esc(fmt(c.cree)) + "</td><td>" + esc(nom(c.user_id)) + "</td><td>" + esc(c.action) + '</td><td class="tiny">' + esc(msg(c.resultat) || "—") + "</td><td>" + (RELANCABLES.includes(c.action) ? '<button class="btn sm" data-rel="' + i + '">Relancer</button>' : "") + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">Aucune erreur.</p>') + "</div>";
    z.querySelectorAll("[data-rel]").forEach((b) => (b.onclick = async () => { const c = L[Number(b.dataset.rel)]; b.disabled = true;
      try { await admin("commande.creer", { user_id: c.user_id, action_moteur: c.action, params: c.params || {} }); toast("Commande « " + c.action + " » renvoyée à " + nom(c.user_id) + " (sous 10 min)", "ok"); } catch (e) { b.disabled = false; toast(e.message, "err"); } }));
  }
  /** Chiffres du moteur central → lignes [libellé, valeur, couleur]. Une source absente (pas encore posée) est simplement sautée. */
  function centralLignes(j) {
    const L = [], b = j.bilan, t = j.taches, a = j.agenda, m = j.modes || {}, n = (x) => Number(x) || 0;
    L.push(["Arbitres servis", n(m.reel) + (n(m.ombre) ? " · " + n(m.ombre) + " en mode ombre (copie silencieuse, pour comparer)" : ""), n(m.reel) ? "green" : "gray"]);
    if (b) { const blo = n(b.bloques), ab = n(b.abandonnes), cote = n(b.mis_de_cote);
      L.push(["Mails reçus depuis 24 h", n(b.recus) + " reçu(s) · " + n(b.traites) + " traité(s)" + (n(b.en_attente) ? " · " + n(b.en_attente) + " en attente" : ""), ""]);
      L.push(["Mails bloqués ou abandonnés", blo + ab ? blo + " bloqué(s) · " + ab + " abandonné(s)" : "aucun", blo + ab ? "red" : "green"]);
      if (cote) L.push(["Mails mis de côté", cote + " (adresse inconnue ou douteuse)", "orange"]); }
    if (t) L.push(["Tâches de l'heure", n(t.abandonnees) ? n(t.abandonnees) + " abandonnée(s)" : n(t.en_file) ? n(t.en_file) + " en file" : "à jour", n(t.abandonnees) ? "red" : "green"]);
    if (a) L.push(["Agendas Google", n(a.en_attente) ? n(a.en_attente) + " en attente de création" : "à jour", n(a.en_attente) ? "orange" : "green"]);
    return L;
  }
  async function centralCarte(z, nC, force) {
    if (!z) return; let j = !force && cache.central;
    if (!j) { try { j = cache.central = await admin("moteur.central"); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e;
      z.innerHTML = nC ? '<div class="card"><div class="card-head"><h3>Moteur central</h3></div><p class="mut tiny">' + (/Action inconnue/.test(e.message) ? "Chiffres du moteur central : la fonction « admin » doit être mise à jour." : esc(e.message)) + "</p></div>" : ""; return; } }
    if (courant !== "moteurs") return;
    const L = centralLignes(j), alerte = L.some((x) => x[2] === "red");
    z.innerHTML = '<details class="card pli"' + (alerte ? " open" : "") + '><summary class="card-head"><h3>Moteur central</h3>' + (alerte ? badge("à regarder", "red") : !(j.modes || {}).reel ? badge("aucun arbitre basculé", "gray") : badge("en service", "green")) +
      '<span class="sub">le programme commun du serveur, qui remplace un moteur Google par arbitre</span></summary>' + L.map((x) => '<div class="mc-l"><span>' + esc(x[0]) + "</span><b>" + (x[2] === "red" ? badge("à regarder", "red") + " " : x[2] === "orange" ? badge("à voir", "orange") + " " : "") + esc(x[1]) + "</b></div>").join("") +
      (j.manque && j.manque.length ? '<p class="mut tiny">Pas encore posé sur le serveur : ' + esc(j.manque.join(", ")) + ".</p>" : "") + "</details>";
  }
  rendus.moteurs = async function (force) {
    const el = $("sec-moteurs");
    if (force || !cache.moteurs) { el.innerHTML = '<p class="mut">Chargement…</p>'; const [j] = await Promise.all([admin("moteurs.liste"), seuilsLire()]); cache.moteurs = moteursNorm(j.data); }   // b205 : seuils lus avant de classer les moteurs
    const l = cache.moteurs, n = (st) => l.filter((x) => x.sante === st).length, nC = l.filter(estCentral).length, G = l.filter((x) => !estCentral(x));
    compter("moteurs", (n("arrete") + n("lent")) || "");
    // b265 (retour de Clément : « des pourcentages plutôt que 5, 4, 0, 1 ») — la part des moteurs à l'heure d'abord, le reste seulement s'il y en a.
    const pctOk = l.length ? Math.round((n("ok") * 100) / l.length) : 0, att = l.reduce((t, x) => t + x.commandes.attente, 0), errC = l.reduce((t, x) => t + x.commandes.erreur, 0);
    el.innerHTML = '<div class="tiles">' + tuileB(l.length ? pctOk + " %" : "—", "Moteurs à l'heure", pctOk === 100 ? "green" : pctOk >= 80 ? "orange" : "red", n("ok") + " sur " + l.length + " · nouvelles depuis moins de " + hm(SEUILS.moteur_retard_min)) +
        tuileB(n("lent"), "En retard", n("lent") ? "orange" : "", "moins de " + hm(SEUILS.moteur_arrete_min)) + tuileB(n("arrete"), "Arrêtés", n("arrete") ? "red" : "", "à relancer") + (n("inconnu") ? tuileB(n("inconnu"), "État inconnu", "", "moteur trop ancien") : "") +
        tuileB(nC, "Sur le moteur central", "", nC ? G.length + " encore sur un moteur Google" : "aucun arbitre basculé") +
        tuileB(att, "Commandes en attente", "", "partent sous 10 min") + tuileB(errC, "Commandes en erreur", errC ? "red" : "", "sur 7 jours") + "</div>" +
      '<div class="row" style="margin:10px 0"><button class="btn sm" id="moDiag">Diagnostic de tous les moteurs</button>' + (G.length ? '<button class="btn sm" id="moSync">Synchroniser ' + (nC ? "les moteurs Google" : "tous les moteurs") + "</button>" : "") + '</div><div id="moMC"></div><div id="moT"></div><div id="moErr"></div>';
    centralCarte(el.querySelector("#moMC"), nC, force).catch(erreur);
    // b200 — envoi en parallèle, boutons bloqués pendant l'envoi, échecs signalés (avant : un par un, échecs muets, message vert même à 0)
    const tous = async (act, lib) => { const bts = el.querySelectorAll("#moDiag, #moSync"); if ([...bts].some((b) => b.disabled)) return;
      const cibles = SANS_OBJET_MC.includes(act) ? G : l;   // le moteur central n'a rien à synchroniser
      if (!(await confirmer(lib, "Envoyer « " + esc(lib) + " » aux " + cibles.length + " moteur(s) ? Exécution dans les 10 minutes.", "Envoyer"))) return;
      bts.forEach((b) => (b.disabled = true));
      try { const res = await Promise.allSettled(cibles.map((m) => admin("commande.creer", { user_id: m.user_id, action_moteur: act, params: {} })));
        const ok = res.filter((x) => x.status === "fulfilled").length, ko = res.length - ok;
        toast(ok + " commande(s) envoyée(s)" + (ko ? " · " + ko + " échec(s) : " + ((res.find((x) => x.status === "rejected").reason || {}).message || "") : ""), ko ? "err" : "ok"); }
      finally { bts.forEach((b) => (b.disabled = false)); }
      cache.journal = null; rendus.moteurs(true); };
    el.querySelector("#moDiag").onclick = () => tous("diagnostic", "Diagnostic complet");
    if (el.querySelector("#moSync")) el.querySelector("#moSync").onclick = () => tous("synchro", "Synchroniser maintenant");
    const S = { ok: badge("en marche", "green"), lent: badge("en retard", "orange"), arrete: badge("arrêté", "red"), inconnu: badge("inconnu", "gray") };
    // b236 : version la plus récente parmi les moteurs (« b229 » → 229) ; plus ancienne = à mettre à jour (rt-beta.sh --maj-tous sur le Mac)
    const numV = (v) => Number((/b(\d+)/i.exec(String(v || "")) || [])[1]) || 0, vMax = Math.max(0, ...G.map((x) => numV(x.etat.version)));   // b285 : seuls les moteurs Google se mettent à jour un par un
    erreursMoteurs(el.querySelector("#moErr"), l, vMax, G.filter((x) => numV(x.etat.version) && numV(x.etat.version) < vMax).length).catch(erreur);
    tableau(el.querySelector("#moT"), [
      { t: "Arbitre", k: "prenom", r: (x) => esc(nomDe({ prenom: x.prenom, nom_ffbb: x.nom })) + '<br><span class="mut tiny mono">' + esc(x.reception || "") + "</span>" },
      { t: "État", k: "sante", r: (x) => S[x.sante] || "" }, { t: "Moteur", k: (x) => (estCentral(x) ? 1 : 0), r: (x) => (estCentral(x) ? badge("central", "blue") : '<span class="mut">Google</span>') }, { t: "Dernier passage", k: (x) => x.battement_min ?? 1e9, r: (x) => (x.battement_min == null ? "—" : "il y a " + hm(x.battement_min)) },
      { t: "Version", k: (x) => x.etat.version || "", r: (x) => esc(x.etat.version || "—") + (!estCentral(x) && numV(x.etat.version) && numV(x.etat.version) < vMax ? " " + badge("à mettre à jour", "orange") : "") },
      { t: "Départ", k: (x) => (x.etat.adresse || {}).ville || "", cl: "col-moyen", r: (x) => { const a = x.etat.adresse || {}; return a.renseignee ? esc([a.code_postal, a.ville].filter(Boolean).join(" ")) + (a.localisee ? "" : " " + badge("non localisée", "red")) : x.etat.publie ? badge("manquante", "red") : "—"; } },
      { t: "Véhicule", k: (x) => ((x.etat.vehicules || []).slice(-1)[0] || {}).nom || "", cl: "col-large", r: (x) => { const v = (x.etat.vehicules || []).slice(-1)[0]; return v ? esc(v.nom) + '<br><span class="tiny mut">' + esc(v.conso) + " · " + esc(v.carburant || "E10 par défaut") + "</span>" : "—"; } },
      { t: "Carburant relevé", k: (x) => (x.etat.carburant || {}).prix || 0, cl: "col-large", r: (x) => (x.etat.carburant ? esc(x.etat.carburant.prix) + " €/L" : "—") },
      { t: "Déclencheurs", k: (x) => (x.etat.declencheurs || []).length, cl: "num right", r: (x) => (estCentral(x) ? '<span class="mut tiny" title="Tâches faites par le serveur, chaque heure">sans objet</span>' : esc((x.etat.declencheurs || []).length || (x.etat.publie ? "0 ⚠" : "—"))) },
      { t: "Convocations 30 j", k: "convocations_30j", cl: "num right", r: (x) => esc(x.convocations_30j) },
      { t: "Commandes", k: (x) => x.commandes.attente + x.commandes.erreur, r: (x) => (x.commandes.attente ? badge(x.commandes.attente + " en attente", "orange") : "") + (x.commandes.erreur ? badge(x.commandes.erreur + " erreur(s)", "red") : "") || '<span class="mut">—</span>' },
    ], l, { recherche: rechercheCourante, tri: "État", clic: (x) => ficheDe(x.user_id) });
  };

  // ---- Journal d'audit
  let jrPage = 0, jrFiltre = "", jrConsult = false;
  /* b120 — journal lisible : chaque action en phrase, par jour ; les simples consultations sont masquées par défaut. */
  const JR = {
    "arbitres.liste": ["voir", "A consulté la liste des arbitres"], "inscriptions.liste": ["voir", "A consulté les inscriptions"],
    "arbitre.fiche": ["voir", "A ouvert la fiche"], "kpi.complet": ["voir", "A consulté les indicateurs"], "pilotage": ["voir", "A consulté le pilotage"],
    "stats": ["voir", "A consulté le tableau de bord"], "stats.detail": ["voir", "A consulté les statistiques détaillées"], "paiements.global": ["voir", "A consulté les paiements"],
    "alertes.liste": ["voir", "A consulté les alertes"], "alertes.global": ["voir", "A consulté les alertes"], "user.matchs": ["voir", "A consulté les matchs"],
    "tickets.liste": ["voir", "A consulté les tickets"], "moteurs.liste": ["voir", "A consulté les moteurs"], "journal.liste": ["voir", "A consulté le journal"], "matchs.avenir": ["voir", "A consulté les matchs à venir"],
    "sante.ping": ["tech", "A testé un moteur"], "commande.creer": ["tech", "A envoyé une commande au moteur"],
    "message.envoyer": ["envoi", "A envoyé un message"], "ticket.repondre": ["envoi", "A répondu à un ticket"], "code.regenerer": ["envoi", "A renvoyé un code de connexion"],
    "config.set": ["modif", "A modifié un réglage"], "profil.set": ["modif", "A modifié un profil"], "paiements.solder": ["modif", "A soldé des paiements"],
    // b202 — rapport automatique de l'assistant (fait par le serveur, ou lancé à la main)
    "rapport_ia.envoye": ["envoi", "Rapport de l'assistant fait"], "rapport_ia.sans_ia": ["envoi", "Rapport de l'assistant fait sans l'analyse de l'IA"],
    "rapport_ia.echec": ["tech", "Rapport de l'assistant en échec"], "rapport_ia.regler": ["modif", "A modifié le rapport automatique"],
    // b203 — automatismes : interrupteurs et passages automatiques
    "auto.regler": ["modif", "A allumé ou éteint un automatisme"], "bilan.activer": ["modif", "A allumé le bilan mensuel"], "bilan.couper": ["modif", "A éteint le bilan mensuel"],
    "bilan.envoye": ["envoi", "Bilan mensuel envoyé (automatique)"], "rappel_convoc.envoye": ["envoi", "Rappel « aucune convocation » envoyé (automatique)"], "rappel_brief.envoye": ["envoi", "Rappel la veille d'un match envoyé (automatique)"], "surveillance.moteur_muet": ["tech", "Moteur muet signalé (automatique)"]
  };
  const JR_TYPE = { voir: ["Consultation", "#64748B"], tech: ["Technique", "#2563EB"], envoi: ["Envoi", "#7C3AED"], modif: ["Modification", "#EA580C"], autre: ["Action", "#0B1F3B"] };
  const JR_CANAL = { les2: "mail + notification", mail: "mail", push: "notification" };
  function jrPhrase(x) {
    const d = x.details || {}, lib = JR[x.action] || ["autre", (x.action || "Action").replace(/[._]/g, " ")];
    let plus = "";
    if (x.action === "commande.creer" && d.commande) plus = " « " + d.commande + " »";
    else if (x.action === "message.envoyer") plus = (d.sujet ? " « " + d.sujet + " »" : "") + (d.destinataires ? " à " + d.destinataires + " arbitre(s)" : "") + (JR_CANAL[d.canal] ? " (" + JR_CANAL[d.canal] + ")" : "");
    else if (x.action === "ticket.repondre" && d.ticket) plus = " n° " + d.ticket + (d.statut ? " · " + d.statut.toLowerCase() : "");
    else if (x.action === "config.set" && d.cle) plus = " : " + d.cle;
    else if (x.action === "paiements.solder" && d.paiements_soldes) plus = " : " + d.paiements_soldes + " match(s)" + (d.motif ? " · " + d.motif : "");
    else if (x.action === "code.regenerer") plus = d.envoye ? " (envoyé)" : d.erreur ? " (échec)" : "";
    else if (x.action === "rapport_ia.envoye" || x.action === "rapport_ia.sans_ia") plus = (d.envoye_a ? ", envoyé à " + d.envoye_a : "") + (d.declencheur === "minuteur" ? " (automatique)" : "");
    else if (x.action === "rapport_ia.echec") plus = " : " + (d.erreur || d.erreur_mail || "raison inconnue") + (d.declencheur === "minuteur" ? " (automatique)" : "");
    else if (x.action === "auto.regler" && d.automatisme) plus = " : " + String(d.automatisme).replace(/_/g, " ") + (d.actif ? " allumé" : " éteint");
    else if (x.action === "rappel_brief.envoye" && d.envoyes != null) plus = " : " + d.envoyes + " notification(s)" + (d.sans_appareil ? ", " + d.sans_appareil + " sans appareil" : "") + (d.echecs ? ", " + d.echecs + " échec(s)" : "");
    else if ((x.action === "bilan.envoye" || x.action === "rappel_convoc.envoye") && d.envoyes != null) plus = " : " + d.envoyes + " mail(s)" + ((d.echecs || []).length ? ", " + d.echecs.length + " échec(s)" : "");
    else if (x.action === "sante.ping" && d.http) plus = d.http === 200 ? " : répond (" + (d.latence_ms ? Math.round(d.latence_ms / 100) / 10 + " s" : "ok") + ")" : " : ne répond pas";
    return { type: lib[0], texte: lib[1] + plus };
  }
  rendus.journal = async function (force) {
    const el = $("sec-journal");
    if (force || !cache.journal || cache.journal.p !== jrPage || cache.journal.f !== jrFiltre) { el.innerHTML = '<p class="mut">Chargement…</p>';
      // b200 — noms des arbitres chargés en même temps s'ils manquent (avant : noms vides à l'ouverture directe) ; page ou filtre changés pendant le chargement = réponse ignorée
      const p = jrPage, f = jrFiltre, [d] = await Promise.all([admin("journal.liste", { page: p, filtre_action: f || undefined }), cache.arbitres ? null : admin("arbitres.liste").then((j) => { cache.arbitres = j.data || []; }, () => {})]);
      if (p !== jrPage || f !== jrFiltre || courant !== "journal") return;
      cache.journal = { p, f, d }; }
    const d = cache.journal.d, tout = d.data || [];
    const nomU = (id) => { const a = (cache.arbitres || []).find((x) => x.id === id); return a ? nomDe(a.profil, a.email) : ""; };
    const l = tout.map((x) => Object.assign({}, x, jrPhrase(x))).filter((x) => jrConsult || x.type !== "voir");
    const caches = tout.length - l.length;
    const jour = (dt) => { const j = new Date(dt), a = new Date(); a.setHours(0, 0, 0, 0); const diff = Math.round((a - new Date(j).setHours(0, 0, 0, 0)) / 864e5);
      return diff === 0 ? "Aujourd'hui" : diff === 1 ? "Hier" : j.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); };
    let jourCourant = "", html = "";
    l.forEach((x) => {
      const j = jour(x.at); if (j !== jourCourant) { if (jourCourant) html += "</ul>"; html += '<h3 class="jr-jour">' + esc(j) + '</h3><ul class="jr-liste">'; jourCourant = j; }
      const t = JR_TYPE[x.type] || JR_TYPE.autre, qui = nomU(x.cible_user), det = JSON.stringify(x.details || {}, null, 1);
      html += '<li class="jr-l"><span class="jr-h">' + esc(new Date(x.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })) + '</span><i class="jr-p" style="background:' + t[1] + '" title="' + t[0] + '"></i>' +
        '<div class="jr-c"><b>' + esc(x.texte) + "</b>" + (qui ? ' <span class="jr-qui">· ' + esc(qui) + "</span>" : "") +
        (det.length > 2 ? '<details class="jr-det"><summary>détail</summary><pre>' + esc(det.slice(0, 1200)) + "</pre></details>" : "") + "</div></li>";
    });
    if (jourCourant) html += "</ul>";
    el.innerHTML = '<p class="mut tiny">Tout ce qui est fait dans l\'administration est noté ici (obligation RGPD). Les simples consultations sont masquées pour ne garder que l\'essentiel.</p>' +
      '<div class="toolbar"><input id="jrF" placeholder="Chercher (ex. message, profil, commande)" value="' + esc(jrFiltre) + '"><button class="btn sm" id="jrGo">Chercher</button>' +
      '<label class="jr-bascule"><input type="checkbox" id="jrV"' + (jrConsult ? " checked" : "") + '> Afficher aussi les consultations' + (caches ? " (" + caches + ")" : "") + "</label>" +
      '<span class="sp"></span><span class="mut tiny">page ' + (jrPage + 1) + '</span><button class="btn sm" id="jrP"' + (jrPage ? "" : " disabled") + '>← Plus récentes</button><button class="btn sm" id="jrN"' + ((jrPage + 1) * (d.taille || 100) < d.total ? "" : " disabled") + ">Plus anciennes →</button></div>" +
      '<div class="jr-leg">' + Object.values(JR_TYPE).slice(0, 4).map((t) => '<span><i style="background:' + t[1] + '"></i>' + t[0] + "</span>").join("") + "</div>" +
      (html ? '<div class="card jr">' + html + "</div>" : '<p class="vide">Aucune action sur cette page' + (caches ? " (seulement des consultations : coche « Afficher aussi les consultations »)" : "") + "</p>");
    el.querySelector("#jrGo").onclick = () => { jrFiltre = el.querySelector("#jrF").value.trim(); jrPage = 0; rendus.journal(true); };
    el.querySelector("#jrF").onkeydown = (e) => { if (e.key === "Enter") el.querySelector("#jrGo").click(); };
    el.querySelector("#jrV").onchange = (e) => { jrConsult = e.target.checked; rendus.journal(false); };
    el.querySelector("#jrP").onclick = () => { jrPage = Math.max(0, jrPage - 1); rendus.journal(true); };
    el.querySelector("#jrN").onclick = () => { jrPage++; rendus.journal(true); };
  };

  // ---- Matchs à venir (tous les arbitres)
  let agJours = 14;
  rendus.agenda = async function (force) {
    const el = $("sec-agenda");
    if (force || !cache.agenda || cache.agenda.j !== agJours) { el.innerHTML = '<p class="mut">Chargement…</p>'; const j = agJours, d = (await admin("matchs.avenir", { jours: j })).data || [];
      if (j !== agJours || courant !== "agenda") return;   // b200 — horizon changé pendant le chargement : la réponse la plus récente gagne
      cache.agenda = { j, d }; }
    const l = cache.agenda.d;
    el.innerHTML = '<div class="card ag-carte"><div class="card-head"><h3>Carte des matchs</h3><span class="sub" id="agCarteEtat">une épingle par salle · clic = détails</span></div><div id="agMap" class="ag-map"></div></div>' +
      '<div class="toolbar"><label class="f" style="flex-direction:row;align-items:center;gap:8px">Horizon <select id="agJ">' + [7, 14, 30, 60].map((n) => '<option value="' + n + '"' + (n === agJours ? " selected" : "") + ">" + n + " jours</option>").join("") + '</select></label><span class="sp"></span><span class="mut tiny">' + l.length + " match(s) · " + euro(l.reduce((t, x) => t + (Number(x.indemnite_totale) || 0), 0)) + " d'indemnités · " + Math.round(l.reduce((t, x) => t + (Number(x.km_a_r_stats) || 0), 0)) + ' km A/R</span></div><div id="agT"></div>';
    el.querySelector("#agJ").onchange = (e) => { agJours = Number(e.target.value); rendus.agenda(true); };
    tableau(el.querySelector("#agT"), [
      { t: "Date", k: "date_match", r: (x) => esc(fmtD(x.date_match)) + ' <span class="mut tiny">' + esc(x.heure_rdv || "") + "</span>" }, { t: "Arbitre", k: "prenom", r: (x) => esc(x.prenom || "—") },
      { t: "Compétition", k: "libelle_competition", r: (x) => esc(x.libelle_competition || "") + '<br><span class="mut tiny">' + esc(x.niveau_administratif || x.format || "") + "</span>" },
      { t: "Rencontre", k: "recevant", r: (x) => esc([x.recevant, x.visiteur_evenement].filter(Boolean).map(casseNom).join(" – ")) + '<br><span class="mut tiny">' + esc(casseNom(x.salle ? x.salle + " · " + (x.ville || "") : x.ville || "")) + "</span>" },
      { t: "Rôle", k: "mon_role", r: (x) => esc(x.mon_role || "") }, { t: "Collègue", k: "collegue_nom", r: (x) => esc(x.collegue_nom || "—") },
      { t: "Km A/R", k: (x) => Number(x.km_a_r_stats) || 0, cl: "num right", r: (x) => esc(x.km_a_r_stats || "—") }, { t: "Indemnité", k: (x) => Number(x.indemnite_totale) || 0, cl: "num right", r: (x) => (x.indemnite_totale != null ? esc(Number(x.indemnite_totale).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })) : "—") },
    ], l, { recherche: rechercheCourante, clic: (x) => ficheDe(x.user_id) });
    agCarte(el.querySelector("#agMap"), el.querySelector("#agCarteEtat"), l);
  };
  // b150 — « SAINT-LOUIS BASKET » → « Saint-Louis Basket » (sigles courts gardés : ASL, BC, CTC…)
  const PETITS_MOTS = new Set(["de", "du", "des", "et", "la", "le", "les", "sur", "en", "au", "aux", "à", "d", "l"]);
  const casseNom = (t) => String(t || "").replace(/\p{L}[\p{L}'’.]*/gu, (m, i) => { const b = m.toLowerCase();
    if (i > 0 && PETITS_MOTS.has(b)) return b;   // « Espace Sportif et Culturel »
    return m.length <= 3 && m === m.toUpperCase() ? m : b.charAt(0).toUpperCase() + b.slice(1); });
  // b150 — CARTE DES MATCHS À VENIR : une épingle par salle (adresse → position via OpenStreetMap, gardée en mémoire sur cet ordinateur).
  async function geoSalle(m) {
    // b157 — un échec n'est plus gardé (avant : « null » en mémoire = salle jamais placée) ; 2e essai avec salle + ville, puis la ville seule.
    const essais = [[m.adresse || m.salle, m.ville], [m.salle, m.ville], [m.ville]].map((x) => x.filter(Boolean).join(", ")).filter((q, i, t) => q && t.indexOf(q) === i);
    for (const q of essais) {
      const cle = "rt_geo_" + q.toLowerCase();
      try { const c = localStorage.getItem(cle); if (c && c !== "null") return JSON.parse(c); } catch (e) {}
      await new Promise((ok) => setTimeout(ok, 1100));   // règle d'usage OpenStreetMap : 1 demande par seconde
      try {
        const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=fr&q=" + encodeURIComponent(q), { headers: { "Accept-Language": "fr" }, referrerPolicy: "strict-origin-when-cross-origin" });
        const j = await r.json(), p = j && j[0] ? [Number(j[0].lat), Number(j[0].lon)] : null;
        if (p) { try { localStorage.setItem(cle, JSON.stringify(p)); } catch (e) {} return p; }
      } catch (e) {}
    }
    return null;
  }
  async function agCarte(box, etat, l) {
    if (!box || typeof L === "undefined") { if (box) box.closest(".card").hidden = true; return; }
    const carte = L.map(box, { scrollWheelZoom: false }).setView([48.58, 7.75], 9);
    // b157 — OpenStreetMap refuse les tuiles demandées sans provenance (403 « Blocked ») : on l'envoie pour les tuiles seulement.
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenStreetMap", referrerPolicy: "strict-origin-when-cross-origin" }).addTo(carte);
    const parSalle = {};
    l.forEach((m) => { const k = [m.adresse || m.salle, m.ville].filter(Boolean).join("|").toLowerCase(); if (k) (parSalle[k] = parSalle[k] || []).push(m); });
    const groupes = Object.values(parSalle), points = [];
    let faits = 0;
    for (const g of groupes) {
      const p = await geoSalle(g[0]); faits++;
      if (etat) etat.textContent = faits < groupes.length ? "Placement des salles… " + faits + " / " + groupes.length : groupes.length + " salle(s) · clic = détails";
      if (!box.isConnected) { carte.remove(); return; }   // b200 — carte retirée (page quittée ou redessinée) : on arrête de chercher les adresses
      if (!p) continue;
      points.push(p);
      const html = "<b>" + esc(casseNom(g[0].salle || g[0].ville || "")) + "</b><br><span>" + esc(casseNom(g[0].ville || "")) + "</span><hr style=\"border:0;border-top:1px solid #ddd;margin:6px 0\">" +
        g.map((m) => "<div style=\"margin:4px 0\"><b>" + esc(fmtD(m.date_match)) + "</b> " + esc(m.heure_rdv || "") + " · <b>" + esc(m.prenom || "") + "</b>" + (m.collegue_nom ? " avec " + esc(casseNom(m.collegue_nom)) : "") + "<br>" + esc([m.recevant, m.visiteur_evenement].filter(Boolean).map(casseNom).join(" – ")) + (m.mon_role ? " <i>(" + esc(m.mon_role) + ")</i>" : "") + "</div>").join("");
      const qui = [...new Set(g.map((m) => m.prenom).filter(Boolean))].join(", ");   // b157 — prénoms des arbitres visibles au survol de l'épingle
      L.marker(p).addTo(carte).bindPopup(html, { maxWidth: 320 }).bindTooltip(esc(qui || casseNom(g[0].salle || "")), { direction: "top", offset: [-15, -12] });   // b163 : échappé (Leaflet insère ce texte comme du HTML)
      if (points.length === 1) carte.setView(p, 10);
    }
    if (points.length > 1) carte.fitBounds(points, { padding: [30, 30] });
  }

  // ---- Paiements (tous les arbitres)
  rendus.paiements = async function (force) {
    const el = $("sec-paiements");
    if (force || !cache.paiements) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.paiements = await admin("paiements.global"); }
    const d = cache.paiements, t = d.total || {}, l = d.par_arbitre || [], R = d.retards || [], D = d.delais || null;
    // b268 (retour du 23/12 : « pas d'intérêt arbitre par arbitre, je veux le temps moyen de paiement ») — les chiffres d'abord, le détail replié.
    const du = (Number(t.recu) || 0) + (Number(t.attendu) || 0) + (Number(t.retard) || 0), taux = du ? Math.round((Number(t.recu) || 0) / du * 100) : 0;
    const jr = R.filter((x) => x.attendue).map((x) => Math.max(0, Math.round((Date.now() - new Date(x.attendue + "T12:00:00").getTime()) / 864e5))), retardMoy = jr.length ? Math.round(jr.reduce((a, b) => a + b, 0) / jr.length) : 0;
    const parPayeur = {}; R.forEach((x) => { const k = x.payeur || "—"; parPayeur[k] = (parPayeur[k] || 0) + (Number(x.montant) || 0); });
    const payeurs = Object.keys(parPayeur).map((k) => ({ l: k, v: Math.round(parPayeur[k] * 100) / 100, c: "#E0313C" }));
    el.innerHTML = VZ.hero([
        { v: taux + " %", l: "Déjà encaissé", s: euro(t.recu) + " sur " + euro(du), c: taux >= 80 ? "green" : taux >= 50 ? "gold" : "red", ic: "€" },
        { v: D && D.moyen != null ? D.moyen + " j" : "—", l: "Délai moyen de paiement", s: D && D.n ? "du match au paiement · " + D.n + " paiement(s)" + (D.mediane != null ? " · 1 sur 2 en moins de " + D.mediane + " j" : "") : D ? "aucun paiement daté pour l'instant" : "arrive avec la mise à jour du serveur", c: "blue", ic: "◷" },
        { v: euro(t.retard), l: "En retard", s: R.length + " match(s)" + (retardMoy ? " · " + retardMoy + " j de retard en moyenne" : ""), c: R.length ? "red" : "green", ic: "⏳" },
        { v: euro(t.attendu), l: "À recevoir", s: "dans les délais", c: "navy", ic: "→" }]) +
      '<div class="vz-g2">' + VZ.carte("Délai de paiement par payeur", "jours entre le match et le paiement", D && (D.par_payeur || []).length ? VZ.barresH(D.par_payeur.map((x) => ({ l: x.payeur + " (" + x.n + ")", v: x.moyen || 0 })), (v) => v + " j") : '<p class="vide">' + (D ? "Pas encore de paiement daté." : "Arrive avec la mise à jour du serveur.") + "</p>") +
        VZ.carte("Argent en retard par payeur", "matchs passés non payés", payeurs.length ? VZ.barresH(payeurs, (v) => euro(v)) : '<p class="vide">Aucun retard.</p>') + "</div>" +
      '<details class="card pa-det"><summary><b>Détail par arbitre</b> <span class="mut tiny">' + l.length + ' arbitre(s) · clic = fiche</span></summary><div id="paT"></div></details>' +
      '<details class="card pa-det"' + (R.length && R.length <= 15 ? " open" : "") + '><summary><b>Matchs en retard</b> <span class="mut tiny">' + R.length + ' · du plus ancien au plus récent</span></summary><div id="paR"></div><p class="mut tiny">Un historique importé jamais pointé apparaît en retard : fiche de l\'arbitre → Matchs → « Solder l\'historique… ».</p></details>';
    tableau(el.querySelector("#paT"), [
      { t: "Arbitre", k: "prenom", r: (x) => esc(nomDe({ prenom: x.prenom, nom_ffbb: x.nom })) }, { t: "Reçu", k: "recu", cl: "num right", r: (x) => euro(x.recu) + ' <span class="mut tiny">(' + x.n_recu + ")</span>" },
      { t: "À recevoir", k: "attendu", cl: "num right", r: (x) => euro(x.attendu) + ' <span class="mut tiny">(' + x.n_attendu + ")</span>" }, { t: "En retard", k: "retard", cl: "num right", r: (x) => (x.retard ? '<b class="err">' + euro(x.retard) + "</b>" : euro(0)) + ' <span class="mut tiny">(' + x.n_retard + ")</span>" },
      { t: "Bénévole", k: "benevole", cl: "num right", r: (x) => esc(x.benevole) }, { t: "Saisons en retard", k: (x) => Object.keys(x.saisons).filter((k) => x.saisons[k].retard).length, r: (x) => esc(Object.keys(x.saisons).filter((k) => x.saisons[k].retard).sort().join(", ") || "—") },
    ], l, { tri: "En retard", sens: -1, clic: (x) => ficheDe(x.user_id) });
    tableau(el.querySelector("#paR"), [
      { t: "Arbitre", k: "prenom", r: (x) => esc(x.prenom || "—") }, { t: "Match", k: "date", r: (x) => esc(fmtD(x.date)) }, { t: "Prévu le", k: "attendue", r: (x) => esc(x.attendue ? fmtD(x.attendue) : "—") },
      { t: "Compétition", k: "libelle", r: (x) => esc(x.libelle || "") + '<br><span class="mut tiny">' + esc(x.rencontre || "") + "</span>" }, { t: "Payeur", k: "payeur", r: (x) => esc(x.payeur || "—") }, { t: "Montant", k: "montant", cl: "num right", r: (x) => esc(x.montant) + " €" },
    ], d.retards || [], { recherche: rechercheCourante, clic: (x) => ficheDe(x.user_id) });
  };

  // ---- Alertes (tous les arbitres)
  // b268 (retour du 23/12 : « seulement les alertes techniques ») — une alerte technique = une lecture que le moteur n'a pas réussie
  // (PDF ou mail de convocation). Les annulations, forfaits et écarts de barème sont la vie du match : l'arbitre les voit dans son app.
  const AL_CAUSES = [[/indemnit[ée] manquante/i, "Indemnité non lue"], [/kilom[ée]trage manquant/i, "Kilométrage non lu"], [/adresse salle manquante/i, "Adresse de la salle non lue"], [/bloc arbitre .* non trouv/i, "Arbitre non trouvé dans la convocation"],
    [/indemniseur non reconnu/i, "Payeur non reconnu"], [/part fixe inconnue/i, "Part fixe inconnue"], [/date lue par l'IA/i, "Date incertaine"], [/pas ta convocation/i, "Convocation d'un autre officiel"], [/import erron/i, "Import erroné"], [/pdf|pi[èe]ce jointe|illisible/i, "PDF illisible"]];
  const alCauses = (x) => { const o = []; (x.alertes || []).forEach((a) => String(a).split("|").forEach((m) => { const c = AL_CAUSES.find((k) => k[0].test(m)); if (c && !o.includes(c[1])) o.push(c[1]); })); return o; };
  let alSec = "tech";
  rendus.alertes = async function (force) {
    const el = $("sec-alertes");
    if (force || !cache.alertesG) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.alertesG = await admin("alertes.global"); }
    const d = cache.alertesG, P = d.par_arbitre || [], I = (d.items || []).map((x) => Object.assign({ causes: alCauses(x) }, x));
    const T = I.filter((x) => x.causes.length && x.section !== "infos"), parCause = {}; T.forEach((x) => x.causes.forEach((c) => { parCause[c] = (parCause[c] || 0) + 1; }));
    const causes = Object.keys(parCause).map((c) => ({ l: c, v: parCause[c] })).sort((a, b) => b.v - a.v), touches = new Set(T.map((x) => x.user_id)).size;
    compter("alertes", T.length || "");
    el.innerHTML = VZ.hero([
        { v: VZ.n(T.length), l: "Lectures à corriger", s: T.length ? "le moteur n'a pas tout lu" : "tout a été lu", c: T.length ? "red" : "green", ic: "!" },
        { v: VZ.n(touches), l: "Arbitres concernés", s: "sur " + P.length, c: "navy", ic: "◉" },
        { v: causes.length ? VZ.n(causes[0].v) : "—", l: "Cause la plus fréquente", s: causes.length ? esc(causes[0].l) : "aucune", c: "gold", ic: "↯" },
        { v: VZ.n(P.reduce((t, x) => t + x.traitees, 0)), l: "Déjà traitées", s: "par les arbitres ou par toi", c: "green", ic: "✓" }]) +
      VZ.carte("Ce que le moteur n'a pas su lire", "par cause", causes.length ? VZ.barresH(causes.map((c) => ({ l: c.l, v: c.v, c: "#E0313C" }))) : '<p class="vide">Aucune lecture ratée.</p>') +
      '<div class="card"><div class="card-head"><h3>Détail</h3><select id="alS" aria-label="Alertes à montrer"><option value="tech">Techniques seulement</option><option value="action">Toutes celles à régler</option><option value="infos">Infos</option><option value="tout">Tout</option></select></div><div id="alI"></div></div>' +
      '<details class="card pa-det"><summary><b>Par arbitre</b> <span class="mut tiny">toutes alertes confondues · clic = fiche</span></summary><div id="alP"></div></details>';
    el.querySelector("#alS").value = alSec; el.querySelector("#alS").onchange = (e) => { alSec = e.target.value; rendus.alertes(false); };
    tableau(el.querySelector("#alP"), [
      { t: "Arbitre", k: "prenom", r: (x) => esc(nomDe({ prenom: x.prenom, nom_ffbb: x.nom })) }, { t: "À régler", k: "regler", cl: "num right", r: (x) => (x.regler ? badge(x.regler, "red") : "0") },
      { t: "Avant le match", k: "avant", cl: "num right", r: (x) => (x.avant ? badge(x.avant, "orange") : "0") }, { t: "Infos", k: "infos", cl: "num right", r: (x) => esc(x.infos) }, { t: "Traitées", k: "traitees", cl: "num right", r: (x) => esc(x.traitees) },
    ], P, { tri: "À régler", sens: -1, clic: (x) => ficheDe(x.user_id) });
    const vue = alSec === "tech" ? T : I.filter((x) => alSec === "tout" || (alSec === "action" ? x.section !== "infos" : x.section === alSec));
    tableau(el.querySelector("#alI"), [
      { t: "Arbitre", k: "prenom", r: (x) => esc(x.prenom || "—") }, { t: "Match", k: "date", cl: "nw", r: (x) => esc(fmtD(x.date)) },
      { t: "Cause", k: (x) => x.causes.join(" "), r: (x) => (x.causes.length ? x.causes.map((c) => badge(c, "red")).join(" ") : ({ regler: badge("À régler", "orange"), avant: badge("Avant le match", "orange"), infos: badge("Info", "gray") }[x.section] || "")) },
      { t: "Mission", k: "libelle", r: (x) => esc(x.libelle || "") + '<br><span class="mut tiny">' + esc(x.rencontre || "") + "</span>" }, { t: "Texte du moteur", k: (x) => (x.alertes || []).join(" "), cl: "col-moyen", r: (x) => '<span class="mut tiny">' + (x.alertes || []).map(esc).join("<br>") + "</span>" },
    ], vue, { recherche: rechercheCourante, clic: (x) => ficheDe(x.user_id) });
  };

  // ---- Boutique Third Team (b195) : commandes et logistique, bon de commande fournisseur, stock sifflets, codes promos, dons
  // Tout passe par la fonction « admin » (actions boutique.*) ; la base doit avoir les tables boutique_* (boutique.sql).
  const eurC = (c) => ((Number(c) || 0) / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  const BQ_STATUTS = { payee: ["Reçue", "orange"], fournisseur: ["Chez le fournisseur", "blue"], marquage: ["Marquage", "gold"], expediee: ["Expédiée", "green"], livree: ["Livrée", "green"],
    remise: ["Remise en main propre", "green"], remboursee: ["Remboursée", "red"], remboursee_partiel: ["Remb. partiel", "red"], contestee: ["Contestée", "red"] };
  const bqBadge = (s) => { const x = BQ_STATUTS[s] || [s || "—", "gray"]; return badge(x[0], x[1]); };
  // Service client (formulaire du site → table boutique_sav). Promesse faite au client : réponse sous 2 jours ouvrés.
  const SAV_MOTIFS = { question: "Question avant d'acheter", suivi: "Où en est ma commande ?", echange: "Échanger une taille", defaut: "Article abîmé / défaut de flocage",
    colis: "Colis non reçu / livraison", retour: "Retour", groupe: "Commande de groupe", autre: "Autre demande" };
  const SAV_STATUTS = { ouvert: ["À traiter", "orange"], en_cours: ["En cours", "blue"], attente_retour: ["Attente du retour", "gold"], resolu: ["Résolu", "green"] };
  const SAV_ERREURS = { BOXTAL_ABSENT: "Boxtal n'est pas encore branché (clés à poser dans Supabase).", EXPEDITEUR: "Ton adresse d'expéditeur n'est pas complète dans Supabase.",
    DEJA_ECHANGE: "Échange déjà créé pour cette demande.", REMBOURSEE: "Commande remboursée ou contestée : pas d'échange.", PAS_EN_COURS: "Commande sortie du circuit.",
    DEJA_CREEE: "Étiquette déjà créée pour cette demande.", ADRESSE: "La commande n'a pas d'adresse.", TAILLE: "Taille inconnue pour cet article.", INCONNUE: "Commande ou demande introuvable." };
  const savBadge = (s) => { const x = SAV_STATUTS[s] || [s || "—", "gray"]; return badge(x[0], x[1]); };
  const savEnRetard = (s) => s.statut === "ouvert" && Date.now() - new Date(s.cree_le).getTime() > regle("admin.atelier").sav_h * 3600e3;
  const savAge = (s) => { const h = Math.max(0, Math.floor((Date.now() - new Date(s.cree_le).getTime()) / 3600e3));
    return s.statut === "resolu" ? "" : badge(h < 1 ? "à l'instant" : h < 24 ? "il y a " + h + " h" : "il y a " + Math.floor(h / 24) + " j", savEnRetard(s) ? "red" : "gray"); };
  // Achats, réception et flocage se font dans l'Atelier (le statut y avance tout seul) ; ici, seule l'expédition reste à la main.
  const BQ_SUIVANT = { marquage: ["expediee", "→ Expédiée…"], expediee: ["livree", "→ Livrée"] };   // « Livrée » : à la main tant que le suivi transporteur n'est pas branché
  const BQ_ENCOURS = ["payee", "fournisseur", "marquage"];
  // Lignes de stock proposées d'office (sifflets et cordons achetés d'avance) ; celles enregistrées en base s'y ajoutent.
  const BQ_STOCK = [["fox40-classic", "noir", "Fox 40 Classic édition RT · Noir"], ["fox40-classic", "bleu", "Fox 40 Classic édition RT · Bleu"], ["fox40-classic", "rose", "Fox 40 Classic édition RT · Rose (sur demande)"],
    ["sonik-blast", "noir", "Sonik Blast · Noir"], ["dolfin-b", "noir", "Dolfin B · Noir"], ["dolfin-b", "grisclair", "Dolfin B · Gris"], ["blazza", "noir", "Blazza · Noir"],
    ["cordon-breakaway", "noir", "Cordon Fox 40 Break-away (seul et packs Match)"], ["mini-cordon", "noir", "Mini cordon Smitty 9\" (seul et packs Maillot)"], ["cordon-pts", "", "Cordon Fox 40 P.T. System (packs PT)"]];
  // Noms des designs (mêmes listes que le site et la fonction boutique) : affichés pour l'atelier de marquage.
  const BQ_DESIGNS = { "hoodie-arch": { A: "Wave", B: "Third Team / Courtside Film" }, "crewneck-varsity": { A: "Wave", B: "Signals / Third Team" }, "tee-whistle": { A: "Third Team / Courtside Film", B: "Make the Call" },
    "jogger-travel": { A: "Third Team", B: "Signals" }, "tee-everyday": { A: "Wave", B: "Signals" }, "tee-long-sleeve": { D01: "Read the Game", D02: "Signature RT", D03: "Third Team" },
    "polo-arrival": { A: "Third Team", B: "Signature RT" }, "tee-session": { A: "Read the Play", B: "Third Team / Signals" }, "debardeur-session": { A: "Make the Call", B: "Third Team / Signals" },
    "short-session": { A: "Third Team", B: "Signals" }, "haut-warmup": { A: "Third Team", B: "Signals" }, "pantalon-warmup": { A: "Third Team", B: "Make the Call" },
    "veste-run-shell": { A: "Third Team", B: "Signals" }, "serviette-courtside": { A: "Wave", B: "Signals" }, "chaussettes-court": { A: "RT essentiel", B: "RT / Third Team" } };
  // Fiches du catalogue en base (rubrique Catalogue) : elles priment sur les tables écrites ici, gardées en secours.
  let FICHES = {};
  const ficheBq = (id) => FICHES[id] || null;
  const nomDesignBq = (l) => { const f = ficheBq(l.id), d = f && (f.designs || []).find((x) => x.k === l.design); return d ? d.nom : (BQ_DESIGNS[l.id] || {})[l.design] || "?"; };
  const bqDesign = (l) => (l.design ? l.design + " « " + nomDesignBq(l) + " »" : "");
  // 06/12 : une pièce Table Crew porte le même nom que la pièce Third Team (même vêtement) : la collection est écrite devant, à l'atelier.
  const collBq = (l) => { const f = ficheBq(l.id); return f && f.collection === "tc" ? "Table Crew · " : ""; };
  const bqCoupe = (l) => (l.coupe === "F" ? "femme" : l.coupe === "H" ? "homme" : "");
  // Nom français du coloris d'après la fiche du catalogue (repli : quelques codes connus).
  const bqCouleur = (l) => { const c = ((ficheBq(l.id) || {}).couleurs || []).find((x) => x.k === l.couleur); return c ? String(c.fr || c.k).toLowerCase() : (l.couleur || "").replace(/^navy$/, "marine").replace(/^grisclair$/, "gris"); };
  const bqLigneTxt = (l) => l.qte + " × " + collBq(l) + (l.nom || l.id) + [bqDesign(l), bqCouleur(l), bqCoupe(l), l.taille].filter(Boolean).map((x) => " · " + x).join("");
  // Références fournisseur (vérifiées le 03/12, ETUDES-2026-12-02/verification-fournisseurs.md) : le bon de commande dit quoi acheter et où.
  // F = modèle femme ; coul = nom du coloris chez le fournisseur.
  const BQ_REFS = {
    "hoodie-arch": { f: "TopTex (Kariban)", H: "K476", F: "K473", coul: { navy: "Navy", noir: "Black", gris: "Oxford Grey" } },
    "crewneck-varsity": { f: "TopTex (Kariban)", H: "K4025", coul: { navy: "Navy", noir: "Black", gris: "Oxford Grey (gris à confirmer)" } },
    "tee-whistle": { f: "TopTex (Native Spirit)", H: "NS332", F: "NS313", coul: { noir: "Black", ivoire: "Ivory" } },
    "jogger-travel": { f: "SOL'S", H: "03810 Jumbo", coul: { navy: "French navy", noir: "Black", gris: "Grey melange" } },
    "tee-everyday": { f: "TopTex (Kariban)", H: "K3032ORG", F: "K3052ORG", coul: { navy: "Navy", noir: "Black", blanc: "White" } },
    "polo-arrival": { f: "TopTex (Kariban)", H: "K254", F: "K255", coul: { navy: "Navy", blanc: "White" } },
    "tee-long-sleeve": { f: "TopTex (Proact)", H: "PA443", F: "PA444", coul: { navy: "Sporty Navy", blanc: "White" } },
    "tee-session": { f: "TopTex (Proact)", H: "PA438", F: "PA439", coul: { navy: "Sporty Navy", blanc: "White" } },
    "debardeur-session": { f: "TopTex (Proact)", H: "PA4050", F: "PA4051", coul: { navy: "Navy / White", noir: "Black / White" } },
    "short-session": { f: "TopTex (Proact)", H: "PA1050", F: "PA1051", coul: { navy: "Navy", noir: "Black" } },
    "haut-warmup": { f: "Result", H: "R033X", coul: { noir: "Black" } },
    "pantalon-warmup": { f: "TopTex (Proact)", H: "PA1008", F: "PA1009", coul: { noir: "Black" } },
    "veste-run-shell": { f: "TopTex (Kariban)", H: "K616", coul: { noir: "Black" } },
    "sac-matchday": { f: "TopTex (Kimood)", H: "KI0617", coul: { noir: "Black" } }, "sac-a-dos": { f: "TopTex (Kimood)", H: "KI0102", coul: { noir: "Black" } },
    "casquette-rt": { f: "TopTex (K-up)", H: "KP912", coul: { navy: "Navy", noir: "Black" } }, "serviette-courtside": { f: "TopTex (Proact)", H: "PA574", coul: { noir: "Black" } },
    "chaussettes-court": { f: "TopTex (Proact)", H: "PA036", coul: { navy: "Navy", noir: "Black", blanc: "White" } }, "gourde-rt": { f: "TopTex (Kimood)", H: "KI3120", coul: { noir: "Black" } },
    "gourde-inox": { f: "VK Gravure", H: "Gourde inox 510 ml", coul: { inox: "Inox" } } };
  const bqRef = (l) => {
    const f = ficheBq(l.id);
    if (f && f.fournisseur && (f.fournisseur.nom || f.fournisseur.ref)) {
      const c = (f.couleurs || []).find((x) => x.k === l.couleur);
      return { f: f.fournisseur.nom || "?", ref: (l.coupe === "F" && f.femme && f.femme.ref) || f.fournisseur.ref || f.nom[0], coul: (c && (c.fournisseur || c.fr)) || l.couleur || "" };
    }
    const r = BQ_REFS[l.id]; if (!r) return { f: "Sifflets (revendeur)", ref: l.nom || l.id, coul: l.couleur || "" };
    return { f: r.f, ref: (l.coupe === "F" && r.F) || r.H, coul: (r.coul || {})[l.couleur] || l.couleur || "" }; };
  async function chargerCatalogue(force) {
    if (force || !cache.catalogue) { cache.catalogue = await boutiqueFn("catalogue.liste"); }
    FICHES = {}; (cache.catalogue.produits || []).forEach((p) => { FICHES[p.id] = p.fiche; });
    return cache.catalogue;
  }
  // Expédition : transporteur + n° de suivi (+ prix de l'étiquette pour la marge) ; avec un n° de suivi, le client reçoit
  // « Ta commande est en route » (une seule fois). Utilisé par la rubrique Boutique et par l'Atelier.
  const bqExpedierDlg = (x) => new Promise((res) => {
    const pds = poidsCmd(x);
    dialogue("Expédier la commande " + refCmd(x.session), "<p>" + esc(x.nom || x.email || "") + " · " + esc(x.livraison === "relais" ? "point relais" + (x.point_relais ? " (" + x.point_relais + ")" : "") : "à domicile") +
      " · colis d'environ " + esc(pds.p) + " g" + (pds.inconnu ? " (poids d'un article non renseigné)" : "") + "</p>" +
      '<label>Transporteur<br><select id="bqTr"><option value="mondialrelay">Mondial Relay</option><option value="colissimo">Colissimo</option></select></label>' +
      '<label style="display:block;margin-top:10px">N° de suivi<br><input id="bqSv" placeholder="ex. MR123456789" autocomplete="off" style="width:100%"></label>' +
      '<label style="display:block;margin-top:10px">Prix payé pour l\'étiquette (€, pour ta marge)<br><input id="bqCe" inputmode="decimal" placeholder="ex. 4,30" maxlength="8" style="width:140px"></label>' +
      '<p class="mut tiny">Avec un n° de suivi, le client reçoit le mail « Ta commande est en route » avec le lien du transporteur. Sans n° : statut changé, aucun mail.</p>' +
      '<p id="bqSvErr" class="err tiny"></p><div class="dlg-actions"><button class="btn" id="bqSvNon">Annuler</button><button class="btn pri" id="bqSvOui">Expédier</button></div>', (bo) => {
        bo.querySelector("#bqTr").value = x.livraison === "domicile" ? "colissimo" : "mondialrelay";
        const est = etiquetteEstimee(x); if (est != null) { bo.querySelector("#bqCe").value = (est / 100).toFixed(2).replace(".", ","); bo.querySelector("#bqCe").title = "Estimation d'après le poids : corrige avec le prix réel payé"; }
        bo.querySelector("#bqSv").focus();
        bo.querySelector("#bqSvNon").onclick = () => { fermerDlg(); res(null); };
        bo.querySelector("#bqSvOui").onclick = () => {
          const sv = bo.querySelector("#bqSv").value.trim(), ce = bo.querySelector("#bqCe").value.trim().replace(",", ".");
          if (sv && !/^[A-Za-z0-9 ._/-]{3,60}$/.test(sv)) { bo.querySelector("#bqSvErr").textContent = "N° de suivi : 3 à 60 lettres, chiffres, espaces ou - . _ /"; return; }
          if (ce && !(Number(ce) >= 0 && Number(ce) <= 1000)) { bo.querySelector("#bqSvErr").textContent = "Prix de l'étiquette : entre 0 et 1 000 €"; return; }
          fermerDlg(); res(Object.assign({ suivi: sv, transporteur: bo.querySelector("#bqTr").value }, ce ? { cout_envoi: Math.round(Number(ce) * 100) } : {}));
        };
        dlgAnnuler = () => res(null);
      });
  });
  let bqFiltre = "encours", bqSavFiltre = "ouvertes";
  // b212 — une seule lecture à la fois : l'accueil, la recherche, la comptabilité et l'Atelier demandent la même liste.
  let bqLecture = null, bqAOuvrir = null;
  async function chargerBoutique(force) {
    if (cache.boutique && !force) return cache.boutique;
    if (!bqLecture) bqLecture = admin("boutique.liste").then((d) => (cache.boutique = d)).finally(() => { bqLecture = null; });
    return bqLecture;
  }
  // Le serveur en ligne ne connaît pas encore la boutique (fonction « admin » et tables à installer) : on l'explique au lieu d'afficher une erreur.
  const bqAbsente = (e) => /Action inconnue|boutique_[a-z]+.*(does not exist|schema cache)|Erreur serveur \(boutique\.liste\)/.test(String((e && e.message) || e));
  const bqPasInstallee = (el) => { el.innerHTML = '<div class="card bq-absente"><h3>La boutique est prête, mais pas encore installée</h3><p>Commandes, Atelier, service client, catalogue, stock et codes promo sont construits et testés. Ils se rempliront quand la partie serveur sera installée, avec ton accord.</p><p class="mut tiny">Ordre : base de la boutique, catalogue de départ, fonctions « boutique » et « admin ». Aucune vente n\'est possible avant.</p></div>'; };
  // b212 — la page unique de la boutique est devenue un module : même code, chaque onglet ne montre que ses cartes (data-bq).
  const BQ_PAGES = ["boutique", "bqsav", "bqstock", "bqpromos", "bqreglages", "dons"];
  rendus.boutique = (force) => dessinerBoutique("boutique", force);
  rendus.bqsav = (force) => dessinerBoutique("bqsav", force);
  rendus.bqstock = (force) => dessinerBoutique("bqstock", force);
  rendus.bqpromos = (force) => dessinerBoutique("bqpromos", force);
  rendus.bqreglages = (force) => dessinerBoutique("bqreglages", force);
  rendus.dons = (force) => dessinerBoutique("dons", force);   // b269 : les dons solidaires se lisent dans Finance
  // b264 (retour de Clément : « les automatisations de la boutique doivent être dans Automatismes ») — le bloc est dessiné dans la boîte donnée.
  async function bqAutosMonter(box, apres) {
    const d = cache.boutique || (await chargerBoutique(false)), cfg = d.config || {};
    const AUTOS = [["lancee", "« Ta commande est lancée »", "au client, quand ses pièces sont commandées au fournisseur (fin de l'annulation en ligne)"],
      ["nouvelles", "« Des nouvelles de ta commande »", "au client, 7 jours après sa commande si elle n'est pas encore partie : où elle en est et la date d'envoi prévue"],
      ["fabrication", "« Ta commande est à l'atelier »", "au client, quand toutes ses pièces sont reçues"],
      ["relais", "« Ton colis t'attend en point relais »", "au client, quand le transporteur le signale (suivi automatique)"],
      ["livraison", "« Ta commande est livrée »", "au client, à la livraison (transporteur, ou ton clic « → Livrée »), avec entretien et rétractation"],
      ["avis", "« Alors, ça te plaît ? »", "au client, 5 jours après la livraison"],
      ["retard", "« Ta commande prend un peu de retard »", "au client, une fois, si la date d'expédition promise est en danger"],
      ["remboursement", "« Ton remboursement est en route »", "au client, à chaque remboursement fait dans Stripe ou ici"],
      ["annulation", "Annulation en ligne", "le client peut annuler sur sa page de commande tant que rien n'est commandé : remboursement intégral immédiat"],
      ["recap", "Récap du matin", "pour toi, vers 7 h, s'il y a quelque chose à faire : commandes, retards, bon fournisseur joint"],
      ["compta", "Bilan du mois", "pour toi, le 1er du mois : chiffre d'affaires à déclarer, livre des recettes, registre des achats"],
      ["transporteur", "Étiquettes et suivi automatiques", "Boxtal : étiquette en un clic, colis suivi, statut et mails tout seuls (compte Boxtal nécessaire)"],
      ["etiquette_auto", "Étiquette achetée toute seule", "dès que la dernière pièce d'une commande est floquée (Atelier), l'étiquette Boxtal est créée sans clic ; sinon tu es prévenu"]];
    const auto = cfg.auto || {};
    box.innerHTML = '<div class="bq-auto">' + AUTOS.map(([k, t, d]) => '<label class="chk bq-auto-l"><input type="checkbox" data-auto="' + k + '"' + (auto[k] === true ? " checked" : "") + "> <span><b>" + esc(t) + '</b><br><span class="mut tiny">' + esc(d) + "</span></span></label>").join("") + "</div>" +
      '<div class="row" style="margin-top:10px"><button class="btn pri" id="bqAutoOk">Enregistrer</button><button class="btn" id="bqAutoVoir">Relire les mails</button><button class="btn" id="bqAutoGo">Lancer la tâche du matin maintenant</button></div>' +
      '<p class="mut tiny">Chaque mail part une seule fois par commande. La tâche du matin tourne toute seule chaque jour (fichier boutique_automatisations.sql) ; le bouton la lance tout de suite.</p>';
    box.querySelector("#bqAutoOk").onclick = async () => {
      const a = {}; box.querySelectorAll("[data-auto]").forEach((x) => { a[x.dataset.auto] = x.checked; });
      try { await admin("boutique.auto.set", { auto: a }); toast("Automatisations enregistrées ✓", "ok"); await chargerBoutique(true); if (apres) apres(); } catch (e) { toast(e.message, "err"); }
    };
    box.querySelector("#bqAutoVoir").onclick = async () => {
      try { const r = await boutiqueFn("admin.apercu");
        dialogue("Mails automatiques au client (exemple)", (r.mails || []).map((m) => '<h4 style="margin:14px 0 4px">' + esc(m.sujet) + '</h4><pre class="bq-apercu">' + esc(m.texte) + "</pre>").join("") +
          '<p class="mut tiny">Textes modifiables dans la fonction « boutique » (mails.ts). Dis-moi ce que tu veux changer.</p>');
      } catch (e) { toast(e.message, "err"); }
    };
    box.querySelector("#bqAutoGo").onclick = async () => {
      if (!(await confirmer("Lancer la tâche du matin", "Retards, nouvelles à J+7, demandes d'avis, récap et (le 1er du mois) bilan : seuls les envois allumés partent, et jamais deux fois le même.", "Lancer"))) return;
      try { const r = await boutiqueFn("admin.tache"), x = r.resultat || {};
        toast("Tâche faite ✓ · retards prévenus : " + (x.retard || 0) + " · nouvelles J+7 : " + (x.nouvelles || 0) + " · avis demandés : " + (x.avis || 0) + (x.recap ? " · récap envoyé" : "") + (x.compta ? " · bilan envoyé" : ""), "ok");
      } catch (e) { toast(e.message, "err"); }
    };
  }
  async function dessinerBoutique(page, force) {
    const el = $("sec-" + page), relire = (f) => rendus[page](f).catch(erreur);
    if (force || !cache.boutique) { if (!el.innerHTML) el.innerHTML = '<p class="mut">Chargement…</p>';
      try { await chargerBoutique(force); } catch (e) { if (bqAbsente(e)) return bqPasInstallee(el); throw e; } }
    try { await chargerCatalogue(force); } catch (e) { /* catalogue indisponible : références écrites ici */ }
    if (OUTILS.fournisseurs) await OUTILS.fournisseurs.charger(force).catch(() => null);   // b237 : liste des fournisseurs (fiche produit)
    if (courant !== page) return;
    BQ_PAGES.forEach((p) => { if (p !== page) $("sec-" + p).innerHTML = ""; });   // les onglets partagent les mêmes identifiants de champs
    const d = cache.boutique, C = d.commandes || [], promos = d.promos || [], cfg = d.config || {};
    const recues = C.filter((x) => x.statut === "payee"), prep = C.filter((x) => x.statut === "fournisseur" || x.statut === "marquage");
    const vendues = C.filter((x) => x.statut !== "remboursee" && x.statut !== "contestee");
    const SAV = d.sav || [], savOuverts = SAV.filter((s) => s.statut !== "resolu"), savATraiter = SAV.filter((s) => s.statut === "ouvert");
    compter("boutique", recues.length); compter("bqsav", savATraiter.length);
    const probleme = (x) => ["remboursee", "remboursee_partiel", "contestee"].includes(x.statut) || (x.contestation && x.contestation.etat === "ouverte") || retractationATraiter(x);   // b256 : même règle pour la case de la bande et le filtre
    el.innerHTML = '<p class="mut tiny" data-bq="boutique">' + (cfg.actif === true ? "Boutique OUVERTE" : "Boutique fermée : aucune vente possible") + ' (<a href="#bqreglages">Réglages</a>).' +
      " Circuit d'une commande : <b>Reçue</b> → <b>Chez le fournisseur</b> (bon de commande envoyé) → <b>Marquage</b> (logos) → <b>Expédiée</b> (n° de suivi). Remboursements et contestations arrivent tout seuls de Stripe.</p>" +
      // b247 (D39 lot 2) — bandeau de couleurs façon QuickBooks : chaque case filtre la liste ; pastilles de filtre ; actions groupées sur les lignes cochées.
      '<div class="bande" data-bq="boutique"><button type="button" data-bqf="payee" style="background:#2563EB"><span>À commander</span><b>' + recues.length + '</b></button><button type="button" data-bqf="encours" style="background:#EA580C"><span>En préparation</span><b>' + prep.length + '</b></button>' +
      '<button type="button" data-bqf="probleme" style="background:#D92D20"><span>Rétractations, litiges</span><b>' + C.filter(probleme).length + '</b></button><button type="button" data-bqf="expediee" style="background:#7A8594"><span>En route</span><b>' + C.filter((x) => x.statut === "expediee").length + '</b></button>' +
      '<button type="button" data-bqf="livree" style="background:#16A34A"><span>Livrées</span><b>' + C.filter((x) => ["livree", "remise"].includes(x.statut)).length + '</b></button><div style="background:#0B1F3B"><span>Encaissé</span><b>' + esc(eurC(vendues.reduce((t, x) => t + (x.total || 0), 0))) + "</b></div></div>" +
      '<div class="card" data-bq="boutique"><div class="card-head"><h3>Commandes</h3><span class="sub">' + C.length + ' au total · coche des lignes pour les actions groupées</span></div><select id="bqF" hidden><option value="encours">En cours (reçues + préparation)</option><option value="payee">Reçues</option><option value="fournisseur">Chez le fournisseur</option><option value="marquage">Marquage</option><option value="expediee">Expédiées</option><option value="probleme">Remboursées / contestées</option><option value="tout">Toutes</option></select><div id="bqT"></div></div>' +   // b255 : le tableau reste DANS la carte Commandes (un </div> de trop depuis b247 le faisait sortir, donc apparaître sur les 5 pages boutique)
      // b255 (D39, « SAV : développer un max ») — 4 chiffres, pastilles de filtre, une ligne d'explication.
      '<div class="tiles" data-bq="bqsav"><div class="tile ' + (savATraiter.length ? "red" : "green") + '"><b>' + savATraiter.length + '</b><span>À traiter</span><small>réponse promise sous 2 jours ouvrés</small></div><div class="tile gold"><b>' + (savOuverts.length - savATraiter.length) + '</b><span>En cours</span><small>répondu, pas encore résolu</small></div>' +
      '<div class="tile"><b>' + (SAV.length - savOuverts.length) + '</b><span>Résolues</span><small>depuis le début</small></div><div class="tile navy"><b>' + C.filter((x) => retractationATraiter(x)).length + '</b><span>Rétractations</span><small><a href="#retours">Retours et échanges ›</a></small></div></div>' +
      '<div class="card" data-bq="bqsav"><div class="card-head"><h3>Demandes</h3><select id="bqSavF" hidden><option value="ouvertes">Non résolues</option><option value="tout">Toutes</option></select>' +
      '<div class="filtres"><button type="button" data-bqsf="ouvertes">Non résolues (' + savOuverts.length + ')</button><button type="button" data-bqsf="tout">Toutes (' + SAV.length + ')</button></div></div>' +
      '<p class="mut tiny">Formulaire « Service client » du site et boîte boutique@ : répondre d\'ici envoie le mail au client.</p><div id="bqSav"></div></div>' +
      '<div class="card" data-bq="boutique"><div class="card-head"><h3>Préparation des commandes</h3><span class="sub">achat fournisseur → réception → flocage → expédition</span></div>' +
      '<p class="mut tiny">Tout se fait dans l\'Atelier : bons de commande par fournisseur, réception des pièces, fiche de flocage, bons de livraison et dates limites. Le statut des commandes y avance tout seul.</p>' +
      '<div class="row"><a class="btn pri" href="#atelier">Ouvrir l\'Atelier</a><span class="mut tiny">' + recues.length + " commande(s) à lancer</span></div></div>" +
      '<div class="card" data-bq="bqreglages"><div class="card-head"><h3>Réglages de la boutique</h3><span class="sub">ouverture, frais de port, vendeur affiché, dons · lus par le site au chargement</span></div><div id="bqCfg"></div></div>' +
      '<div class="ensuite" data-bq="bqreglages"><div><b>Les automatisations de la boutique ont déménagé.</b><span>Mails au client à chaque étape, récap du matin, bilan du mois : tout est dans Automatismes.</span></div><a class="btn pri" href="#auto">Ouvrir ›</a></div>' +
      '<div class="card" data-bq="bqstock"><div class="card-head"><h3>Stock sifflets &amp; cordons</h3><span class="sub">compteur tenu à la main (le textile est fabriqué à la commande)</span></div><div id="bqS"></div></div>' +
      '<div class="card" data-bq="bqpromos"><div class="card-head"><h3>Codes promo de la boutique</h3><span class="sub">un code, une remise : le reste est en option</span></div><div id="bqP"></div>' +
      '<div class="row bq-promo-form"><input id="bqPCode" placeholder="CODE (3-24 lettres/chiffres/-)" maxlength="24" style="text-transform:uppercase"><select id="bqPType" aria-label="Type de code promo"><option value="pourcent">% du panier</option><option value="montant">€ fixes</option></select><input id="bqPVal" type="number" min="1" placeholder="valeur" style="width:90px"><button class="btn pri" id="bqPAdd">Créer le code</button><details class="promo-opt"><summary>Options : dates, plafond, achat minimum, note</summary><div class="row"><label class="mut tiny">du <input id="bqPDeb" type="date"></label><label class="mut tiny">au <input id="bqPFin" type="date"></label><input id="bqPMax" type="number" min="1" placeholder="plafond d\'usage" style="width:130px"><input id="bqPMin" type="number" min="1" step="0.01" placeholder="achat mini (€)" style="width:130px"><input id="bqPNote" placeholder="note (pour toi)" maxlength="200"></div></details></div>' +
      '<details class="promo-aide"><summary>Comment marchent les codes</summary><p class="mut tiny">« % du panier » : remise sur les articles (jamais sur le port). « € fixes » : montant en euros, plafonné au panier. « achat mini » : montant d\'articles à partir duquel le code marche (vide = aucun). Période incluse, vide = sans limite. Enregistrer un code existant le modifie (ses usages ne sont pas remis à zéro).</p>' +
      '<p class="mut tiny">L\'essai applique les mêmes règles que le paiement (dates, plafond d\'usages, achat minimum) sans rien consommer. Tant que la boutique est fermée, le site refuse tout code.</p>' +
      '<p class="mut tiny">Code annoncé publiquement (réseaux, site) : la loi veut que la réduction se calcule sur le prix le plus bas des 30 derniers jours, et que ses conditions (durée, minimum) soient écrites avec l\'annonce. Pas de « soldes » en dehors des dates nationales.</p></details>' +
      '<div class="row bq-promo-essai"><b>Essayer un code</b><input id="bqTCode" placeholder="CODE" maxlength="24" style="text-transform:uppercase" aria-label="Code à essayer"><input id="bqTPanier" type="number" min="0" step="0.01" value="60" style="width:110px" aria-label="Montant des articles en euros"><span class="mut tiny">€ d\'articles</span><button class="btn sm" id="bqTOk">Essayer</button><span id="bqTRes" class="tiny" role="status"></span></div>' +
      '<details class="promo-aide"><summary>Codes uniques : un client, un code, valable une fois</summary>' +
      '<div class="row bq-promo-form"><input id="bqLPre" placeholder="PRÉFIXE (ex. FONDATEUR)" maxlength="14" style="text-transform:uppercase"><input id="bqLNb" type="number" min="1" max="200" placeholder="combien" style="width:90px"><select id="bqLType" aria-label="Type de remise"><option value="montant">€ fixes</option><option value="pourcent">% du panier</option></select><input id="bqLVal" type="number" min="1" placeholder="valeur" style="width:90px"><input id="bqLMin" type="number" min="1" step="0.01" placeholder="achat mini (€)" style="width:130px"><label class="mut tiny">jusqu\'au <input id="bqLFin" type="date"></label><input id="bqLNote" placeholder="note (pour toi)" maxlength="200"><button class="btn pri" id="bqLGo">Générer</button></div>' +
      '<p class="mut tiny">Ex. 30 codes « FONDATEUR-7K2Q9P » à donner un par un (mail, carte dans le colis) : un code partagé sur internet ne sert qu\'une fois. Le fichier des codes se télécharge tout de suite et reste disponible dans la liste.</p></details></div>' +
      '<div class="card" data-bq="dons"><div class="card-head"><h3>Dons solidaires</h3><span class="sub">1 € par sifflet rose ou bleu vendu, toute l\'année · montant et preuve publiés chaque trimestre</span></div><div id="bqD"></div></div>';
    el.querySelectorAll("[data-bq]").forEach((x) => { x.hidden = x.dataset.bq !== page; });
    // --- commandes
    el.querySelector("#bqF").value = bqFiltre; el.querySelector("#bqF").onchange = (e) => { bqFiltre = e.target.value; relire(false); };
    const FILTRES = [["encours", "En cours"], ["payee", "À commander"], ["fournisseur", "Chez le fournisseur"], ["marquage", "À floquer"], ["expediee", "En route"], ["livree", "Livrées"], ["probleme", "Rétractations, litiges"], ["tout", "Toutes"]];
    el.querySelector("#bqF").insertAdjacentHTML("afterend", '<div class="filtres">' + FILTRES.map(([k, l]) => '<button type="button" class="' + (k === bqFiltre ? "on" : "") + '" data-bqf="' + k + '">' + l + "</button>").join("") + "</div>" +
      '<div class="actions-groupe" id="bqGroupe" hidden><b id="bqNbSel">0</b> cochée(s) :<button type="button" class="btn sm" data-lot="bons">Imprimer les bons de livraison</button><button type="button" class="btn sm" data-lot="csv">Exporter (CSV)</button><button type="button" class="btn sm" data-lot="rien">Tout décocher</button></div>');
    el.querySelectorAll("[data-bqf]").forEach((b) => (b.onclick = () => { bqFiltre = b.dataset.bqf; relire(false); }));
    const vues = C.filter((x) => bqFiltre === "tout" ? true : bqFiltre === "encours" ? BQ_ENCOURS.includes(x.statut) : bqFiltre === "probleme" ? probleme(x) : bqFiltre === "livree" ? ["livree", "remise"].includes(x.statut) : x.statut === bqFiltre);
    const avancer = async (x) => {
      const s = BQ_SUIVANT[x.statut]; if (!s) return;
      let exp = null;
      if (s[0] === "expediee") { exp = await bqExpedier(x); if (!exp) return; }
      else if (!(await confirmer("Changer le statut", "Passer la commande de " + esc(x.nom || x.email || x.session) + " au statut « " + BQ_STATUTS[s[0]][0] + " » ?", "Oui"))) return;
      try {
        const r = await admin("boutique.statut", Object.assign({ session: x.session, statut: s[0] }, exp || {}));
        toast(s[0] !== "expediee" ? "Statut mis à jour ✓" : !exp.suivi ? "Expédiée ✓ (sans n° de suivi : aucun mail au client)" : r.mail_expedition === "envoye" ? "Expédiée ✓ · mail « en route » envoyé au client"
          : r.mail_expedition === "deja" ? "Expédiée ✓ · mail déjà envoyé" : "Expédiée ✓ · mail au client NON parti : préviens-le à la main", r.mail_expedition === "echec" ? "err" : "ok");
        relire(true);
      } catch (e) { toast(e.message, "err"); }
    };
    const bqExpedier = bqExpedierDlg;   // dialogue commun avec l'Atelier
    tableau(el.querySelector("#bqT"), [
      { t: "", cl: "sel", r: (x) => '<input type="checkbox" class="bq-sel" data-s="' + esc(x.session) + '" aria-label="Choisir ' + esc(refCmd(x.session)) + '">' },
      { t: "Réf.", k: "session", r: (x) => "<b>" + esc(refCmd(x.session)) + "</b>" },
      { t: "Date", k: "cree_le", r: (x) => esc(fmt(x.cree_le)) },
      { t: "Client", k: "nom", r: (x) => "<strong>" + esc(x.nom || "—") + '</strong><br><span class="mut tiny">' + esc(x.email || "") + "</span>" },
      { t: "Articles", k: (x) => (x.lignes || []).length, r: (x) => (x.lignes || []).map((l) => esc(bqLigneTxt(l))).join("<br>") },
      { t: "Livraison", k: "livraison", r: (x) => esc(x.livraison === "relais" ? "Point relais" : "Domicile") + (x.point_relais ? '<br><span class="mut tiny">' + esc(x.point_relais) + "</span>" : "") + (x.suivi ? '<br><span class="tiny">suivi ' + esc(x.suivi) + "</span>" : "") },
      { t: "Total", k: "total", cl: "num right", r: (x) => esc(eurC(x.total)) + (x.promo ? '<br><span class="mut tiny">' + esc(x.promo) + " −" + esc(eurC(x.remise)) + "</span>" : "") },
      { t: "Statut", k: "statut", r: (x) => bqBadge(x.statut) + (retractionDe(x) ? "<br>" + badge((retractionDe(x).hors_delai ? "rétractation HORS DÉLAI " : "rétractation ") + new Date(retractionDe(x).le).toLocaleDateString("fr-FR"), retractationATraiter(x) || retractionDe(x).hors_delai ? "red" : "gray") : "") +
        (x.contestation ? "<br>" + badge("contestation " + ({ ouverte: "ouverte", won: "gagnée", lost: "perdue" }[x.contestation.etat] || "close"), x.contestation.etat === "ouverte" || x.contestation.etat === "lost" ? "red" : "gray") : "") +
        (Number(x.rembourse) > 0 && x.statut !== "remboursee" ? "<br>" + badge("remboursé " + eurC(x.rembourse), "orange") : "") + (x.note ? '<br><span class="mut tiny" title="' + esc(x.note) + '">✎ note</span>' : "") },
      { t: "", cl: "actions", r: (x) => (BQ_SUIVANT[x.statut] ? '<button class="btn sm" data-act="suite">' + esc(BQ_SUIVANT[x.statut][1]) + "</button>" : x.statut === "payee" || x.statut === "fournisseur" ? '<a class="btn sm" href="#atelier">Atelier</a>' : "") + ' <button class="btn sm" data-act="fiche">Ouvrir</button>' },
    ], vues, { recherche: rechercheCourante, vide: "Aucune commande", action: (act, x) => (act === "suite" ? avancer(x) : bqDetail(x)), clic: (x) => bqDetail(x) });
    // b247 — actions groupées : bons de livraison des lignes cochées en une impression, export CSV des lignes cochées
    const coches = () => [...el.querySelectorAll(".bq-sel:checked")].map((cb) => C.find((c) => c.session === cb.dataset.s)).filter(Boolean);
    const majGroupe = () => { const n = el.querySelectorAll(".bq-sel:checked").length; el.querySelector("#bqGroupe").hidden = !n; el.querySelector("#bqNbSel").textContent = n; };
    el.querySelector("#bqT").addEventListener("change", (e) => { if (e.target.classList.contains("bq-sel")) majGroupe(); });
    new MutationObserver(majGroupe).observe(el.querySelector("#bqT"), { childList: true });   // b256 : tri ou recherche redessinent le tableau, les cases repartent à zéro
    el.querySelectorAll("[data-lot]").forEach((b) => (b.onclick = () => { const L = coches(); if (b.dataset.lot === "rien") { el.querySelectorAll(".bq-sel:checked").forEach((cb) => (cb.checked = false)); return majGroupe(); } if (!L.length) return;
      if (b.dataset.lot === "bons") imprimer("Bons de livraison", L.map(bonLivraison).join('<div style="page-break-after:always"></div>'));
      else csv([["reference", "date", "client", "email", "articles", "livraison", "total_eur", "statut", "suivi"]].concat(L.map((x) => [refCmd(x.session), x.cree_le, x.nom || "", x.email || "", (x.lignes || []).map(bqLigneTxt).join(" | "), x.livraison, (Number(x.total) || 0) / 100, x.statut, x.suivi || ""])), "commandes"); }));
    if (page === "boutique" && bqAOuvrir) { const x = C.find((c) => c.session === bqAOuvrir); bqAOuvrir = null; if (x) bqDetail(x); }   // demandée par la recherche ou une fiche d'arbitre
    // b215 — ce que le client a vu de sa commande, étape par étape (fiche « une commande de A à Z ») : statut, étiquette, mails partis, état chez le transporteur.
    function suiviClientHtml(x) {
      const M = x.mails || {}, mail = (k) => { const v = Object.keys(M).find((y) => y.replace(/:.*$/, "") === k); return v ? M[v] : null; }, e = x.etiquette || {}, j = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "");
      const T = { en_transit: "en route", en_relais: "arrivée au point relais", livre: "livrée", incident: "incident chez le transporteur" };
      const E = [["Paiement reçu", x.cree_le, x.mail_envoye || mail("confirmation") ? "confirmation" : null],
        ["Commande lancée chez le fournisseur", mail("fabrication") || (x.statut !== "payee" ? x.cree_le : null), mail("fabrication") ? "« Ta commande est lancée »" : null],
        ["Étiquette d'envoi", e.cree_le || (e.id ? x.expediee_le : null), null, e.id ? (e.service || "transporteur") + (e.document ? "" : ", PDF en attente") : e.incertain ? "incertaine : vérifie dans Boxtal" : null],
        ["Expédiée", x.expediee_le, x.mail_expedition === true || mail("expedition") ? "« En route » avec le suivi" : null, x.suivi ? "suivi " + x.suivi : null],
        ["Au point relais", x.suivi_etat === "en_relais" || mail("relais") ? mail("relais") || x.expediee_le : null, mail("relais") ? "« Elle t'attend »" : null],
        ["Livrée", x.livree_le, mail("livraison") ? "confirmation de livraison" : null],
        ["Avis demandé", mail("avis"), mail("avis") ? "demande d'avis" : null]];
      const extra = ["retard", "remboursement", "annulation"].filter(mail).map((k) => ({ retard: "retard (avec proposition de remboursement)", remboursement: "remboursement", annulation: "annulation" }[k] + " le " + j(mail(k))));
      return '<div class="sc"><b>Suivi vu par le client</b>' + (x.suivi_etat ? " · " + badge(T[x.suivi_etat] || x.suivi_etat, x.suivi_etat === "incident" ? "red" : x.suivi_etat === "livre" ? "green" : "blue") : "") + '<ol class="sc-l">' +
        E.map(([t, d, m, info]) => '<li class="' + (d ? "fait" : "") + '"><span>' + (d ? "✓" : "·") + "</span><div>" + esc(t) + (d ? ' <span class="mut">' + esc(j(d)) + "</span>" : "") + (info ? '<br><span class="mut">' + esc(info) + "</span>" : "") + (m ? '<br><span class="mut">✉ mail : ' + esc(m) + "</span>" : d && t !== "Étiquette d'envoi" ? '<br><span class="mut">aucun mail noté</span>' : "") + "</div></li>").join("") + "</ol>" +
        (extra.length ? '<p class="mut">Autres mails : ' + esc(extra.join(" · ")) + "</p>" : "") + "</div>";
    }
    function bqDetail(x) {
      const ad = x.adresse || {};
      const ETAPES_C = [["payee", "Payée"], ["fournisseur", "Chez le fournisseur"], ["marquage", "Floquée"], ["expediee", "Expédiée"], ["livree", "Livrée"]], ki = ["remise", "livree"].includes(x.statut) ? 4 : Math.max(0, ETAPES_C.findIndex((e) => e[0] === x.statut));
      const horsCircuit = ["remboursee", "remboursee_partiel", "contestee"].includes(x.statut);
      const suivant = BQ_SUIVANT[x.statut] ? { t: BQ_SUIVANT[x.statut][1].replace(/^→ /, "").replace(/…$/, ""), act: "suite" } : x.statut === "payee" ? { t: "Commander les pièces (Atelier)", href: "#atelier" } : x.statut === "fournisseur" ? { t: "Réceptionner et floquer (Atelier)", href: "#atelier" } : null;
      const enTete = (horsCircuit ? '<p class="bq-hc">' + bqBadge(x.statut) + " · commande sortie du circuit</p>" : '<ol class="fleches">' + ETAPES_C.map((e, i) => '<li class="' + (i < ki ? "fait" : i === ki ? "ici" : "") + '">' + e[1] + "</li>").join("") + "</ol>") +
        (retractationATraiter(x) ? '<div class="ensuite urg"><b>Et maintenant : rembourser la rétractation.</b><span>Sous 14 jours. Le bouton « Rembourser… » propose le bon montant.</span></div>'
          : suivant ? '<div class="ensuite"><div><b>Et maintenant : ' + esc(suivant.t.toLowerCase()) + '.</b><span>Délai promis : expédition le ' + esc(x.expedition ? fmtD(x.expedition) : "—") + "</span></div>" + (suivant.href ? '<a class="btn pri" href="' + suivant.href + '" id="bqSuivHref">' + esc(suivant.t) + "</a>" : '<button class="btn pri" id="bqSuiv">' + esc(suivant.t) + "</button>") + "</div>"
          : x.statut === "livree" || x.statut === "remise" ? '<div class="ensuite ok"><b>Terminée : le client l\'a reçue.</b><span>Plus rien à faire.</span></div>' : "");
      dialogue("Commande " + refCmd(x.session) + " · " + (x.nom || "—"), enTete + '<div class="tiny">' +
        "<p><b>" + esc(fmt(x.cree_le)) + "</b> · " + bqBadge(x.statut) + (x.expediee_le ? " · expédiée " + esc(fmt(x.expediee_le)) : "") + "</p>" +
        "<p>" + (x.lignes || []).map((l) => esc(bqLigneTxt(l)) + " — " + esc(eurC(l.prix * l.qte))).join("<br>") + "</p>" +
        "<p>" + (x.promo ? "Code promo " + esc(x.promo) + " : −" + esc(eurC(x.remise)) + "<br>" : "") + "Port : " + esc(eurC(x.port)) + " · <b>Total payé : " + esc(eurC(x.total)) + "</b></p>" +
        "<p>" + esc(x.email || "—") + " · " + esc(x.telephone || "—") + "<br>" + esc([ad.line1, ad.line2, [ad.postal_code, ad.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") || "—") +
        (x.point_relais ? "<br>Point relais souhaité : " + esc(x.point_relais) : "") + (x.relais_id ? " [" + esc(x.relais_id) + "]" : "") + "</p>" +
        "<p>Expédition promise : " + esc(x.expedition ? fmtD(x.expedition) : "—") + (x.suivi ? " · suivi " + esc(x.suivi) : "") + "<br>Référence : <b>" + esc(refCmd(x.session)) + "</b> · session Stripe : <code>" + esc(x.session) + "</code></p>" +
        margeHtml(x) +
        (Array.isArray(x.retractations) && x.retractations.length ? '<div class="cat-err"><b>Rétractation(s) faite(s) en ligne :</b><ul>' + x.retractations.map((r) => "<li>" + esc(new Date(r.le).toLocaleString("fr-FR")) + " · " +
          esc(r.articles === "tout" ? "toute la commande" : (r.articles || []).map((i) => bqLigneTxt((x.lignes || [])[i] || { qte: "?", nom: "?" })).join(", ")) + (r.message ? " · « " + esc(r.message) + " »" : "") + "</li>").join("") +
          "</ul>Le client a reçu un accusé de réception. Rembourse (bouton ci-dessous : prix + port de départ si toute la commande) sous 14 jours, au plus tard à réception des articles ou de la preuve d'envoi.</div>" : "") +
        suiviClientHtml(x) +
        '<label>Note interne<br><textarea id="bqNote" rows="2" maxlength="400" style="width:100%">' + esc(x.note || "") + "</textarea></label>" +
        '<div class="dlg-actions">' + (OUTILS.docs ? '<button class="btn" id="bqDoc">Fiche complète</button>' : "") + (x.email ? '<button class="btn" id="bqClient">Fiche client</button>' : "") + (["remboursee", "contestee"].includes(x.statut) ? "" : '<button class="btn danger" id="bqRemb">Rembourser…</button>') + '<button class="btn" id="bqNoteSave">Garder la note</button></div></div>', (bo) => {
          const dc = bo.querySelector("#bqDoc"); if (dc) dc.onclick = () => { fermerDlg(); OUTILS.docs.ouvrirCommande(x.session).catch(erreur); };
          const cl = bo.querySelector("#bqClient"); if (cl) cl.onclick = () => { fermerDlg(); OUTILS.compte.ouvrir({ email: x.email }).catch(erreur); };
          bo.querySelector("#bqNoteSave").onclick = async () => {
            try { await admin("boutique.statut", { session: x.session, note: bo.querySelector("#bqNote").value.trim() }); fermerDlg(); toast("Note gardée ✓", "ok"); relire(true); } catch (e) { toast(e.message, "err"); }
          };
          const rb = bo.querySelector("#bqRemb"); if (rb) rb.onclick = () => bqRembourser(x);
          const sv = bo.querySelector("#bqSuiv"); if (sv) sv.onclick = () => { fermerDlg(); avancer(x); };
          const sh = bo.querySelector("#bqSuivHref"); if (sh) sh.onclick = () => fermerDlg();
        });
    }
    // Remboursement en un clic (rétractation, défaut, retard) : montant proposé = articles rétractés (+ port si toute la commande), sinon tout.
    function bqRembourser(x) {
      // Une clé par fenêtre : un double clic ou une requête renvoyée ne rembourse jamais deux fois (Stripe la reconnaît).
      const cleRb = Array.from(crypto.getRandomValues(new Uint8Array(12)), (o) => o.toString(16).padStart(2, "0")).join("");
      const R = new Set(); (x.retractations || []).forEach((r) => { if (r.articles === "tout") (x.lignes || []).forEach((_, i) => R.add(i)); else (r.articles || []).forEach((i) => R.add(Number(i))); });
      const tout = !R.size || R.size === (x.lignes || []).length;
      const deja = Number(x.rembourse) || 0, reste = x.total - deja;   // déjà remboursé en partie : jamais plus que ce qui reste
      // 05/12 : rétractation partielle = prix PAYÉ des pièces (remise du code promo répartie), moins ce qui est déjà remboursé.
      const propose = R.size ? Math.max(0, Math.min(reste, valeurRetractee(x) - rembourseDepuisRetractation(x))) : reste;
      // Commande pas encore partie : les pièces remboursées peuvent sortir de la préparation (ni achetées, ni floquées, ni envoyées).
      const L = lignesAt(x), prepa = BQ_ENCOURS.includes(x.statut);
      const cases = prepa && (x.lignes || []).length > 1 ? '<p class="tiny" style="margin:10px 0 4px"><b>Pièces qui ne partiront pas</b> (retirées de la préparation) :</p>' +
        (x.lignes || []).map((l, i) => '<label class="chk" style="display:flex;margin:4px 0"><input type="checkbox" data-ret="' + i + '"' + (L[i].x ? " checked disabled" : R.has(i) && !tout ? " checked" : "") + "> " + esc(bqLigneTxt(l)) + (L[i].x ? " (déjà retirée)" : "") + "</label>").join("") : "";
      dialogue("Rembourser " + refCmd(x.session), "<p>" + esc(x.nom || "") + " · payé " + esc(eurC(x.total)) + (deja ? " · <b>déjà remboursé " + esc(eurC(deja)) + "</b>" : "") + (R.size ? " · rétractation : " + (tout ? "toute la commande (prix + port de départ)" : R.size + " article(s), sans le port" + (x.remise ? ", remise du code promo déduite" : "")) : "") + "</p>" +
        '<label>Montant à rembourser (€)<br><input id="rbM" inputmode="decimal" value="' + esc((propose / 100).toFixed(2).replace(".", ",")) + '" style="width:140px"></label>' +
        '<label style="display:block;margin-top:10px">Motif (pour toi)<br><input id="rbMotif" maxlength="200" value="' + esc(R.size ? "Rétractation" : "") + '" style="width:100%"></label>' + cases +
        '<p class="mut tiny">Le remboursement part tout de suite chez Stripe sur la carte du client. Le statut se met à jour et le client est prévenu (si le mail « remboursement » est allumé).</p>' +
        '<p id="rbErr" class="err tiny"></p><div class="dlg-actions"><button class="btn" id="rbNon">Annuler</button><button class="btn danger" id="rbOui">Rembourser</button></div>', (bo) => {
          bo.querySelector("#rbNon").onclick = fermerDlg;
          bo.querySelector("#rbOui").onclick = async () => {
            const m = Math.round(Number(bo.querySelector("#rbM").value.trim().replace(",", ".")) * 100);
            if (!(m >= 1 && m <= reste)) { bo.querySelector("#rbErr").textContent = "Montant entre 0,01 € et " + eurC(reste); return; }
            let motifV = bo.querySelector("#rbMotif").value.trim();   // b219 — validation renforcée au-delà du seuil
            if (OUTILS.seuils && OUTILS.seuils.rembourse(m)) { const v = await OUTILS.valider({ titre: "Rembourser " + refCmd(x.session), lignes: ["Montant : <b>" + esc(eurC(m)) + "</b> sur " + esc(eurC(x.total)) + " payés", "Client : " + esc(x.nom || x.email || "—"), "Remboursement immédiat chez Stripe, sans retour possible"], motif: motifV }); if (!v) return; motifV = v; }
            bo.querySelector("#rbOui").disabled = true;
            const aRetirer = [...bo.querySelectorAll("[data-ret]:checked:not(:disabled)")].map((cb) => Number(cb.dataset.ret));
            try {
              await boutiqueFn("admin.rembourser", { session: x.session, montant: m, motif: motifV, cle: cleRb });
              let nonRetirees = 0;
              for (const i of aRetirer) { try { await admin("boutique.ligne", { session: x.session, i, op: "retirer", v: true }); } catch (e) { nonRetirees++; } }
              fermerDlg(); toast("Remboursement de " + eurC(m) + " lancé ✓" + (aRetirer.length ? (nonRetirees ? " · " + nonRetirees + " pièce(s) à retirer à la main dans l'Atelier" : " · " + aRetirer.length + " pièce(s) retirée(s) de la préparation") : ""), nonRetirees ? "err" : "ok");
              setTimeout(() => relire(true), 1500);
            }
            catch (e) { bo.querySelector("#rbOui").disabled = false; bo.querySelector("#rbErr").textContent = e.message; }
          };
        });
    }
    // --- service client : demandes du formulaire du site, avec les gestes du SAV (étiquette retour, échange, remboursement)
    const commandeDe = new Map(C.map((x) => [x.session, x]));
    el.querySelector("#bqSavF").value = bqSavFiltre; el.querySelector("#bqSavF").onchange = (e) => { bqSavFiltre = e.target.value; relire(false); };
    el.querySelectorAll("[data-bqsf]").forEach((b) => { b.classList.toggle("on", b.dataset.bqsf === bqSavFiltre); b.onclick = () => { bqSavFiltre = b.dataset.bqsf; relire(false); }; });
    tableau(el.querySelector("#bqSav"), [
      { t: "Reçue", k: "cree_le", r: (s) => esc(fmt(s.cree_le)) + "<br>" + savAge(s) },
      { t: "Demande", k: "motif", r: (s) => "<strong>SAV-" + esc(s.id) + "</strong> · " + esc(SAV_MOTIFS[s.motif] || s.motif) + '<br><span class="mut tiny">' + esc(String(s.message || "").slice(0, 140)) + (String(s.message || "").length > 140 ? "…" : "") + "</span>" },
      { t: "Client", k: "email", r: (s) => "<strong>" + esc(s.nom || "—") + '</strong><br><span class="mut tiny">' + esc(s.email || "") + "</span>" },
      { t: "Commande", k: "session", r: (s) => (s.session ? esc(refCmd(s.session)) + "<br>" + bqBadge((commandeDe.get(s.session) || {}).statut) : '<span class="mut">—</span>') },
      { t: "État", k: "statut", r: (s) => savBadge(s.statut) + (s.note ? '<br><span class="mut tiny" title="' + esc(s.note) + '">✎ note</span>' : "") },
      { t: "", cl: "actions", r: () => '<button class="btn sm" data-act="ouvrir">Ouvrir</button>' },
    ], SAV.filter((s) => bqSavFiltre === "tout" || s.statut !== "resolu"), { vide: bqSavFiltre === "tout" ? "Aucune demande pour l'instant" : "Rien à traiter", action: (act, s) => savDetail(s) });
    function savDetail(s) {
      const c = s.session ? commandeDe.get(s.session) : null, et = s.etiquette || {}, lignes = c ? c.lignes || [] : [];
      const taillesDe = (l) => { const f = FICHES[l.id] || {}; return ((l.coupe === "F" ? (f.femme || {}).tailles : f.tailles) || []).filter((t) => t !== l.taille); };
      const sujet = "SAV-" + s.id + (c ? " · commande " + refCmd(c.session) : "") + " · Third Team";
      dialogue("SAV-" + s.id + " · " + (SAV_MOTIFS[s.motif] || s.motif), '<div class="tiny">' +
        "<p><b>" + esc(fmt(s.cree_le)) + "</b> · " + savBadge(s.statut) + " " + savAge(s) + "<br>" + esc(s.nom || "—") + " · " + esc(s.email || "") + "</p>" +
        '<pre class="bq-apercu">' + esc(s.message || "") + "</pre>" +
        (s.reponses || []).map((x) => '<p class="mut">Ta réponse du ' + esc(fmt(x.le)) + " :</p><pre class=\"bq-apercu\">" + esc(x.texte || "") + "</pre>").join("") +   // b236
        '<label style="display:block;margin:8px 0">Réponse au client <span class="mut">(part par mail ; s\'il répond, sa réponse arrive à boutique@)</span><br>' +
        ((regle("admin.modeles").liste || []).length ? '<select id="svMod" style="margin:4px 0 6px" aria-label="Réponse toute prête"><option value="">Réponse toute prête…</option>' + (regle("admin.modeles").liste || []).map((m, i) => '<option value="' + i + '">' + esc(m.nom) + "</option>").join("") + "</select>" : "") + '<textarea id="svRep" rows="4" maxlength="4000" style="width:100%" placeholder="Bonjour ' + esc(String(s.nom || "").split(" ")[0]) + ', …"></textarea></label>' +
        (c ? "<p>Commande <b>" + esc(refCmd(c.session)) + "</b> · " + bqBadge(c.statut) + " · payé " + esc(eurC(c.total)) + (c.suivi ? " · suivi " + esc(c.suivi) : "") + (c.livree_le ? " · livrée le " + esc(fmtD(c.livree_le)) : "") + "<br>" + lignes.map((l) => esc(bqLigneTxt(l))).join("<br>") + "</p>" : "") +
        (et.id ? '<p class="mut">Étiquette retour créée le ' + esc(fmtD(et.cree_le)) + (et.envoyee_le ? " · envoyée au client le " + esc(fmtD(et.envoyee_le)) : " · PDF en attente chez Boxtal (il part tout seul au client)") + (et.recu_le ? " · <b>colis revenu le " + esc(fmtD(et.recu_le)) + "</b>" : "") + "</p>" : "") +
        (s.echange ? "<p>Échange lancé : commande <b>" + esc(refCmd(s.echange)) + "</b> (à 0 €, dans l'Atelier).</p>" : "") +
        '<label>État<br><select id="svSt">' + Object.entries(SAV_STATUTS).map(([k, v]) => '<option value="' + k + '"' + (k === s.statut ? " selected" : "") + ">" + esc(v[0]) + "</option>").join("") + "</select></label>" +
        '<label style="display:block;margin-top:8px">Note interne<br><textarea id="svNote" rows="2" maxlength="1000" style="width:100%">' + esc(s.note || "") + "</textarea></label>" +
        (c && !s.echange && lignes.length ? '<fieldset style="margin-top:10px"><legend>Échange de taille</legend><select id="svL">' + lignes.map((l, i) => '<option value="' + i + '">' + esc(bqLigneTxt(l)) + "</option>").join("") +
          '</select> → <span id="svTw"></span> <input id="svQ" type="number" min="1" value="1" style="width:60px" title="quantité"> <button class="btn" id="svEch">Lancer l\'échange</button>' +
          '<p class="mut tiny">Crée une commande à 0 € pour la nouvelle taille (elle passe par l\'Atelier comme les autres) et prévient le client par mail. À lancer quand l\'article est revenu, ou tout de suite si tu le décides.</p></fieldset>' : "") +
        '<p id="svErr" class="err tiny"></p><div class="dlg-actions">' +
        (mailSur(s.email) ? '<a class="btn" href="mailto:' + encodeURIComponent(s.email) + "?subject=" + encodeURIComponent(sujet) + '">Répondre par mail</a>' : "") +
        (c && !et.id ? '<button class="btn" id="svEtq">Étiquette retour gratuite</button>' : "") +
        (c && !["remboursee", "contestee"].includes(c.statut) ? '<button class="btn danger" id="svRemb">Rembourser…</button>' : "") +
        '<button class="btn" id="svEnv">Envoyer la réponse</button><button class="btn pri" id="svOk">Enregistrer</button></div></div>', (bo) => {
          const err = (e) => { bo.querySelector("#svErr").textContent = SAV_ERREURS[e.message] || e.message; };
          const md = bo.querySelector("#svMod"); if (md) md.onchange = () => { const m = (regle("admin.modeles").liste || [])[Number(md.value)]; if (md.value !== "" && m) { const z = bo.querySelector("#svRep"); z.value = m.texte.replace(/\{prenom\}/g, String(s.nom || "").split(" ")[0]); z.focus(); } };   // b247
          bo.querySelector("#svOk").onclick = async () => {
            try { await admin("boutique.sav.maj", { id: s.id, statut: bo.querySelector("#svSt").value, note: bo.querySelector("#svNote").value.trim() }); fermerDlg(); toast("Demande SAV-" + s.id + " mise à jour ✓", "ok"); relire(true); } catch (e) { err(e); }
          };
          const rb = bo.querySelector("#svRemb"); if (rb) rb.onclick = () => bqRembourser(c);
          bo.querySelector("#svEnv").onclick = async () => {   // b236 : réponse envoyée depuis l'admin, gardée dans la demande
            const texte = bo.querySelector("#svRep").value.trim(), st = bo.querySelector("#svSt").value; if (texte.length < 2) return err(new Error("Écris d'abord ta réponse"));
            if (!(await confirmer("Envoyer la réponse", "À <b>" + esc(s.email) + "</b> (SAV-" + s.id + ") :<pre class=\"bq-apercu\">" + esc(texte) + "</pre>", "Envoyer"))) return;
            try { await boutiqueFn("admin.sav_repondre", { id: s.id, texte, statut: st === "ouvert" ? "en_cours" : st }); fermerDlg(); toast("Réponse envoyée à " + s.email, "ok"); relire(true); }
            catch (e) { err(/Action inconnue|ACTION/.test(e.message) ? new Error("La fonction « boutique » doit être mise à jour pour envoyer depuis l'admin : utilise « Répondre par mail » en attendant.") : e); }
          };
          // Étiquette retour : deux clics (elle est facturée par Boxtal) ; le PDF part au client par mail dès que Boxtal le fournit.
          const eb = bo.querySelector("#svEtq");
          if (eb) eb.onclick = async () => {
            if (!eb.dataset.ok) { eb.dataset.ok = "1"; eb.textContent = "Confirmer : acheter l'étiquette (payée par toi)"; eb.classList.add("danger"); return; }
            eb.disabled = true;
            try { await boutiqueFn("admin.etiquette_retour", { sav: s.id }); fermerDlg(); toast("Étiquette retour commandée ✓ · le client la reçoit par mail dans quelques minutes", "ok"); relire(true); }
            catch (e) { eb.disabled = false; err(e); }
          };
          const ls = bo.querySelector("#svL");
          if (ls) {
            const dessiner = () => { const l = lignes[Number(ls.value)] || {}, T = taillesDe(l);
              bo.querySelector("#svTw").innerHTML = T.length ? '<select id="svT">' + T.map((t) => '<option value="' + esc(t) + '">' + esc(t) + "</option>").join("") + "</select>" : '<input id="svT" maxlength="12" placeholder="taille" style="width:80px">';
              bo.querySelector("#svQ").max = String(l.qte || 1); };
            ls.onchange = dessiner; dessiner();
            const xb = bo.querySelector("#svEch");
            xb.onclick = async () => {
              const i = Number(ls.value), taille = bo.querySelector("#svT").value.trim(), qte = Number(bo.querySelector("#svQ").value) || 1;
              if (!taille) return err(new Error("Choisis la nouvelle taille."));
              if (!xb.dataset.ok) { xb.dataset.ok = "1"; xb.textContent = "Confirmer : " + bqLigneTxt(Object.assign({}, lignes[i], { taille, qte })) + " (mail au client)"; return; }
              xb.disabled = true;
              try { const r = await boutiqueFn("admin.echange", { session: c.session, i, taille, qte, sav: s.id }); fermerDlg();
                toast("Échange lancé ✓ · commande " + r.reference + (r.mail === "envoye" ? " · client prévenu" : " · mail NON parti : préviens-le"), r.mail === "envoye" ? "ok" : "err"); relire(true); }
              catch (e) { xb.disabled = false; err(e); }
            };
          }
        });
    }
    // --- réglages de base (pub.boutique : actif, livraison, vendeur, dons) → action boutique.config.set
    {
      const G0 = { seuil: 5900, relais: [449, 0], domicile: [749, 399] };   // grille de départ (doc LIVRAISON du 29/11)
      const g = cfg.livraison && Number.isInteger(cfg.livraison.seuil) ? cfg.livraison : null, gg = g || G0, dons = cfg.dons || {};
      const e2 = (c) => ((Number(c) || 0) / 100).toFixed(2).replace(".", ",");
      const champE = (id, v, lib) => '<label class="mut tiny bq-cfg-c">' + lib + '<br><input id="' + id + '" inputmode="decimal" value="' + e2(v) + '" style="width:80px"> €</label>';
      el.querySelector("#bqCfg").innerHTML =
        '<label class="chk"><input type="checkbox" id="bqCfgActif"' + (cfg.actif === true ? " checked" : "") + "> <span><b>Boutique ouverte</b> : les clients peuvent payer (sinon le site affiche les articles sans bouton d'achat)</span></label>" +
        '<h4 style="margin:12px 0 4px">Frais de port' + (g ? "" : ' <span class="badge orange">pas encore réglés : sans grille, aucune commande possible</span>') + "</h4>" +
        '<div class="row" style="flex-wrap:wrap;gap:12px">' + champE("bqCfgSeuil", gg.seuil, "Port réduit dès") +
        champE("bqCfgR0", gg.relais[0], "Point relais, sous le seuil") + champE("bqCfgR1", gg.relais[1], "Point relais, dès le seuil") +
        champE("bqCfgD0", gg.domicile[0], "Domicile, sous le seuil") + champE("bqCfgD1", gg.domicile[1], "Domicile, dès le seuil") + "</div>" +
        '<h4 style="margin:12px 0 4px">Vendeur (mentions légales, bons de livraison)</h4>' +
        '<input id="bqCfgVend" maxlength="200" style="width:100%" placeholder="Prénom Nom EI, adresse complète, SIRET" value="' + esc(cfg.vendeur || "") + '">' +
        '<h4 style="margin:12px 0 4px">Dons (1 € par pièce rose ou bleue)</h4>' +
        '<div class="row" style="flex-wrap:wrap;gap:12px"><label class="mut tiny">Organisme « rose »<br><input id="bqCfgRose" maxlength="120" style="width:260px" value="' + esc(dons.rose || "") + '"></label>' +
        '<label class="mut tiny">Organisme « bleu »<br><input id="bqCfgBleu" maxlength="120" style="width:260px" value="' + esc(dons.bleu || "") + '"></label></div>' +
        '<p class="mut tiny">La loi demande de nommer l\'organisme qui reçoit le don. Tant qu\'il est vide, la fiche dit seulement « 1 € reversé à… » sans nom.</p>' +
        '<div class="row" style="margin-top:10px"><button class="btn pri" id="bqCfgOk">Enregistrer les réglages</button></div>';
      const cents = (id) => { const s = el.querySelector("#" + id).value.trim().replace(",", "."); if (!/^\d{1,4}(\.\d{1,2})?$/.test(s)) return null; return Math.round(parseFloat(s) * 100); };
      if (cfg.actif !== true && OUTILS.pret) OUTILS.pret.garder(el.querySelector("#bqCfgActif"), "boutique");   // b283 : la case d'ouverture est grisée tant que « Prêt à vendre » dit non
      el.querySelector("#bqCfgOk").onclick = async (ev) => {
        const bt = ev.currentTarget;   // à lire avant tout await : currentTarget redevient null après
        const actif = el.querySelector("#bqCfgActif").checked, vendeur = el.querySelector("#bqCfgVend").value.trim();
        const L = { seuil: cents("bqCfgSeuil"), relais: [cents("bqCfgR0"), cents("bqCfgR1")], domicile: [cents("bqCfgD0"), cents("bqCfgD1")] };
        if ([L.seuil, ...L.relais, ...L.domicile].some((x) => x == null)) return toast("Montant mal écrit : chiffres seulement, ex. 4,49", "err");
        if (L.relais.concat(L.domicile).some((x) => x > 5000)) return toast("Frais de port : 50 € au plus", "err");
        if (L.relais[1] > L.relais[0] || L.domicile[1] > L.domicile[0]) return toast("Au-dessus du seuil, le port ne peut pas être plus cher qu'en dessous", "err");
        if (actif && vendeur.length < 10) return toast("Pour ouvrir, remplis d'abord le vendeur (Prénom Nom EI, adresse)", "err");
        if (actif && cfg.actif !== true && !(await confirmer("Ouvrir la boutique", "Les clients pourront <strong>payer pour de vrai</strong> dès maintenant. Vérifie que Stripe est en mode réel et que les fiches sont prêtes.", "Ouvrir"))) return;
        if (!actif && cfg.actif === true && !(await confirmer("Fermer la boutique", "Plus aucun achat possible. Les commandes déjà payées continuent normalement.", "Fermer", true))) return;
        bt.disabled = true;
        try {
          await admin("boutique.config.set", { actif, livraison: L, vendeur, dons: { rose: el.querySelector("#bqCfgRose").value.trim(), bleu: el.querySelector("#bqCfgBleu").value.trim() } });
          toast("Réglages enregistrés ✓ (le site les prend au prochain chargement)", "ok"); relire(true);
        } catch (e) { toast(e.message, "err"); bt.disabled = false; }
      };
    }
    // --- automatisations (interrupteurs pub.boutique.auto, aperçu des textes, tâche du matin)
    // --- stock
    const stockDe = new Map((d.stock || []).map((s) => [s.article + "|" + (s.couleur || ""), s]));
    const lignesStock = BQ_STOCK.map(([a, c, lib]) => ({ article: a, couleur: c, lib, qte: (stockDe.get(a + "|" + c) || {}).qte ?? "", maj: (stockDe.get(a + "|" + c) || {}).maj_le }));
    (d.stock || []).forEach((s) => { if (!BQ_STOCK.some(([a, c]) => a === s.article && c === (s.couleur || ""))) lignesStock.push({ article: s.article, couleur: s.couleur || "", lib: s.article + (s.couleur ? " · " + s.couleur : ""), qte: s.qte, maj: s.maj_le }); });
    el.querySelector("#bqS").innerHTML = '<div class="tbl"><table><thead><tr><th>Article</th><th class="num right">En stock</th><th>Mis à jour</th><th></th></tr></thead><tbody>' +
      lignesStock.map((s, i) => "<tr><td>" + esc(s.lib) + '</td><td class="num right"><input type="number" min="0" max="10000" style="width:80px" aria-label="Quantité en stock" id="bqSt' + i + '" value="' + esc(s.qte) + '"></td><td class="mut tiny">' + (s.maj ? esc(fmt(s.maj)) : "—") + '</td><td><button class="btn sm" data-st="' + i + '">Enregistrer</button></td></tr>').join("") + "</tbody></table></div>";
    el.querySelectorAll("#bqS button[data-st]").forEach((b) => b.addEventListener("click", async () => {
      const s = lignesStock[Number(b.dataset.st)], v = Number($("bqSt" + b.dataset.st).value);
      if (!Number.isInteger(v) || v < 0) return toast("Quantité invalide", "err");
      try { await admin("boutique.stock.set", { article: s.article, couleur: s.couleur, qte: v }); toast("Stock enregistré ✓", "ok"); relire(true); } catch (e) { toast(e.message, "err"); }
    }));
    // --- codes promos (les codes uniques d'un même lot tiennent sur une ligne, avec leur fichier)
    const euros = (v) => (v === "" || v == null ? null : Math.round(Number(String(v).replace(",", ".")) * 100));
    const lotsP = new Map(); promos.filter((x) => x.lot).forEach((x) => { if (!lotsP.has(x.lot)) lotsP.set(x.lot, []); lotsP.get(x.lot).push(x); });
    const lignesP = promos.filter((x) => !x.lot).concat([...lotsP].map(([lot, L]) => ({ lot, L, code: lot, type: L[0].type, valeur: L[0].valeur, debut: L[0].debut, fin: L[0].fin, min_panier: L[0].min_panier, note: L[0].note,
      usages: L.reduce((t, x) => t + (x.usages || 0), 0), max_usages: L.length, actif: L.some((x) => x.actif) })));
    tableau(el.querySelector("#bqP"), [
      { t: "Code", k: "code", r: (x) => "<strong>" + esc(x.code) + "</strong>" + (x.lot ? " · " + x.L.length + " codes uniques" : "") + (x.note ? '<br><span class="mut tiny">' + esc(x.note) + "</span>" : "") },
      { t: "Remise", k: "valeur", r: (x) => esc(x.type === "pourcent" ? "−" + x.valeur + " %" : "−" + eurC(x.valeur)) + (x.min_panier ? '<br><span class="mut tiny">dès ' + esc(eurC(x.min_panier)) + "</span>" : "") },
      { t: "Période", k: "debut", r: (x) => esc((x.debut ? "du " + fmtD(x.debut) : "") + (x.fin ? " au " + fmtD(x.fin) : x.debut ? "" : "sans limite")) },
      { t: "Usages", k: "usages", cl: "num right", r: (x) => esc(x.usages + (x.max_usages ? " / " + x.max_usages : "")) },
      { t: "État", k: "actif", r: (x) => (x.actif ? badge("actif", "green") : badge("désactivé", "gray")) },
      { t: "", cl: "actions", r: (x) => (x.lot ? '<button class="btn sm" data-act="csv">Fichier des codes</button> ' : "") + '<button class="btn sm" data-act="bascule">' + (x.actif ? "Désactiver" : "Activer") + "</button>" + (x.lot ? "" : ' <button class="btn sm danger" data-act="suppr">Supprimer</button>') },
    ], lignesP, { vide: "Aucun code promo", action: async (act, x) => {
      try {
        if (act === "csv") return csv([["code", "remise", "des", "jusqu_au", "deja_utilise"]].concat(x.L.map((p) => [p.code, p.type === "pourcent" ? p.valeur + " %" : (p.valeur / 100).toFixed(2) + " €", p.min_panier ? (p.min_panier / 100).toFixed(2) + " €" : "", p.fin || "", p.usages ? "oui" : "non"])), "codes-" + x.lot.toLowerCase() + ".csv");
        if (act === "bascule" && x.lot) { await admin("boutique.promo.lot.actif", { lot: x.lot, actif: !x.actif }); toast(x.actif ? "Lot désactivé" : "Lot activé", "ok"); }
        else if (act === "bascule") { await admin("boutique.promo.set", { code: x.code, type: x.type, valeur: x.valeur, debut: x.debut, fin: x.fin, max_usages: x.max_usages, min_panier: x.min_panier, note: x.note, actif: !x.actif }); toast(x.actif ? "Code désactivé" : "Code activé", "ok"); }
        else if (act === "suppr") { if (!(await confirmer("Supprimer le code " + esc(x.code), "Les commandes déjà payées avec ce code ne changent pas. Supprimer ?", "Supprimer", true))) return; await admin("boutique.promo.supprimer", { code: x.code }); toast("Code supprimé", "ok"); }
        relire(true);
      } catch (e) { toast(e.message, "err"); }
    } });
    el.querySelector("#bqTOk").onclick = () => {   // b236 : essai d'un code (règle du serveur, aucun usage compté)
      const code = el.querySelector("#bqTCode").value.trim().toUpperCase(), panier = Math.round(Number(el.querySelector("#bqTPanier").value) * 100), out = el.querySelector("#bqTRes");
      if (!/^[A-Z0-9-]{3,24}$/.test(code)) { out.innerHTML = badge("code mal écrit : 3 à 24 lettres, chiffres ou tirets", "red"); return; }
      if (!(panier > 0)) { out.innerHTML = badge("indique un montant d'articles", "red"); return; }
      const p = promos.find((x) => x.code === code), r = OUTILS.promoEssai(p, panier);
      out.innerHTML = r.remise ? badge("valable : −" + eurC(r.remise) + " → " + eurC(panier - r.remise) + " d'articles", "green") + (panier - r.remise < 50 ? " " + badge("refusé au paiement : il reste moins de 0,50 €", "orange") : "")
        : r.erreur === "PROMO_MIN" ? badge("refusé : achat minimum " + eurC(r.min), "orange")
        : badge(!p ? "code inconnu" : !p.actif ? "code désactivé" : p.debut && OUTILS.jourIso() < p.debut ? "pas encore commencé (dès le " + fmtD(p.debut) + ")" : p.fin && OUTILS.jourIso() > p.fin ? "terminé depuis le " + fmtD(p.fin) : p.max_usages != null && p.usages >= p.max_usages ? "plafond d'usages atteint" : "refusé", "red");
      if (cfg.actif !== true) out.insertAdjacentHTML("beforeend", " " + badge("boutique fermée : refusé sur le site pour l'instant", "gray"));
    };
    el.querySelector("#bqPAdd").onclick = async () => {
      const t = el.querySelector("#bqPType").value, brut = el.querySelector("#bqPVal").value;
      const valeur = t === "montant" ? euros(brut) : Number(brut);   // saisie en euros pour un montant fixe
      try {
        await admin("boutique.promo.set", { code: el.querySelector("#bqPCode").value.trim().toUpperCase(), type: t, valeur, debut: el.querySelector("#bqPDeb").value || null, fin: el.querySelector("#bqPFin").value || null, max_usages: el.querySelector("#bqPMax").value || null, min_panier: euros(el.querySelector("#bqPMin").value), note: el.querySelector("#bqPNote").value.trim() });
        toast("Code promo enregistré ✓", "ok"); relire(true);
      } catch (e) { toast(e.message, "err"); }
    };
    el.querySelector("#bqLGo").onclick = async () => {
      const t = el.querySelector("#bqLType").value, brut = el.querySelector("#bqLVal").value, pre = el.querySelector("#bqLPre").value.trim().toUpperCase(), nb = Number(el.querySelector("#bqLNb").value);
      const valeur = t === "montant" ? euros(brut) : Number(brut), min = euros(el.querySelector("#bqLMin").value);
      if (!/^[A-Z0-9]{2,14}$/.test(pre)) return toast("Préfixe : 2 à 14 lettres ou chiffres, sans tiret", "err");
      if (!(nb >= 1 && nb <= 200)) return toast("Nombre de codes : 1 à 200", "err");
      if (!(await confirmer("Générer " + nb + " code(s) unique(s)", esc(pre) + "-XXXXXX · " + esc(t === "montant" ? "−" + eurC(valeur) : "−" + valeur + " %") + (min ? " dès " + esc(eurC(min)) + " d'articles" : "") + ". Chaque code ne sert qu'une fois.", "Générer"))) return;
      try {
        const r = await admin("boutique.promo.lot", { prefixe: pre, nombre: nb, type: t, valeur, min_panier: min, fin: el.querySelector("#bqLFin").value || null, note: el.querySelector("#bqLNote").value.trim() });
        csv([["code"]].concat((r.codes || []).map((c) => [c])), "codes-" + String(r.lot || pre).toLowerCase() + ".csv");
        toast((r.codes || []).length + " codes créés ✓ · fichier téléchargé", "ok"); relire(true);
      } catch (e) { toast(e.message, "err"); }
    };
    // --- dons solidaires (mêmes règles que la requête du LISEZMOI : payées, remboursées exclues, heure de Paris)
    // 05/12 : don toute l'année (1 € par sifflet rose ou bleu, tous modèles), compté par trimestre ; une commande remboursée ne compte pas.
    const donCompte = (couleur, debut, fin) => {
      let n = 0, averif = 0;
      C.forEach((x) => { if (x.statut === "remboursee" || x.statut === "contestee") return;
        const j = new Date(x.cree_le).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
        if (j < debut || j > fin) return;
        (x.lignes || []).forEach((l) => { if (FICHES[l.id] && FICHES[l.id].cat === "equip" && l.couleur === couleur) { n += l.qte; if ((x.rembourse || 0) > 0) averif += l.qte; } });
      });
      return { n, averif };
    };
    const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), an = auj.slice(0, 4), tr = Math.floor((Number(auj.slice(5, 7)) - 1) / 3);
    const debT = an + "-" + String(tr * 3 + 1).padStart(2, "0") + "-01", finT = an + "-" + String(tr * 3 + 3).padStart(2, "0") + "-31";
    const roseT = donCompte("rose", debT, finT), bleuT = donCompte("bleu", debT, finT), roseA = donCompte("rose", an + "-01-01", an + "-12-31"), bleuA = donCompte("bleu", an + "-01-01", an + "-12-31");
    const avt = (d) => (d.averif ? d.averif + " sur commande remboursée en partie : à vérifier" : "");
    el.querySelector("#bqD").innerHTML = '<div class="tiles">' +
      tuileB(roseT.n + " rose(s)", "Ce trimestre → " + eurC(roseT.n * 100) + " (cancer du sein)", roseT.n ? "green" : "gray", avt(roseT)) +
      tuileB(bleuT.n + " bleu(s)", "Ce trimestre → " + eurC(bleuT.n * 100) + " (cancers masculins)", bleuT.n ? "green" : "gray", avt(bleuT)) +
      tuileB(eurC((roseA.n + bleuA.n) * 100), "Depuis le 1er janvier " + an, roseA.n + bleuA.n ? "green" : "gray") + "</div>" +
      '<p class="mut tiny">Organismes bénéficiaires à nommer sur le site avant l\'ouverture (obligatoire). Publie chaque trimestre le montant et la preuve du don.</p>';
  };

  // =====================================================================
  // BOUTIQUE › ATELIER (b195) : de la commande payée au colis, pour un vendeur seul qui achète le vierge, floque chez lui et réexpédie.
  // 1. À commander (regroupé par fournisseur) → 2. Chez le fournisseur (achats, réception) → 3. À floquer → 4. À expédier.
  // L'avancement de chaque ligne est gardé en base (boutique_commandes.atelier) ; le statut de la commande en découle (fonction « admin »).
  // =====================================================================
  const JOUR_MS = 864e5;
  // x : pièce retirée de la préparation (rétractée avant l'envoi, ou remboursée à part) : elle ne compte plus nulle part (05/12).
  const lignesAt = (c) => (c.lignes || []).map((_, i) => { const x = ((c.atelier || {}).l || [])[i] || {}; return { a: x.a == null ? null : Number(x.a), s: x.s === true, r: x.r === true, m: x.m === true, x: x.x === true }; });
  // Ce que vaut une rétractation (prix payé des pièces, remise répartie ; port compris si toute la commande) : même calcul que le serveur.
  const valeurRetractee = (c) => { const R = new Set(); (c.retractations || []).forEach((r) => { if (r.articles === "tout") (c.lignes || []).forEach((_, i) => R.add(i)); else (r.articles || []).forEach((i) => R.add(Number(i))); });
    const L = c.lignes || []; if (!R.size) return 0; if (R.size === L.length) return Number(c.total) || 0;
    const st = L.reduce((t, l) => t + (Number(l.prix) || 0) * (Number(l.qte) || 1), 0), part = st > 0 ? 1 - (Number(c.remise) || 0) / st : 1;
    return Math.round([...R].reduce((t, i) => t + (Number((L[i] || {}).prix) || 0) * (Number((L[i] || {}).qte) || 1), 0) * part); };
  // Remboursé APRÈS la première rétractation (un geste fait avant, pour un retard, ne la règle pas) : même calcul que le serveur.
  const rembourseDepuisRetractation = (c) => { const R = (c.retractations || []).filter((r) => !r.hors_delai); if (!R.length) return 0;
    const debut = R.map((r) => String(r.le)).sort()[0]; return (c.remboursements || []).filter((x) => String(x.le) >= debut).reduce((t, x) => t + (Number(x.montant) || 0), 0); };
  const retractationATraiter = (c) => { const rt = (c.retractations || []).at(-1); return !!rt && !rt.hors_delai && rembourseDepuisRetractation(c) < valeurRetractee(c); };
  const joursAvant = (c) => { if (!c.expedition) return null; const a = new Date(); a.setHours(0, 0, 0, 0); return Math.round((new Date(c.expedition + "T00:00:00").getTime() - a.getTime()) / JOUR_MS); };
  const badgeDelai = (j) => (j == null ? "" : j < 0 ? badge("en retard de " + -j + " j", "red") : j <= regle("admin.atelier").rouge_j ? badge("J-" + j, "red") : j <= regle("admin.atelier").orange_j ? badge("J-" + j, "orange") : badge("J-" + j, "gray"));
  const refCmd = (s) => "TT-" + String(s || "").slice(-6).toUpperCase();
  const codePiece = (c, i) => refCmd(c.session) + "-" + (i + 1);   // code-barres d'une pièce (admin-scan.js)
  // Âge d'une commande (jours depuis le paiement) et alertes du rythme cible : commandée au fournisseur avant J+5, reçue avant J+10,
  // expédiée avant J+15 (le maximum promis au client reste 21 jours). Étude du 03/12 (ETUDES-2026-12-03/supply-chain.md).
  const ageCmd = (c) => { const a = new Date(); a.setHours(0, 0, 0, 0); const p = new Date(c.cree_le); p.setHours(0, 0, 0, 0); return Math.round((a - p) / JOUR_MS); };
  const retractionDe = (c) => (Array.isArray(c.retractations) && c.retractations.length ? c.retractations[c.retractations.length - 1] : null);
  const alerteCmd = (c) => {
    const L = lignesAt(c).filter((x) => !x.x), age = ageCmd(c), j = joursAvant(c), rt = retractionDe(c);
    // Rétractation pas encore remboursée : en premier ; remboursée : l'alerte disparaît et les autres (date promise…) reviennent.
    if (rt && retractationATraiter(c)) return ["rétractation reçue le " + new Date(rt.le).toLocaleDateString("fr-FR") + (rt.articles === "tout" ? " (toute la commande)" : " (en partie)") + " : rembourse " + eurC(valeurRetractee(c) - rembourseDepuisRetractation(c)), "red"];
    if (!L.length) return null;
    const R = regle("admin.atelier");
    if (j != null && j <= R.rouge_j) return [j < 0 ? "date d'expédition promise dépassée" : "date promise dans " + j + " j", "red"];
    if (age >= R.expedier_j) return ["pas encore expédiée à J+" + age, "red"];
    if (age >= R.recevoir_j && !L.every((x) => x.r)) return ["pièces pas encore reçues à J+" + age, "orange"];
    if (age >= R.commander_j && !L.every((x) => x.a != null || x.r)) return ["pas encore commandée au fournisseur à J+" + age, "orange"];
    return null;
  };
  // Prix d'étiquette estimé (TTC, tarifs publics relevés le 03/12/2026) : Boxtal → Mondial Relay en point relais ; Colissimo en ligne à domicile.
  const ETIQUETTE = { relais: [[250, 365], [500, 377], [1000, 421]], domicile: [[250, 549], [500, 759], [1000, 959], [2000, 1099]] };
  const etiquetteEstimee = (c) => { const p = poidsCmd(c).p, g = ETIQUETTE[c.livraison === "domicile" ? "domicile" : "relais"].find((x) => p <= x[0]); return g ? g[1] : null; };
  // Poids du colis : sans les pièces retirées de la préparation (elles ne partent pas).
  const poidsCmd = (c) => { let p = regle("admin.atelier").emballage_g, inconnu = false; const X = lignesAt(c); (c.lignes || []).forEach((l, i) => { if (X[i].x) return; const g = ((ficheBq(l.id) || {}).atelier || {}).poids; if (g) p += g * (l.qte || 1); else inconnu = true; }); return { p, inconnu }; };
  // Marge estimée : prix payé − vierge et marquage (fiches du catalogue) − frais Stripe (1,5 % + 0,25 €) − cotisations URSSAF
  // (12,4 % du chiffre d'affaires en vente de marchandises) − étiquette (saisie à l'expédition).
  const fraisStripe = (t) => Math.round(t * regle("admin.compta").stripe_pct / 100 + regle("admin.compta").stripe_fixe * 100);
  const coutsCmd = (c) => {
    let mat = 0, manque = 0; (c.lignes || []).forEach((l) => { const a = (ficheBq(l.id) || {}).atelier || {}; if (a.cout == null) manque++; mat += ((a.cout || 0) + (a.cout_marquage || 0)) * (l.qte || 1); });
    const t = Number(c.total) || 0, stripe = fraisStripe(t), urssaf = Math.round(t * OUTILS.compta.taux("m") / 100);
    return { mat, stripe, urssaf, envoi: c.cout_envoi == null ? null : Number(c.cout_envoi), manque, marge: t - mat - stripe - urssaf - (Number(c.cout_envoi) || 0) };
  };
  const margeHtml = (c) => {
    const k = coutsCmd(c);
    return '<p class="tiny">Marge estimée : <b>' + esc(eurC(k.marge)) + "</b> = payé " + esc(eurC(c.total)) + " − articles vierges et marquage " + esc(eurC(k.mat)) +
      " − Stripe " + esc(eurC(k.stripe)) + " − URSSAF " + esc(eurC(k.urssaf)) + " − étiquette " + (k.envoi == null ? "(pas encore saisie)" : esc(eurC(k.envoi))) +
      (k.manque ? '<br><span class="mut">' + k.manque + " article(s) sans coût dans le catalogue : marge surestimée.</span>" : "") + "</p>";
  };
  const adresseTxt = (c) => { const a = c.adresse || {}; return [c.nom, a.line1, a.line2, [a.postal_code, a.city].filter(Boolean).join(" "), a.country && a.country !== "FR" ? a.country : ""].filter(Boolean).join("\n"); };
  const marquageTxt = (l) => { const f = ficheBq(l.id), d = f && (f.designs || []).find((x) => x.k === l.design); return d ? (d.desc || [])[0] || "" : ""; };
  // Fenêtre à imprimer (fiche atelier, bons de livraison) : HTML simple, sans script.
  const CSS_PRINT = "body{font:13px/1.4 system-ui,Segoe UI,Arial,sans-serif;color:#111;margin:18px}h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:18px 0 6px}" +
    "table{width:100%;border-collapse:collapse;margin:6px 0}th,td{border:1px solid #bbb;padding:5px 6px;text-align:left;vertical-align:top}th{background:#eee}" +
    ".case{width:18px;height:18px;border:2px solid #111;display:inline-block}.mut{color:#555;font-size:11px}.page{page-break-after:always;padding-bottom:10px}.page:last-child{page-break-after:auto}" +
    ".etq{display:grid;grid-template-columns:repeat(2,1fr);gap:5mm}.etq>div{border:1px dashed #999;padding:4mm;break-inside:avoid;font-size:12px}.cb{display:block;margin-top:2mm;max-width:100%}.dest{border:2px solid #111;padding:10px 12px;font-size:15px;white-space:pre-line;max-width:340px}.ent{display:flex;justify-content:space-between;align-items:flex-start;gap:20px}@media print{body{margin:8mm}}";
  function imprimer(titre, corps) {
    const w = window.open("", "_blank", "width=900,height=1000");
    if (!w) return toast("Le navigateur a bloqué la fenêtre d'impression : autorise les fenêtres pour cette page.", "err");
    w.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>' + esc(titre) + "</title><style>" + CSS_PRINT + "</style></head><body>" + corps + "</body></html>");
    w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (e) {} }, 350);
  }
  // Bon de commande d'un fournisseur : une ligne par pièce vierge (référence, coloris chez lui, taille), quantités cumulées.
  const csvAchat = (fournisseur, resume, nom, pied) => csv([["Fournisseur", "Référence", "Coloris fournisseur", "Taille", "Quantité", "Article", "Coupe", "Marquage (design)"]]
    .concat(resume.map((e) => [fournisseur, e.ref, e.coloris, e.taille, e.qte, e.article, e.coupe, e.design]), (pied || []).map((t) => [t])), nom || "bon-" + fournisseur.replace(/[^A-Za-z0-9]+/g, "-").toLowerCase() + "-" + new Date().toISOString().slice(0, 10) + ".csv");
  rendus.atelier = async function (force) {
    const el = $("sec-atelier");
    if (force || !cache.boutique) { if (!el.innerHTML) el.innerHTML = '<p class="mut">Chargement…</p>';
      try { await chargerBoutique(force); } catch (e) { if (bqAbsente(e)) return bqPasInstallee(el); throw e; } }
    try { await chargerCatalogue(force); } catch (e) { /* catalogue indisponible : références écrites dans l'admin */ }
    if (OUTILS.fournisseurs) await OUTILS.fournisseurs.charger(force).catch(() => null);   // b237 : franco des bons
    if (courant !== "atelier") return;
    const d = cache.boutique, C = (d.commandes || []).filter((c) => BQ_ENCOURS.includes(c.statut)), achats = d.achats || [];
    const transporteurOn = ((d.config || {}).auto || {}).transporteur === true;   // Boxtal branché : étiquette en un clic
    const stock = new Map((d.stock || []).map((s) => [s.article + "|" + (s.couleur || ""), Number(s.qte) || 0]));
    const aCommander = [], aFloquer = [], aExpedier = [];
    // Pièces rétractées par le client (rétractation en ligne) : ni achetées ni floquées ; la commande garde son alerte jusqu'au remboursement.
    const retractees = (c) => { const s = new Set(); (c.retractations || []).forEach((r) => { if (r.articles === "tout") (c.lignes || []).forEach((_, i) => s.add(i)); else (r.articles || []).forEach((i) => s.add(Number(i))); });
      lignesAt(c).forEach((x, i) => { if (x.x) s.add(i); }); return s; };   // + pièces retirées de la préparation (05/12)
    C.forEach((c) => { const L = lignesAt(c), R = retractees(c);
      (c.lignes || []).forEach((l, i) => { if (R.has(i)) return; if (L[i].a == null && !L[i].r) aCommander.push({ c, l, i }); else if (L[i].r && !L[i].m) aFloquer.push({ c, l, i }); });
      const actives = L.filter((_, i) => !R.has(i)); if (actives.length && actives.every((x) => x.m)) aExpedier.push(c); });
    const enCours = achats.filter((a) => a.statut === "commande");
    const risque = C.filter((c) => alerteCmd(c)).sort((a, b) => (joursAvant(a) ?? 99) - (joursAvant(b) ?? 99));
    const pieces = (l) => l.reduce((t, x) => t + (Number(x.l.qte) || 1), 0);
    compter("atelier", aFloquer.length + aExpedier.length);   // « à commander » est déjà compté dans l'onglet Commandes
    const savOuverts = (d.sav || []).filter((s) => s.statut !== "resolu").length, rien = !aCommander.length && !enCours.length && !aFloquer.length && !aExpedier.length && !savOuverts;   // b231 : page d'arrivée de la Boutique
    el.innerHTML = (rien ? '<div class="card au-note"><b>Rien à faire pour l\'instant.</b> Les nouvelles commandes payées apparaîtront ici, étape par étape.</div>' : "") +
      '<p class="mut tiny">Chaque commande passe par 4 étapes : <b>1. commander</b> chez le fournisseur, <b>2. recevoir</b>, <b>3. floquer</b>, <b>4. expédier</b>. Le client est prévenu tout seul.</p>' +
      '<form class="row at-scan" id="atScan"><label for="atCode"><b>Douchette</b></label><input id="atCode" placeholder="Scanne, ou tape le code : TT-XXXXXX-1" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14"><button class="btn sm">Ouvrir</button><span class="mut tiny">Tu peux scanner depuis n\'importe quelle page.</span></form>' +
      (risque.length ? '<div class="card at-alerte"><b>' + risque.length + " commande(s) demandent ton attention</b> (rythme cible : commandée à J+" + regle("admin.atelier").commander_j + ", reçue à J+" + regle("admin.atelier").recevoir_j + ", expédiée à J+" + regle("admin.atelier").expedier_j + ") :<br>" + risque.map((c) => { const a = alerteCmd(c); return esc(refCmd(c.session)) + " " + esc(c.nom || "") + " " + badge(a[0], a[1]); }).join("<br>") + "</div>" : "") +
      '<div class="tiles">' + tuileB(pieces(aCommander), "Pièces à commander", aCommander.length ? "orange" : "gray") + tuileB(enCours.length, "Achats en attente de livraison", enCours.length ? "blue" : "gray") +
      tuileB(pieces(aFloquer), "Pièces à floquer", aFloquer.length ? "gold" : "gray") + tuileB(aExpedier.length, "Colis à expédier", aExpedier.length ? "green" : "gray") + '<a class="tile ' + (savOuverts ? "red" : "gray") + '" href="#bqsav"><b>' + savOuverts + "</b><span>Clients qui attendent une réponse</span></a>" + "</div>" +
      '<div class="card"><div class="card-head"><h3>Commandes en cours</h3><span class="sub">les plus urgentes en premier</span></div><div id="atC"></div></div>' +
      '<div class="card"><div class="card-head"><h3>1. À commander</h3><span class="sub">par fournisseur</span></div><div id="at1"></div></div>' +
      '<div class="card"><div class="card-head"><h3>2. Chez le fournisseur</h3><span class="sub">en attente du colis</span></div><div id="at2"></div></div>' +
      '<div class="card"><div class="card-head"><h3>3. À floquer</h3><span class="sub">pièces reçues</span><button class="btn sm" id="atPrint3"' + (aFloquer.length ? "" : " disabled") + '>Imprimer la fiche atelier</button><button class="btn sm" id="atEtiq"' + (C.some((c) => lignesAt(c).some((x) => x.r && !x.m && !x.x)) ? "" : " disabled") + '>Étiquettes des sachets</button></div><div id="at3"></div></div>' +
      '<div class="card"><div class="card-head"><h3>4. À expédier</h3><span class="sub">prêtes à partir</span><button class="btn sm" id="atPrint4"' + (aExpedier.length ? "" : " disabled") + '>Imprimer les bons de livraison</button><button class="btn sm" id="atCsv4"' + (aExpedier.length ? "" : " disabled") + '>Adresses (CSV)</button></div><div id="at4"></div></div>';
    const recharger = () => { cache.boutique = null; rendus.atelier(true).catch(erreur); };
    el.querySelector("#atScan").onsubmit = (e) => { e.preventDefault(); const c = el.querySelector("#atCode"); if (OUTILS.lireCode(c.value)) c.value = ""; };
    // Une étiquette par ligne de commande reçue et pas encore floquée, à coller sur le sachet (planche A4, nombre par rangée réglable).
    el.querySelector("#atEtiq").onclick = () => imprimer("Étiquettes des sachets", '<div class="etq" style="grid-template-columns:repeat(' + Number(regle("admin.atelier").etiquettes) + ',1fr)">' + aFloquer.map((e) => "<div><b>" + esc(codePiece(e.c, e.i)) + "</b> " + esc(e.c.expedition ? "· avant le " + fmtD(e.c.expedition) : "") + "<br>" + esc(bqLigneTxt(e.l)) + OUTILS.codeBarres(codePiece(e.c, e.i)) + "</div>").join("") + "</div>");
    const appel = async (action, corps, ok) => { try { const r = await admin(action, corps); if (ok) toast(ok, "ok"); return r; } catch (e) { toast(e.message, "err"); return null; } };

    // --- commandes en cours (avancement + date limite)
    const avancement = (c) => { const T = lignesAt(c), L = T.filter((x) => !x.x), n = L.length || 1, ret = T.length - L.length;
      const cmd = L.filter((x) => x.a != null || x.r).length, rec = L.filter((x) => x.r).length, flo = L.filter((x) => x.m).length;
      const ou = flo === n ? "tout est floqué" : rec === n ? flo + " sur " + n + " floquée(s)" : cmd === n ? rec + " sur " + n + " reçue(s)" : cmd + " sur " + n + " commandée(s)";
      return '<span class="at-prog" title="' + cmd + "/" + n + " commandée(s) · " + rec + "/" + n + " reçue(s) · " + flo + "/" + n + " floquée(s)" + (ret ? " · " + ret + " retirée(s)" : "") + '"><i style="width:' + Math.round((cmd + rec + flo) / (3 * n) * 100) + '%"></i></span><span class="tiny">' + ou + "</span>"; };
    tableau(el.querySelector("#atC"), [
      { t: "Commande", k: "cree_le", r: (c) => "<strong>" + esc(refCmd(c.session)) + "</strong> " + esc(c.nom || "") },
      { t: "Articles", k: (c) => (c.lignes || []).length, cl: "num right", r: (c) => { const L = c.lignes || [], n = L.reduce((t, l) => t + (Number(l.qte) || 1), 0); return '<span title="' + esc(L.map(bqLigneTxt).join(" · ")) + '">' + n + "</span>"; } },
      { t: "Avancement", k: (c) => lignesAt(c).filter((x) => x.m).length, r: avancement },
      { t: "Date limite", k: (c) => joursAvant(c), r: (c) => { const a = alerteCmd(c); return esc(c.expedition ? fmtD(c.expedition) : "—") + " " + (a ? badge(a[0], a[1]) : badgeDelai(joursAvant(c))); } },
      { t: "Statut", k: "statut", r: (c) => bqBadge(c.statut) },
    ], C, { recherche: rechercheCourante, tri: "Date limite", sens: 1, vide: "Aucune commande en cours" });

    // b237 — franco : coût d'achat des pièces (fiche › atelier › coût) comparé au franco de la fiche fournisseur.
    const francoDe = (nom, rangs) => { if (!OUTILS.fournisseurs || !OUTILS.fournisseurs.liste().length) return null; let total = 0, inconnus = 0;
      rangs.forEach((x) => { const c = ((ficheBq(x.id) || {}).atelier || {}).cout; if (c == null) inconnus += x.qte; else total += c * x.qte; }); return OUTILS.fournisseurs.franco(nom, total, inconnus); };
    const piedBon = (nom, rangs) => { const F = OUTILS.fournisseurs && OUTILS.fournisseurs.parNom(nom), fr = francoDe(nom, rangs);
      return [fr ? fr.csv : "", F && F.compte_client ? "Compte client : " + F.compte_client : "", F && F.mail_commande ? "Commande à : " + F.mail_commande : "", F && F.site ? "Site : " + F.site : ""].filter(Boolean); };
    // --- 1. à commander : par fournisseur, lignes regroupées par pièce vierge
    const parF = new Map();
    // Un bon par fournisseur : « TopTex (Kariban) » et « TopTex (Proact) » partent dans la même commande TopTex.
    aCommander.forEach((e) => { const r = bqRef(e.l), f = String(r.f || "Fournisseur à préciser").replace(/\s*\(.*\)\s*$/, "") || "Fournisseur à préciser";
      const g = parF.get(f) || { f, rangs: new Map(), urgence: null }; parF.set(f, g);
      const k = [r.ref, r.coul, e.l.taille || "", e.l.coupe || "", e.l.id, e.l.design || ""].join("|");
      const x = g.rangs.get(k) || { ref: r.ref, coloris: r.coul, taille: e.l.taille || "", coupe: bqCoupe(e.l), article: e.l.nom || e.l.id, design: bqDesign(e.l), id: e.l.id, couleur: e.l.couleur || "", qte: 0, items: [], clients: [] };
      x.qte += Number(e.l.qte) || 1; x.items.push({ session: e.c.session, i: e.i }); x.clients.push(refCmd(e.c.session)); g.rangs.set(k, x);
      const j = joursAvant(e.c); if (j != null && (g.urgence == null || j < g.urgence)) g.urgence = j; });
    const z1 = el.querySelector("#at1");
    if (!parF.size) z1.innerHTML = '<p class="vide">Rien à commander.</p>';
    const fournisseurs = [...parF.values()].sort((a, b) => (a.urgence ?? 999) - (b.urgence ?? 999));
    // Commander au plus tard 7 jours avant la date limite : 2-3 jours de livraison fournisseur, 1-2 jours de flocage, 1 jour de marge.
    const MARGE = regle("admin.atelier").marge_j;
    const avantLe = (j) => (j - MARGE <= 0 ? '<span class="tiny err"><b>à commander aujourd\'hui</b></span>' : '<span class="mut tiny">à commander au plus tard le ' + esc(fmtD(new Date(Date.now() + (j - MARGE) * JOUR_MS).toISOString().slice(0, 10))) + " (" + MARGE + " jours pour la livraison, le flocage et l'envoi)</span>");
    if (parF.size) z1.innerHTML = fournisseurs.map((g, gi) => {
      const rangs = [...g.rangs.values()].sort((a, b) => (a.ref + a.coloris + a.taille).localeCompare(b.ref + b.coloris + b.taille, "fr"));
      const fr = francoDe(g.f, rangs);   // b237
      return '<div class="at-f"><div class="row at-f-tete"><b>' + esc(g.f) + "</b>" + (g.urgence != null ? " " + badgeDelai(g.urgence) + avantLe(g.urgence) : "") + (fr ? " " + badge(fr.texte, fr.couleur) : "") +
        '<span class="at-esp"></span><button class="btn sm" data-prep="' + gi + '" title="Crée le bon ACH-… avec ses codes-barres, pour pointer le colis à l\'arrivée">Bon à scanner</button><button class="btn sm pri" data-passe="' + gi + '">Passer la commande</button></div>' +
        '<div class="tbl"><table><thead><tr><th>Référence</th><th>Coloris chez lui</th><th>Taille</th><th class="num right">Qté</th><th>Article · design · coupe</th><th>Commandes</th><th></th></tr></thead><tbody>' +
        rangs.map((x, ri) => { const st = stock.get(x.id + "|" + x.couleur);
          return "<tr><td><b>" + esc(x.ref) + "</b></td><td>" + esc(x.coloris) + "</td><td>" + esc(x.taille || "—") + '</td><td class="num right"><b>' + esc(x.qte) + "</b></td><td>" + esc([x.article, x.design, x.coupe].filter(Boolean).join(" · ")) +
            '</td><td class="tiny">' + esc([...new Set(x.clients)].join(", ")) + '</td><td><button class="btn sm" data-stock="' + gi + "-" + ri + '" title="La pièce est déjà chez toi : elle passe directement à « reçue »">Pris dans mon stock' + (st != null ? " (" + st + ")" : "") + "</button></td></tr>"; }).join("") +
        "</tbody></table></div></div>";
    }).join("");
    const groupes = fournisseurs.map((g) => ({ f: g.f, rangs: [...g.rangs.values()].sort((a, b) => (a.ref + a.coloris + a.taille).localeCompare(b.ref + b.coloris + b.taille, "fr")) }));
    const resumeDe = (g) => g.rangs.map((x) => ({ ref: x.ref, coloris: x.coloris, taille: x.taille, qte: x.qte, article: x.article, design: x.design, coupe: x.coupe }));
    // b241 (D38) — « Préparer le bon » : crée le bon fournisseur ACH-… (Achats > Commandes fournisseurs), avec la date limite du client le plus pressé.
    // shortcut: la coupe (femme/homme) n'entre pas dans la variante (couleur + taille) ; à ajouter si une même référence existe en deux coupes.
    z1.querySelectorAll("[data-prep]").forEach((b) => b.addEventListener("click", async () => {
      const gi = Number(b.dataset.prep), g = groupes[gi], urg = fournisseurs[gi].urgence;
      const dl = urg == null ? null : new Date(Date.now() + Math.max(0, urg - MARGE) * JOUR_MS).toISOString().slice(0, 10);
      const lignes = g.rangs.map((x) => { const s = [...new Set(x.items.map((it) => it.session))]; return { article: x.id, couleur: x.couleur || "", taille: x.taille || "", qte: x.qte, prix: ((ficheBq(x.id) || {}).atelier || {}).cout ?? null, session: s.length === 1 ? s[0] : null, items: x.items }; });
      b.disabled = true; const r = await appel("erp.bon.preparer", { fournisseur: g.f, date_limite: dl, lignes }, null); b.disabled = false;
      if (r) { toast("Bon " + r.numero + " préparé ✓", "ok"); location.hash = "#bons/" + r.id; }
    }));
    z1.querySelectorAll("[data-stock]").forEach((b) => b.addEventListener("click", async () => {
      const [gi, ri] = b.dataset.stock.split("-").map(Number), x = groupes[gi].rangs[ri];
      if (!(await confirmer("Pris dans ton stock", x.qte + " × " + esc(x.article) + " " + esc([x.coloris, x.taille].filter(Boolean).join(" ")) + " : la pièce est déjà chez toi ? Elle passe à « reçue » (le compteur de stock baisse s'il existe).", "Oui"))) return;
      let ok = 0; for (const it of x.items) { if (!(await appel("boutique.ligne", Object.assign({ op: "stock", v: true }, it)))) break; ok++; }
      if (ok === x.items.length) toast("Pris dans le stock ✓ · à floquer", "ok"); recharger();
    }));
    z1.querySelectorAll("[data-passe]").forEach((b) => b.addEventListener("click", () => {
      const g = groupes[Number(b.dataset.passe)], n = g.rangs.reduce((t, x) => t + x.qte, 0);
      // Le fournisseur se commande par mail : le mail s'ouvre tout prêt dans le logiciel de mail de Clément (rien ne part sans lui). Sinon : le bon CSV et son site.
      // shortcut: envoi par le logiciel de mail du poste (mailto) ; pour un envoi direct depuis le serveur, ajouter une action d'envoi à la fonction admin.
      const F = OUTILS.fournisseurs && OUTILS.fournisseurs.parNom(g.f), parMail = !!(F && F.mode_commande === "mail" && F.mail_commande);
      const corpsMail = "Bonjour,\n\nMerci de préparer la commande suivante :\n\n" + g.rangs.map((x) => "- " + x.qte + " x " + [x.ref, x.coloris, x.taille].filter(Boolean).join(" / ") + (x.article ? " (" + x.article + ")" : "")).join("\n") + (F && F.compte_client ? "\n\nCompte client : " + F.compte_client : "") + "\n\nMerci et bonne journée.";
      dialogue("Passer la commande chez " + g.f, "<p><b>" + n + " pièce(s)</b>, " + g.rangs.length + " référence(s).</p>" +
        (parMail ? "<p>1. Le mail de commande s'ouvre tout prêt, adressé à <b>" + esc(F.mail_commande) + '</b> : envoie-le.</p><div class="row"><a class="btn pri" id="atMail" href="mailto:' + esc(F.mail_commande) + "?subject=" + encodeURIComponent("Commande Referee Tracker du " + new Date().toLocaleDateString("fr-FR")) + "&body=" + encodeURIComponent(corpsMail) + '">Ouvrir le mail de commande</a><button class="btn" id="atBon">Bon (CSV)</button></div>'
          : "<p>1. Ce fournisseur se commande sur son site : télécharge le bon et importe-le dans son panier.</p>" + '<div class="row"><button class="btn pri" id="atBon">Télécharger le bon (CSV)</button>' + (F && F.site ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(F.site) + '">Ouvrir son site ↗</a>' : "") + "</div>") +
        "<p style=\"margin-top:12px\">2. Une fois la commande partie, enregistre-la : les commandes clients passent à « Chez le fournisseur ».</p>" +
        '<label style="display:block;margin-top:10px">N° de commande chez ' + esc(g.f) + ' (facultatif)<br><input id="atRef" maxlength="60" autocomplete="off" style="width:100%"></label>' +
        '<label style="display:block;margin-top:10px">Montant payé TTC, port compris (€, facultatif, pour ta marge)<br><input id="atCout" inputmode="decimal" placeholder="ex. 85,40" maxlength="10" style="width:160px"></label>' +
        '<label style="display:block;margin-top:10px">Note (livraison prévue…)<br><input id="atNote" maxlength="400" style="width:100%"></label>' +
        '<p id="atErr" class="err tiny"></p><div class="dlg-actions"><button class="btn" id="atNon">Annuler</button><button class="btn pri" id="atOui">Commande passée, enregistrer</button></div>', (bo) => {
          bo.querySelector("#atBon").onclick = () => csvAchat(g.f, resumeDe(g), null, piedBon(g.f, g.rangs));
          bo.querySelector("#atNon").onclick = fermerDlg;
          bo.querySelector("#atOui").onclick = async () => {
            const c = bo.querySelector("#atCout").value.trim().replace(",", ".");
            if (c && !(Number(c) >= 0)) { bo.querySelector("#atErr").textContent = "Montant invalide"; return; }
            const r = await appel("boutique.achat.creer", { fournisseur: g.f, ref: bo.querySelector("#atRef").value.trim(), cout: c ? Math.round(Number(c) * 100) : null, note: bo.querySelector("#atNote").value.trim(),
              lignes: g.rangs.flatMap((x) => x.items), resume: resumeDe(g) }, null);
            // 05/12 : une commande remboursée ou modifiée entre l'affichage et le clic est signalée (pièce à ne pas acheter pour elle).
            if (r) { fermerDlg(); if (r.ignorees && r.ignorees.length) toast("Achat enregistré, mais " + r.ignorees.map(refCmd).join(", ") + " a changé entre-temps (remboursée ou pièce retirée) : n'achète pas sa pièce, ou retire-la de ta commande fournisseur.", "err"); else toast("Achat enregistré ✓ · commandes « Chez le fournisseur »", "ok"); recharger(); }
          };
        });
    }));

    // --- 2. chez le fournisseur
    const lignesDeAchat = (a) => { const out = []; (d.commandes || []).forEach((c) => lignesAt(c).forEach((x, i) => { if (x.a === Number(a.id) && !x.x) out.push({ c, l: c.lignes[i], i, x }); })); return out; };
    const z2 = el.querySelector("#at2"), recus = achats.filter((a) => a.statut === "recu").slice(0, 8);
    z2.innerHTML = (enCours.length ? "" : '<p class="vide">Aucun achat en attente.</p>') + '<div id="at2t"></div>' +
      (recus.length ? '<details class="at-hist"><summary class="mut tiny">Derniers achats reçus (' + recus.length + ")</summary>" + recus.map((a) => '<div class="tiny">n° ' + esc(a.id) + " · " + esc(a.fournisseur) + (a.ref ? " (" + esc(a.ref) + ")" : "") + " · commandé " + esc(fmt(a.cree_le)) + " · reçu " + esc(fmt(a.recu_le)) + (a.cout != null ? " · " + esc(eurC(a.cout)) : "") + "</div>").join("") + "</details>" : "");
    if (enCours.length) tableau(z2.querySelector("#at2t"), [
      { t: "Achat", k: "cree_le", r: (a) => "<strong>n° " + esc(a.id) + " · " + esc(a.fournisseur) + "</strong>" + (a.ref ? '<br><span class="tiny">réf. ' + esc(a.ref) + "</span>" : "") + '<br><span class="mut tiny">passé ' + esc(fmt(a.cree_le)) + " (il y a " + Math.floor((Date.now() - new Date(a.cree_le).getTime()) / JOUR_MS) + " j)</span>" },
      { t: "Pièces", k: (a) => (a.lignes || []).reduce((t, x) => t + (Number(x.qte) || 0), 0), cl: "num right", r: (a) => esc((a.lignes || []).reduce((t, x) => t + (Number(x.qte) || 0), 0)) },
      { t: "Pour", r: (a) => esc((a.commandes || []).map(refCmd).join(", ")) },
      { t: "Coût", k: "cout", cl: "num right", r: (a) => (a.cout != null ? esc(eurC(a.cout)) : '<span class="mut tiny">à saisir</span>') + (a.note ? '<br><span class="mut tiny">' + esc(a.note) + "</span>" : "") },
      { t: "", cl: "actions", r: () => '<button class="btn sm pri" data-act="recu">Tout est reçu</button> <button class="btn sm" data-act="partiel">Pièce par pièce</button> <button class="btn sm" data-act="bon">Bon</button> <button class="btn sm" data-act="maj">Modifier</button> <button class="btn sm danger" data-act="annuler">Annuler</button>' },
    ], enCours, { action: async (act, a) => {
      if (act === "bon") return csvAchat(a.fournisseur, a.lignes || [], "bon-achat-" + a.id + ".csv");
      if (act === "recu") { if (!(await confirmer("Achat n° " + a.id + " reçu", "Toutes les pièces de cet achat sont arrivées et conformes ? Elles passent à « À floquer ».", "Oui, tout est là"))) return; if (await appel("boutique.achat.recu", { id: a.id }, "Pièces reçues ✓ · à floquer")) recharger(); return; }
      if (act === "annuler") { if (!(await confirmer("Annuler l'achat n° " + a.id, "Les pièces redeviennent « à commander ». À faire seulement si la commande chez " + esc(a.fournisseur) + " n'a pas été passée ou a été annulée chez lui.", "Annuler l'achat", true))) return; if (await appel("boutique.achat.annuler", { id: a.id }, "Achat annulé")) recharger(); return; }
      if (act === "maj") return dialogue("Achat n° " + a.id + " · " + a.fournisseur,
        '<label>N° de commande chez le fournisseur<br><input id="amRef" maxlength="60" value="' + esc(a.ref || "") + '" style="width:100%"></label>' +
        '<label style="display:block;margin-top:10px">Montant payé TTC, port compris (€)<br><input id="amCout" inputmode="decimal" maxlength="10" value="' + esc(a.cout != null ? (a.cout / 100).toFixed(2) : "") + '" style="width:160px"></label>' +
        '<label style="display:block;margin-top:10px">Note<br><input id="amNote" maxlength="400" value="' + esc(a.note || "") + '" style="width:100%"></label>' +
        '<div class="dlg-actions"><button class="btn" id="amNon">Annuler</button><button class="btn pri" id="amOui">Enregistrer</button></div>', (bo) => {
          bo.querySelector("#amNon").onclick = fermerDlg;
          bo.querySelector("#amOui").onclick = async () => { const c = bo.querySelector("#amCout").value.trim().replace(",", ".");
            if (await appel("boutique.achat.maj", { id: a.id, ref: bo.querySelector("#amRef").value.trim(), cout: c ? Math.round(Number(c) * 100) : null, note: bo.querySelector("#amNote").value.trim() }, "Achat modifié ✓")) { fermerDlg(); recharger(); } };
        });
      if (act === "partiel") {
        const L = lignesDeAchat(a);
        return dialogue("Réception de l'achat n° " + a.id, '<p class="tiny">Coche les pièces arrivées et conformes (une pièce manquante ou abîmée : laisse-la décochée et réclame-la au fournisseur).</p>' +
          L.map((e, k) => '<label class="chk" style="display:flex;margin:6px 0"><input type="checkbox" data-k="' + k + '"' + (e.x.r ? " checked" : "") + (e.x.m ? " disabled" : "") + "> " + esc(refCmd(e.c.session)) + " · " + esc(bqLigneTxt(e.l)) + (e.x.m ? " (déjà floquée)" : "") + "</label>").join("") +
          '<div class="dlg-actions"><button class="btn pri" id="apOk">Fermer</button></div>', (bo) => {
            // 05/12 : toutes les cases bloquées pendant un enregistrement (une coche à la fois : aucune ne se perd).
            const cases = [...bo.querySelectorAll("[data-k]")], bloquer = (b) => cases.forEach((x) => { x.disabled = b || L[Number(x.dataset.k)].x.m; });
            cases.forEach((cb) => cb.addEventListener("change", async () => {
              const e = L[Number(cb.dataset.k)]; bloquer(true);
              const r = await appel("boutique.ligne", { session: e.c.session, i: e.i, op: "recu", v: cb.checked }, cb.checked ? "Pièce reçue ✓" : "Pièce remise en attente");
              if (!r) cb.checked = !cb.checked; bloquer(false);
            }));
            bo.querySelector("#apOk").onclick = () => { fermerDlg(); recharger(); };
            dlgAnnuler = recharger;
          });
      }
    } });

    // --- 3. à floquer : par article et design (même transfert, mêmes réglages de presse)
    const z3 = el.querySelector("#at3"), parD = new Map();
    aFloquer.forEach((e) => { const k = e.l.id + "|" + (e.l.design || ""); const g = parD.get(k) || { l: e.l, items: [] }; g.items.push(e); parD.set(k, g); });
    const groupesD = [...parD.values()].sort((a, b) => String(a.l.nom).localeCompare(String(b.l.nom), "fr"));
    z3.innerHTML = groupesD.length ? groupesD.map((g, gi) => { const at = (ficheBq(g.l.id) || {}).atelier || {};
      return '<div class="at-f"><div class="at-f-tete"><b>' + esc(collBq(g.l) + (g.l.nom || g.l.id)) + (g.l.design ? " · design " + esc(bqDesign(g.l)) : "") + "</b>" + (marquageTxt(g.l) ? '<br><span class="tiny">' + esc(marquageTxt(g.l)) + "</span>" : "") +
        '<br><span class="tiny">Presse : ' + (at.presse ? "<b>" + esc(at.presse) + "</b>" : '<span class="mut">réglages à noter dans la fiche du produit (Catalogue › Atelier et coûts)</span>') + "</span>" + (at.note ? '<br><span class="mut tiny">' + esc(at.note) + "</span>" : "") + "</div>" +
        g.items.map((e, k) => '<label class="chk at-ligne"><input type="checkbox" data-fl="' + gi + "-" + k + '"> ' + esc(e.l.qte) + " × " + esc([bqCouleur(e.l), bqCoupe(e.l), e.l.taille].filter(Boolean).join(" · ")) + ' <span class="mut tiny">' + esc(refCmd(e.c.session)) + " " + esc(e.c.nom || "") + "</span> " + badgeDelai(joursAvant(e.c)) + "</label>").join("") + "</div>";
    }).join("") : '<p class="vide">Rien à floquer.</p>';
    // 05/12 : toutes les cases bloquées pendant un enregistrement (le serveur relit avant d'écrire : aucune coche ne se perd).
    const casesFl = [...z3.querySelectorAll("[data-fl]")];
    casesFl.forEach((cb) => cb.addEventListener("change", async () => {
      const [gi, k] = cb.dataset.fl.split("-").map(Number), e = groupesD[gi].items[k]; casesFl.forEach((x) => { x.disabled = true; });
      const r = await appel("boutique.ligne", { session: e.c.session, i: e.i, op: "marque", v: cb.checked }, "Pièce floquée ✓");
      if (!r) { cb.checked = !cb.checked; casesFl.forEach((x) => { x.disabled = false; }); return; }
      // Dernière pièce floquée avec l'interrupteur « étiquette achetée toute seule » : on dit ce qui s'est passé.
      if (r.etiquette === "creee") toast("Commande complète ✓ · étiquette d'envoi créée toute seule (À expédier)", "ok");
      else if (r.etiquette && !["eteint", "deja"].includes(r.etiquette)) toast("Commande complète ✓ · étiquette NON créée (" + r.etiquette + ") : crée-la dans « À expédier »", "err");
      recharger();
    }));
    el.querySelector("#atPrint3").onclick = () => imprimer("Fiche atelier " + new Date().toLocaleDateString("fr-FR"),
      "<h1>Fiche atelier Third Team</h1><p class=\"mut\">" + esc(new Date().toLocaleString("fr-FR")) + " · " + pieces(aFloquer) + " pièce(s) à floquer. Avant chaque série : test sur une chute, pré-pressage 3-5 s pour sécher le textile, contrôle du centrage.</p>" +
      groupesD.map((g) => { const at = (ficheBq(g.l.id) || {}).atelier || {};
        return "<h2>" + esc(collBq(g.l) + (g.l.nom || g.l.id)) + (g.l.design ? " · design " + esc(bqDesign(g.l)) : "") + "</h2><p>" + esc(marquageTxt(g.l) || "") + "<br><b>Presse :</b> " + esc(at.presse || "à renseigner") + (at.note ? "<br>" + esc(at.note) : "") + "</p>" +
          "<table><tr><th></th><th>Qté</th><th>Coloris</th><th>Coupe</th><th>Taille</th><th>Commande</th><th>Date limite</th><th>Code-barres</th></tr>" +
          g.items.map((e) => '<tr><td><span class="case"></span></td><td>' + esc(e.l.qte) + "</td><td>" + esc(bqCouleur(e.l)) + "</td><td>" + esc(bqCoupe(e.l)) + "</td><td>" + esc(e.l.taille || "—") + "</td><td>" + esc(refCmd(e.c.session)) + " " + esc(e.c.nom || "") + "</td><td>" + esc(e.c.expedition ? fmtD(e.c.expedition) : "") + "</td><td>" + OUTILS.codeBarres(codePiece(e.c, e.i), 9) + "</td></tr>").join("") + "</table>"; }).join(""));

    // --- 4. à expédier
    const z4 = el.querySelector("#at4");
    z4.innerHTML = aExpedier.length ? '<div id="at4t"></div><p class="mut tiny">Pour chaque colis : imprime le bon de livraison (à glisser dans le colis), crée l\'étiquette chez le transporteur avec l\'adresse (bouton Copier), puis « Expédier » avec le n° de suivi : le client reçoit son mail.</p>' : '<p class="vide">Aucun colis prêt.</p>';
    if (aExpedier.length) tableau(z4.querySelector("#at4t"), [
      { t: "Colis", k: "cree_le", r: (c) => "<strong>" + esc(refCmd(c.session)) + "</strong> " + esc(c.nom || "") + "<br>" + badgeDelai(joursAvant(c)) },
      { t: "Livraison", r: (c) => esc(c.livraison === "relais" ? "Point relais : " + (c.point_relais || "à confirmer avec le client") : "Domicile") + '<br><span class="mut tiny">' + esc(adresseTxt(c).replace(/\n/g, ", ")) + "</span>" },
      { t: "Contenu", r: (c) => { const L = lignesAt(c); return (c.lignes || []).map((l, i) => L[i].x ? '<s class="mut">' + esc(bqLigneTxt(l)) + "</s> (retirée)" : esc(bqLigneTxt(l))).join("<br>"); } },
      { t: "Poids", r: (c) => { const p = poidsCmd(c); return "≈ " + esc(p.p) + " g" + (p.inconnu ? '<br><span class="mut tiny">poids incomplet</span>' : ""); } },
      // État de l'étiquette (05/12) : aucune ; demandée (en cours d'achat) ; incertaine (Boxtal n'a pas répondu : vérifier avant de refaire) ; prête.
      { t: "", cl: "actions", r: (c) => '<button class="btn sm" data-act="bl">Bon de livraison</button> ' +
        // « en cours » depuis plus de 10 minutes : traitée comme incertaine (la fonction a pu être coupée après l'achat chez Boxtal).
        (transporteurOn ? (c.etiquette?.incertain || (c.etiquette?.en_cours && !c.etiquette?.id && Date.now() - new Date(c.etiquette.en_cours).getTime() > 600000) ? '<span class="tiny" style="color:#b45309">étiquette incertaine : vérifie dans Boxtal</span> <button class="btn sm" data-act="refaire">Refaire ou rattacher…</button>'
          : !c.etiquette?.id && !c.etiquette?.en_cours ? '<button class="btn sm pri" data-act="etiq">Créer l\'étiquette</button>'
          : c.etiquette?.document ? '<button class="btn sm pri" data-act="pdf">Imprimer l\'étiquette</button>' : '<span class="mut tiny">étiquette demandée, elle arrive…</span>') +
          ' <button class="btn sm" data-act="exp">Expédier à la main…</button>'
        : '<button class="btn sm" data-act="copie">Copier l\'adresse</button> <button class="btn sm pri" data-act="exp">Expédier…</button>') },
    ], aExpedier, { action: async (act, c, bouton) => {
      if (act === "bl") return imprimer("Bon de livraison " + refCmd(c.session), bonLivraison(c));
      if (act === "refaire") {
        // Si l'expédition existe chez Boxtal : on colle son numéro (rattachée, rien n'est racheté) ; sinon on en achète une nouvelle.
        const num = await saisir("Étiquette de " + refCmd(c.session), "Regarde dans ton espace Boxtal si l'expédition " + esc(refCmd(c.session)) + " existe.<br><b>Elle existe</b> : colle son numéro ici (rien n'est racheté).<br><b>Elle n'existe pas</b> : laisse vide pour acheter une nouvelle étiquette.",
          "numéro d'expédition Boxtal (facultatif)", (v) => (!v || /^[A-Za-z0-9_-]{6,60}$/.test(v) ? null : "Numéro invalide"), "Valider");
        if (num === null || num === undefined) return;
        if (!num && !(await confirmer("Acheter une nouvelle étiquette", "Tu as bien vérifié que l'expédition " + refCmd(c.session) + " n'existe PAS dans Boxtal ? Sinon tu paierais deux étiquettes.", "Acheter"))) return;
        if (bouton) bouton.disabled = true;
        try { await boutiqueFn("admin.etiquette", num ? { session: c.session, rattacher: num } : { session: c.session, refaire: true }); toast(num ? "Étiquette rattachée ✓" : "Nouvelle étiquette demandée ✓", "ok"); recharger(); }
        catch (e) { if (bouton) bouton.disabled = false; toast(e.message, "err"); }
        return;
      }
      if (act === "pdf") { try { const r = await boutiqueFn("admin.etiquette_pdf", { session: c.session }); window.open(r.url, "_blank", "noopener"); } catch (e) { toast(e.message === "PAS_ENCORE" ? "L'étiquette n'est pas encore arrivée : réessaie dans un instant." : e.message, "err"); } return; }
      if (act === "etiq") {
        // Étiquette Boxtal : le PDF arrive tout seul quelques secondes après ; dès que le colis est déposé, la commande passe
        // « expédiée » et le client reçoit son mail, sans rien saisir.
        // L'atelier se recharge tout seul (toutes les 4 s, 6 fois au plus) jusqu'à ce que le PDF soit arrivé.
        const attendre = (n) => setTimeout(async () => { if (courant !== "atelier") return; cache.boutique = null; await rendus.atelier(true);
          const c2 = ((cache.boutique || {}).commandes || []).find((x) => x.session === c.session); if (!c2?.etiquette?.document && n < 6) attendre(n + 1); }, 4000);
        // 05/12 : bouton bloqué au premier clic (le serveur réserve aussi l'étiquette : jamais deux achetées).
        if (bouton) { if (bouton.disabled) return; bouton.disabled = true; bouton.textContent = "Étiquette demandée…"; }
        const creer = async (point) => { try { await boutiqueFn("admin.etiquette", Object.assign({ session: c.session }, point ? { point } : {})); toast("Étiquette demandée ✓ · « Imprimer l'étiquette » dans un instant", "ok"); attendre(1); }
          catch (e) {
            if (bouton && e.message !== "DEJA_CREEE") { bouton.disabled = false; bouton.textContent = "Créer l'étiquette"; }
            if (e.message === "POINT_RELAIS") { const p = await saisir("Point relais du client", "Le client n'a pas choisi de point dans la liste. Indique le code du point relais (6 chiffres, visible sur mondialrelay.fr) : " + esc(c.point_relais || ""), "ex. 012345", (v) => (/^[A-Za-z0-9-]{1,20}$/.test(v) ? null : "Code invalide"), "Créer l'étiquette"); if (p) await creer(p); return; }
            toast(e.message === "BOXTAL_ABSENT" ? "Boxtal n'est pas encore branché (clés à poser dans Supabase)." : e.message === "EXPEDITEUR" ? "Adresse d'expéditeur incomplète dans Supabase : " + (e.erreurs || []).join(", ") : e.message === "DEJA_CREEE" ? "Étiquette déjà créée (ou en cours) : recharge dans un instant." : e.message === "PAS_EN_COURS" ? "Commande remboursée, contestée ou déjà partie : pas d'étiquette." : e.message, "err");
          } };
        return creer(null);
      }
      if (act === "copie") { const t = adresseTxt(c) + (c.telephone ? "\n" + c.telephone : "") + (c.email ? "\n" + c.email : "") + (c.point_relais ? "\nPoint relais : " + c.point_relais : "");
        try { await navigator.clipboard.writeText(t); toast("Adresse copiée ✓", "ok"); } catch (e) { dialogue("Adresse à recopier", '<textarea rows="7" style="width:100%">' + esc(t) + "</textarea>"); } return; }
      const exp = await bqExpedierDlg(c); if (!exp) return;
      const r = await appel("boutique.statut", Object.assign({ session: c.session, statut: "expediee" }, exp));
      if (r) { toast(!exp.suivi ? "Expédiée ✓ (sans n° de suivi : aucun mail au client)" : r.mail_expedition === "envoye" ? "Expédiée ✓ · mail « en route » envoyé au client" : r.mail_expedition === "deja" ? "Expédiée ✓ · mail déjà envoyé" : "Expédiée ✓ · mail au client NON parti : préviens-le à la main", r.mail_expedition === "echec" ? "err" : "ok"); recharger(); }
    } });
    el.querySelector("#atPrint4").onclick = () => imprimer("Bons de livraison", aExpedier.map(bonLivraison).join(""));
    el.querySelector("#atCsv4").onclick = () => csv([["Référence", "Nom", "Adresse 1", "Adresse 2", "Code postal", "Ville", "Pays", "Téléphone", "E-mail", "Livraison", "Point relais", "Poids (g)", "Contenu"]]
      .concat(aExpedier.map((c) => { const a = c.adresse || {}; return [refCmd(c.session), c.nom || "", a.line1 || "", a.line2 || "", a.postal_code || "", a.city || "", a.country || "FR", c.telephone || "", c.email || "", c.livraison === "relais" ? "Point relais" : "Domicile", c.point_relais || "", poidsCmd(c).p, (c.lignes || []).filter((_, i) => !lignesAt(c)[i].x).map(bqLigneTxt).join(" / ")]; })),
      "colis-third-team-" + new Date().toISOString().slice(0, 10) + ".csv");
  };
  // Bon de livraison glissé dans le colis : destinataire, contenu, retours. Aucune donnée de paiement.
  function bonLivraison(c) {
    // 05/12 : pièces retirées (rétractées ou remboursées) absentes du colis ; identité du vendeur et n° de lot (sécurité des produits,
    // règlement UE 2023/988) : la carte à glisser dans chaque colis, sans rien écrire à la main.
    const L = lignesAt(c), vend = typeof ((cache.boutique || {}).config || {}).vendeur === "string" ? cache.boutique.config.vendeur : "";
    return '<div class="page"><div class="ent"><div><h1>THIRD TEAM</h1><div class="mut">par Referee Tracker · www.referee-tracker.fr/boutique</div><h2>Bon de livraison ' + esc(refCmd(c.session)) + '</h2><div>Commande du ' + esc(new Date(c.cree_le).toLocaleDateString("fr-FR")) + "</div>" + OUTILS.codeBarres(refCmd(c.session)) + "</div>" +
      '<div class="dest">' + esc(adresseTxt(c)) + (c.livraison === "relais" && c.point_relais ? "\nPoint relais : " + esc(c.point_relais) : "") + "</div></div>" +
      "<table><tr><th>Article</th><th>Design</th><th>Coloris</th><th>Coupe</th><th>Taille</th><th>Qté</th></tr>" +
      (c.lignes || []).filter((_, i) => !L[i].x).map((l) => "<tr><td>" + esc(collBq(l) + (l.nom || l.id)) + "</td><td>" + esc(bqDesign(l)) + "</td><td>" + esc(bqCouleur(l)) + "</td><td>" + esc(bqCoupe(l)) + "</td><td>" + esc(l.taille || "—") + "</td><td>" + esc(l.qte) + "</td></tr>").join("") + "</table>" +
      '<p class="mut">Personnalisé et vendu par Referee Tracker' + (vend ? " (" + esc(vend) + ")" : "") + " · boutique@referee-tracker.fr · Lot : " + esc(refCmd(c.session)) + "</p>" +
      "<p>Merci d'avoir choisi Third Team, la tenue de la troisième équipe.</p>" +
      // Échange de taille (0 €) : pas de rétractation à proposer (05/12).
      (String(c.session).startsWith("cs_ech_") ? '<p class="mut">C\'est ton échange de taille : on espère que la nouvelle te va parfaitement. Un souci ? Écris à boutique@referee-tracker.fr avec la référence ' + esc(refCmd(c.session)) + ". "
      : '<p class="mut">Une taille ne va pas, tu changes d\'avis ? Tu as 14 jours après réception pour te rétracter : écris à boutique@referee-tracker.fr avec la référence ' + esc(refCmd(c.session)) +
      ", puis renvoie l'article dans les 14 jours suivants (retour à tes frais). L'adresse de retour et le formulaire sont dans le mail de confirmation de ta commande. Sifflets : repris seulement si le sachet est encore scellé (hygiène). ") +
      "Entretien du marquage : lavage à l'envers à 30 °C, pas de sèche-linge, pas de fer à repasser sur le marquage.</p></div>";
  }

  // =====================================================================
  // BOUTIQUE › CATALOGUE (b195) : Clément crée et modifie les produits (prix, vente, textes, tailles, coloris, designs, photos).
  // Chaque fiche est contrôlée puis enregistrée par la fonction « boutique » ; le site et le serveur lisent les mêmes fiches.
  // =====================================================================
  const RAYONS_CAT = { ext: "Hors terrain", sport: "Entraînement", acc: "Sacs & accessoires", equip: "Sifflets & équipement" };
  // 05/12 : plus de vagues (drops). Une ancienne fiche « 2e vague » s'affiche et se vend comme « En vente ».
  const VENTES = { 0: ["Pas en vente (masqué de la boutique)", "gray"], 1: ["En vente", "green"], 2: ["En vente", "green"] };
  const LECTURES_CAT = { poitrine: "demi-poitrine (doublée en tour)", taille: "demi-taille (doublée)", bassin: "demi-bassin (doublé)", longueur: "longueur", cote: "longueur côté",
    manche: "manche", entrejambe: "entrejambe", tige: "hauteur de tige", pied: "talon à pointe", autre: "autre mesure" };
  const urlImg = (s) => (/^\//.test(s) && /referee-tracker\.fr$/.test(location.hostname) ? "https://www.referee-tracker.fr" + s : s);
  const lienSite = (id) => (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "/.claude/e2e/boutique.html?article=" + encodeURIComponent(id) : "https://www.referee-tracker.fr/boutique/" + encodeURIComponent(id) + "/");
  const FICHE_VIDE = () => ({ id: "", ordre: 500, cat: "ext", drop: 0, visible: true, prix: 2500, nom: ["", ""], type: ["", ""], accroche: ["", ""], points: [[], []], compo: ["", ""], soin: ["", ""], coupe: null,
    tailles: ["S", "M", "L", "XL", "XXL"], couleurs: [{ k: "noir", fr: "Noir", en: "Black", hex: "#111111", fournisseur: "" }], surDemande: [], designs: [], femme: null, mesures: null, images: {},
    fournisseur: { nom: "", ref: "" }, fabrique: true, equip: null });
  const premiereImage = (f) => { for (const c of f.couleurs || []) { const g = (f.images || {})[c.k]; if (g) { const l = g[Object.keys(g)[0]]; if (l && l[0]) return l[0][0]; } } return ""; };
  // Collection d'un vêtement (06/12) : « tc » = Table Crew (page /boutique/table-crew/), sinon Third Team. Les sifflets n'en ont pas.
  const nomCollection = (f) => (f.cat === "equip" ? "" : f.collection === "tc" ? "Table Crew" : "Third Team");
  let CAT = null;   // fiche en cours de modification : { f, nouveau, pour }
  rendus.catalogue = async function (force, sub) {
    const el = $("sec-catalogue");
    if (force || !cache.catalogue) el.innerHTML = '<p class="mut">Chargement…</p>';
    let d; try { await chargerBoutique(false); d = await chargerCatalogue(force); } catch (e) { if (bqAbsente(e)) return bqPasInstallee(el); throw e; }
    const quoi = (sub || [])[0];
    if (!quoi) { CAT = null; return listeCatalogue(el, d); }
    if (!CAT || CAT.pour !== quoi) {
      if (quoi === "nouveau") CAT = { f: FICHE_VIDE(), nouveau: true, pour: quoi };
      else if (quoi.startsWith("copie-") && FICHES[quoi.slice(6)]) {
        const f = JSON.parse(JSON.stringify(FICHES[quoi.slice(6)])); f.id = ""; f.nom = [f.nom[0] + " (copie)", (f.nom[1] || f.nom[0]) + " (copy)"]; f.visible = false;
        CAT = { f, nouveau: true, pour: quoi };
      } else if (FICHES[quoi]) CAT = { f: JSON.parse(JSON.stringify(FICHES[quoi])), nouveau: false, pour: quoi, prix0: FICHES[quoi].prix };
      else { toast("Produit introuvable", "err"); location.hash = "#catalogue"; return; }
    }
    editeurFiche(el);
  };
  function listeCatalogue(el, d) {
    const P = d.produits || [];
    // 06/12 : deux collections de vêtements. Table Crew (officiels de table de marque) s'ouvre et se ferme d'une seule case :
    // elle affiche ou masque ses fiches d'un coup (champ « visible »), sans toucher à la mise en vente de chaque fiche.
    const TC = P.filter((p) => p.fiche.collection === "tc"), tcMontrees = TC.filter((p) => p.fiche.visible !== false);
    // b261 — repliée sous le tableau : Clément ne comprenait pas cette case en tête de page.
    const carteTc = TC.length ? '<details class="card cat-tc"><summary>Collection Table Crew (officiels de table de marque) : ' + (tcMontrees.length ? "affichée sur le site" : "masquée") + '</summary>' +
      '<label class="cat-l cat-case"><input type="checkbox" id="tcOuverte"' + (tcMontrees.length ? " checked" : "") + "> Afficher la collection Table Crew dans la boutique</label>" +
      '<p class="mut tiny">' + TC.length + " vêtements, dont " + tcMontrees.filter((p) => p.fiche.drop > 0).length + " affichés et en vente" + (tcMontrees.length && tcMontrees.length < TC.length ? " (" + (TC.length - tcMontrees.length) + " masqués à la main)" : "") +
      ". Case décochée : toute la collection disparaît de la boutique (page Table Crew vide, plus de bouton pour y aller). Le prix et la mise en vente de chaque fiche ne changent pas.</p></details>" : "";
    // b251 (D39, retours de Clément) — Catalogue lisible d'un coup : 4 tuiles, « + Ajouter un article », pastilles de filtre ; plus de paragraphe d'explication.
    const enVente = P.filter((p) => p.fiche.drop > 0 && p.fiche.visible !== false), masques = P.filter((p) => p.fiche.visible === false), bientot = P.filter((p) => !(p.fiche.drop > 0) && p.fiche.visible !== false);
    el.innerHTML = '<div class="ensuite' + (bientot.length ? "" : " ok") + '"><div><b>' + (bientot.length ? "Et maintenant : " + bientot.length + " article(s) affiché(s) mais pas encore en vente." : "Tous les articles affichés sont en vente.") + "</b><span>Un article a trois états : masqué (toi seul le vois), affiché sans vente (« bientôt »), en vente. Une modification est en ligne dans la minute.</span></div></div>" +
      '<div class="tiles"><div class="tile green"><b>' + enVente.length + '</b><span>En vente</span></div><div class="tile gold"><b>' + bientot.length + '</b><span>Affichés, pas en vente</span></div><div class="tile"><b>' + masques.length + '</b><span>Masqués</span></div><div class="tile navy"><b>' + P.length + '</b><span>Articles</span><small>' + new Set(P.map((p) => p.fiche.cat)).size + " rayon(s)</small></div></div>" +
      '<div class="row" style="margin:12px 0"><a class="btn pri" href="#catalogue/nouveau">+ Nouveau produit</a></div>' +
      (P.length ? '<div class="card"><div id="catT"></div></div>' + carteTc : '<div class="card"><p class="vide">Catalogue vide : le catalogue de départ (44 produits, fichier boutique_produits_depart.sql) n\'est pas encore importé dans la base. Tu peux aussi créer un produit.</p></div>');
    if (!P.length) return;
    const caseTc = el.querySelector("#tcOuverte");
    if (caseTc) caseTc.onchange = async () => {
      const montrer = caseTc.checked;
      const ok = await confirmer(montrer ? "Afficher la collection Table Crew ?" : "Masquer la collection Table Crew ?",
        montrer ? "Les " + TC.length + " vêtements Table Crew reviennent dans la boutique, avec leur mise en vente actuelle. En ligne dans la minute."
          : "Les " + TC.length + " vêtements Table Crew disparaissent de la boutique et ne peuvent plus être commandés. Les commandes déjà payées ne changent pas.",
        montrer ? "Afficher" : "Masquer", !montrer);
      if (!ok) { caseTc.checked = !montrer; return; }
      caseTc.disabled = true;
      const rates = [];
      for (const p of TC) {
        if ((p.fiche.visible !== false) === montrer) continue;
        try { await boutiqueFn("catalogue.set", { fiche: { ...p.fiche, visible: montrer }, nouveau: false }); }
        catch (e) { rates.push(p.fiche.nom[0] + " : " + (e.erreurs ? e.erreurs.join(" ") : e.message)); }
      }
      toast(rates.length ? "Non enregistré pour " + rates.length + " fiche(s) : " + rates.join(" · ") : "Collection Table Crew " + (montrer ? "affichée" : "masquée") + " ✓", rates.length ? "err" : "ok");
      cache.catalogue = null; rendus.catalogue(true);
    };
    tableau(el.querySelector("#catT"), [
      { t: "", r: (p) => { const im = premiereImage(p.fiche); return im ? '<img src="' + esc(urlImg(im)) + '" alt="" width="52" height="52" class="cat-mini">' : ""; } },
      { t: "Produit", k: (p) => p.fiche.nom[0], r: (p) => "<strong>" + esc(p.fiche.nom[0]) + '</strong><br><span class="mut tiny">' + esc((p.fiche.type || [""])[0]) + " · " + esc(p.id) + "</span>" },
      { t: "Rayon", k: (p) => p.fiche.cat, r: (p) => esc(RAYONS_CAT[p.fiche.cat] || p.fiche.cat) },
      { t: "Collection", k: (p) => nomCollection(p.fiche), r: (p) => esc(nomCollection(p.fiche)) },
      { t: "Prix", k: (p) => p.fiche.prix, cl: "num right", r: (p) => { const v = OUTILS.prixD20(Object.assign({ id: p.id }, p.fiche)); return esc(eurC(p.fiche.prix)) + (v.etat === "perte" || v.etat === "pack" ? "<br>" + badge(v.etat === "perte" ? "à perte" : "marge < " + regle("admin.atelier").marge_pack + " %", "red") : ""); } },
      { t: "Vente", k: (p) => p.fiche.drop, r: (p) => badge(VENTES[p.fiche.drop][0], VENTES[p.fiche.drop][1]) + (p.fiche.visible === false ? " " + badge("masqué", "red") : "") },
      { t: "Ordre", k: (p) => p.ordre, cl: "num right", r: (p) => esc(p.ordre) },
      { t: "Modifié", k: "maj_le", r: (p) => esc(fmt(p.maj_le)) },
      { t: "", cl: "actions", r: () => '<button class="btn sm" data-act="mod">Modifier</button> <button class="btn sm" data-act="copie">Dupliquer</button>' },
    ], P, { recherche: rechercheCourante, tri: "Ordre", sens: 1, action: (act, p) => { location.hash = act === "mod" ? "#catalogue/" + p.id : "#catalogue/copie-" + p.id; } });
  }
  // Réduit une photo avant l'envoi : 1 400 px au plus, JPEG, fond blanc (les vitrines du site fondent le blanc).
  function reduirePhoto(fichier) {
    return new Promise((ok, ko) => {
      const img = new Image(), u = URL.createObjectURL(fichier);
      img.onload = () => {
        const r = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob((b) => (b ? ok(b) : ko(new Error("Photo illisible"))), "image/jpeg", 0.86);
      };
      img.onerror = () => { URL.revokeObjectURL(u); ko(new Error("« " + fichier.name + " » n'est pas une image lisible.")); };
      img.src = u;
    });
  }
  async function envoyerPhoto(fichier, produit) {
    const b = await reduirePhoto(fichier);
    const r = await boutiqueFn("catalogue.photo", { produit, type: "image/jpeg", taille: b.size });
    const p = await fetch(r.url_envoi, { method: "PUT", headers: { "Content-Type": "image/jpeg", "x-upsert": "false", "cache-control": "max-age=31536000" }, body: b });
    if (!p.ok) throw new Error("Le stockage a refusé la photo (" + p.status + ").");
    return r.url_publique;
  }
  // Écrit une valeur dans la fiche d'après un chemin « a.b.0.c » (créé au besoin).
  function poserChemin(o, chemin, val) {
    const p = chemin.split("."); let x = o;
    for (let i = 0; i < p.length - 1; i++) { const k = p[i]; if (x[k] == null || typeof x[k] !== "object") x[k] = /^\d+$/.test(p[i + 1]) ? [] : {}; x = x[k]; }
    x[p[p.length - 1]] = val;
  }
  const decouper = (s, sep) => String(s || "").split(sep).map((x) => x.trim()).filter(Boolean);
  function editeurFiche(el) {
    const f = CAT.f, nouveau = CAT.nouveau;
    f.points = f.points || [[], []]; f.couleurs = f.couleurs || []; f.designs = f.designs || []; f.images = f.images || {}; f.surDemande = f.surDemande || []; f.fournisseur = f.fournisseur || { nom: "", ref: "" };
    const v = (x) => esc(x == null ? "" : x);
    // b237 — fournisseur choisi dans la liste (page Fournisseurs) ; un texte libre ancien reste visible « à rattacher ». Sans liste : champ texte.
    const choixFournisseur = (nom) => { const L = (OUTILS.fournisseurs && OUTILS.fournisseurs.liste()) || []; if (!L.length) return champ("fournisseur.nom", "Fournisseur", nom, { max: 60 });
      const connu = OUTILS.fournisseurs.parNom(nom);
      return '<label class="cat-l">Fournisseur<select data-c="fournisseur.nom"><option value="">— à choisir —</option>' + L.filter((x) => x.actif || (connu && x.id === connu.id)).map((x) => '<option value="' + v(x.nom) + '"' + (connu && x.id === connu.id ? " selected" : "") + ">" + esc(x.nom) + "</option>").join("") +
        (nom && !connu ? '<option value="' + v(nom) + '" selected>' + esc(nom) + " (texte libre : à rattacher)</option>" : "") + '</select><span class="mut tiny"><a href="#bqfourn">Gérer les fournisseurs</a></span></label>'; };
    const champ = (c, lib, val, o) => { o = o || {};
      return '<label class="cat-l">' + esc(lib) + (o.zone ? '<textarea data-c="' + c + '" rows="' + (o.rows || 3) + '" maxlength="' + (o.max || 300) + '">' + v(val) + "</textarea>"
        : '<input data-c="' + c + '"' + (o.type ? ' type="' + o.type + '"' : "") + (o.attr || "") + ' maxlength="' + (o.max || 60) + '" value="' + v(val) + '">') + (o.aide ? '<span class="mut tiny">' + esc(o.aide) + "</span>" : "") + "</label>"; };
    const duo = (c, lib, val, o) => '<div class="cat-duo">' + champ(c + ".0", lib + " (français)", (val || [])[0], o) + champ(c + ".1", lib + " (anglais)", (val || [])[1], Object.assign({}, o, { aide: "" })) + "</div>";
    const grille = (pref, m, tailles) => {
      if (!tailles || !tailles.length) return '<p class="mut tiny">Pas de tailles : pas de guide.</p>';
      m = m || { cols: [], l: [] };
      let h = '<div class="tbl"><table class="cat-grille"><thead><tr><th>Taille</th>' + m.cols.map((c, j) => '<th><input data-c="' + pref + ".cols." + j + '.0" value="' + v(c[0]) + '" placeholder="Nom (français)" maxlength="30"><input data-c="' + pref + ".cols." + j + '.1" value="' + v(c[1]) + '" placeholder="Nom (anglais)" maxlength="30"><select data-c="' + pref + ".cols." + j + '.2">' +
        Object.entries(LECTURES_CAT).map(([k, t]) => '<option value="' + k + '"' + (c[2] === k ? " selected" : "") + ">" + esc(t) + "</option>").join("") + '</select><button type="button" class="btn sm" data-grille="moins" data-p="' + pref + '" data-j="' + j + '">× colonne</button></th>').join("") +
        '<th><button type="button" class="btn sm" data-grille="plus" data-p="' + pref + '">+ colonne</button></th></tr></thead><tbody>';
      tailles.forEach((t, i) => { h += "<tr><th>" + esc(t) + "</th>" + m.cols.map((c, j) => '<td><input type="number" step="0.25" min="0" max="399" class="cat-nb" data-c="' + pref + ".l." + i + "." + j + '" value="' + v(((m.l || [])[i] || [])[j]) + '"></td>').join("") + "<td></td></tr>"; });
      return h + '</tbody></table></div><p class="mut tiny">Mesures du vêtement posé à plat, en cm, relevées sur la fiche du fournisseur. Une demi-largeur est doublée sur le site pour donner le tour.</p>';
    };
    const groupes = f.designs.length ? f.designs.map((d) => d.k) : ["_"];
    let photos = "";
    f.couleurs.forEach((c) => groupes.forEach((g) => {
      const l = ((f.images || {})[c.k] || {})[g] || [], att = ' data-pk="' + v(c.k) + '" data-pg="' + v(g) + '"';
      photos += '<div class="cat-ph"><h4>' + esc(c.fr || c.k) + (g !== "_" ? " · design " + esc(g) + " « " + esc((f.designs.find((d) => d.k === g) || {}).nom || "") + " »" : "") + '</h4><div class="cat-ph-l">' +
        l.map((im, i) => '<div class="cat-ph-i"><img src="' + esc(urlImg(im[0])) + '" alt="" width="120" height="120"><input data-c="images.' + c.k + "." + g + "." + i + '.1" value="' + v(im[1]) + '" placeholder="Vue : Face, Dos…" maxlength="40"><input data-c="images.' + c.k + "." + g + "." + i + '.2" value="' + v(im[2]) + '" placeholder="View: Front, Back…" maxlength="40">' +
          '<div class="row"><button type="button" class="btn sm" data-ph="haut"' + att + ' data-pi="' + i + '" title="Avancer">↑</button><button type="button" class="btn sm" data-ph="bas"' + att + ' data-pi="' + i + '" title="Reculer">↓</button><button type="button" class="btn sm danger" data-ph="suppr"' + att + ' data-pi="' + i + '" title="Retirer">×</button></div></div>').join("") +
        '<label class="btn sm cat-ajout">+ Photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden data-ajout="1"' + att + "></label></div></div>";
    }));
    const eq = f.cat === "equip";
    el.innerHTML = '<div class="row cat-barre"><a class="btn" href="#catalogue">← Catalogue</a><h2 class="cat-titre">' + esc(nouveau ? "Nouveau produit" : f.nom[0]) + "</h2>" +
      (!nouveau && f.visible !== false ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(lienSite(f.id)) + '">Voir sur la boutique ↗</a>' : "") + '<button class="btn" data-en="1" type="button">' + (localStorage.getItem("rt_admin_cat_en") === "1" ? "Masquer l'anglais" : "Afficher l'anglais") + '</button><button class="btn pri" data-sauver="1">Enregistrer</button></div>' +
      '<div id="catErr" class="cat-err" hidden></div>' +
      '<div class="card"><div class="card-head"><h3>Produit et vente</h3></div><div class="cat-g">' +
        champ("id", "Identifiant (adresse de la fiche)", f.id, { attr: nouveau ? ' placeholder="ex. tee-arbitre" data-refaire="1"' : " readonly", max: 40, aide: nouveau ? "Lettres minuscules, chiffres et tirets. Ne change plus ensuite." : "" }) +
        '<label class="cat-l">Rayon<select data-c="cat" data-refaire="1">' + Object.entries(RAYONS_CAT).map(([k, t]) => '<option value="' + k + '"' + (f.cat === k ? " selected" : "") + ">" + esc(t) + "</option>").join("") + "</select></label>" +
        (f.cat === "equip" ? "" : '<label class="cat-l">Collection<select data-c="collection"><option value="">Third Team (arbitres)</option><option value="tc"' + (f.collection === "tc" ? " selected" : "") + '>Table Crew (officiels de table)</option></select><span class="mut tiny">La page de la boutique où le vêtement s\'affiche, et le nom écrit devant lui dans les mails.</span></label>') +
        '<label class="cat-l">Vente<select data-c="drop">' + Object.entries(VENTES).filter(([k]) => k !== "2").map(([k, t]) => '<option value="' + k + '"' + (String(f.drop) === k ? " selected" : "") + ">" + esc(t[0]) + "</option>").join("") + '</select><span class="mut tiny">En vente : commandable tout de suite. Pas en vente : la fiche n\'apparaît pas dans la boutique.</span></label>' +
        champ("prix", "Prix TTC (€)", (f.prix / 100).toFixed(2).replace(".", ","), { attr: ' inputmode="decimal"', max: 10 }) +
        champ("ordre", "Ordre d'affichage", f.ordre, { type: "number", attr: ' step="10" min="0" max="9999"', max: 6, aide: "Plus petit = plus haut dans la boutique." }) +
        '<label class="cat-l cat-case"><input type="checkbox" data-c="visible"' + (f.visible !== false ? " checked" : "") + "> Afficher dans la boutique</label></div>" +
        duo("nom", "Nom", f.nom, { max: 60 }) + duo("type", "Désignation (ex. Sweat à capuche)", f.type, { max: 60 }) + "</div>" +
      '<div class="card"><div class="card-head"><h3>Textes de la fiche</h3></div>' +
        duo("accroche", "Accroche", f.accroche, { zone: true, rows: 4, max: 700 }) +
        '<div class="cat-duo">' + champ("points.0", "Points clés (français), un par ligne", (f.points[0] || []).join("\n"), { zone: true, rows: 4, max: 1200 }) + champ("points.1", "Points clés (anglais), un par ligne", (f.points[1] || []).join("\n"), { zone: true, rows: 4, max: 1200 }) + "</div>" +
        (eq ? "" : duo("compo", "Composition (obligatoire pour vendre)", f.compo, { zone: true, rows: 2, max: 300 }) + duo("soin", "Entretien", f.soin, { zone: true, rows: 2, max: 300 }) +
          duo("coupe", "Coupe (si pas de modèle femme, ex. Coupe unisexe)", f.coupe || ["", ""], { max: 140 })) + "</div>" +
      '<div class="card"><div class="card-head"><h3>Tailles et guide des tailles</h3></div>' +
        champ("tailles", "Tailles, séparées par des virgules (vide = taille unique)", (f.tailles || []).join(", "), { max: 160, attr: ' data-refaire="1"' }) + grille("mesures", f.mesures, f.tailles) + "</div>" +
      (eq ? "" : '<div class="card"><div class="card-head"><h3>Modèle femme</h3></div><label class="cat-l cat-case"><input type="checkbox" data-femme="1"' + (f.femme ? " checked" : "") + "> Ce produit existe aussi en modèle femme chez le fournisseur</label>" +
        (f.femme ? champ("femme.tailles", "Tailles du modèle femme", (f.femme.tailles || []).join(", "), { max: 160, attr: ' data-refaire="1"' }) + champ("femme.ref", "Référence femme chez le fournisseur", f.femme.ref, { max: 40 }) +
          duo("femme.compo", "Composition du modèle femme (si différente)", f.femme.compo || ["", ""], { max: 300 }) + grille("femme.mesures", f.femme.mesures, f.femme.tailles) : "") + "</div>") +
      '<div class="card"><div class="card-head"><h3>Coloris</h3><span class="sub">le premier est celui affiché par défaut</span></div><div class="tbl"><table class="cat-t"><thead><tr><th>Code</th><th>Nom (français)</th><th>Nom (anglais)</th><th>Teinte</th><th>Nom chez le fournisseur</th><th>Sur demande</th><th></th></tr></thead><tbody>' +
        f.couleurs.map((c, i) => '<tr><td><input data-c="couleurs.' + i + '.k" value="' + v(c.k) + '" maxlength="20" class="cat-code" data-refaire="1"></td><td><input data-c="couleurs.' + i + '.fr" value="' + v(c.fr) + '" maxlength="30" data-refaire="1"></td><td><input data-c="couleurs.' + i + '.en" value="' + v(c.en) + '" maxlength="30"></td><td><input type="color" data-c="couleurs.' + i + '.hex" value="' + v(/^#[0-9A-Fa-f]{6}$/.test(c.hex || "") ? c.hex : "#888888") + '"></td><td><input data-c="couleurs.' + i + '.fournisseur" value="' + v(c.fournisseur) + '" maxlength="40"></td><td><input type="checkbox" data-sd="' + i + '"' + (f.surDemande.includes(c.k) ? " checked" : "") + '></td><td><button type="button" class="btn sm danger" data-moins="couleurs" data-i="' + i + '">×</button></td></tr>').join("") +
        '</tbody></table></div><button type="button" class="btn sm" data-plus="couleurs">+ Coloris</button><p class="mut tiny">Code : lettres minuscules sans espace (ex. navy, rouge). « Sur demande » : visible mais pas commandable en ligne.</p></div>' +
      '<div class="card"><div class="card-head"><h3>Designs (marquages au choix)</h3><span class="sub">aucun design = une seule série de photos par coloris</span></div><div class="tbl"><table class="cat-t"><thead><tr><th>Code</th><th>Nom</th><th>Devant / dos (français)</th><th>Devant / dos (anglais)</th><th></th></tr></thead><tbody>' +
        f.designs.map((d, i) => '<tr><td><input data-c="designs.' + i + '.k" value="' + v(d.k) + '" maxlength="4" class="cat-code" data-refaire="1"></td><td><input data-c="designs.' + i + '.nom" value="' + v(d.nom) + '" maxlength="40" data-refaire="1"></td><td><input data-c="designs.' + i + '.desc.0" value="' + v((d.desc || [])[0]) + '" maxlength="200"></td><td><input data-c="designs.' + i + '.desc.1" value="' + v((d.desc || [])[1]) + '" maxlength="200"></td><td><button type="button" class="btn sm danger" data-moins="designs" data-i="' + i + '">×</button></td></tr>').join("") +
        '</tbody></table></div><button type="button" class="btn sm" data-plus="designs">+ Design</button></div>' +
      '<div class="card"><div class="card-head"><h3>Photos</h3><span class="sub">la 1re photo s\'affiche sur la carte ; nomme « Dos » la vue de dos pour l\'effet au survol</span></div>' +
        (nouveau && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id || "") ? '<p class="mut">Remplis d\'abord l\'identifiant du produit, puis ajoute les photos.</p>' : "") + photos +
        '<p class="mut tiny">JPEG, PNG ou WebP ; réduites automatiquement à 1 400 px avant l\'envoi. Utilise seulement des photos dont tu as les droits.</p></div>' +
      '<div class="card"><div class="card-head"><h3>Fournisseur</h3><span class="sub">pour le bon de commande, jamais affiché aux clients</span></div><div class="cat-duo">' + choixFournisseur(f.fournisseur.nom) + champ("fournisseur.ref", "Référence", f.fournisseur.ref, { max: 40 }) + "</div></div>" +
      (() => { const at = f.atelier || {}, eu = (c) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));
        const k = at.cout == null ? null : f.prix - at.cout - (at.cout_marquage || 0) - Math.round(regle("admin.atelier").emballage_cout * 100) - fraisStripe(f.prix) - Math.round(f.prix * OUTILS.compta.taux("m") / 100);   // audit 13/12 : même calcul que la règle D20
        return '<div class="card"><div class="card-head"><h3>Atelier et coûts</h3><span class="sub">pour ta marge, l\'étiquette et la fiche de flocage · jamais affiché aux clients</span></div><div class="cat-g">' +
          champ("atelier.cout", "Prix d'achat du vierge TTC (€)", eu(at.cout), { attr: ' inputmode="decimal"', max: 10 }) +
          champ("atelier.cout_marquage", "Coût du marquage (transferts, €)", eu(at.cout_marquage), { attr: ' inputmode="decimal"', max: 10 }) +
          champ("atelier.poids", "Poids emballé (g)", at.poids == null ? "" : at.poids, { type: "number", attr: ' step="10" min="1" max="10000"', max: 6, aide: "Pour choisir la bonne étiquette (tranche de poids)." }) + "</div>" +
          champ("atelier.presse", "Réglages de presse (fiche atelier)", at.presse, { max: 200, aide: "ex. DTF coton : 160 °C · 12 s · pression moyenne · pelage à froid" }) +
          champ("atelier.note", "Consignes de pose", at.note, { zone: true, rows: 2, max: 400, aide: "ex. logo cœur à 8 cm sous l'épaule gauche ; dos centré à 7 cm sous le col." }) +
          (k == null ? '<p class="mut tiny">Renseigne le prix d\'achat pour voir la marge par pièce.</p>' : '<p class="tiny">Il te reste environ <b>' + esc(eurC(k)) + "</b> par pièce vendue " + esc(eurC(f.prix)) + " (après vierge, marquage, emballage, Stripe et URSSAF ; hors port).</p>") +
          (() => { const v = OUTILS.prixD20(f); return '<p class="tiny">Règle de prix (D20) : ' + badge(v.etat === "ok" ? "respectée" : v.etat === "inconnu" ? "à vérifier" : "NON respectée", v.etat === "ok" ? "green" : v.etat === "inconnu" ? "gray" : "red") + " " + esc(v.texte) + "</p>"; })() + "</div>"; })() +
      (eq ? '<div class="card"><div class="card-head"><h3>Sifflets et équipement</h3></div>' + champ("equip.marques", "Marques, séparées par des virgules", ((f.equip || {}).marques || []).join(", "), { max: 120 }) +
        duo("equip.delai", "Délai d'expédition (obligatoire pour vendre)", (f.equip || {}).delai, { max: 200 }) + duo("equip.note", "Note sous la fiche", (f.equip || {}).note || ["", ""], { max: 200 }) +
        '<div class="tbl"><table class="cat-t"><thead><tr><th>Caractéristique (fr)</th><th>Valeur (fr)</th><th>Caractéristique (en)</th><th>Valeur (en)</th><th></th></tr></thead><tbody>' +
        ((f.equip || {}).car || []).map((r, i) => "<tr>" + [0, 1, 2, 3].map((j) => '<td><input data-c="equip.car.' + i + "." + j + '" value="' + v(r[j]) + '" maxlength="' + (j % 2 ? 120 : 40) + '"></td>').join("") + '<td><button type="button" class="btn sm danger" data-moins="car" data-i="' + i + '">×</button></td></tr>').join("") +
        '</tbody></table></div><button type="button" class="btn sm" data-plus="car">+ Caractéristique</button></div>' : "") +
      '<div class="row cat-barre"><button class="btn pri" data-sauver="1">Enregistrer</button><a class="btn" href="#catalogue">Annuler</a>' + (nouveau ? "" : '<button class="btn danger" data-supprimer="1">Supprimer ce produit</button>') + "</div>";
    // b251 — l'éditeur ne montre plus 10 cartes d'un coup : 5 étapes, une à la fois (L'essentiel · Textes · Tailles et coloris · Photos · Fabrication).
    // Le bouton Enregistrer et les erreurs restent visibles quelle que soit l'étape ; les champs restent tous dans la page (rien ne change pour la sauvegarde).
    (() => { const ETAPES = [["essentiel", "L'essentiel", /Produit et vente/], ["textes", "Textes", /Textes de la fiche/], ["tailles", "Tailles et coloris", /Tailles|Modèle femme|Coloris|Designs/], ["photos", "Photos", /Photos/], ["fab", "Fabrication et achat", /Fournisseur|Atelier|Sifflets/]];
      const cartes = [...el.querySelectorAll(":scope > .card")]; if (cartes.length < 4) return;
      cartes.forEach((c) => { const h = (c.querySelector("h3") || {}).textContent || ""; const e = ETAPES.find((x) => x[2].test(h)); c.dataset.etape = e ? e[0] : "fab"; });
      CAT.etape = CAT.etape || "essentiel";
      const nav = document.createElement("div"); nav.className = "filtres cat-etapes";
      nav.innerHTML = ETAPES.map((x, i) => '<button type="button" data-et="' + x[0] + '"' + (x[0] === CAT.etape ? ' class="on"' : "") + ">" + (i + 1) + ". " + x[1] + "</button>").join("");
      cartes[0].before(nav);
      const montrer = () => { cartes.forEach((c) => { c.hidden = c.dataset.etape !== CAT.etape; }); nav.querySelectorAll("[data-et]").forEach((b) => b.classList.toggle("on", b.dataset.et === CAT.etape)); };
      nav.querySelectorAll("[data-et]").forEach((b) => (b.onclick = () => { CAT.etape = b.dataset.et; montrer(); }));
      // Une erreur de validation ouvre l'étape du premier champ en faute (le message d'erreur cite le champ ; on cherche sa carte).
      el.ouvrirEtapeDe = (champ) => { const x = el.querySelector('[data-c="' + champ + '"]'); const c = x && x.closest(".card"); if (c && c.dataset.etape) { CAT.etape = c.dataset.etape; montrer(); } };
      montrer(); })();
    // --- lecture du formulaire dans la fiche (avant chaque changement de structure et avant l'enregistrement)
    function lire() {
      const avantC = f.couleurs.map((c) => c.k), avantD = f.designs.map((d) => d.k);
      el.querySelectorAll("[data-c]").forEach((x) => {
        const c = x.dataset.c; let val = x.type === "checkbox" ? x.checked : x.value;
        if (c === "prix") val = Math.round(parseFloat(String(val).replace(",", ".")) * 100) || 0;
        else if (c === "atelier.cout" || c === "atelier.cout_marquage") { const s = String(val).trim(), n = parseFloat(s.replace(",", ".")); val = s === "" ? null : isNaN(n) ? s : Math.round(n * 100); }   // illisible : gardé tel quel, le serveur le signale
        else if (c === "atelier.poids") val = String(val).trim() === "" ? null : parseInt(val, 10);
        else if (c === "ordre" || c === "drop") val = parseInt(val, 10) || 0;
        else if (c === "tailles" || c === "femme.tailles") val = decouper(val, /[,;]+/);
        else if (c === "points.0" || c === "points.1") val = decouper(val, /\n+/);
        else if (c === "equip.marques") val = decouper(val, /,+/);
        else if (/\.l\.\d+\.\d+$/.test(c)) val = val === "" ? null : Number(String(val).replace(",", "."));
        else if (c === "couleurs." + c.split(".")[1] + ".k") val = String(val).trim().toLowerCase();
        else if (/^designs\.\d+\.k$/.test(c)) val = String(val).trim().toUpperCase();
        poserChemin(f, c, val);
      });
      f.tailles = f.tailles && f.tailles.length ? f.tailles : null;
      // coloris ou design renommé : ses photos le suivent
      f.couleurs.forEach((c, i) => { if (avantC[i] && avantC[i] !== c.k && f.images[avantC[i]] && !f.images[c.k]) { f.images[c.k] = f.images[avantC[i]]; delete f.images[avantC[i]]; } });
      f.designs.forEach((d, i) => { if (avantD[i] && avantD[i] !== d.k) Object.values(f.images).forEach((g) => { if (g[avantD[i]] && !g[d.k]) { g[d.k] = g[avantD[i]]; delete g[avantD[i]]; } }); });
      f.surDemande = [...el.querySelectorAll("[data-sd]")].filter((x) => x.checked).map((x) => (f.couleurs[Number(x.dataset.sd)] || {}).k).filter(Boolean);
      if (f.coupe && !f.coupe[0] && !f.coupe[1]) f.coupe = null;
      if (f.femme && f.femme.compo && !f.femme.compo[0]) f.femme.compo = null;
      if (f.equip && f.equip.note && !f.equip.note[0]) f.equip.note = null;
      const ajuster = (m, n) => { if (!m || !m.cols || !m.cols.length) return null; m.l = Array.from({ length: n }, (_, i) => m.cols.map((_c, j) => ((m.l || [])[i] || [])[j] ?? null)); return m; };
      f.mesures = f.tailles ? ajuster(f.mesures, f.tailles.length) : null;
      if (f.femme) f.femme.mesures = f.femme.tailles && f.femme.tailles.length ? ajuster(f.femme.mesures, f.femme.tailles.length) : null;
    }
    const refaire = () => { const y = window.scrollY; lire(); editeurFiche(el); window.scrollTo(0, y); };
    el.querySelectorAll("[data-refaire]").forEach((x) => x.addEventListener("change", () => {
      if (x.dataset.c === "cat") { lire(); if (f.cat === "equip") { f.equip = f.equip || { marques: [], delai: ["", ""], note: null, car: [] }; f.fabrique = false; f.femme = null; } else { f.equip = null; f.fabrique = true; } const y = window.scrollY; editeurFiche(el); window.scrollTo(0, y); return; }
      refaire();
    }));
    const femme = el.querySelector("[data-femme]");
    if (femme) femme.addEventListener("change", () => { lire(); f.femme = femme.checked ? { tailles: (f.tailles || []).slice(), ref: "", compo: null, mesures: null } : null; const y = window.scrollY; editeurFiche(el); window.scrollTo(0, y); });
    el.querySelectorAll("[data-plus]").forEach((b) => b.addEventListener("click", () => {
      lire(); const t = b.dataset.plus;
      if (t === "couleurs") f.couleurs.push({ k: "coloris" + (f.couleurs.length + 1), fr: "", en: "", hex: "#888888", fournisseur: "" });
      if (t === "designs") f.designs.push({ k: String.fromCharCode(65 + f.designs.length), nom: "", desc: ["", ""] });
      if (t === "car") (f.equip.car = f.equip.car || []).push(["", "", "", ""]);
      const y = window.scrollY; editeurFiche(el); window.scrollTo(0, y);
    }));
    el.querySelectorAll("[data-moins]").forEach((b) => b.addEventListener("click", () => {
      lire(); const t = b.dataset.moins, i = Number(b.dataset.i);
      if (t === "couleurs") { const k = f.couleurs[i].k; f.couleurs.splice(i, 1); delete f.images[k]; f.surDemande = f.surDemande.filter((x) => x !== k); }
      if (t === "designs") { const k = f.designs[i].k; f.designs.splice(i, 1); Object.values(f.images).forEach((g) => delete g[k]);
        if (!f.designs.length) Object.keys(f.images).forEach((c) => { const g = f.images[c], prem = Object.keys(g)[0]; f.images[c] = prem ? { _: g[prem] } : {}; }); }
      if (t === "car") f.equip.car.splice(i, 1);
      const y = window.scrollY; editeurFiche(el); window.scrollTo(0, y);
    }));
    el.querySelectorAll("[data-grille]").forEach((b) => b.addEventListener("click", () => {
      lire(); const p = b.dataset.p, m = p === "mesures" ? (f.mesures = f.mesures || { cols: [], l: [] }) : (f.femme.mesures = f.femme.mesures || { cols: [], l: [] });
      if (b.dataset.grille === "plus") { m.cols.push(m.cols.length ? ["", "", "longueur"] : ["Demi-poitrine", "Half chest", "poitrine"]); (m.l || []).forEach((r) => r.push(null)); }
      else { const j = Number(b.dataset.j); m.cols.splice(j, 1); (m.l || []).forEach((r) => r.splice(j, 1)); }
      const y = window.scrollY; editeurFiche(el); window.scrollTo(0, y);
    }));
    el.querySelectorAll("[data-ph]").forEach((b) => b.addEventListener("click", () => {
      lire(); const l = ((f.images[b.dataset.pk] || {})[b.dataset.pg]) || [], i = Number(b.dataset.pi);
      if (b.dataset.ph === "suppr") l.splice(i, 1);
      if (b.dataset.ph === "haut" && i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]];
      if (b.dataset.ph === "bas" && i < l.length - 1) [l[i + 1], l[i]] = [l[i], l[i + 1]];
      const y = window.scrollY; editeurFiche(el); window.scrollTo(0, y);
    }));
    el.querySelectorAll("[data-ajout]").forEach((inp) => inp.addEventListener("change", async () => {
      lire();
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id || "")) { toast("Remplis d'abord l'identifiant du produit (ex. tee-arbitre).", "err"); inp.value = ""; return; }
      const k = inp.dataset.pk, g = inp.dataset.pg, fichiers = [...inp.files]; let n = 0;
      for (const fi of fichiers) {
        try { toast("Envoi de la photo " + (n + 1) + " sur " + fichiers.length + "…", ""); const url = await envoyerPhoto(fi, f.id);
          ((f.images[k] = f.images[k] || {})[g] = f.images[k][g] || []).push([url, n === 0 && !(f.images[k][g].length) ? "Face" : "", ""]); n++; }
        catch (e) { toast(e.message, "err"); }
      }
      if (n) toast(n + " photo(s) ajoutée(s) : pense à enregistrer la fiche.", "ok");
      const y = window.scrollY; editeurFiche(el); window.scrollTo(0, y);
    }));
    const erreurs = (l) => { const z = el.querySelector("#catErr"); z.innerHTML = "<b>À corriger avant d'enregistrer :</b><ul>" + l.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul>"; z.hidden = false; z.scrollIntoView({ block: "center" }); };
    // b268 (retour du 23/12 : « la création d'un produit est trop massive ») — le français seul par défaut : moitié moins de champs.
    // À l'enregistrement, un texte anglais laissé vide reprend le français (la boutique en anglais n'a pas de repli : elle afficherait du vide).
    el.classList.toggle("cat-fr", localStorage.getItem("rt_admin_cat_en") !== "1");
    const bEn = el.querySelector("[data-en]"); if (bEn) bEn.onclick = () => { const voir = localStorage.getItem("rt_admin_cat_en") !== "1"; localStorage.setItem("rt_admin_cat_en", voir ? "1" : "0"); el.classList.toggle("cat-fr", !voir); bEn.textContent = voir ? "Masquer l'anglais" : "Afficher l'anglais"; };
    if (nouveau) { const nomFr = el.querySelector('[data-c="nom.0"]'), idC = el.querySelector('[data-c="id"]');   // l'identifiant se remplit tout seul à partir du nom, tant qu'on ne l'a pas tapé soi-même
      const slug = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
      if (nomFr && idC) { let dernier = slug(nomFr.value); nomFr.addEventListener("input", () => { const n = slug(nomFr.value); if (!idC.value || idC.value === dernier) idC.value = n; dernier = n; }); } }
    el.querySelectorAll("[data-sauver]").forEach((b) => b.addEventListener("click", async () => {
      el.querySelectorAll('[data-c$=".1"]').forEach((en) => { if (!en.value.trim()) { const fr = el.querySelector('[data-c="' + en.dataset.c.slice(0, -1) + '0"]'); if (fr && fr.value.trim()) en.value = fr.value; } });
      lire();
      // b256 — vérification avant l'envoi : avec la fiche par étapes, le champ fautif peut être dans une étape repliée ; on l'ouvre.
      const pb = [];
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id || "")) pb.push("Identifiant : lettres minuscules, chiffres et tirets (ex. tee-arbitre)");
      if (!String((f.nom || [])[0] || "").trim()) pb.push("Nom (français) : obligatoire");
      if (!(Number(f.prix) > 0)) pb.push("Prix TTC : un nombre supérieur à 0");
      if (pb.length) { erreurs(pb); if (el.ouvrirEtapeDe) el.ouvrirEtapeDe(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id || "") ? "id" : !String((f.nom || [])[0] || "").trim() ? "nom.0" : "prix"); return; }
      try {
        if (!nouveau && OUTILS.seuils && OUTILS.seuils.prix(CAT.prix0, f.prix)) { const v = await OUTILS.valider({ titre: "Baisser le prix", lignes: [esc(f.nom[0]) + " : <s>" + esc(eurC(CAT.prix0)) + "</s> → <b>" + esc(eurC(f.prix)) + "</b>", "Baisse de " + Math.round((CAT.prix0 - f.prix) / CAT.prix0 * 100) + " %, en ligne dans la minute", "Vérifie la règle « aucune vente à perte »"] }); if (!v) return; }   // b219
        const r = await boutiqueFn("catalogue.set", { fiche: f, nouveau });
        toast((nouveau ? "Produit créé" : "Fiche enregistrée") + " ✓ · en ligne sur la boutique dans la minute", "ok");
        cache.catalogue = null; CAT = null; location.hash = "#catalogue"; if (!nouveau && r.fiche) FICHES[r.fiche.id] = r.fiche;
      } catch (e) { if (e.erreurs) erreurs(e.erreurs); else toast(e.message, "err"); }
    }));
    const sup = el.querySelector("[data-supprimer]");
    if (sup) sup.addEventListener("click", async () => {
      if (!(await confirmer("Supprimer « " + f.nom[0] + " »", "Le produit disparaît de la boutique et du catalogue. Les commandes déjà passées ne changent pas. Pour le retirer seulement de la vente, décoche plutôt « Afficher dans la boutique ».", "Supprimer", true))) return;
      try { await boutiqueFn("catalogue.supprimer", { id: f.id }); toast("Produit supprimé", "ok"); cache.catalogue = null; CAT = null; location.hash = "#catalogue"; } catch (e) { toast(e.message, "err"); }
    });
  }

  // =====================================================================
  // 4. CONFIGURATION
  // =====================================================================
  const CFG = {
    "pub.baremes": { titre: "Barèmes des comités", desc: "Un barème par comité (CD67, CD75…) : part fixe par catégorie (désigné, QR, interdép., amicaux) · appliqué par les moteurs sous 10 min" },
    "pub.periodes_paiement": { titre: "Échéanciers de paiement", desc: "Par comité et par ligue, par saison · appliqué sous 10 min" },
    "pub.institutions": { titre: "Expéditeurs officiels", desc: "Domaines des ligues et comités dont les mails sont reconnus (annulation d'un match sans confirmation) · appliqué sous 10 min" },
    "pub.ia": { titre: "IA", desc: "Plafond mensuel et répartition par fonction · appliqué sous 10 min" },
    "pub.textes": { titre: "Maintenance", desc: "Écran d'attente pour tous les arbitres · immédiat" },
    "pub.beta": { titre: "Bêta", desc: "Inscriptions ouvertes, nombre maximal" },
    "pub.carburant": { titre: "Carburant", desc: "Prix relevé autour du domicile de chaque arbitre (rayon, fraîcheur, carburant) · prix imposé par mois · appliqué sous 10 min" },
    "pub.mails": { titre: "Textes des e-mails", desc: "Sujet, titre et message des 4 e-mails envoyés aux arbitres (liste d'attente, demande reçue, guides, compte prêt) · immédiat" },
    "pub.app": { titre: "Application des arbitres", desc: "Fiche obligatoire (revalidation forcée), import d'historique, seuil d'alerte du stock de moteurs, accueil · immédiat" },
    "pub.fonctions_defaut": { titre: "Fonctions par défaut", desc: "Modules visibles pour un arbitre sans réglage perso (fiche → Fonctions) : Progression, e-Licence, classements · immédiat" },
  };
  const CARBS_ADM = [["", "— non précisé (E10) —"], ["e10", "SP95-E10"], ["sp95", "SP95"], ["sp98", "SP98"], ["gazole", "Gazole"], ["e85", "E85"], ["gplc", "GPL"], ["electrique", "Électrique"]];   // b86
  const LIB_FN = { ia: "IA (budget : Configuration → IA)", evaluations: "Progression (évaluations)", elicence: "e-Licence", classements: "Classements et enjeux" };   // b80
  let cfgCle = "vue", cfgQ = "", cfgVersEditeur = false;
  // b205 — PARAMÈTRES : tous les réglages au même endroit, rangés par rubrique, avec une recherche et une adresse par réglage (#config/pub.ia).
  // Deux sortes d'entrées : une valeur enregistrée (CFG : formulaire, historique, « restaurer ») ou un réglage « spécial »
  // (CFG_SPECIAUX : il dessine lui-même son contenu, ou il renvoie vers la page où il se règle). Un module peut y ajouter
  // les siens avec OUTILS.reglages.ajouter({ id, rub, ic, coul, titre, desc, mots, rendre(box) ou lien }).
  CFG["admin.seuils"] = { titre: "Seuils d'alerte", desc: "À partir de quand l'admin signale un moteur en retard ou arrêté, et un arbitre sans convocation · appliqué dans l'admin tout de suite" };
  const CFG_RUBRIQUES = [["vue", "Résumé"], ["general", "Général"], ["arbitres", "Arbitres"], ["argent", "Matchs & argent"], ["echanges", "Échanges"], ["boutique", "Boutique"], ["compta", "Comptabilité"], ["ia", "Assistant IA"], ["technique", "Technique"], ["secrets", "Clés secrètes"], ["autres", "Autres"]];
  const CFG_RUB = { "pub.textes": "general", "pub.beta": "arbitres", "pub.app": "arbitres", "pub.fonctions_defaut": "arbitres", "pub.baremes": "argent", "pub.periodes_paiement": "argent", "pub.carburant": "argent", "pub.institutions": "argent", "pub.mails": "echanges", "pub.ia": "ia", "admin.seuils": "technique" };
  const CFG_MOTS = { "pub.baremes": "indemnité km kilomètre tarif montant comité part fixe proposition", "pub.periodes_paiement": "paiement date virement délai saison ligue", "pub.carburant": "essence gazole prix litre station électrique kwh trajet",
    "pub.ia": "plafond budget dollar coût anthropic claude", "pub.textes": "maintenance pause fermer écran attente", "pub.beta": "inscription testeur ouvrir fermer places", "pub.mails": "mail e-mail texte sujet message bienvenue code",
    "pub.app": "fiche obligatoire revalider saison import historique pdf stock moteurs réserve observations support brouillon réponse", "pub.fonctions_defaut": "modules progression évaluations e-licence classements",
    "pub.institutions": "domaine ligue comité expéditeur officiel annulation", "admin.seuils": "moteur retard arrêté minutes heures 21 jours convocation alerte délai" };
  const CFG_SPECIAUX = [
    { id: "vue", rub: "vue", ic: "☷", coul: "#0B1F4D", titre: "Vue d'ensemble", desc: "L'état des réglages importants, les derniers changements, la sauvegarde", mots: "résumé état exporter importer sauvegarder restaurer", rendre: (box) => OUTILS.reglages.vue(box) },
    // b269 (retour du 24/12) : les trois entrées qui ne faisaient qu'ouvrir une autre page (boutique, bandeau, tâches automatiques) sont retirées : ce qui se règle ailleurs n'a rien à faire ici.
    { id: "rapport", rub: "ia", ic: "✉", coul: "#7C3AED", titre: "Synthèse automatique", desc: "Heure, par e-mail ou non, allumée ou éteinte", mots: "rapport automatique 23h59 synthèse e-mail quotidien", nu: true, rendre: (box) => rapportAutoCarte(box, null) },
    { id: "secrets", rub: "secrets", ic: "◈", coul: "#475569", titre: "Clés du serveur", desc: "Présentes ou absentes. Leur valeur n'est jamais affichée", mots: "secret clé token mot de passe api stripe resend anthropic", rendre: cfgSecrets },
  ];
  const CFG_HAUT = '<button type="button" class="btn sm cfg3-haut">↑ Tous les réglages</button>';   // sur téléphone seulement : l'éditeur est sous la liste
  const cfgConnu = (k) => typeof k === "string" && (Object.prototype.hasOwnProperty.call(CFG, k) || CFG_SPECIAUX.some((s) => s.id === k));
  rendus.config = async function (force, params) {
    const el = $("sec-config"), navHaut = (el.querySelector(".cfg3-nav") || {}).scrollTop || 0;   // position de la colonne des réglages, gardée d'un affichage à l'autre
    if (force || !cache.config) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.config = await admin("config.get"); }
    { let k = params && params[0]; if (k) { try { k = decodeURIComponent(k); } catch (e) { k = ""; } if (cfgConnu(k) && !(CFG_SPECIAUX.find((s) => s.id === k) || {}).lien) cfgCle = k; } }   // adresse directe d'un réglage
    if (!cfgConnu(cfgCle)) cfgCle = "vue";
    const c = cache.config, rows = c.data || [], hist = c.historique || {};
    const ligne = rows.find((r) => r.cle === cfgCle) || { cle: cfgCle, valeur: {} };
    // b97d — Réglages : tuiles par thème (icône, couleur, phrase courte), éditeur pleine largeur, barre d'enregistrement collante.
    const CFG_IC = { "pub.baremes": ["€", "#16A34A", "Paiements"], "pub.periodes_paiement": ["▦", "#16A34A", "Paiements"], "pub.institutions": ["✓", "#2563EB", "Convocations"], "pub.ia": ["✦", "#7C3AED", "IA"], "pub.textes": ["⚑", "#EA580C", "Communication"], "pub.beta": ["✚", "#2563EB", "Inscriptions"], "pub.carburant": ["⛽", "#0891B2", "Trajets"], "pub.mails": ["✉", "#EA580C", "Communication"], "pub.app": ["◉", "#0D9488", "Application"], "pub.fonctions_defaut": ["☷", "#0D9488", "Application"] };
    CFG_IC["admin.seuils"] = ["♥", "#DC2626", "Technique"];
    (OUTILS.reglages.schemas || []).forEach((x) => { CFG_IC[x.cle] = [x.ic, x.coul, ""]; });
    const court = (d) => String(d || "").split(" · ")[0];
    // b205 — colonne de gauche : la recherche, puis les réglages rangés par rubrique (une rubrique vide n'apparaît pas).
    const entrees = Object.keys(CFG).map((k) => { const ic = CFG_IC[k] || ["⚙", "#64748B", ""], r = rows.find((x) => x.cle === k);
        return { id: k, rub: CFG_RUB[k] || "autres", ic: ic[0], coul: ic[1], titre: CFG[k].titre, desc: court(CFG[k].desc), mots: CFG[k].desc + " " + (CFG_MOTS[k] || ""), pied: r ? "modifié " + fmt(r.maj_le) : "valeurs par défaut", defaut: !r }; })
      .concat(CFG_SPECIAUX.map((s) => ({ id: s.id, rub: CFG_RUBRIQUES.some((r) => r[0] === s.rub) ? s.rub : "autres", ic: s.ic || "⚙", coul: s.coul || "#64748B", titre: s.titre, desc: s.desc || "", mots: (s.desc || "") + " " + (s.mots || ""), pied: s.lien ? "ouvre « " + (ONGLETS[s.lien] || SECTIONS[s.lien] || s.lien) + " »" : "", lien: s.lien })));
    OUTILS.cfgEntrees = entrees; OUTILS.cfgRubriques = CFG_RUBRIQUES;   // b259 : la vue d'ensemble dessine les catégories et la check-list
    const nav = '<div class="cfg3-nav"><input type="search" id="cfgQ" class="cfg3-q" placeholder="Chercher un réglage (km, maintenance, plafond…)" aria-label="Chercher un réglage" value="' + esc(cfgQ) + '">' +
      CFG_RUBRIQUES.map(([rid, rnom]) => { const L = entrees.filter((e) => e.rub === rid);
        return L.length ? '<section class="cfg3-r"><h3>' + esc(rnom) + "</h3>" + L.map((e) => '<button type="button" data-k="' + esc(e.id) + '" data-mots="' + esc(sansAcc_(e.titre + " " + e.mots + " " + rnom)) + '" class="cfg2-t' + (e.id === cfgCle ? " on" : "") + '"' + (e.id === cfgCle ? ' aria-current="true"' : "") + ' style="--c:' + esc(e.coul) + '"><span class="cfg2-ic">' + esc(e.ic) + '</span><span class="cfg2-tx"><b>' + esc(e.titre) + (e.lien ? ' <span aria-hidden="true">›</span>' : "") + "</b><small>" + esc(e.desc) + "</small>" + (e.pied ? '<small class="cfg2-maj' + (e.defaut ? " warn" : "") + '">' + esc(e.pied) + "</small>" : "") + "</span></button>").join("") + "</section>" : ""; }).join("") +
      '<p class="vide cfg3-0" hidden>Aucun réglage ne correspond à cette recherche.</p></div>';
    const brancherNav = () => {
      const haut = el.querySelector(".cfg3-haut"); if (haut) haut.addEventListener("click", () => { el.querySelector(".cfg3-nav").scrollIntoView({ block: "start" }); });
      el.querySelectorAll(".cfg3-nav button[data-k]").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.k, s = CFG_SPECIAUX.find((x) => x.id === k);
        if (s && s.lien) { location.hash = "#" + s.lien; return; }
        cfgVersEditeur = true; const h = "#config/" + encodeURIComponent(k);
        if (location.hash === h) { cfgCle = k; rendus.config(false).catch(erreur); } else location.hash = h; }));
      const q = $("cfgQ"), filtrer = () => { cfgQ = q.value; const mots = sansAcc_(cfgQ).split(/\s+/).filter(Boolean); let vus = 0;
        el.querySelectorAll(".cfg3-r").forEach((r) => { let n = 0; r.querySelectorAll("button[data-k]").forEach((b) => { const ok = mots.every((m) => b.dataset.mots.includes(m)); b.hidden = !ok; if (ok) n++; }); r.hidden = !n; vus += n; });
        el.querySelector(".cfg3-0").hidden = vus > 0; };
      q.addEventListener("input", filtrer); if (cfgQ) filtrer();
      // la colonne garde sa position quand on change de réglage ; le réglage ouvert reste visible (arrivée par une adresse directe)
      const col = el.querySelector(".cfg3-nav"), on = col.querySelector(".cfg2-t.on");
      col.scrollTop = navHaut;
      if (on && col.scrollHeight > col.clientHeight) { const h = on.getBoundingClientRect(), c = col.getBoundingClientRect(); if (h.top < c.top || h.bottom > c.bottom) col.scrollTop += h.top - c.top - 60; }
      if (cfgVersEditeur) { cfgVersEditeur = false; const ed = el.querySelector(".cfg2-ed"); if (ed && matchMedia("(max-width: 900px)").matches) ed.scrollIntoView({ block: "start" }); }   // sur téléphone, l'éditeur est sous la liste
    };
    const special = CFG_SPECIAUX.find((s) => s.id === cfgCle && !s.lien);
    if (special) {
      el.innerHTML = '<div class="cfg3">' + nav + '<div class="cfg2-ed">' + CFG_HAUT + (special.nu ? '<div id="cfgSpecial"></div>' : '<div class="card"><div class="card-head cfg2-head"><span class="cfg2-ic big" style="--c:' + esc(special.coul || "#64748B") + '">' + esc(special.ic || "⚙") + '</span><div><h2>' + esc(special.titre) + '</h2><p class="mut">' + esc(special.desc || "") + '</p></div></div><div id="cfgSpecial"><p class="mut">Lecture…</p></div></div>') + "</div></div>";
      brancherNav();
      const box = $("cfgSpecial");
      try { await special.rendre(box, OUTILS); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; if (box.isConnected) box.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; }
      return;
    }
    el.innerHTML = '<div class="cfg3">' + nav +
      '<div class="cfg2-ed">' + CFG_HAUT + '<div class="card"><div class="card-head cfg2-head"><span class="cfg2-ic big" style="--c:' + ((CFG_IC[cfgCle] || [])[1] || "#64748B") + '">' + ((CFG_IC[cfgCle] || [])[0] || "⚙") + '</span><div><h2>' + esc(CFG[cfgCle].titre) + '</h2><p class="mut">' + esc(CFG[cfgCle].desc) + '</p></div><span class="sub">' + (ligne.maj_le ? "modifié " + fmt(ligne.maj_le) : "") + '</span></div><div id="cfgForm"></div>' +
      '<details class="cfg-avance"><summary class="mut tiny">Mode avancé (JSON brut)</summary><textarea id="cfgJson" rows="10"></textarea></details><p id="cfgErr" class="err tiny"></p><div class="row cfg2-save"><button class="btn pri" id="cfgSave">Enregistrer les modifications</button><button class="btn" id="cfgFormToJson">Formulaire → JSON</button><span class="mut tiny">' + (/^admin\./.test(cfgCle) ? "Appliqué dans l\'admin tout de suite." : "Appliqué dans l\'app immédiatement, dans les moteurs sous 10 minutes.") + ' Chaque modification est journalisée.</span></div></div>' +
      '<div class="card"><div class="card-head"><h3>Historique (10 dernières valeurs)</h3></div>' + ((hist[cfgCle] || []).length ? '<div class="tbl"><table><thead><tr><th>Remplacée le</th><th>Ce qui a changé (avant → après)</th><th></th></tr></thead><tbody>' + hist[cfgCle].map((h, i) => "<tr><td>" + fmt(h.maj_le) + '</td><td class="cfg-hist-v" title="' + esc(JSON.stringify(h.valeur)) + '">' + changements(cfgCle, h.valeur, i ? hist[cfgCle][i - 1].valeur : ligne.valeur) + '</td><td><button class="btn sm" data-h="' + i + '">Restaurer dans l\'éditeur</button></td></tr>').join("") + "</tbody></table></div>" : '<p class="vide">Aucune modification enregistrée</p>') + "</div></div></div>";
    brancherNav();
    const ta = $("cfgJson"); ta.value = JSON.stringify(ligne.valeur, null, 2);
    el.querySelectorAll("button[data-h]").forEach((b) => b.addEventListener("click", () => { ta.value = JSON.stringify(hist[cfgCle][Number(b.dataset.h)].valeur, null, 2); formulaire(JSON.parse(ta.value)); toast("Valeur chargée dans l'éditeur (non enregistrée)", ""); }));
    const lireJson = () => { try { const v = JSON.parse(ta.value); if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("Un objet JSON { … } est attendu"); $("cfgErr").textContent = ""; return v; } catch (e) { $("cfgErr").textContent = "JSON invalide : " + e.message; return null; } };
    // ---- formulaires dédiés ----
    const F = $("cfgForm"); let lireForm = () => lireJson();
    const num = (id, lab, v, step) => '<label class="f">' + lab + '<input type="number" step="' + (step || "0.01") + '" id="' + id + '" value="' + esc(v == null ? "" : v) + '"></label>';
    const kv = (id, titre, obj, ph) => '<div class="subtab">' + titre + '</div><div class="liste-edit" id="' + id + '">' + Object.entries(obj || {}).map(([k, v]) => '<div class="row"><input value="' + esc(k) + '" placeholder="' + esc(ph) + '"><input type="number" step="any" value="' + esc(v) + '" style="max-width:110px"><button class="btn sm" data-del>✕</button></div>').join("") + '</div><button class="btn sm" data-add="' + id + '">+ Ajouter</button>';
    const lireKv = (id) => { const o = {}; F.querySelectorAll("#" + id + " .row").forEach((r) => { const [k, v] = r.querySelectorAll("input"); if (k.value.trim()) o[k.value.trim()] = Number(v.value) || 0; }); return o; };
    const periodes = (id, titre, arr) => '<div class="subtab">' + titre + ' (début · fin · paiement le)</div><div class="liste-edit" id="' + id + '">' + (arr || []).map((p) => '<div class="row"><input type="date" value="' + esc(p.debut) + '"><input type="date" value="' + esc(p.fin) + '"><input type="date" value="' + esc(p.paiement_le) + '"><button class="btn sm" data-del>✕</button></div>').join("") + '</div><button class="btn sm" data-addp="' + id + '">+ Période</button>';
    const lirePeriodes = (id) => Array.from(F.querySelectorAll("#" + id + " .row")).map((r) => { const [a, b, c] = r.querySelectorAll("input"); return { debut: a.value, fin: b.value, paiement_le: c.value }; }).filter((p) => p.debut && p.fin);
    const chk = (id, lab, v) => '<label class="chk"><input type="checkbox" id="' + id + '"' + (v ? " checked" : "") + ">" + lab + "</label>";
    function formulaire(v) {
      v = v || {};
      if (CFG[cfgCle].schema) { lireForm = OUTILS.reglages.formulaire(F, cfgCle, Object.keys(v).length ? v : null); return; }   // b213 — formulaire fabriqué d'après admin-reglages.js
      if (cfgCle === "pub.baremes") {
        // b78e — un barème PAR COMITÉ (clé « cd67 », « cd75 »…) : part fixe en € par catégorie ; le km (A/R × 0,40 €) s'ajoute toujours.
        const cles = Object.keys(v).filter((k) => /^cd/i.test(k) && v[k] && typeof v[k] === "object");
        if (!cles.length) cles.push("cd67");
        if (!formulaire._cd || cles.indexOf(formulaire._cd) < 0) formulaire._cd = cles[0];
        const k = formulaire._cd, c = v[k] || {};
        F.innerHTML = '<div class="form-grid">' + num("bKm", "Indemnité kilométrique nationale (€/km A/R) — appliquée aux arbitres qui ont gardé 0,40", v.indemnite_km ?? 0.4, "0.01") + "</div>" + '<div class="row" style="align-items:flex-end;gap:8px;flex-wrap:wrap"><label class="f">Comité<select id="bCd">' + cles.map((x) => '<option value="' + esc(x) + '"' + (x === k ? " selected" : "") + ">" + esc(x.toUpperCase()) + "</option>").join("") + '</select></label><label class="f">Ajouter un comité<input id="bCdNew" placeholder="CD75" style="max-width:110px"></label><button class="btn sm" id="bCdAdd">+ Ajouter</button></div>' +
          '<p class="mut tiny">Indemnité d\'un match départemental = part fixe ci-dessous + km A/R × 0,40 €. Une catégorie absente : on garde le montant écrit sur la convocation' + (k === "cd67" ? " (pour le CD67, la valeur du code)" : "") + '.</p>' +
          kv("bDe", "Officiel désigné (catégorie → €)", c.designe, "Catégorie") + kv("bQr", "Jeunes qualification région, code -5 (catégorie → €)", c.qr, "Catégorie") +
          kv("bIn", "Interdépartemental, code -7 (catégorie → €)", c.interdepartemental, "Catégorie") + kv("bAm", "Amicaux / tournois (Séniors, Jeunes → €)", c.amicaux, "Séniors ou Jeunes") +
          // b204 — paiement sans échéancier daté : un délai en jours ou un jour fixe du mois suivant (comité choisi ci-dessus, puis ligues par code).
          '<div class="subtab">Paiement du comité ' + esc(k.toUpperCase()) + ' quand il n\'a pas d\'échéancier daté</div><div class="form-grid">' + num("bDj", "Jours après le match", c.delai_jours, "1") + num("bJm", "ou jour fixe du mois suivant (1 à 31)", c.jour_mois, "1") + "</div>" +
          kv("bLd", "Ligues sans échéancier daté : jours après le match (code → jours)", v.delais, "LIDF") + kv("bLj", "Ligues sans échéancier daté : jour fixe du mois suivant (code → jour)", v.jours_mois, "LIDF");
        // b204 — une proposition peut porter des montants à part et une règle de paiement (parts._plus).
        const bpGr = (o) => Object.entries(o || {}).filter(([, m]) => typeof m === "number").map(([c2, m]) => c2 + " " + m).join(" · ");
        const bpRg = (r, d) => r && r.mode === "mois" ? "le " + Number(r.jour) + " du mois suivant" : r && r.mode === "periodes" && Array.isArray(r.periodes) ? r.periodes.length + " période(s) : " + r.periodes.map((p) => (Array.isArray(p) ? p[0] + " → " + p[1] + ", payé le " + p[2] : "")).join(" ; ") : d != null ? d + " j après le match" : "—";
        const bpPl = (x) => { const p = (x.parts || {})._plus; return p && typeof p === "object" ? p : {}; };
        const bpParts = (x) => esc(bpGr(x.parts) || "—") + [["qr", "Qualif. région"], ["inter", "Interdép."], ["amicaux", "Amicaux"]].filter(([q]) => bpGr(bpPl(x)[q])).map(([q, t]) => '<br><span class="mut">' + t + " : " + esc(bpGr(bpPl(x)[q])) + "</span>").join("");
        const bpPaie = (x) => "comité : " + esc(bpRg(bpPl(x).paie_cd, x.delai_cd)) + "<br>ligue : " + esc(bpRg(bpPl(x).paie_ligue, x.delai_ligue));
        // b78f — propositions des arbitres (comités sans barème connu) : déjà utilisées par leur moteur, à valider ici.
        const bpHtml = (l) => '<div class="subtab">Barèmes proposés par les arbitres</div>' + (!l.length ? '<p class="vide">Aucune proposition</p>' : '<div class="tbl"><table><thead><tr><th>Arbitre</th><th>Comité · ligue</th><th>Montants (€)</th><th>Paiement</th><th>Statut</th><th></th></tr></thead><tbody>' + l.map((x) => '<tr><td>' + esc(nomDe(x.profil || {}, "—")) + '<br><span class="mut tiny">' + fmt(x.maj) + '</span></td><td>' + esc(String(x.cd || "—").toUpperCase() + " · " + String(x.ligue || "—").toUpperCase()) + '</td><td class="tiny">' + bpParts(x) + (x.commentaire ?'<br><span class="mut">« ' + esc(x.commentaire) + ' »</span>' : "") + '</td><td class="tiny">' + bpPaie(x) + '</td><td>' + ({ a_valider: '<span class="badge orange">à valider</span>', valide: '<span class="badge green">validé</span>', rejete: '<span class="badge red">refusé</span>' }[x.statut] || esc(x.statut)) + '</td><td>' + (x.statut === "a_valider" ? '<button class="btn sm pri" data-bpv="' + x.id + '">Valider</button> <button class="btn sm" data-bpr="' + x.id + '">Refuser</button>' : "") + "</td></tr>").join("") + "</tbody></table></div>" + '<p class="mut tiny">Valider copie les montants, les montants à part et la règle de paiement dans la configuration (les valeurs déjà saisies ici priment ; un calendrier de périodes va dans « Échéanciers de paiement »). Refuser : le moteur de l\'arbitre repasse au montant de la convocation, sinon km seuls.</p>');
        const bpBox = document.createElement("div"); bpBox.id = "bpBox"; bpBox.innerHTML = '<p class="mut tiny">Chargement des propositions…</p>';
        setTimeout(async () => { F.appendChild(bpBox);
          try { if (!cache.bp) cache.bp = (await admin("baremes_proposes.liste")).data || []; bpBox.innerHTML = bpHtml(cache.bp); } catch (e) { bpBox.innerHTML = '<p class="err tiny">' + esc(e.message) + "</p>"; }
          bpBox.addEventListener("click", async (ev) => { const bt = ev.target.closest("[data-bpv],[data-bpr]"); if (!bt) return; const id = Number(bt.dataset.bpv || bt.dataset.bpr), statut = bt.dataset.bpv ? "valide" : "rejete";
            // b200 — confirmation pour les deux choix (Refuser n'en avait pas) ; prévient que le formulaire est rechargé
            if (!(await confirmer(statut === "valide" ? "Valider la proposition" : "Refuser la proposition", (statut === "valide" ? "Copier ce barème dans la configuration ? " : "Refuser ce barème ? Le moteur de l'arbitre repassera au montant de la convocation. ") + "Les modifications non enregistrées de ce formulaire seront perdues.", statut === "valide" ? "Valider" : "Refuser", statut !== "valide"))) return;
            bt.disabled = true; try { await admin("bareme_propose.statut", { id, statut }); cache.bp = null; cache.config = null; toast(statut === "valide" ? "Barème validé et copié" : "Proposition refusée", "ok"); rendus.config(true); } catch (e) { bt.disabled = false; toast(e.message, "err"); } }); }, 0);
        // b204 — on garde les autres réglages du comité (avant, enregistrer effaçait le délai de paiement copié par « Valider »).
        const lireN = (id, min, max) => { const e = F.querySelector("#" + id), x = e && e.value !== "" ? Math.round(Number(e.value)) : null; return x != null && isFinite(x) && x >= min && x <= max ? x : null; };
        const lireLg = (id, min, max) => { const o = {}; Object.entries(lireKv(id)).forEach(([a, n]) => { const x = Math.round(Number(n)); if (/^[a-z0-9]{2,8}$/i.test(a) && x >= min && x <= max) o[a.toLowerCase()] = x; }); return o; };
        lireForm = () => { const cdv = Object.assign({}, v[k], { designe: lireKv("bDe"), qr: lireKv("bQr"), interdepartemental: lireKv("bIn"), amicaux: lireKv("bAm") }), dj = lireN("bDj", 0, 180), jm = lireN("bJm", 1, 31);
          if (dj == null) delete cdv.delai_jours; else cdv.delai_jours = dj; if (jm == null) delete cdv.jour_mois; else cdv.jour_mois = jm;
          return Object.assign({}, v, { indemnite_km: Math.min(2, Math.max(0, Number(F.querySelector("#bKm").value) || 0.4)), delais: lireLg("bLd", 0, 180), jours_mois: lireLg("bLj", 1, 31), [k]: cdv }); };
        setTimeout(() => {
          const sel = F.querySelector("#bCd"); if (sel) sel.addEventListener("change", () => { const o = lireForm(); formulaire._cd = sel.value; formulaire(o); });
          const add = F.querySelector("#bCdAdd"); if (add) add.addEventListener("click", () => { const n = F.querySelector("#bCdNew").value.trim().toLowerCase(); if (!/^cd\d{2,3}[ab]?$/.test(n)) return toast("Format attendu : CD75, CD2A…", "err"); const o = lireForm(); o[n] = o[n] || { designe: {}, qr: {}, interdepartemental: {}, amicaux: {} }; formulaire._cd = n; formulaire(o); });
        }, 0);
      } else if (cfgCle === "pub.periodes_paiement") {
        // b74 — { "2026/2027": { cd67: [[début, fin, paiement]], lrgeb: [[début, fin, à partir du]], lrgeb_marge_jours } } (dates JJ/MM/AAAA).
        const saisons = Object.keys(v).filter((s) => /^\d{4}\/\d{4}$/.test(s)).sort();
        const iso = (d) => { const m = String(d || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? m[3] + "-" + m[2] + "-" + m[1] : ""; };
        const fr = (d) => { const m = String(d || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; };
        const bloc = (id, titre, l, lib3) => '<div class="subtab">' + titre + ' (début · fin · ' + lib3 + ')</div><div class="liste-edit" id="' + id + '">' + (l || []).map((p) => '<div class="row"><input type="date" value="' + esc(iso(p[0])) + '"><input type="date" value="' + esc(iso(p[1])) + '"><input type="date" value="' + esc(iso(p[2])) + '"><button class="btn sm" data-del>✕</button></div>').join("") + '</div><button class="btn sm" data-addp="' + id + '">+ Période</button>';
        // b78e — par saison : un bloc par comité (« cd.. » : date de paiement) et par ligue (date « à partir du » + marge de virement).
        const zonesDe = (o) => Object.keys(o || {}).filter((z) => !/_marge_jours$/.test(z) && Array.isArray(o[z]));
        F.innerHTML = '<p class="mut tiny">Une saison renseignée ici remplace celle écrite dans le moteur (CD67 et LRGEB). Pour un autre comité ou une autre ligue, ajoute son code (CD75, LIDF…) : il s\'appliquera aux arbitres qui l\'ont choisi.</p>' + saisons.map((s, i) => { const zs = zonesDe(v[s]); if (!zs.length) zs.push("cd67", "lrgeb");
          return '<div class="card" data-saison="' + esc(s) + '" data-zones="' + esc(zs.join(",")) + '"><div class="card-head"><h3>Saison ' + esc(s) + "</h3></div>" + zs.map((z, j) => /^cd/.test(z)
            ? bloc("p" + i + "_" + j, "Comité " + z.toUpperCase() + " — date de paiement", v[s][z], "payé le")
            : bloc("p" + i + "_" + j, "Ligue " + z.toUpperCase() + " — date « à partir du »", v[s][z], "à partir du") + '<div class="form-grid" style="margin-top:6px">' + num("pM" + i + "_" + j, "Ligue " + z.toUpperCase() + " : marge de virement (jours)", v[s][z + "_marge_jours"] ?? 7, "1") + "</div>").join("") +
            '<div class="row" style="margin-top:8px"><input data-zadd="' + i + '" placeholder="CD75 ou LIDF" style="max-width:140px"><button class="btn sm" data-zaddb="' + i + '">+ Comité ou ligue</button></div></div>'; }).join("") +
          '<div class="row"><input id="pNew" placeholder="2027/2028" style="max-width:140px"><button class="btn sm" id="pAddS">+ Ajouter la saison</button></div>';
        const lireP = (id) => Array.from(F.querySelectorAll("#" + id + " .row")).map((r) => Array.from(r.querySelectorAll("input")).map((x) => fr(x.value))).filter((p) => p[0] && p[1] && p[2]);
        lireForm = () => { const o = {}; F.querySelectorAll("[data-saison]").forEach((c, i) => { const r = {}; c.dataset.zones.split(",").forEach((z, j) => { r[z] = lireP("p" + i + "_" + j); if (!/^cd/.test(z)) { const m = F.querySelector("#pM" + i + "_" + j); r[z + "_marge_jours"] = m ? Number(m.value) || 0 : 7; } }); o[c.dataset.saison] = r; }); return o; };
        setTimeout(() => {
          const b = F.querySelector("#pAddS"); if (b) b.addEventListener("click", () => { const s = F.querySelector("#pNew").value.trim(); if (!/^\d{4}\/\d{4}$/.test(s)) return toast("Format attendu : 2027/2028", "err"); const o = lireForm(); o[s] = o[s] || { cd67: [], lrgeb: [], lrgeb_marge_jours: 7 }; formulaire(o); });
          F.querySelectorAll("[data-zaddb]").forEach((bt) => bt.addEventListener("click", () => { const i = bt.dataset.zaddb, n = F.querySelector('[data-zadd="' + i + '"]').value.trim().toLowerCase(); if (!/^[a-z0-9]{2,8}$/.test(n)) return toast("Code attendu : CD75, LIDF…", "err"); const o = lireForm(); const s = F.querySelectorAll("[data-saison]")[Number(i)].dataset.saison; if (!o[s][n]) { o[s][n] = []; if (!/^cd/.test(n)) o[s][n + "_marge_jours"] = 7; } formulaire(o); }));
        }, 0);
      } else if (cfgCle === "pub.carburant") {
        // b79 — relevé automatique local (moteur) : stations à moins de N km, prix de moins de N jours, médiane, 1 relevé par jour → moyenne du mois.
        const carbs = [["e10", "SP95-E10"], ["sp95", "SP95"], ["sp98", "SP98"], ["gazole", "Gazole"], ["e85", "E85"], ["gplc", "GPLc"]];
        F.innerHTML = '<p class="mut tiny">Chaque moteur relève le prix une fois par jour dans les stations proches du domicile de l\'arbitre (open data du ministère de l\'Économie), prend la <b>médiane</b> et en fait la moyenne du mois. Un prix saisi par l\'arbitre dans Mon profil reste prioritaire.</p>' +
          '<div class="form-grid">' + num("cRay", "Rayon autour du domicile (km)", v.rayon_km ?? 10, "1") + num("cFr", "Prix pris en compte s\'ils ont moins de (jours)", v.fraicheur_jours ?? 7, "1") +
          '<label class="f">Carburant par défaut (véhicule sans type)<select id="cCarb">' + carbs.map(([k, l]) => '<option value="' + k + '"' + ((v.carburant || "e10") === k ? " selected" : "") + ">" + l + "</option>").join("") + "</select></label></div>" +
          '<div class="form-grid">' + num("cKwh", "Prix du kWh (véhicules électriques, €)", v.prix_kwh ?? 0.25, "0.001") + "</div>" +
          '<p class="mut tiny">b86 : chaque véhicule a son carburant (Mon profil de l\'arbitre, ou fiche → Moteur). Le moteur relève tous les carburants autour du domicile ; un mois sans relevé = prix E10 × rapport mesuré localement.</p>' +
          kv("cForce", "Prix imposé à tous pour un mois (AAAA-MM → €/L, en équivalent E10) — remplace le relevé automatique", v.force, "2026-11") +
          '<p class="mut tiny">Moins de 3 stations dans le rayon : le moteur élargit à 15 puis 25 km.</p>';
        lireForm = () => { const f = lireKv("cForce"), force = {}; Object.keys(f).forEach((k) => { if (/^\d{4}-\d{2}$/.test(k) && f[k] > 0.5 && f[k] < 4) force[k] = f[k]; });
          return { carburant: F.querySelector("#cCarb").value, prix_kwh: Math.min(1.5, Math.max(0.05, Number(F.querySelector("#cKwh").value) || 0.25)), rayon_km: Math.min(50, Math.max(3, Number(F.querySelector("#cRay").value) || 10)), fraicheur_jours: Math.min(30, Math.max(1, Number(F.querySelector("#cFr").value) || 7)), force }; };
      } else if (cfgCle === "pub.fonctions_defaut") {
        F.innerHTML = '<div class="row">' + ["ia", "evaluations", "elicence", "classements"].map((k) => chk("fd_" + k, LIB_FN[k] || k, v[k])).join("") + "</div>";
        lireForm = () => { const o = {}; ["ia", "evaluations", "elicence", "classements"].forEach((k) => (o[k] = F.querySelector("#fd_" + k).checked)); return o; };
      } else if (cfgCle === "pub.ia") {
        // b74 — même structure que le moteur (Ia.gs) : plafond en $ par moteur et par mois, part de chaque fonction en % (total ≤ 100).
        F.innerHTML = '<div class="form-grid">' + num("iaMax", "Plafond mensuel par arbitre (USD)", v.plafond_usd ?? 30) + "</div>" + kv("iaB", "Part du plafond par fonction (%) — convocations, evaluations, reglement, rapports, autre", v.budget_pct, "Fonction") + '<p class="mut tiny">Les convocations ne sont jamais bloquées, même au-delà de leur part.</p>';
        lireForm = () => ({ plafond_usd: Number(F.querySelector("#iaMax").value) || 0, budget_pct: lireKv("iaB") });
      } else if (cfgCle === "pub.app") {
        // b97 — réglages de l'app arbitre, lus à chaque connexion.
        const d = (x) => esc(x || "");
        F.innerHTML = '<h3 class="cfg-h">Fiche arbitre</h3><div class="row">' + chk("apFiche", "Fiche à jour obligatoire à la connexion (niveau, comité, ligue, téléphone)", v.fiche_obligatoire !== false) + chk("apSaison", "Redemander automatiquement la fiche à chaque nouvelle saison (1er août)", v.revalider_saison !== false) + "</div>" +
          '<div class="form-grid"><label class="f">Redemander la validation aux fiches validées avant le<input type="date" id="apFicheAvant" value="' + d(v.fiche_revalider_avant) + '"></label></div><p class="mut tiny">Exemple : nouvelle saison ou nouveaux niveaux → mets la date du jour, tout le monde revalide à sa prochaine connexion.</p>' +
          '<h3 class="cfg-h">Import d\'historique</h3><div class="row">' + chk("apImp", "Les arbitres peuvent déposer leurs anciennes convocations (PDF) depuis l'app", v.import_historique !== false) + "</div>" +
          '<div class="form-grid">' + num("apImpMax", "Nombre maximal de PDF par envoi", v.import_max ?? 400, "1") + "</div>" +
          '<h3 class="cfg-h">Moteurs en réserve</h3><div class="form-grid">' + num("apStock", "Alerte quand il reste au plus … moteur(s) libre(s)", v.stock_seuil ?? 2, "1") + "</div>" +
          '<h3 class="cfg-h">Accueil</h3><div class="row">' + chk("apObs", "Afficher la carte « Mes observations » sur l'accueil", !!v.accueil_observations) + "</div>" +
          '<h3 class="cfg-h">Assistance par IA (boîte mail)</h3><div class="form-grid"><label class="f">Quand un arbitre écrit à la boîte mail<select id="apSupport">' +
          [["brouillon", "L'IA prépare un brouillon de réponse, je valide (conseillé)"], ["auto", "L'IA répond seule quand elle est sûre, sinon brouillon"], ["off", "Rien : je réponds moi-même"]].map((o) => '<option value="' + o[0] + '"' + ((v.support_ia || "brouillon") === o[0] ? " selected" : "") + ">" + o[1] + "</option>").join("") +
          '</select></label></div><p class="mut tiny">Réponses tirées de la FAQ. Les messages à rgpd@, les réclamations et les cas particuliers restent toujours pour toi (libellé Referee Tracker/Support).</p>';
        lireForm = () => ({ fiche_obligatoire: F.querySelector("#apFiche").checked, revalider_saison: F.querySelector("#apSaison").checked, fiche_revalider_avant: F.querySelector("#apFicheAvant").value || "", import_historique: F.querySelector("#apImp").checked,
          import_max: Math.max(1, Number(F.querySelector("#apImpMax").value) || 400), stock_seuil: Math.max(0, Number(F.querySelector("#apStock").value) || 0), accueil_observations: F.querySelector("#apObs").checked, support_ia: F.querySelector("#apSupport").value });
      } else if (cfgCle === "pub.beta") {
        // b285 — « par_heure » (moteur central, 25/12) : comptes créés tout seuls par heure avant la liste d'attente ; 8 si vide. Avant, enregistrer ici l'effaçait.
        F.innerHTML = '<div class="form-grid">' + num("btMax", "Nombre maximal de places", v.max ?? 10, "1") + num("btH", "Comptes créés tout seuls par heure (8 si vide)", v.par_heure ?? "", "1") + '</div><div class="row">' + chk("btOuv", "Inscriptions ouvertes", v.ouvert) + '</div><p class="mut tiny">Au-delà du nombre par heure, les demandes vont en liste d\'attente. Monte-le avant une ouverture à beaucoup d\'arbitres d\'un coup.</p>';
        lireForm = () => { const o = Object.assign({}, v, { max: Number(F.querySelector("#btMax").value) || 0, ouvert: F.querySelector("#btOuv").checked }), h = Math.round(Number(F.querySelector("#btH").value));
          if (h >= 1 && h <= 10000) o.par_heure = h; else delete o.par_heure; return o; };
      } else if (cfgCle === "pub.institutions") {
        // b204 — domaines officiels des autres ligues et comités, en plus des trois écrits dans le moteur. Jamais une messagerie grand public.
        const GP = /^(gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|orange|wanadoo|free|sfr|neuf|club-internet|laposte|bbox|icloud|me|mac|gmx|proton|protonmail|pm|aol|numericable|cegetel|aliceadsl|alice|tutanota|zoho|mail|yandex)\.[a-z]{2,4}(\.[a-z]{2})?$/i;
        const ligneDom = (d) => '<div class="row"><input value="' + esc(d || "") + '" placeholder="basket35.fr" autocapitalize="none" spellcheck="false"><button class="btn sm" data-del>✕</button></div>';
        F.innerHTML = '<p class="mut tiny">Un mail authentifié venant d\'un de ces domaines peut annuler un match sans demander confirmation à l\'arbitre. Sont toujours reconnus, sans les ajouter : la fédération, la ligue du Grand Est et le comité du Bas-Rhin. N\'ajoute que le domaine officiel d\'une ligue ou d\'un comité (ce qui suit le @), jamais gmail, orange ou une autre messagerie grand public. Sans ajout, rien n\'est cassé : l\'arbitre confirme lui-même l\'annulation.</p>' +
          '<div class="subtab">Domaines ajoutés</div><div class="liste-edit" id="inDom">' + (Array.isArray(v.domaines) ? v.domaines : []).map(ligneDom).join("") + '</div><button class="btn sm" id="inAdd">+ Domaine</button>';
        setTimeout(() => { const b = F.querySelector("#inAdd"); if (b) b.addEventListener("click", () => F.querySelector("#inDom").insertAdjacentHTML("beforeend", ligneDom(""))); }, 0);
        lireForm = () => { const l = []; let refus = "";
          F.querySelectorAll("#inDom input").forEach((i) => { const d = String(i.value || "").trim().toLowerCase().replace(/^.*@/, ""); if (!d) return;
            if (d.length > 60 || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) refus = "« " + d + " » n'est pas un domaine valide (exemple : basket35.fr)";
            else if (GP.test(d)) refus = "« " + d + " » est une messagerie grand public : refusé";
            else if (l.indexOf(d) < 0) l.push(d); });
          $("cfgErr").textContent = refus; return refus ? null : { domaines: l }; };
      } else if (cfgCle === "pub.mails") {
        // b85 — 4 modèles. Vide = texte d'origine. Le message s'ajoute sous « Bonjour Prénom, » ; code, liens et mode d'emploi restent automatiques.
        const MODS = [["attente", "Liste d'attente", "Referee Tracker — ta demande est sur liste d'attente", "Ta demande est sur liste d'attente", "{prenom}"],
          ["recue", "Demande reçue", "Referee Tracker — nous configurons ton compte", "Nous configurons ton compte", "{prenom}"],
          ["guides", "Guide et manuel (PDF joints)", "Referee Tracker — ton guide de démarrage et ton manuel", "Ton guide et ton manuel", "{prenom}"],
          ["compte_pret", "Compte prêt (code de 1re connexion)", "Ton compte Referee Tracker est prêt", "Ton compte est prêt !", "{prenom} {code} {adresse}"]];
        F.innerHTML = '<p class="mut tiny">Laisse un champ vide pour garder le texte d\'origine. Texte simple, sans HTML ; une ligne vide = nouveau paragraphe. Le code, les boutons, les liens des PDF et le mode d\'emploi du transfert sont toujours ajoutés automatiquement.</p>' +
          MODS.map(([k, t, sj, ti, vars]) => { const o = v[k] || {}; return '<div class="card" data-mail="' + k + '"><div class="card-head"><h3>' + esc(t) + '</h3><span class="sub">variables : ' + esc(vars) + "</span></div>" +
            '<div class="form-grid"><label class="f">Sujet<input data-c="sujet" maxlength="140" value="' + esc(o.sujet || "") + '" placeholder="' + esc(sj) + '"></label><label class="f">Titre dans le mail<input data-c="titre" maxlength="80" value="' + esc(o.titre || "") + '" placeholder="' + esc(ti) + '"></label></div>' +
            '<label class="f">Message ajouté sous « Bonjour {prenom}, »<textarea data-c="message" rows="3" maxlength="1500" style="font-family:inherit" placeholder="Ex. : Merci de faire partie des premiers testeurs !">' + esc(o.message || "") + "</textarea></label></div>"; }).join("");
        lireForm = () => { const o = {}; F.querySelectorAll("[data-mail]").forEach((c) => { const m = {}; c.querySelectorAll("[data-c]").forEach((x) => { const t = x.value.trim(); if (t) m[x.dataset.c] = t; }); if (Object.keys(m).length) o[c.dataset.mail] = m; }); return o; };
      } else if (cfgCle === "pub.textes") {
        // b81 — bandeau programmable (début / fin, style) + écran de maintenance personnalisable.
        const dt = (x) => (x ? String(x).slice(0, 16) : "");
        // b157 — le bandeau se règle dans Communication › Dans l'app ; ici, seulement la maintenance.
        F.innerHTML = '<p class="mut tiny">Le bandeau affiché aux arbitres se règle dans <b>Communication › Dans l\'app</b>.</p>' +
          '<div class="row" style="margin-top:8px">' + chk("tMaint", "Mode maintenance (l'app affiche un écran d'attente à tous, l'admin reste accessible)", v.maintenance) + "</div>" +
          '<label class="f">Texte de l\'écran de maintenance (vide = texte standard)<textarea id="tMaintTxt" rows="2" maxlength="300" style="font-family:inherit">' + esc(v.maintenance_texte || "") + "</textarea></label>";
        lireForm = () => Object.assign({}, v, { maintenance: F.querySelector("#tMaint").checked, maintenance_texte: F.querySelector("#tMaintTxt").value.trim() });   // b157 — garde les réglages du bandeau
      } else if (cfgCle === "admin.seuils") {
        // b205 — délais d'alerte de l'admin (avant écrits en dur dans le code). Hors limites : refusé ici, et la valeur d'origine s'applique.
        const S = [["moteur_retard_min", "Moteur « en retard » après", "minutes sans nouvelles", "Page Moteurs : le moteur passe à l'orange. Un moteur se signale une fois par heure, donc pas moins de 60 à 75 minutes."],
          ["moteur_arrete_min", "Moteur « arrêté » après", "minutes sans nouvelles", "Page Moteurs : le moteur passe au rouge."],
          ["moteur_marche_min", "Moteur compté « en marche » pendant", "minutes après son dernier passage", "Accueil et Indicateurs : nombre de moteurs en marche. Au-delà, un point « moteur sans nouvelles » arrive dans la liste « À faire »."],
          ["moteur_critique_min", "Ce point devient « critique » après", "minutes sans nouvelles", "Liste « À faire » : il passe de « à faire vite » à « critique » (un point critique ne peut pas être remis à plus tard)."],
          ["sans_convoc_jours", "Arbitre « sans convocation » après", "jours", "Page Analyses. Le rappel automatique envoyé aux arbitres garde son propre délai de 21 jours, sur le serveur."]];
        F.innerHTML = '<p class="mut tiny">Ces délais règlent ce que l\'admin te signale. Ils ne changent rien pour les arbitres ni pour les moteurs.</p>' +
          S.map(([k, lab, unite, aide]) => '<div class="cfg-seuil">' + num("se_" + k, esc(lab) + ' <span class="mut tiny">(' + esc(unite) + " · d\'origine : " + SEUILS_DEFAUT[k] + " · de " + SEUILS_BORNES[k][0] + " à " + SEUILS_BORNES[k][1] + ")</span>", v[k] ?? SEUILS_DEFAUT[k], "1") + '<p class="mut tiny">' + esc(aide) + "</p></div>").join("");
        lireForm = () => { const o = {}; let pb = "";
          S.forEach(([k, lab]) => { const e = F.querySelector("#se_" + k), n = Math.round(Number(e.value)), B = SEUILS_BORNES[k]; if (e.value.trim() === "" || !Number.isFinite(n) || n < B[0] || n > B[1]) pb = pb || lab + " : un nombre entre " + B[0] + " et " + B[1]; o[k] = n; });
          if (!pb && o.moteur_arrete_min <= o.moteur_retard_min) pb = "« Arrêté » doit venir après « en retard »";
          if (!pb && o.moteur_critique_min <= o.moteur_marche_min) pb = "« Critique » doit venir après la fin de « en marche »";
          $("cfgErr").textContent = pb; return pb ? null : o; };
      } else {
        // b88l — formulaire AUTOMATIQUE pour toutes les autres clés : oui/non, nombres, textes, listes, sous-blocs (2 niveaux). Plus de JSON à taper.
        const lib = (k) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
        const champ = (chemin, k, x) => {
          const id = "cfa_" + chemin.join("__");
          if (typeof x === "boolean") return '<label class="chk"><input type="checkbox" data-cfa="' + esc(chemin.join(".")) + '" data-t="b"' + (x ? " checked" : "") + ">" + esc(lib(k)) + "</label>";
          if (typeof x === "number") return '<label class="f">' + esc(lib(k)) + '<input type="number" step="any" data-cfa="' + esc(chemin.join(".")) + '" data-t="n" value="' + esc(x) + '"></label>';
          if (Array.isArray(x) && x.every((y) => typeof y !== "object")) return '<label class="f">' + esc(lib(k)) + ' <span class="mut tiny">(séparés par des virgules)</span><input data-cfa="' + esc(chemin.join(".")) + '" data-t="a" value="' + esc(x.join(", ")) + '"></label>';
          if (x && typeof x === "object" && !Array.isArray(x) && chemin.length < 3) return '<fieldset class="cfa-bloc"><legend>' + esc(lib(k)) + "</legend>" + Object.entries(x).map(([k2, y]) => champ(chemin.concat(k2), k2, y)).join("") + "</fieldset>";
          if (x && typeof x === "object") return '<label class="f">' + esc(lib(k)) + ' <span class="mut tiny">(structure complexe : mode avancé)</span><input disabled value="' + esc(JSON.stringify(x).slice(0, 80)) + '…"></label>';
          return '<label class="f">' + esc(lib(k)) + (String(x || "").length > 60 ? '<textarea rows="3" data-cfa="' + esc(chemin.join(".")) + '" data-t="s">' + esc(x == null ? "" : x) + "</textarea>" : '<input data-cfa="' + esc(chemin.join(".")) + '" data-t="s" value="' + esc(x == null ? "" : x) + '">') + "</label>";
        };
        F.innerHTML = Object.keys(v).length ? '<div class="form-grid cfa">' + Object.entries(v).map(([k, x]) => champ([k], k, x)).join("") + "</div>" : '<p class="mut">Aucune valeur pour cette clé : utilise le mode avancé pour en créer une.</p>';
        lireForm = () => {
          const o = JSON.parse(JSON.stringify(v));
          F.querySelectorAll("[data-cfa]").forEach((e) => {
            const ch = e.getAttribute("data-cfa").split("."), t = e.getAttribute("data-t"); let cur = o;
            for (let i = 0; i < ch.length - 1; i++) cur = cur[ch[i]];
            cur[ch[ch.length - 1]] = t === "b" ? e.checked : t === "n" ? Number(e.value) : t === "a" ? e.value.split(",").map((y) => y.trim()).filter(Boolean) : e.value;
          });
          return o;
        };
      }
      F.querySelectorAll("button[data-add]").forEach((b) => b.addEventListener("click", () => F.querySelector("#" + b.dataset.add).insertAdjacentHTML("beforeend", '<div class="row"><input placeholder="Niveau"><input type="number" step="any" value="0" style="max-width:110px"><button class="btn sm" data-del>✕</button></div>')));
      F.querySelectorAll("button[data-addp]").forEach((b) => b.addEventListener("click", () => F.querySelector("#" + b.dataset.addp).insertAdjacentHTML("beforeend", '<div class="row"><input type="date"><input type="date"><input type="date"><button class="btn sm" data-del>✕</button></div>')));
      F.addEventListener("click", (e) => { const d = e.target.closest("button[data-del]"); if (d) d.closest(".row").remove(); });
    }
    formulaire(ligne.valeur);
    ta.addEventListener("change", () => { const v = lireJson(); if (v) formulaire(v); });
    $("cfgFormToJson").addEventListener("click", () => { const v = lireForm(); if (v) { ta.value = JSON.stringify(v, null, 2); $("cfgErr").textContent = ""; } });
    $("cfgSave").addEventListener("click", async () => {
      const fromForm = lireForm(); const avance = el.querySelector(".cfg-avance") && el.querySelector(".cfg-avance").open;
      const v = avance && ta.value.trim() ? lireJson() : fromForm; if (!v) return;
      if (JSON.stringify(v) !== JSON.stringify(fromForm) && !(await confirmer("Enregistrer la configuration", "Le JSON brut diffère du formulaire : c'est le <strong>JSON</strong> qui sera enregistré. Continuer ?", "Enregistrer"))) return;
      else if (JSON.stringify(v) === JSON.stringify(fromForm) && !(await confirmer("Enregistrer la configuration", "Enregistrer « " + esc(CFG[cfgCle].titre) + " » ? La valeur actuelle est conservée dans l'historique" + (/^admin\./.test(cfgCle) ?" et l'admin applique la nouvelle tout de suite." : " et l'app lira la nouvelle immédiatement."), "Enregistrer"))) return;
      const bt = $("cfgSave"); if (bt.disabled) return; bt.disabled = true;   // b200 — pas de double enregistrement
      try { await admin("config.set", { cle: cfgCle, valeur: v }); toast("Configuration enregistrée", "ok");
        if (CFG[cfgCle].schema) { OUTILS.reglages.oublierIci(cfgCle); OUTILS.reglages.appliquer(cfgCle, v); }
        if (cfgCle === "admin.seuils") { seuilsAppliquer(v); cache.cockpit = cache.cockpitAL = cache.moteurs = cache.tech = null; }   // b205 : les pages recalculent avec les nouveaux seuils
        cache.config = null; cache.journal = null; rendus.config(true); }
      catch (e) {
        if (/Clé de configuration inconnue/.test(e.message) && OUTILS.reglages.garderIci(cfgCle, v)) { toast("Réglage appliqué sur cet appareil (le serveur ne le connaît pas encore)", "ok"); rendus.config(false).catch(erreur); return; }
        toast(/Clé de configuration inconnue/.test(e.message) ? "Pas encore possible : le serveur ne connaît pas ce réglage. Il le connaîtra à la prochaine mise à jour du serveur." : e.message, "err"); bt.disabled = false; }
    });
  };
  // b205 — Paramètres › Clés du serveur. Le serveur donne, pour une liste fermée, le nom de chaque clé, à quoi elle sert et
  // « présente » ou « absente » : aucune valeur ne passe par le navigateur, et ce fichier (public) ne contient aucun nom de clé.
  async function cfgSecrets(box) {
    let j = null, raison = "";
    try { j = await admin("secrets.etat"); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; raison = /Action inconnue/.test(e.message) ? "serveur" : e.message; }
    if (!box.isConnected) return;
    const L = j && Array.isArray(j.cles) ? j.cles : [], nAbs = L.filter((x) => x.present === false).length;
    box.innerHTML = '<p class="mut tiny">Les clés restent sur le serveur (Supabase › Edge Functions › Secrets). Cette page dit seulement si elles y sont : leur valeur n\'est jamais lue ni affichée ici, et on ne peut pas les changer depuis l\'admin. Une clé absente n\'est un problème que si la fonction qu\'elle sert est en ligne.</p>' +
      (raison === "serveur" ? '<div class="card au-note"><b>État pas encore lisible.</b> Le serveur de l\'admin doit d\'abord recevoir sa mise à jour (faite avec ton accord, à la publication). La liste des clés s\'affichera ensuite ici.</div>' : raison ? '<p class="err">Lecture impossible : ' + esc(raison) + "</p>" : "") +
      (L.length ? '<ul class="cfg-cles">' + L.map((x) => "<li><div><code>" + esc(x.nom) + "</code><small>Pour " + esc(x.role || "une fonction du serveur") + "</small></div>" + (x.present === true ? badge("présente", "green") : x.present === false ? badge("absente", "orange") : badge("inconnu", "gray")) + "</li>").join("") + "</ul>" +
        '<p class="mut tiny">' + (nAbs ? nAbs + " clé" + (nAbs > 1 ? "s absentes" : " absente") + " sur " + L.length + "." : "Les " + L.length + " clés sont présentes.") + " Lu à l\'instant sur le serveur.</p>" : "");
  }

  // =====================================================================
  // 5. TICKETS
  // =====================================================================
  let filtreTk = "", filtreTkUser = "";
  rendus.tickets = async function (force, params) {
    const el = $("sec-tickets");
    if (params && params[0]) { filtreTkUser = params[0]; history.replaceState(null, "", "#tickets"); }
    if (force || !cache.tickets) el.innerHTML = '<p class="mut">Chargement…</p>';
    await Promise.all([   // b200 — ensemble
      force || !cache.tickets ? admin("tickets.liste").then((j) => { cache.tickets = j.data || []; }) : null,
      !cache.arbitres ? admin("arbitres.liste").then((j) => { cache.arbitres = j.data || []; }, () => {}) : null,
    ]);
    const l = cache.tickets, arb = (id) => (cache.arbitres || []).find((a) => a.id === id);
    compter("tickets", l.filter((t) => t.statut !== "Fermé").length || "");
    // b265 — tickets mis en avant (retour de Clément) : ce qui attend, la gravité, et le rappel que l'IA prépare la réponse.
    const ouverts = l.filter((t) => (t.statut || "Ouvert") === "Ouvert"), bloquants = ouverts.filter((t) => /bloquant|critique|haute/i.test(t.gravite || ""));
    el.innerHTML = (ouverts.length ? '<div class="ensuite' + (bloquants.length ? " urg" : "") + '"><div><b>Et maintenant : ' + ouverts.length + " ticket(s) à lire" + (bloquants.length ? ", dont " + bloquants.length + " bloquant(s)" : "") + ".</b><span>Ouvre un ticket : le bouton « ✦ Préparer la réponse » demande un brouillon à l\'IA, tu relis et tu envoies.</span></div></div>" : '<div class="ensuite ok"><div><b>Aucun ticket en attente.</b><span>Les arbitres écrivent depuis l\'app, rubrique « Signaler un problème ».</span></div></div>') +
      '<div class="tiles"><div class="tile ' + (ouverts.length ? "orange" : "green") + '"><b>' + ouverts.length + '</b><span>Ouverts</span></div><div class="tile ' + (bloquants.length ? "red" : "") + '"><b>' + bloquants.length + '</b><span>Bloquants</span><small>à traiter sous 24 h</small></div><div class="tile"><b>' + l.filter((t) => t.statut === "En cours").length + '</b><span>En cours</span></div><div class="tile green"><b>' + l.filter((t) => t.statut === "Fermé").length + '</b><span>Fermés</span></div></div>' +
      '<div class="toolbar"><span class="pill' + (!filtreTk ? " on" : "") + '" data-f="">Tous (' + l.length + ")</span>" + ["Ouvert", "En cours", "Fermé"].map((s) => '<span class="pill' + (filtreTk === s ? " on" : "") + '" data-f="' + s + '">' + s + " (" + l.filter((t) => (t.statut || "Ouvert") === s).length + ")</span>").join("") +
      '<select id="tkUser" aria-label="Arbitre concerné"><option value="">Tous les arbitres</option>' + (cache.arbitres || []).map((a) => '<option value="' + a.id + '"' + (a.id === filtreTkUser ? " selected" : "") + ">" + esc(nomDe(a.profil, a.email)) + "</option>").join("") + '</select><span class="sp"></span><button class="btn sm" id="btnCsvTk">CSV</button></div><div id="tblTk"></div>';
    el.querySelectorAll(".pill").forEach((p) => p.addEventListener("click", () => { filtreTk = p.dataset.f; rendus.tickets(false); }));
    $("tkUser").addEventListener("change", (e) => { filtreTkUser = e.target.value; rendus.tickets(false); });
    $("btnCsvTk").addEventListener("click", () => csv([["date", "arbitre", "categorie", "gravite", "onglet", "description", "statut", "reponse"]].concat(l.map((t) => { const a = arb(t.user_id); return [t.created_at, a ? nomDe(a.profil, a.email) : t.user_id, t.categorie, t.gravite, t.onglet, t.description, t.statut, t.reponse]; })), "tickets.csv"));
    const grav = (g) => badge(g || "—", /bloquant|critique|haute/i.test(g || "") ? "red" : /moyen|gênant/i.test(g || "") ? "orange" : "");
    // b236 — échéance : 24 h pour un bloquant, sinon le délai de Paramètres › Arbitres à relancer (« ticket en attente après », 48 h par défaut).
    const echeance = (t) => (t.statut === "Fermé" ? Infinity : Date.parse(t.created_at) + (/bloquant|critique/i.test(t.gravite || "") ? 24 : regle("admin.suivi").ticket_h) * 36e5);
    const echeanceHtml = (t) => { const e = echeance(t); if (e === Infinity) return '<span class="mut">—</span>'; const h = (e - Date.now()) / 36e5;
      return badge(h < 0 ? "en retard de " + depuis(new Date(e).toISOString()).replace(/^il y a /, "") : "avant le " + new Date(e).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }), h < 0 ? "red" : h < 12 ? "orange" : ""); };
    tableau($("tblTk"), [
      { t: "Date", k: "created_at", r: (t) => fmt(t.created_at) + (t.id_ref ? '<br><span class="mono mut tiny">' + esc(t.id_ref) + "</span>" : "") },
      { t: "Arbitre", k: (t) => { const a = arb(t.user_id); return a ? nomDe(a.profil, a.email) : t.user_id; }, r: (t) => { const a = arb(t.user_id); return a ? '<a href="#arbitres/' + a.id + '">' + esc(nomDe(a.profil, a.email)) + "</a>" : '<span class="mono tiny">' + esc(t.user_id) + "</span>"; } },
      { t: "Type", k: "categorie", r: (t) => esc(t.categorie || "—") + (t.onglet ? '<br><span class="mut tiny">' + esc(t.onglet) + "</span>" : "") },
      { t: "Gravité", k: "gravite", r: (t) => grav(t.gravite) },
      { t: "À traiter avant", k: echeance, r: echeanceHtml },
      { t: "Description", r: (t) => "<div style=\"max-width:380px;white-space:pre-wrap\">" + esc(t.description || "") + "</div>" + (t.appareil ? '<span class="mut tiny">' + esc(appareilCourt(t.appareil)) + "</span>" : "") },
      { t: "Réponse", r: (t) => (t.reponse ? '<div style="max-width:300px;white-space:pre-wrap"><i>' + esc(t.reponse) + "</i></div>" : '<span class="mut">—</span>') },
      { t: "Statut", k: (t) => t.statut || "Ouvert", r: (t) => badgeStatut(t.statut || "Ouvert") },
      { t: "", cl: "actions", r: (t) => '<button class="btn sm pri" data-act="rep">Répondre</button>' + (t.statut !== "Fermé" ? '<button class="btn sm" data-act="fermer">Fermer</button>' : '<button class="btn sm" data-act="rouvrir">Rouvrir</button>') },
    ], l, { recherche: rechercheCourante, tri: "À traiter avant", sens: 1, filtre: (t) => (!filtreTk || (t.statut || "Ouvert") === filtreTk) && (!filtreTkUser || t.user_id === filtreTkUser), texte: (t) => { const a = arb(t.user_id); return [t.categorie, t.gravite, t.description, t.reponse, t.statut, a && nomDe(a.profil, a.email)].join(" ").toLowerCase(); },
      action: async (act, t) => {
        try {
          if (act === "rep") {
            dialogue("Répondre au ticket #" + t.id, '<p class="mut">' + esc(t.categorie || "") + " · " + esc(t.gravite || "") + "</p><p style=\"white-space:pre-wrap\">" + esc(t.description || "") + '</p><div class="row tk-aide"><button class="btn sm" type="button" id="tkIa">✦ Préparer la réponse</button><select id="tkMod" aria-label="Réponse toute prête"><option value="">Réponse toute prête…</option>' + (regle("admin.modeles").liste || []).map((m, i) => '<option value="' + i + '">' + esc(m.nom) + "</option>").join("") + '</select><span class="mut tiny" id="tkIaMsg" role="status">' + (t.reponse_auto ? "Réponse déjà envoyée automatiquement par l'IA. Relis-la, puis ferme le ticket." : !t.reponse && t.brouillon_ia ? "Proposition de l'IA, à relire avant d'enregistrer." : "") + '</span></div><label class="f">Réponse (visible par l\'arbitre dans l\'app)<textarea id="tkRep" rows="7" style="font-family:inherit">' + esc(t.reponse || t.brouillon_ia || "") + '</textarea></label><label class="f" style="margin-top:8px">Statut<select id="tkSt">' + ["Ouvert", "En cours", "Fermé"].map((s) => '<option' + ((t.reponse ? t.statut : "En cours") === s ? " selected" : "") + ">" + s + "</option>").join("") + '</select></label><label class="chk" style="margin-top:10px"><input type="checkbox" id="tkNotif"' + (t.reponse ? "" : " checked") + '>Prévenir l\'arbitre (e-mail + notification)</label><div class="dlg-actions"><button class="btn" id="tkNon">Annuler</button><button class="btn pri" id="tkOui">Enregistrer</button></div>', (b) => {
              b.querySelector("#tkNon").onclick = fermerDlg;
              // b213 — l'IA propose un texte, rien n'est envoyé : il remplit la case, tu relis et tu enregistres. Nom, e-mail et téléphone sont masqués avant l'envoi à l'IA.
              const poser = (x) => { const z = b.querySelector("#tkRep"); z.value = x; z.dispatchEvent(new Event("input", { bubbles: true })); z.focus(); };
              b.querySelector("#tkMod").onchange = (e) => { const m = (regle("admin.modeles").liste || [])[Number(e.target.value)]; if (e.target.value !== "" && m) { const a = arb(t.user_id); poser(m.texte.replace(/\{prenom\}/g, ((a && a.profil) || {}).prenom || "")); } };
              b.querySelector("#tkIa").onclick = async (e) => { const bt = e.currentTarget, ms = b.querySelector("#tkIaMsg"); bt.disabled = true; ms.textContent = "L'IA lit le ticket…";
                try { poser(await OUTILS.ia.reponseTicket(t, b.querySelector("#tkRep").value.trim())); ms.textContent = "Proposition à relire avant d'enregistrer."; } catch (x) { ms.textContent = /AUTH_REQUIRED/.test(x.message) ? "Session expirée : reconnecte-toi." : "IA indisponible : " + x.message; }
                bt.disabled = false; };
              // b200 — « Prévenir » coché d'office seulement pour une 1re réponse ou quand le texte change ; bouton bloqué pendant l'envoi
              b.querySelector("#tkRep").addEventListener("input", (e) => { b.querySelector("#tkNotif").checked = e.target.value.trim() !== String(t.reponse || "").trim(); });
              b.querySelector("#tkOui").onclick = async (ev) => { const bt = ev.currentTarget; if (bt.disabled) return; bt.disabled = true; try { const j = await admin("ticket.repondre", { id: t.id, reponse: b.querySelector("#tkRep").value.trim(), statut: b.querySelector("#tkSt").value, notifier: b.querySelector("#tkNotif").checked }); fermerDlg(); toast("Réponse enregistrée" + (j.prevenu && (j.prevenu.mail || j.prevenu.push) ? " · arbitre prévenu" + (j.prevenu.mail ? " par e-mail" : "") + (j.prevenu.push ? (j.prevenu.mail ? " et" : "") + " par notification" : "") : ""), "ok"); cache.tickets = null; cache.journal = null; rendus.tickets(true); } catch (e) { toast(e.message, "err"); bt.disabled = false; } };
            });
          } else if (act === "fermer" || act === "rouvrir") {
            const st = act === "fermer" ? "Fermé" : "Ouvert";
            if (!(await confirmer(act === "fermer" ? "Fermer le ticket" : "Rouvrir le ticket", "Passer le ticket #" + t.id + " en « " + st + " » ?", st))) return;
            await admin("ticket.repondre", { id: t.id, statut: st }); toast("Ticket " + st.toLowerCase(), "ok"); cache.tickets = null; rendus.tickets(true);
          }
        } catch (e) { toast(e.message, "err"); }
      } });
  };

  // =====================================================================
  // b77 — MESSAGES : écrire à un arbitre, aux actifs ou à tous (e-mail au design + notification)
  // =====================================================================
  // b77 — WhatsApp : lien wa.me (ouvre WhatsApp sur le PC ou le téléphone, message pré-rempli, tu n'as plus qu'à envoyer).
  const waNum = (t) => { let d = String(t || "").replace(/[^\d+]/g, ""); if (/^0[1-9]\d{8}$/.test(d)) d = "33" + d.slice(1); d = d.replace(/^\+/, ""); return /^\d{10,15}$/.test(d) ? d : ""; };
  const waLien = (tel, texte) => "https://wa.me/" + waNum(tel) + "?text=" + encodeURIComponent(texte);
  const comm = (a) => (a.profil || {}).communications || {};
  // Tes propres modèles (Paramètres › Réponses toutes prêtes) viennent après ceux d'origine. « {prenom} » y est retiré : le mail commence déjà par « Bonjour Prénom, ».
  const modelesMsg = () => MODELES_MSG.concat((regle("admin.modeles").liste || []).map((m) => [m.nom, m.texte.replace(/^(salut|bonjour)\s*\{prenom\}\s*,?\s*/i, "").replace(/\s*\{prenom\}/g, ""), ""]));
  const MODELES_MSG = [
    ["", "— Partir d'un modèle —", ""],
    ["Nouvelle version de l'application", "Une nouvelle version de Referee Tracker est en ligne.\n\nCe qui change :\n- \n- \n\nPour l'avoir tout de suite : ferme puis rouvre l'application (ou touche « Actualiser »)."],
    ["Maintenance prévue", "Une courte maintenance est prévue le JJ/MM de HHhMM à HHhMM.\n\nPendant ce temps, l'application peut être indisponible. Tes convocations reçues pendant la maintenance seront traitées juste après."],
    ["Ton retour a été pris en compte", "Merci pour ton retour. La correction est en ligne depuis aujourd'hui.\n\nDis-nous si tout est bon de ton côté."],
    ["Pense à transférer tes convocations", "Petit rappel : pour que tes matchs arrivent tout seuls dans l'application, vérifie que la règle de transfert de ta messagerie vers ton adresse Referee Tracker est bien active.\n\nBesoin d'aide ? Réponds simplement à ce message."]
  ];
  let msVue = "ecrire";
  rendus.messages = async function (force) {
    const el = $("sec-messages");
    if (force || !cache.arbitres) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.arbitres = (await admin("arbitres.liste")).data || []; }
    const l = cache.arbitres.filter((a) => !a.banni);
    const actifs = l.filter((a) => (a.profil || {}).statut === "actif").length;
    // b80 — segments (comité, ligue, niveau) construits depuis les profils
    const valSeg = (a, k) => { const p = a.profil || {}; return k === "niveau" ? String(p.niveau || "") : String((p.zones || {})[k] || "").toUpperCase(); };
    const segOpts = (k) => [...new Set(l.map((a) => valSeg(a, k)).filter(Boolean))].sort().map((v) => '<option value="' + esc(v) + '">' + esc(v) + "</option>").join("");
    el.innerHTML = '<div class="env-cpt" id="envCpt">Communications du mois (nouveautés et offres) : <b>…</b></div>' +
      // b268 (retour du 23/12 : « un gros pâté ») — quatre vues au lieu de dix blocs empilés ; on ouvre sur l'écriture d'un message.
      '<div class="filtres ms-vues">' + [["ecrire", "Écrire un message"], ["auto", "Envois programmés"], ["liste", "Liste de diffusion"], ["hist", "Historique"]].map((v) => '<button type="button" data-mvb="' + v[0] + '">' + v[1] + "</button>").join("") + "</div>" +
      // b270 (retour du 24/12 : « j'écris ce que je veux, il le met en place ; choisir chaque menu déroulant me fait perdre du temps »)
      '<div data-mv="ecrire"><div class="card ms-chat"><label class="f" for="msDemande"><b>✦ Dis ce que tu veux envoyer</b></label><div class="ms-chat-l"><textarea id="msDemande" rows="2" maxlength="1500" placeholder="Ex. : préviens les arbitres du CD67 par notification que la nouvelle version sort lundi"></textarea><button class="btn pri" id="msDemGo" type="button">Préparer</button></div><p class="mut tiny" id="msDemEtat">L\'IA choisit les destinataires et le canal, puis écrit le message juste en dessous. Rien ne part tant que tu n\'as pas cliqué sur « Envoyer ».</p></div><div class="grid-2 msg-grid"><div class="card"><div class="card-head"><h2>Nouveau message</h2><span class="sub">e-mail et/ou notification</span></div>' +
      '<label class="f">Destinataires<select id="msCible" aria-label="Destinataires"><option value="actifs">Arbitres actifs (' + actifs + ')</option><option value="tous">Tous les comptes non suspendus (' + l.length + ")</option>" + l.map((a) => '<option value="' + a.id + '">' + esc(nomDe(a.profil, a.email)) + "</option>").join("") + "</select></label>" +
      '<details class="promo-opt"><summary>Cibler un comité, une ligue ou un niveau</summary><div class="form-grid seg-grid"><label class="f">Comité<select id="msCd"><option value="">Tous</option>' + segOpts("cd") + '</select></label><label class="f">Ligue<select id="msLg"><option value="">Toutes</option>' + segOpts("ligue") + '</select></label><label class="f">Niveau<select id="msNiv" aria-label="Niveau"><option value="">Tous</option>' + segOpts("niveau") + "</select></label></div></details>" +
      '<p class="mut tiny" id="msCompte"></p>' +
      '<div id="msIa"></div>' +
      '<label class="f">Modèle<select id="msModele" aria-label="Modèle de message">' + modelesMsg().map((m, i) => '<option value="' + i + '">' + esc(m[1] && i ? m[0] : m[1]) + "</option>").join("") + "</select></label>" +
      '<label class="f">Sujet<input id="msSujet" maxlength="120" placeholder="Ex. : Nouvelle version de l\'application"></label>' +
      '<label class="f">Message<textarea id="msTxt" rows="9" style="font-family:inherit" placeholder="Commence automatiquement par « Bonjour Prénom, »."></textarea></label>' +
      '<label class="f">Type<select id="msType" aria-label="Type de message"><option value="service">Information de service (nouvelle version, maintenance, compte) · tous les destinataires</option><option value="promo">Promotion / nouveautés commerciales · sauf ceux qui s\'y sont opposés</option></select></label>' +
      '<label class="f">Canal<select id="msCanal" aria-label="Canal d\'envoi"><option value="les2">E-mail + notification</option><option value="mail">E-mail seulement</option><option value="push">Notification seulement</option><option value="wa">WhatsApp (un clic par arbitre)</option></select></label>' +
      '<div id="msWa" class="wa-liste" hidden></div>' +
      '<div class="row" style="margin-top:6px;flex-wrap:wrap;gap:6px"><button class="btn" id="msApercu">Aperçu</button><button class="btn" id="msTest">Envoyer un test à moi</button><button class="btn" id="msBrSave">Enregistrer le brouillon</button><button class="btn" id="msBrLoad">Reprendre le brouillon</button><button class="btn pri" id="msEnv">Envoyer</button></div></div>' +
      '<div class="card"><div class="card-head"><h2>Aperçu</h2><span class="sub">tel que l\'arbitre le recevra</span></div><div id="msPrev" class="mail-prev"><p class="mut">Rédige un message puis clique sur « Aperçu ».</p></div></div></div>' +
      '</div><div data-mv="auto" hidden><div id="nmBox2"></div><div id="bmBox"></div><div id="caBox2"></div><div id="smBox"></div><div id="avBox"></div>' +
      '<div class="card" id="mlAuto"></div></div>' +
      '<div data-mv="liste" hidden><div class="card" id="diffCard"></div></div>' +
      '<div data-mv="hist" hidden><div class="card"><div class="card-head"><h2>Historique des envois</h2><button class="btn sm" id="msHist">Actualiser</button></div><div id="msHistZ"><p class="mut">Chargement…</p></div></div></div>';
    const voirMs = () => { el.querySelectorAll("[data-mv]").forEach((x) => (x.hidden = x.dataset.mv !== msVue)); el.querySelectorAll("[data-mvb]").forEach((b) => b.classList.toggle("on", b.dataset.mvb === msVue)); }; voirMs();
    el.querySelectorAll("[data-mvb]").forEach((b) => (b.onclick = () => { msVue = b.dataset.mvb; voirMs(); if (msVue === "hist") el.querySelector("#msHist").click(); }));
    // b134 — tout ce qui part vers les arbitres est ici : message, mail des nouveautés, campagne, e-mails automatiques.
    window.majCompteurEnvois = (j) => { const z = $("envCpt"); if (!z || !j) return; const plein = j.envois_ce_mois >= j.max, p = (j.programmes || [])[0];
      z.className = "env-cpt" + (plein ? " plein" : ""); z.innerHTML = "Communications du mois (nouveautés et offres) : <b>" + j.envois_ce_mois + " / " + j.max + "</b>" + (plein ? " · limite atteinte, prochain envoi possible le 1er du mois" : "") + (p ? " · prochain envoi programmé : <b>" + esc(new Date(p.quand).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })) + "</b>" : ""); };
    nouveautesCarte($("nmBox2")); bilanCarte($("bmBox")); campagneCarte($("caBox2")); statsMailsCarte($("smBox")); avisCarte($("avBox"));
    (async () => { const z = $("mlAuto"); if (!z) return;
      try { if (!cache.config) cache.config = await admin("config.get"); } catch (e) { z.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; return; }
      const ml = ((cache.config.data || []).find((r) => r.cle === "pub.mails") || {}).valeur || {};
      const MOD = [["attente", "Liste d'attente"], ["recue", "Demande reçue"], ["guides", "Guide et manuel"], ["compte_pret", "Compte prêt"]];
      z.innerHTML = '<div class="card-head"><h2>E-mails automatiques</h2><span class="sub">4 modèles envoyés tout seuls pendant l\'inscription</span></div><div class="tbl"><table><thead><tr><th>Modèle</th><th>Sujet</th><th>Message ajouté</th></tr></thead><tbody>' +
        MOD.map(([k, lb]) => "<tr><td>" + esc(lb) + "</td><td>" + (ml[k] && ml[k].sujet ? esc(ml[k].sujet) : '<span class="mut">texte d\'origine</span>') + "</td><td>" + (ml[k] && ml[k].message ? esc(ml[k].message.slice(0, 80)) : '<span class="mut">—</span>') + "</td></tr>").join("") +
        '</tbody></table></div><div class="row" style="margin-top:8px"><button class="btn sm pri" id="mlCfg">Modifier les textes</button></div>';
      z.querySelector("#mlCfg").onclick = () => { cfgCle = "pub.mails"; location.hash = "#config"; }; })();
    // ---------- b80 : liste de diffusion (qui reçoit quoi, opposition, réinscription sur demande, export) ----------
    const etatComm = (a) => { const c = comm(a); return !c.date ? "non_informe" : c.offres === true ? "abonne" : "oppose"; };
    const diff = { q: "", etat: "", cd: "" };
    const rendDiff = () => {
      const z = $("diffCard"); if (!z) return;
      const nb = (f) => l.filter(f).length;
      let d = l.filter((a) => { const p = a.profil || {}; const t = (nomDe(p, a.email) + " " + a.email + " " + (p.telephone || "")).toLowerCase();
        return (!diff.q || t.includes(diff.q)) && (!diff.etat || etatComm(a) === diff.etat || (diff.etat === "wa" && comm(a).whatsapp === true && waNum(p.telephone))) && (!diff.cd || valSeg(a, "cd") === diff.cd); });
      // b138 — liste repliée par défaut (menu déroulant), l'état ouvert/fermé est gardé pendant les filtres
      z.innerHTML = '<details class="pli"' + (diff.ouvert ? " open" : "") + '><summary class="card-head"><h2>Liste de diffusion</h2><span class="sub">' + l.length + " compte(s) · " + nb((a) => etatComm(a) === "abonne") + " abonnés aux offres · cliquer pour afficher</span></summary>" +
        '<div class="tiles mini">' + [["abonne", "Abonnés offres", nb((a) => etatComm(a) === "abonne"), "green"], ["wa", "WhatsApp possible", nb((a) => comm(a).whatsapp === true && waNum((a.profil || {}).telephone)), "green"], ["oppose", "Opposés", nb((a) => etatComm(a) === "oppose"), "red"], ["non_informe", "Pas encore informés", nb((a) => etatComm(a) === "non_informe"), "orange"]].map((t) => '<div class="tile ' + t[3] + ' clic' + (diff.etat === t[0] ? " on" : "") + '" data-etat="' + t[0] + '"><b>' + t[2] + "</b><span>" + t[1] + "</span></div>").join("") + "</div>" +
        '<div class="row" style="gap:8px;flex-wrap:wrap;margin:8px 0"><input id="dfQ" placeholder="Rechercher (nom, e-mail, téléphone)" value="' + esc(diff.q) + '" style="flex:1;min-width:200px"><select id="dfCd" aria-label="Comité"><option value="">Tous comités</option>' + segOpts("cd").replace('value="' + esc(diff.cd) + '"', 'value="' + esc(diff.cd) + '" selected') + '</select><button class="btn sm" id="dfTous">Tout afficher</button><button class="btn sm" id="dfCsv">Exporter CSV (' + d.length + ")</button></div>" +
        '<div class="tbl"><table><thead><tr><th>Arbitre</th><th>Contact</th><th>Comité · ligue</th><th>Offres</th><th>WhatsApp</th><th>Choix</th><th></th></tr></thead><tbody>' +
        (d.length ? d.map((a) => { const p = a.profil || {}, c = comm(a), e = etatComm(a);
          return "<tr><td><strong>" + esc(nomDe(p, a.email)) + "</strong><br>" + badgeStatut(p.statut) + '</td><td class="tiny">' + esc(p.email_connexion || a.email || "") + "<br>" + esc(p.telephone || "—") + '</td><td class="tiny">' + esc(valSeg(a, "cd") || "—") + " · " + esc(valSeg(a, "ligue") || "—") + "</td><td>" + (e === "abonne" ? badge("abonné", "green") : e === "oppose" ? badge("opposé", "red") : badge("pas informé", "orange")) + "</td><td>" + (c.whatsapp === true && waNum(p.telephone) ? badge("oui", "green") : badge(p.telephone ? "non" : "sans n°", "")) + '</td><td class="tiny mut">' + (c.date ? fmt(c.date) + "<br>" + esc(c.source || "") : "—") + "</td><td>" +
            (e === "abonne" || c.whatsapp === true ? '<button class="btn sm" data-dret="' + a.id + '">Retirer</button>' : "") + (e !== "abonne" ? ' <button class="btn sm" data-drein="' + a.id + '">Réinscrire (sur demande)</button>' : "") + "</td></tr>"; }).join("") : '<tr><td colspan="7" class="vide">Aucun compte</td></tr>') + "</tbody></table></div>" +
        '<p class="mut tiny">Pas encore informés : comptes créés avant le choix « Je ne souhaite pas les recevoir » ; le choix leur est demandé à la prochaine connexion. Réinscrire n\'est permis qu\'à la demande de l\'arbitre (motif journalisé).</p></details>';
      z.querySelector("details.pli").addEventListener("toggle", (e) => { diff.ouvert = e.target.open; });
      z.querySelectorAll("[data-etat]").forEach((t) => t.addEventListener("click", () => { diff.etat = diff.etat === t.dataset.etat ? "" : t.dataset.etat; rendDiff(); }));
      const q = z.querySelector("#dfQ"); q.addEventListener("input", () => { diff.q = q.value.trim().toLowerCase(); const pos = q.selectionStart; rendDiff(); const q2 = $("dfQ"); q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (e) {} });
      z.querySelector("#dfCd").addEventListener("change", (e) => { diff.cd = e.target.value; rendDiff(); });
      z.querySelector("#dfTous").addEventListener("click", () => { diff.q = ""; diff.etat = ""; diff.cd = ""; rendDiff(); });
      z.querySelector("#dfCsv").addEventListener("click", () => {
        const cel = csvCel;
        const lignes = [["Prénom", "Nom", "E-mail", "Téléphone", "Statut", "Comité", "Ligue", "Niveau", "Offres", "WhatsApp", "Choix le", "Source"]].concat(d.map((a) => { const p = a.profil || {}, c = comm(a); return [p.prenom, p.nom_ffbb, p.email_connexion || a.email, p.telephone, p.statut, valSeg(a, "cd"), valSeg(a, "ligue"), p.niveau, etatComm(a), c.whatsapp === true ? "oui" : "non", c.date ? fmt(c.date) : "", c.source || ""]; }));
        const blob = new Blob(["\ufeff" + lignes.map((r) => r.map(cel).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
        const lien = document.createElement("a"); lien.href = URL.createObjectURL(blob); lien.download = "referee-tracker-diffusion-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(lien); lien.click(); setTimeout(() => { URL.revokeObjectURL(lien.href); lien.remove(); }, 500); });
      z.querySelectorAll("[data-dret]").forEach((b) => b.addEventListener("click", async () => { const a = l.find((x) => x.id === b.dataset.dret);
        if (!(await confirmer("Retirer de la liste", "Retirer <strong>" + esc(nomDe(a.profil, a.email)) + "</strong> des offres (e-mail et WhatsApp) ? Les messages de service continuent.", "Retirer", true))) return;
        try { const j = await admin("communications.retirer", { user_id: a.id, canal: "tout" }); a.profil.communications = j.communications; toast("Retiré de la liste", "ok"); rendDiff(); majCompte(); } catch (e) { toast(e.message, "err"); } }));
      z.querySelectorAll("[data-drein]").forEach((b) => b.addEventListener("click", async () => { const a = l.find((x) => x.id === b.dataset.drein);
        const motif = await saisir("Réinscrire à la demande de l'arbitre", "Uniquement si <strong>" + esc(nomDe(a.profil, a.email)) + "</strong> l'a demandé. Indique comment et quand (journalisé).", "Ex. : demande par e-mail du 09/11", (v) => v.length < 5 ? "Motif obligatoire" : null, "Réinscrire");
        if (!motif) return;
        // b200 — WhatsApp n'est plus réactivé d'office : seulement si l'arbitre l'a aussi demandé (question séparée)
        const wa = !!waNum((a.profil || {}).telephone) && (await confirmer("WhatsApp aussi ?", "<strong>" + esc(nomDe(a.profil, a.email)) + "</strong> a-t-il aussi demandé à recevoir les offres par WhatsApp ? Réponds « Non » s'il n'a parlé que des e-mails.", "Oui, WhatsApp aussi"));
        try { const j = await admin("communications.reinscrire", { user_id: a.id, canal: wa ? "tout" : "offres", motif }); a.profil.communications = j.communications; toast(wa ? "Réinscrit aux offres (e-mail et WhatsApp)" : "Réinscrit aux offres par e-mail", "ok"); rendDiff(); majCompte(); } catch (e) { toast(e.message, "err"); } }));
    };
    setTimeout(rendDiff, 0);
    $("msModele").addEventListener("change", (e) => { const m = modelesMsg()[Number(e.target.value)]; if (m && m[0] && Number(e.target.value)) { $("msSujet").value = m[0]; $("msTxt").value = m[1]; } });
    const apercu = () => { const sujet = $("msSujet").value.trim() || "Sujet", texte = $("msTxt").value.trim() || "…";
      $("msPrev").innerHTML = '<div class="mp-head">REFEREE <b>TRACKER</b></div><div class="mp-body"><h3>' + esc(sujet) + "</h3><p>Bonjour Prénom,</p>" + texte.split(/\n{2,}/).map((x) => "<p>" + esc(x).replace(/\n/g, "<br>") + "</p>").join("") + '<span class="mp-btn">Ouvrir l\'application</span><small>Message de l\'équipe Referee Tracker · une question ? contact@referee-tracker.fr</small></div>'; };
    $("msApercu").addEventListener("click", apercu); $("msTxt").addEventListener("input", apercu); $("msSujet").addEventListener("input", apercu);
    // Destinataires réels selon cible + type (promo = consentement « offres » ; WhatsApp = consentement « whatsapp » + numéro).
    const destinataires = () => { const c = $("msCible").value, promo = $("msType").value === "promo";
      let d = c === "tous" ? l : c === "actifs" ? l.filter((a) => (a.profil || {}).statut === "actif") : l.filter((a) => a.id === c);
      if (promo) d = d.filter((a) => comm(a).offres === true);
      const cd = $("msCd").value, lg = $("msLg").value, nv = $("msNiv").value;
      if (cd) d = d.filter((a) => valSeg(a, "cd") === cd); if (lg) d = d.filter((a) => valSeg(a, "ligue") === lg); if (nv) d = d.filter((a) => valSeg(a, "niveau") === nv);
      return d; };
    const filtres = () => { const o = {}; if ($("msCd").value) o.cd = [$("msCd").value]; if ($("msLg").value) o.ligue = [$("msLg").value]; if ($("msNiv").value) o.niveau = [$("msNiv").value]; return o; };
    const majCompte = () => { const d = destinataires(); $("msCompte").textContent = d.length + " destinataire(s) : " + d.slice(0, 12).map((a) => (a.profil || {}).prenom || a.email).join(", ") + (d.length > 12 ? "…" : ""); };
    ["msCible", "msType", "msCd", "msLg", "msNiv"].forEach((id) => $(id).addEventListener("change", majCompte)); setTimeout(majCompte, 0);
    const majWa = () => { const z = $("msWa"), wa = $("msCanal").value === "wa"; z.hidden = !wa; $("msEnv").hidden = wa; if (!wa) return;
      const sujet = $("msSujet").value.trim(), texte = $("msTxt").value.trim(); let envoyes = {}; try { envoyes = JSON.parse(localStorage.getItem("rt-wa-envoyes") || "{}"); } catch (e) {}
      const d = destinataires(), ok = d.filter((a) => comm(a).whatsapp === true && waNum((a.profil || {}).telephone)), exclus = d.length - ok.length;
      z.innerHTML = '<p class="mut tiny">WhatsApp ne permet pas l\'envoi groupé depuis un site : chaque bouton ouvre la conversation avec le message déjà écrit, tu n\'as plus qu\'à appuyer sur Envoyer. Seuls les arbitres qui ne se sont pas opposés à WhatsApp et dont le numéro est connu apparaissent' + (exclus ? " (" + exclus + " exclu(s) : opposition ou pas de numéro)" : "") + ".</p>" +
        (ok.length ? ok.map((a) => { const p = a.profil || {}, k = a.id + "|" + sujet; const msg = "Bonjour " + (p.prenom || "") + ",\n\n" + (sujet ? "*" + sujet + "*\n\n" : "") + texte + ($("msType").value === "promo" ? "\n\n(Réponds STOP pour ne plus recevoir ces messages.)" : "") + "\n\n— Referee Tracker";
          return '<div class="wa-l"><strong>' + esc(nomDe(p, a.email)) + '</strong><span class="mut tiny">' + esc(p.telephone || "") + '</span><span class="sp"></span>' + (envoyes[k] ? badge("ouvert", "green") : "") + '<a class="btn sm wa-btn" target="_blank" rel="noopener" data-k="' + esc(k) + '" href="' + esc(waLien(p.telephone, msg)) + '">WhatsApp</a></div>'; }).join("") : '<p class="vide">Aucun destinataire WhatsApp.</p>');
      z.querySelectorAll(".wa-btn").forEach((b) => b.addEventListener("click", () => { try { const e = JSON.parse(localStorage.getItem("rt-wa-envoyes") || "{}"); e[b.dataset.k] = Date.now(); localStorage.setItem("rt-wa-envoyes", JSON.stringify(e)); } catch (x) {} setTimeout(majWa, 300); })); };
    ["msCible", "msType", "msCanal", "msCd", "msLg", "msNiv"].forEach((id) => $(id).addEventListener("change", majWa)); ["msSujet", "msTxt"].forEach((id) => $(id).addEventListener("input", () => { if ($("msCanal").value === "wa") majWa(); }));
    $("msEnv").addEventListener("click", async () => {
      const cible = $("msCible").value, sujet = $("msSujet").value.trim(), texte = $("msTxt").value.trim(), canal = $("msCanal").value, type = $("msType").value;
      if (canal === "wa") return toast("WhatsApp : utilise les boutons de la liste, un par arbitre", "err");   // b200 — jamais d'envoi groupé pour WhatsApp
      if (sujet.length < 3 || texte.length < 3) return toast("Sujet et message obligatoires", "err");
      const bt = $("msEnv"), btT = $("msTest"); if (bt.disabled) return;
      bt.disabled = true; btT.disabled = true;   // b200 — un double clic n'envoie plus deux fois
      try {
        const corps = { cible, sujet, texte, canal, type, filtres: filtres(), cle: $("msEnv").dataset.cle || ($("msEnv").dataset.cle = crypto.randomUUID()) };   // audit 13/12 : un même envoi ne part qu'une fois
        // b200 — le nombre affiché vient du serveur (mêmes règles que l'envoi : comptes suspendus exclus ; au-delà de 200, refusé)
        const n = await admin("message.envoyer", Object.assign({ compter: true }, corps));
        if (n.total > n.limite) return toast("Envoi à " + n.total + " arbitres : " + n.limite + " au plus par envoi. Restreins par comité, ligue ou niveau et fais plusieurs envois.", "err");   // b235 : avant, la liste était coupée à 200 sans le dire
        if (type === "promo") { const et = await nvMail("etat").catch(() => null); if (et && window.majCompteurEnvois) window.majCompteurEnvois(et);
          if (et && et.envois_ce_mois >= et.max) return toast("Limite atteinte : " + et.envois_ce_mois + " communications commerciales ce mois-ci (" + et.max + " au plus). Prochain envoi possible le 1er du mois.", "err"); }
        const lib = $("msCible").selectedOptions[0].textContent;
        const canalLib = { les2: "par e-mail et notification", mail: "par e-mail", push: "par notification" }[canal] || "";
        if (OUTILS.seuils && OUTILS.seuils.envoi(n.destinataires)) {   // b219 — validation renforcée : remplace la confirmation simple
          const v = await OUTILS.valider({ titre: "Envoyer le message", lignes: ["« " + esc(sujet) + " » " + esc(canalLib), "À : <b>" + esc(lib) + "</b>, " + n.destinataires + " destinataire(s)" + (type === "promo" ? " (ceux qui ont accepté les offres)" : ""), "Un envoi ne se rattrape pas"] });
          if (!v) return; corps.motif = v;
        } else if (!(await confirmer("Envoyer le message", "Envoyer « " + esc(sujet) + " » " + canalLib + " à <strong>" + esc(lib) + "</strong> : <strong>" + n.destinataires + " destinataire(s)</strong>" + (type === "promo" ? " (ceux qui ont accepté les offres)" : "") + (n.destinataires >= 200 ? " — 200 au plus par envoi" : "") + ". Chaque arbitre reçoit son propre message (aucune adresse visible des autres). L'envoi peut prendre une minute : ne ferme pas la page.", "Envoyer"))) return;
        bt.textContent = "Envoi en cours…";
        const j = await admin("message.envoyer", corps); try { localStorage.removeItem("rt-msg-brouillon"); } catch (e) {} toast(j.destinataires + " destinataire(s) · " + j.mails + " e-mail(s) · " + j.pushs + " notification(s)", "ok");
        $("msTxt").value = ""; $("msSujet").value = ""; delete $("msEnv").dataset.cle; $("msModele").value = "0"; if (iaMs) iaMs.vider(); apercu(); /* b157 — formulaire entièrement vidé après l'envoi */
        cache.journal = null; if (type === "promo") nvMail("etat").then((et) => window.majCompteurEnvois && window.majCompteurEnvois(et), () => {});
      } catch (e) { toast(e.message, "err"); }
      finally { bt.disabled = false; btT.disabled = false; bt.textContent = "Envoyer"; }
    });
    // b136 — assistant IA : mail ou notification selon le canal choisi
    const iaMs = assistantIA($("msIa"), { format: () => ($("msCanal").value === "push" ? "notification" : "mail"), max: 5,
      appliquer: (r) => { if (r.sujet) $("msSujet").value = r.sujet; if (r.texte) $("msTxt").value = r.texte; $("msTxt").dispatchEvent(new Event("input")); } });
    // b270 — la demande en une phrase : on lit dans la phrase à qui et par où, l'IA écrit le sujet et le texte, tout reste modifiable avant l'envoi.
    // shortcut: destinataires et canal reconnus par mots-clés (noms complets, comités, ligues, niveaux connus) ; pour une vraie compréhension par l'IA, ajouter un format « envoi » à la fonction admin-ia.
    setTimeout(() => { let dem = ""; try { dem = sessionStorage.getItem("rt_msg_demande") || ""; sessionStorage.removeItem("rt_msg_demande"); } catch (e) { dem = ""; }
      if (dem && $("msDemande")) { msVue = "ecrire"; voirMs(); $("msDemande").value = dem; $("msDemGo").click(); } }, 0);   // b282
    $("msDemGo").addEventListener("click", async (ev) => {
      const t = $("msDemande").value.trim(), s = " " + sansAcc_(t).toLowerCase() + " ", a = (re) => re.test(s);
      if (t.length < 8) return toast("Écris ce que tu veux envoyer, en une phrase", "err");
      const canal = a(/whatsapp/) ? "wa" : a(/notif|push/) && !a(/mail/) ? "push" : a(/mail/) && !a(/notif|push/) ? "mail" : "les2";
      const un = l.find((x) => { const n = sansAcc_(nomDe(x.profil || {}, "")).toLowerCase().trim(); return n.length > 4 && s.includes(" " + n + " "); });
      $("msCible").value = un ? un.id : a(/tous les comptes|tout le monde| tous /) ? "tous" : "actifs";
      let filtres = 0; ["msCd", "msLg", "msNiv"].forEach((id) => { const sel = $(id), o = [...sel.options].find((x) => x.value && s.includes(" " + sansAcc_(x.value).toLowerCase() + " ")); sel.value = o && !un ? o.value : ""; if (sel.value) filtres++; });
      if (filtres) $("msCd").closest("details").open = true;
      $("msType").value = a(/promo|offre|reduction|remise|solde/) ? "promo" : "service"; $("msCanal").value = canal;
      ["msCible", "msCd", "msCanal"].forEach((id) => $(id).dispatchEvent(new Event("change")));
      ev.target.disabled = true; $("msDemEtat").textContent = "L'IA écrit le message… (10 à 30 s)";
      try { const r = await iaRediger(canal === "push" ? "notification" : "mail", t, ""); if (r.sujet) $("msSujet").value = r.sujet; if (r.texte) $("msTxt").value = r.texte; $("msTxt").dispatchEvent(new Event("input"));
        $("msDemEtat").innerHTML = "<b>Prêt.</b> " + esc($("msCompte").textContent.split(" : ")[0]) + " · " + esc($("msCanal").selectedOptions[0].textContent) + " · " + ($("msType").value === "promo" ? "promotion (sauf ceux qui s'y opposent)" : "information de service") + ". Relis, change ce que tu veux, puis clique sur « Envoyer »."; }
      catch (e) { $("msDemEtat").textContent = "Les destinataires et le canal sont choisis, mais l'IA n'a pas écrit le texte : écris-le toi-même ci-dessous."; if (/AUTH_REQUIRED/.test(e.message)) erreur(e); else toast(e.message, "err"); }
      finally { ev.target.disabled = false; }
    });
    // b80 — test à soi-même, brouillon (gardé dans ce navigateur)
    $("msTest").addEventListener("click", async () => { const sujet = $("msSujet").value.trim(), texte = $("msTxt").value.trim();
      if (sujet.length < 3 || texte.length < 3) return toast("Sujet et message obligatoires", "err");
      const bt = $("msTest"); if (bt.disabled) return; bt.disabled = true;
      try { const j = await admin("message.envoyer", { cible: $("msCible").value, sujet, texte, canal: "mail", type: $("msType").value, filtres: filtres(), test: true }); toast(j.ok ? "Test envoyé à " + j.a + " (" + j.destinataires_reels + " destinataire(s) réel(s))" : "Envoi du test impossible", j.ok ? "ok" : "err"); } catch (e) { toast(e.message, "err"); }
      finally { bt.disabled = false; } });
    // b200 — le brouillon garde aussi les destinataires, et sa reprise remet l'écran d'accord (bouton WhatsApp / Envoyer, compte)
    $("msBrSave").addEventListener("click", () => { try { localStorage.setItem("rt-msg-brouillon", JSON.stringify({ sujet: $("msSujet").value, texte: $("msTxt").value, type: $("msType").value, canal: $("msCanal").value, cible: $("msCible").value, cd: $("msCd").value, lg: $("msLg").value, nv: $("msNiv").value, le: Date.now() })); toast("Brouillon enregistré (dans ce navigateur)", "ok"); } catch (e) { toast("Impossible d'enregistrer", "err"); } });
    $("msBrLoad").addEventListener("click", () => { let b = null; try { b = JSON.parse(localStorage.getItem("rt-msg-brouillon") || "null"); } catch (e) {} if (!b) return toast("Aucun brouillon", "err");
      const choix = (id, v, defaut) => { const s = $(id); s.value = v || defaut; if (s.value !== (v || defaut)) s.value = defaut; return s.value === (v || defaut); };
      $("msSujet").value = b.sujet || ""; $("msTxt").value = b.texte || ""; choix("msType", b.type, "service"); choix("msCanal", b.canal, "les2");
      const cibleOk = choix("msCible", b.cible, "actifs"); choix("msCd", b.cd, ""); choix("msLg", b.lg, ""); choix("msNiv", b.nv, "");
      majCompte(); majWa(); apercu();
      toast(b.cible && !cibleOk ? "Brouillon repris : le destinataire d'origine n'existe plus, vérifie les destinataires" : "Brouillon repris : vérifie les destinataires avant d'envoyer", b.cible && !cibleOk ? "err" : "ok"); });
    $("msHist").addEventListener("click", async () => {
      $("msHistZ").innerHTML = '<p class="mut">Chargement…</p>';
      try { const j = await admin("journal.liste", { page: 0, filtre_action: "message.envoyer" }); const d = j.data || [];
        $("msHistZ").innerHTML = d.length ? '<div class="tbl"><table><thead><tr><th>Date</th><th>Sujet</th><th>Cible</th><th>Canal</th><th class="right">Envois</th></tr></thead><tbody>' + d.map((x) => { const t = x.details || {}; return "<tr><td>" + fmt(x.at) + "</td><td><strong>" + esc(t.sujet || "") + '</strong><br><span class="mut tiny">' + esc((t.extrait || "").slice(0, 120)) + "</span></td><td>" + esc(t.cible === "tous" ? "Tous" : t.cible === "actifs" ? "Actifs" : "1 arbitre") + "</td><td>" + esc({ les2: "E-mail + notif.", mail: "E-mail", push: "Notification" }[t.canal] || "") + '</td><td class="num right">' + (t.mails || 0) + " / " + (t.pushs || 0) + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="vide">Aucun message envoyé.</p>';
      } catch (e) { $("msHistZ").innerHTML = '<p class="err">' + esc(e.message) + "</p>"; }
    });
  };

  // =====================================================================
  // 6. SANTÉ
  // =====================================================================
  const pings = {};
  rendus.sante = async function (force) {
    const el = $("sec-sante");
    if (force || !cache.arbitres) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.arbitres = (await admin("arbitres.liste")).data || []; }
    const l = cache.arbitres;
    // b252 (D39, retours de Clément) — 4 chiffres en tête : à quoi sert la page se voit tout de suite.
    const avecMoteur = l.filter((u) => !!(u.profil || {}).api_url), enRetard = avecMoteur.filter((u) => heures(u.derniere_synchro) > 48), pushKo = l.filter((u) => u.push && u.push.echecs >= 5), sansConsent = l.filter((u) => !u.consentement);
    el.innerHTML = '<div class="tiles"><div class="tile ' + (enRetard.length ? "orange" : "green") + '"><b>' + (avecMoteur.length - enRetard.length) + " / " + avecMoteur.length + '</b><span>Moteurs à jour</span><small>' + (enRetard.length ? enRetard.length + " sans nouvelles depuis 48 h" : "tous passés depuis moins de 48 h") + '</small></div>' +
      '<div class="tile ' + (pushKo.length ? "red" : "green") + '"><b>' + pushKo.length + '</b><span>Notifications en panne</span><small>5 échecs de suite ou plus</small></div>' +
      '<div class="tile ' + (sansConsent.length ? "gold" : "green") + '"><b>' + sansConsent.length + '</b><span>Sans consentement</span><small>CGU pas encore acceptées</small></div>' +
      '<div class="tile navy"><b>' + l.length + '</b><span>Comptes</span><small>' + (l.length - avecMoteur.length) + " sans moteur</small></div></div>" +
      '<div class="card"><div class="card-head"><h2>Moteurs</h2><span class="sub">un moteur par arbitre : il lit ses convocations</span><button class="btn sm" id="btnPingAll">Tester tous les moteurs</button></div><div id="tblSante"></div></div>' +
      '<div class="card"><div class="card-head"><h2>Journal administrateur</h2><input id="jrnAct" placeholder="Filtrer par action (ex. profil.set)" style="width:220px"><select id="jrnUser" aria-label="Arbitre du journal"><option value="">Tous les arbitres</option>' + l.map((a) => '<option value="' + a.id + '">' + esc(nomDe(a.profil, a.email)) + "</option>").join("") + '</select><button class="btn sm" id="btnJournal">Afficher</button><button class="btn sm" id="btnJrnCsv">Export CSV</button></div><div id="jrn"><p class="mut tiny">Clique « Afficher » pour charger le journal (paginé par 100).</p></div></div>';
    const moteur = (u) => !!(u.profil || {}).api_url;
    const tblSante = tableau($("tblSante"), [
      { t: "Arbitre", k: (u) => nomDe(u.profil, u.email), r: (u) => "<strong>" + esc(nomDe(u.profil, u.email)) + '</strong><br><span class="mut tiny">' + esc(u.email) + "</span>" },
      { t: "Moteur", k: (u) => (moteur(u) ? 1 : 0), r: (u) => (moteur(u) ? (estCentral(u) ? badge("central", "blue") : '<span title="' + esc(u.profil.api_url) + '">' + badge("Google", "green") + "</span>") : badge("aucun", "gray")) },
      { t: "Ping", k: (u) => (pings[u.id] ? pings[u.id].latence_ms : null), r: (u) => { const p = pings[u.id]; return (p ? (p.erreur ? badge(p.erreur, "red") : p.ping ? badge("OK · " + p.latence_ms + " ms", p.latence_ms > 5000 ? "orange" : "green") : badge("KO · HTTP " + (p.http || "—") + (p.detail ? " · " + p.detail : ""), "red")) : "") + (moteur(u) ? ' <button class="btn sm" data-act="ping">Tester</button>' : ""); } },
      { t: "Dernière synchro", k: (u) => u.derniere_synchro || "", r: (u) => '<span class="' + (moteur(u) && heures(u.derniere_synchro) > 48 ? "err" : "") + '">' + fmt(u.derniere_synchro) + ' <span class="tiny">' + depuis(u.derniere_synchro) + "</span></span>" },
      { t: "Dernier match reçu", k: (u) => u.dernier_match || "", r: (u) => fmt(u.dernier_match) },
      { t: "Dernière activité", k: (u) => vuLe(u), r: (u) => vuTxt(vuLe(u)) },
      { t: "Push", k: (u) => (u.push || {}).echecs || 0, r: (u) => (u.push && u.push.n ? badge(u.push.n + " appareil(s)", "green") + " " + (u.push.echecs ? badge(u.push.echecs + " échec(s)", u.push.echecs >= 5 ? "red" : "orange") : "") + (u.push.last_ok ? ' <span class="mut tiny">ok ' + depuis(u.push.last_ok) + "</span>" : "") : badge("—", "gray")) },
      { t: "Consentement", k: (u) => (u.consentement || {}).version || "", cl: "col-moyen", r: (u) => (u.consentement ? badge("v" + u.consentement.version, "green") + ' <span class="mut tiny">' + fmtD(u.consentement.accepte_le) + "</span>" : badge("aucun", "red")) },
    ], l, { recherche: rechercheCourante, tri: "Dernière synchro", action: (a, u, b) => ping(u.id, b) });
    // b200 — le tableau de CETTE page est redessiné (avant : la variable globale, qui change quand on change de page) ; tests par 5 en parallèle
    async function ping(id, b) { if (b) b.disabled = true; try { pings[id] = await admin("sante.ping", { user_id: id }); } catch (e) { pings[id] = { erreur: e.message }; } if (tblSante.cible.isConnected) tblSante.rendre(); }
    $("btnPingAll").addEventListener("click", async (ev) => { const bt = ev.currentTarget; if (bt.disabled) return; bt.disabled = true;
      try { const L = l.filter(moteur); for (let i = 0; i < L.length; i += 5) await Promise.all(L.slice(i, i + 5).map((u) => ping(u.id))); toast("Tests terminés", "ok"); } finally { bt.disabled = false; } });
    let page = 0;
    async function journal(p) {
      page = p || 0; $("jrn").innerHTML = '<p class="mut">Chargement…</p>';
      try {
        const j = await admin("journal.liste", { page, filtre_action: $("jrnAct").value.trim() || undefined, user_id: $("jrnUser").value || undefined });
        const nom = (id) => { const a = l.find((x) => x.id === id); return a ? nomDe(a.profil, a.email) : id ? id.slice(0, 8) + "…" : ""; };
        $("jrn").innerHTML = '<div class="tbl"><table><thead><tr><th>Date</th><th>Action</th><th>Cible</th><th>Détails</th></tr></thead><tbody>' + ((j.data || []).map((x) => "<tr><td>" + fmt(x.at) + '</td><td><span class="mono">' + esc(x.action) + "</span></td><td>" + esc(nom(x.cible_user)) + '</td><td class="mono tiny mut">' + esc(JSON.stringify(x.details || {}).slice(0, 200)) + "</td></tr>").join("") || '<tr><td colspan="4" class="vide">Aucune entrée</td></tr>') + "</tbody></table></div>" +
          '<div class="row" style="margin-top:8px"><span class="mut tiny">' + (j.total || 0) + " entrée(s) · page " + (page + 1) + " / " + Math.max(1, Math.ceil((j.total || 0) / (j.taille || 100))) + '</span><span class="sp"></span><button class="btn sm" id="jrnPrev"' + (page ? "" : " disabled") + '>← Précédent</button><button class="btn sm" id="jrnNext"' + ((page + 1) * (j.taille || 100) < (j.total || 0) ? "" : " disabled") + ">Suivant →</button></div>";
        $("jrnPrev").addEventListener("click", () => journal(page - 1)); $("jrnNext").addEventListener("click", () => journal(page + 1));
        $("btnJrnCsv").onclick = () => csv([["date", "action", "cible", "details"]].concat((j.data || []).map((x) => [x.at, x.action, nom(x.cible_user), JSON.stringify(x.details || {})])), "admin_journal_p" + (page + 1) + ".csv");
      } catch (e) { $("jrn").innerHTML = '<p class="err">' + esc(e.message) + "</p>"; }
    }
    $("btnJournal").addEventListener("click", () => journal(0));
    $("btnJrnCsv").onclick = () => toast("Affiche d'abord le journal", "err");
    $("jrnAct").addEventListener("keydown", (e) => { if (e.key === "Enter") journal(0); });
  };

  // b121 — connexion directe à l'admin (e-mail + mot de passe), puis code à 6 chiffres comme avant.
  $("adminLoginForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const b = $("adminLoginBtn"), m = $("adminLoginMsg");
    b.disabled = true; m.textContent = "Vérification…"; m.className = "mut";
    try {
      const r = await fetch(SB_URL + "/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ email: $("adminEmail").value.trim(), password: $("adminPwd").value }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(/invalid/i.test(j.error_description || j.msg || "") ? "E-mail ou mot de passe incorrect." : (j.error_description || j.msg || "Connexion impossible"));
      sauver(j, STORE_ADMIN); $("adminPwd").value = ""; m.textContent = "";
      await demarrer();
    } catch (e) { m.textContent = e.message; m.className = "err"; }
    finally { b.disabled = false; }
  });
  // Déconnexion admin : efface la session admin et revient au formulaire (la session de l'app n'est pas touchée).
  function sortir(txt) {
    // b199 — la session admin est aussi révoquée côté serveur (avant : seule la copie locale était effacée).
    try { const s = JSON.parse(localStorage.getItem(STORE_ADMIN) || "null"); if (s && s.access_token) fetch(SB_URL + "/auth/v1/logout?scope=local", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + s.access_token }, keepalive: true }).catch(() => {}); } catch (e) {}
    try { localStorage.removeItem(STORE_ADMIN); } catch (e) {}
    $("msg").classList.add("hidden"); voir("vLogin");
    const m = $("adminLoginMsg"); m.textContent = txt || ""; m.className = txt ? "err" : "mut";
  }
  $("btnSortir").addEventListener("click", () => { sortir(); location.reload(); });
  $("btnMfaSortir").addEventListener("click", () => sortir());

  // ---------- démarrage ----------
  async function demarrer() {
    initTheme();
    try {
      if (!session()) return voir("vLogin");
      if (!(await preparerMfa())) return;
      voir("vAdmin");
      await OUTILS.reglages.lire().catch((e) => { if (/AUTH_REQUIRED/.test(e.message)) throw e; });   // b213 : sans réponse, valeurs d'origine ou de cet appareil
      if (!location.hash) { const p = regle("admin.interface").page; if (p && p !== "accueil" && estPage(p)) history.replaceState(null, "", "#" + p); }
      await naviguer(true);
      // compteurs de navigation en arrière-plan (ne bloquent pas la section affichée)
      Promise.allSettled([
        courant === "arbitres" ? null : admin("arbitres.liste").then((j) => { cache.arbitres = j.data || []; compter("arbitres", cache.arbitres.length); }),
        courant === "inscriptions" ? null : admin("inscriptions.liste").then((j) => { cache.inscriptions = j.data || []; compter("inscriptions", cache.inscriptions.filter((i) => i.statut === "recue" || i.statut === "erreur" || i.statut === "attente").length || ""); }),
        courant === "tickets" ? null : admin("tickets.liste").then((j) => { cache.tickets = j.data || []; compter("tickets", cache.tickets.filter((t) => t.statut !== "Fermé").length || ""); }),
        courant === "alertes" ? null : admin("alertes.global").then((j) => { cache.alertesG = j; const P = j.par_arbitre || []; compter("alertes", P.reduce((t, x) => t + x.regler + x.avant, 0) || ""); }),
        courant === "rcsignal" ? null : rcCompteur(),
        courant === "moteurs" ? null : Promise.all([admin("moteurs.liste"), seuilsLire()]).then(([j]) => { cache.moteurs = moteursNorm(j.data); compter("moteurs", cache.moteurs.filter((x) => x.sante === "arrete" || x.sante === "lent").length || ""); }),
      ].filter(Boolean));
    } catch (e) {
      if (/AUTH_REQUIRED/.test(e.message)) return sortir(session() ? "Ce compte n'a pas accès à l'administration : connecte-toi avec le compte admin." : "");
      erreur(e);
    }
  }
  // =====================================================================
  // b97 — KIT VISUEL (SVG, sans librairie) + pages « Utilisation » et « Tableau des arbitres » repensées :
  // chiffres en grand, couleurs, courbes, anneaux, carte de chaleur ; le détail reste dans un tableau repliable.
  // =====================================================================
  const VZ = {
    pal: ["#2563EB", "#F2B705", "#16A34A", "#E0313C", "#7C3AED", "#0891B2", "#EA580C", "#DB2777"],
    n: (v) => (Number(v) || 0).toLocaleString("fr-FR"),
    hero(items) {   // [{v, l, s, c, ic, tr}] → grandes cartes colorées
      return '<div class="vz-hero">' + items.map((x) => '<div class="vz-h vz-' + (x.c || "blue") + '"><div class="vz-h-top"><span class="vz-ic">' + (x.ic || "●") + '</span><span class="vz-l">' + esc(x.l) + "</span></div>" +
        '<div class="vz-v">' + x.v + "</div>" + (x.tr != null && x.tr !== "" ? '<span class="vz-tr ' + (String(x.tr).startsWith("-") ? "down" : "up") + '">' + (String(x.tr).startsWith("-") ? "▼ " : "▲ ") + esc(String(x.tr).replace(/^[-+]/, "")) + "</span>" : "") +
        (x.s ? '<div class="vz-s">' + x.s + "</div>" : "") + "</div>").join("") + "</div>";
    },
    aire(series, labels, opts) {   // series [{nom, v:[...], c}] → courbes lissées avec aire dégradée
      // b157 — échelle « ronde » avec de la marge (avant : max = valeur max, courbe collée en haut ou écrasée), 5 lignes de fond,
      // courbes lissées, et dessin sans déformation (avant : preserveAspectRatio="none" écrasait textes et points).
      opts = opts || {}; const W = 400, H = opts.h || 200, P = 30, n = labels.length;   // b157 — format moins allongé : plus haut et lisible dans une demi-carte
      if (!n) return '<p class="vide">Pas encore de données</p>';   // b200 : cette garde était restée dans le commentaire ci-dessus
      const brut = Math.max(1, ...series.flatMap((s) => s.v)), ordre = Math.pow(10, Math.floor(Math.log10(brut))), pasY = [1, 2, 2.5, 5, 10].map((k) => k * ordre / 4).find((p) => p * 4 >= brut * 1.1) || ordre * 2.5;
      const max = pasY * 4, x = (i) => P + 8 + (n > 1 ? i * (W - 2 * P - 8) / (n - 1) : (W - 2 * P) / 2), y = (v) => H - P - (v / max) * (H - 2 * P);
      const lisse = (pts) => pts.reduce((acc, p, i) => { if (!i) return "M" + p[0].toFixed(1) + " " + p[1].toFixed(1); const q = pts[i - 1], mx = ((q[0] + p[0]) / 2).toFixed(1); return acc + " C" + mx + " " + q[1].toFixed(1) + " " + mx + " " + p[1].toFixed(1) + " " + p[0].toFixed(1) + " " + p[1].toFixed(1); }, "");
      let g = "", d = "";
      series.forEach((s, k) => { const c = s.c || VZ.pal[k]; const id = "g" + Math.random().toString(36).slice(2, 8);
        const pts = s.v.map((v, i) => [x(i), y(v)]), ligne = lisse(pts);
        d += '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity=".32"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient>';
        g += '<path d="' + ligne + " L" + x(n - 1).toFixed(1) + " " + (H - P) + " L" + x(0).toFixed(1) + " " + (H - P) + ' Z" fill="url(#' + id + ')"/>' +
          '<path d="' + ligne + '" fill="none" stroke="' + c + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' +
          '<circle cx="' + x(n - 1).toFixed(1) + '" cy="' + y(s.v[n - 1]).toFixed(1) + '" r="4.5" fill="' + c + '" stroke="var(--surface, #fff)" stroke-width="2"/>'; });
      const grille = [0, 1, 2, 3, 4].map((k) => { const yy = (H - P - k / 4 * (H - 2 * P)).toFixed(1); return '<line x1="' + (P + 4) + '" x2="' + (W - P) + '" y1="' + yy + '" y2="' + yy + '" class="vz-grid"/><text x="' + P + '" y="' + (Number(yy) + 4) + '" class="vz-ax" text-anchor="end">' + VZ.n(Math.round(pasY * k * 10) / 10) + "</text>"; }).join("");
      const pas = Math.max(1, Math.ceil(n / 8)), lab = labels.map((l, i) => i === n - 1 || (i % pas === 0 && n - 1 - i >= pas * 0.6) ? '<text x="' + x(i) + '" y="' + (H - 8) + '" class="vz-ax" text-anchor="middle">' + esc(l) + "</text>" : "").join("");
      const leg = series.length > 1 ? '<div class="vz-leg">' + series.map((s, k) => '<span><i style="background:' + (s.c || VZ.pal[k]) + '"></i>' + esc(s.nom) + "</span>").join("") + "</div>" : "";
      return '<svg class="vz-svg" viewBox="0 0 ' + W + " " + H + '" role="img"><defs>' + d + "</defs>" + grille + g + lab + "</svg>" + leg;
    },
    anneau(parts, centre, sous) {   // [{l, v, c}] → anneau + légende
      const tot = parts.reduce((t, p) => t + (p.v || 0), 0), R = 54, C = 2 * Math.PI * R; let off = 0;
      const arcs = tot ? parts.map((p, k) => { const L = (p.v || 0) / tot * C; const s = '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="' + (p.c || VZ.pal[k]) + '" stroke-width="18" stroke-dasharray="' + L.toFixed(2) + " " + (C - L).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 70 70)"/>'; off += L; return s; }).join("") : '<circle r="' + R + '" cx="70" cy="70" fill="none" class="vz-vide" stroke-width="18"/>';
      return '<div class="vz-anneau"><svg viewBox="0 0 140 140" width="150" height="150">' + arcs + '<text x="70" y="68" text-anchor="middle" class="vz-ac" style="font-size:' + Math.max(9, Math.min(20, Math.floor(80 / (String(centre == null ? "" : centre).length * 0.66 || 1)))) + 'px">' + esc(centre) + '</text><text x="70" y="86" text-anchor="middle" class="vz-as">' + esc(sous || "") + "</text></svg>" +
        '<ul class="vz-leg2">' + parts.map((p, k) => '<li><i style="background:' + (p.c || VZ.pal[k]) + '"></i><span>' + esc(p.l) + "</span><b>" + (tot ? Math.round((p.v || 0) * 100 / tot) : 0) + " %</b></li>").join("") + "</ul></div>";
    },
    barresH(items, fmtV) {   // [{l, v, c, s}] → barres horizontales colorées, triées
      if (!items.length) return '<p class="vide">Pas encore de données</p>';
      const max = Math.max(1, ...items.map((i) => i.v || 0));
      return '<div class="vz-bh">' + items.map((i, k) => '<div class="vz-bh-r"><span class="vz-bh-l" title="' + esc(i.l) + '">' + esc(i.l) + '</span><span class="vz-bh-t"><i style="width:' + Math.max(2, (i.v || 0) / max * 100) + "%;background:" + (i.c || VZ.pal[k % VZ.pal.length]) + '"></i></span><b>' + (fmtV ? fmtV(i.v) : VZ.n(i.v)) + "</b></div>").join("") + "</div>";
    },
    chaleur(valeurs, lib) {   // 24 valeurs → carte de chaleur horaire
      const max = Math.max(1, ...valeurs);
      return '<div class="vz-heat">' + valeurs.map((v, h) => '<div title="' + h + "h : " + esc(lib ? lib(v) : v) + '" style="--a:' + (v ? .15 + .85 * v / max : 0).toFixed(2) + '"><span>' + h + "</span></div>").join("") + '</div><div class="vz-heat-leg"><span>moins</span><i></i><span>plus</span></div>';
    },
    jauge(v, max, c) { const p = max ? Math.min(100, Math.round(v / max * 100)) : 0; return '<span class="vz-j"><i style="width:' + p + "%;background:" + (c || "#16A34A") + '"></i></span>'; },
    kpis(items) {   // [{l, v, c, pied, tr, lien}] → cases blanches : le chiffre, son évolution et « Détail › ». b269 : plus de courbe dans une bulle de chiffres (retour du 24/12).
      return '<div class="vz-kpis">' + items.map((x) => { const tr = x.tr == null || x.tr === "" ? "" : '<span class="vz-evo ' + (Number(x.tr) >= 0 ? "up" : "down") + '">' + (Number(x.tr) >= 0 ? "↑ " : "↓ ") + Math.abs(Number(x.tr)) + " %</span>";
        return '<a class="vz-kpi" href="' + esc(x.lien || "#") + '"><span class="vz-kpi-l">' + esc(x.l) + '</span><span class="vz-kpi-row"><b class="vz-v">' + x.v + '</b></span><span class="vz-kpi-pied"><span>' + tr + (x.pied ? (tr ? " " : "") + esc(x.pied) : "") + "</span>" + (x.lien ? "<span>Détail ›</span>" : "") + "</span></a>"; }).join("") + "</div>";
    },
    carte(titre, sous, corps, cl) { return '<div class="card vz-card ' + (cl || "") + '"><div class="card-head"><h2>' + esc(titre) + "</h2>" + (sous ? '<span class="sub">' + esc(sous) + "</span>" : "") + "</div>" + corps + "</div>"; },
  };
  const _appstatsAncien = rendus.appstats;
  rendus.appstats = async function (force) {
    await _appstatsAncien(force);   // garde l'export Excel et les tableaux détaillés (repliés plus bas)
    const el = $("sec-appstats"), S = cache.appstats || {}, K = S.kpi || {}, J = S.jours || [], W = S.semaines || [], A = S.appareils || {}, O = S.onglets || [], H = S.heures || [], AC = S.actions || [];
    // b200 — la journée en cours (incomplète) n'entre pas dans la comparaison (sinon la tendance est négative chaque matin)
    const Jc = J.length && String(J[J.length - 1].jour).slice(0, 10) === jourIso() ? J.slice(0, -1) : J;
    const avant = Jc.slice(-14, -7).reduce((t, d) => t + (d.actifs || 0), 0), apres = Jc.slice(-7).reduce((t, d) => t + (d.actifs || 0), 0);
    const tr = avant ? Math.round((apres - avant) * 100 / avant) : null;
    const frag = document.createDocumentFragment(); while (el.firstChild) frag.appendChild(el.firstChild);   // nœuds déplacés : tris et boutons conservés
    el.innerHTML = '<div class="row tech-actions"><span class="mut tiny">Saison ' + esc(S.saison) + " · données du " + fmt(S.genere) + '</span><button class="btn pri" id="appXlsx2">⬇ Exporter en Excel</button></div>' +
      VZ.hero([
        { v: VZ.n(K.comptes), l: "Comptes", s: VZ.n(K.jamais_connectes) + " jamais connecté(s)", c: "navy", ic: "◉" },
        { v: VZ.n(K.actifs_7j), l: "Actifs 7 jours", s: pct(K.actifs_7j, K.comptes) + " des comptes", c: "green", ic: "▲", tr: tr == null ? "" : (tr >= 0 ? "+" : "") + tr + " % vs sem. préc." },
        { v: minutesTxt(K.minutes_30j || 0), l: "Temps d'utilisation 30 j", s: (K.minutes_par_jour_actif ?? 0) + " min par jour actif", c: "blue", ic: "◷" },
        { v: K.retention_7j == null ? "—" : K.retention_7j + " %", l: "Rétention", s: "inscrits depuis 14 j+ revenus cette semaine", c: (K.retention_7j ?? 100) < 50 ? "red" : "gold", ic: "↻" },
        { v: VZ.n(K.matchs_importes_7j), l: "Matchs importés 7 j", s: VZ.n(K.matchs_saison) + " cette saison", c: "violet", ic: "⚑" },
        { v: VZ.n(K.push_abonnes), l: "Notifications actives", s: pct(K.push_abonnes, K.comptes) + " des comptes", c: "cyan", ic: "◔" }]) +
      '<div class="vz-g2">' +
      VZ.carte("Arbitres actifs et nouveaux comptes", "60 derniers jours", VZ.aire([{ nom: "Actifs", v: J.map((d) => d.actifs || 0) }, { nom: "Nouveaux comptes", v: J.map((d) => d.nouveaux || 0), c: "#F2B705" }], J.map((d) => jj(d.jour)))) +
      VZ.carte("Appareils", "part du temps (30 j)", VZ.anneau([{ l: "Téléphone", v: A.telephone || 0, c: "#2563EB" }, { l: "Ordinateur", v: A.ordinateur || 0, c: "#F2B705" }, { l: "Tablette", v: A.tablette || 0, c: "#16A34A" }], minutesTxt((A.telephone || 0) + (A.ordinateur || 0) + (A.tablette || 0)), "30 jours")) +
      "</div><div class=\"vz-g2\">" +
      VZ.carte("Matchs importés", "par jour, 60 jours", VZ.aire([{ nom: "Matchs", v: J.map((d) => d.matchs || 0), c: "#7C3AED" }, { nom: "Mails non reconnus", v: J.map((d) => d.alertes || 0), c: "#E0313C" }], J.map((d) => jj(d.jour)))) +
      VZ.carte("Heures d'utilisation", "30 jours", H.some((h) => h.minutes) ? VZ.chaleur(Array.from({ length: 24 }, (_, k) => Number((H.find((h) => Number(h.heure) === k) || {}).minutes) || 0), minutesTxt) : '<p class="vide">Mesure en cours</p>') +
      "</div><div class=\"vz-g2\">" +
      VZ.carte("Onglets les plus utilisés", "temps passé, 30 jours", VZ.barresH(O.slice(0, 10).map((o) => ({ l: libO(o.onglet), v: o.minutes || 0 })), minutesTxt)) +
      VZ.carte("Matchs de la saison par niveau", "", VZ.barresH((S.niveaux || []).slice(0, 10).map((n) => ({ l: n.niveau || "—", v: n.matchs })))) +
      "</div>" + VZ.carte("Actions clés", "30 jours", VZ.barresH(AC.slice(0, 10).map((a) => ({ l: libA(a.action), v: a.nombre || 0 })))) +
      '<details class="vz-detail"><summary>Tous les chiffres en détail (tableaux)</summary><div class="vz-detail-c"></div></details>';
    el.querySelector(".vz-detail-c").appendChild(frag);
    const bx = el.querySelector("#appXlsx"); if (bx) { const b2 = $("appXlsx2"); b2.onclick = () => bx.click(); bx.closest(".tech-actions").remove(); }
  };
  const _userstatsAncien = rendus.userstats;
  rendus.userstats = async function (force) {
    await _userstatsAncien(force);
    const el = $("sec-userstats"), U = (cache.userstats || {}).arbitres || [], som = (k) => U.reduce((t, u) => t + (Number(u[k]) || 0), 0), eur = (v) => Math.round(v || 0).toLocaleString("fr-FR") + " €";
    const frag = document.createDocumentFragment(); while (el.firstChild) frag.appendChild(el.firstChild);   // nœuds déplacés : tris et boutons conservés
    const actifs = U.filter((u) => u.jours_actifs_30j > 0).length, retard = som("en_retard");
    el.innerHTML = '<div class="row tech-actions"><span class="mut tiny">Saison ' + esc(cache.userstats.saison) + " · données du " + fmt(cache.userstats.genere) + '</span><button class="btn pri" id="usXlsx2">⬇ Exporter en Excel</button></div>' +
      VZ.hero([
        { v: VZ.n(U.length), l: "Arbitres", s: actifs + " actif(s) sur 30 jours", c: "navy", ic: "◉" },
        { v: VZ.n(som("matchs_saison")), l: "Matchs de la saison", s: VZ.n(som("a_venir")) + " à venir · " + VZ.n(som("f3x3")) + " en 3x3", c: "blue", ic: "⚑" },
        { v: VZ.n(Math.round(som("km_saison"))) + " km", l: "Kilomètres", s: Math.round(som("km_saison") / Math.max(1, som("matchs_saison"))) + " km A/R par match", c: "violet", ic: "➜" },
        { v: eur(som("indemnites_saison")), l: "Indemnités", s: "reçu " + eur(som("recu_saison")) + " (" + pct(som("recu_saison"), som("indemnites_saison")) + ")", c: "green", ic: "€" },
        { v: eur(som("reste_a_recevoir")), l: "Reste à recevoir", s: retard + " paiement(s) en retard", c: retard ? "red" : "gold", ic: "⏳" }]) +
      '<div class="vz-g2">' +
      VZ.carte("Matchs par arbitre", "saison", VZ.barresH(U.filter((u) => u.matchs_saison).sort((a, b) => b.matchs_saison - a.matchs_saison).map((u) => ({ l: u.prenom, v: u.matchs_saison })))) +
      VZ.carte("Argent reçu / dû", "saison", VZ.anneau([{ l: "Reçu", v: som("recu_saison"), c: "#16A34A" }, { l: "Reste à recevoir", v: Math.max(0, som("reste_a_recevoir")), c: "#E0313C" }], pct(som("recu_saison"), som("indemnites_saison")), "encaissé")) +
      "</div>" +
      // b268 (retour du 23/12 : « une page énorme ») — plus une carte par arbitre : un champ de recherche et les 12 premiers, le reste en cherchant un nom.
      '<div class="card"><div class="card-head"><h3>Trouver un arbitre</h3><input type="search" id="usQ" placeholder="Prénom ou nom…" aria-label="Chercher un arbitre" style="max-width:240px"></div><div id="usListe"></div></div>' +
      '<details class="vz-detail"><summary>Tableau détaillé (27 colonnes, triable)</summary><div class="vz-detail-c"></div></details>';
    el.querySelector(".vz-detail-c").appendChild(frag);
    const usListe = () => { const q = el.querySelector("#usQ").value.trim().toLowerCase(), T = U.filter((u) => !q || ((u.prenom || "") + " " + (u.nom || "")).toLowerCase().includes(q)).sort((a, b) => (b.matchs_saison || 0) - (a.matchs_saison || 0));
      el.querySelector("#usListe").innerHTML = T.length ? '<div class="tbl"><table><thead><tr><th>Arbitre</th><th>Activité</th><th class="num right">Matchs</th><th class="num right">Km</th><th class="num right">Dû</th><th>Reçu</th><th>Retards</th></tr></thead><tbody>' +
        T.slice(0, 12).map((u) => { const du = Number(u.indemnites_saison) || 0, recu = Number(u.recu_saison) || 0, act = u.jours_actifs_30j || 0;
          return '<tr class="clic" data-u="' + esc(nomDe({ prenom: u.prenom, nom_ffbb: u.nom }, "")) + '"><td><strong>' + esc(u.prenom || "—") + '</strong><br><span class="mut tiny">' + esc(libN(u.niveau || "") || "niveau ?") + " · " + esc(u.comite || "?") + '</span></td><td><span class="vz-pill ' + (act >= 8 ? "ok" : act ? "moy" : "ko") + '">' + (act ? act + " j actifs" : "inactif") + '</span></td><td class="num right">' + VZ.n(u.matchs_saison) + '</td><td class="num right">' + VZ.n(Math.round(u.km_saison || 0)) + '</td><td class="num right">' + eur(du) + "</td><td>" + VZ.jauge(recu, du, u.en_retard ? "#EA580C" : "#16A34A") + ' <span class="tiny">' + pct(recu, du) + "</span></td><td>" + (u.en_retard ? badge(u.en_retard + " en retard", "red") : '<span class="mut">—</span>') + "</td></tr>"; }).join("") +
        "</tbody></table></div>" + (T.length > 12 ? '<p class="mut tiny tbl-foot">' + (T.length - 12) + " autre(s) : tape un nom pour les trouver.</p>" : "") : '<p class="vide">Aucun arbitre à ce nom.</p>';
      el.querySelectorAll("#usListe tr[data-u]").forEach((tr) => (tr.onclick = async () => { try { const L = cache.arbitres || (cache.arbitres = (await admin("arbitres.liste")).data || []), n = tr.dataset.u.toLowerCase(), M = L.filter((a) => nomDe(a.profil || {}, "").toLowerCase() === n);
        if (M.length === 1) ficheDe(M[0].id); else { $("recherche").value = tr.dataset.u; location.hash = "#arbitres"; } } catch (e) { toast(e.message, "err"); } })); };
    el.querySelector("#usQ").oninput = usListe; usListe();
    const bx = el.querySelector("#usXlsx"); if (bx) { $("usXlsx2").onclick = () => bx.click(); bx.closest(".tech-actions").remove(); }
  };

  // b97 — demandes d'import d'historique (dépôts de PDF depuis l'app) sous les inscriptions
  const _inscAncien = rendus.inscriptions;
  rendus.inscriptions = async function (force, x) {
    // b200 — liste et imports chargés ensemble ; imports gardés en cache (avant : relus à chaque clic de filtre, carte parfois en double)
    const imp = force || !cache.imports ? rpcAdmin("rt_import_demandes_admin").then((r) => { cache.imports = r || []; }, () => {}) : null;
    await Promise.all([_inscAncien(force, x), imp]);
    const L = cache.imports; if (!L || courant !== "inscriptions") return;
    const el = $("sec-inscriptions"), box = document.createElement("div");
    el.querySelectorAll(".imports-carte").forEach((c) => c.remove());
    box.innerHTML = VZ.carte("Imports d'historique", "PDF déposés par les arbitres depuis l'app · 60 jours", L.length ? '<div class="tbl"><table><thead><tr><th>Arbitre</th><th>Le</th><th class="num right">PDF envoyés</th><th class="num right">Encore à rapatrier</th></tr></thead><tbody>' +
      L.map((d) => "<tr><td>" + esc(nomDe({ prenom: d.prenom, nom_ffbb: d.nom })) + "</td><td>" + fmt(d.le) + '</td><td class="num right">' + esc(d.fichiers) + '</td><td class="num right">' + (d.en_attente ? '<span class="badge orange">' + esc(d.en_attente) + "</span>" : '<span class="badge green">0</span>') + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">Aucun dépôt pour l\'instant. Les moteurs rapatrient les PDF seuls toutes les 30 minutes.</p>');
    box.firstChild.classList.add("imports-carte"); el.appendChild(box.firstChild);
  };


  // =====================================================================
  // b97d — ASSISTANT IA : synthèse du jour + questions libres. La console rassemble des chiffres agrégés
  // (cockpit, usage, arbitres, stock de moteurs), les envoie à la fonction Supabase admin-ia (b126) qui interroge l'IA.
  // Aucun contenu de convocation n'est transmis. La réponse s'affiche ici, rien n'est appliqué automatiquement.
  // =====================================================================
  function mdVersHtml(t) {
    const lignes = esc(t).split("\n"); let h = "", liste = false;
    const inl = (x) => x.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");
    lignes.forEach((l) => { const m = l.match(/^\s*[-*•]\s+(.*)/), n = l.match(/^\s*\d+[.)]\s+(.*)/);
      if (m || n) { if (!liste) { h += "<ul>"; liste = true; } h += "<li>" + inl((m || n)[1]) + "</li>"; return; }
      if (liste) { h += "</ul>"; liste = false; }
      if (/^#{1,4}\s/.test(l)) h += "<h3>" + inl(l.replace(/^#+\s*/, "")) + "</h3>"; else if (l.trim()) h += "<p>" + inl(l) + "</p>"; });
    return h + (liste ? "</ul>" : "");
  }
  async function iaDonnees() {
    const sur = async (f) => { try { return await f(); } catch (e) { return { erreur: e.message }; } };
    const [ck, ap, us, st] = await Promise.all([sur(() => rpcAdmin("rt_cockpit")), sur(() => rpcAdmin("rt_stats_app")), sur(() => rpcAdmin("rt_stats_users")), sur(() => rpcAdmin("rt_stock_etat"))]);   // b200 : ensemble
    const allege = (o, n) => JSON.stringify(o, (k, v) => (Array.isArray(v) && k !== "moteurs" && v.length > n ? v.slice(-n) : v));   // b200 : la liste des moteurs reste complète
    iaDonnees.noms = {}; iaDonnees.qui = {};   // pseudonymes : l'IA ne voit que ARB-1, ARB-2… ; les prénoms sont remis à l'affichage
    const arb = ((us && us.arbitres) || []).map((u, i) => { iaDonnees.noms["ARB-" + (i + 1)] = u.prenom || "?"; iaDonnees.qui["ARB-" + (i + 1)] = { prenom: u.prenom || "", nom: u.nom || "" }; return { id: "ARB-" + (i + 1), statut: u.statut, niveau: u.niveau, comite: u.comite, inscrit: u.inscrit_le, derniere_activite: u.derniere_activite, jours_actifs_30j: u.jours_actifs_30j, matchs_saison: u.matchs_saison, a_venir: u.a_venir, reste: u.reste_a_recevoir, en_retard: u.en_retard, dernier_import: u.dernier_match_importe }; });
    let txt = JSON.stringify({ date: jourIso() + " " + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + " (heure de Paris)", cockpit: JSON.parse(allege(ck, 14)), usage: { kpi: ap && ap.kpi, jours_14: ((ap && ap.jours) || []).slice(-14), onglets: ((ap && ap.onglets) || []).slice(0, 8) }, arbitres: arb, stock_moteurs: st });
    // b102 — chiffres clés du jour (gardés en historique) et ceux de la veille (comparaison par l'IA)
    const U = (us && us.arbitres) || [], som = (k) => U.reduce((t, u) => t + (Number(u[k]) || 0), 0), K = (ap && ap.kpi) || {}, M = (ck && ck.moteurs) || [], F = (ck && ck.file) || {};
    iaDonnees.chiffres = { arbitres_actifs_7j: K.actifs_7j ?? null, comptes: K.comptes ?? U.length, matchs_saison: som("matchs_saison"), a_venir: som("a_venir"), reste_a_recevoir: Math.round(som("reste_a_recevoir")),
      paiements_en_retard: som("en_retard"), moteurs_en_ligne: M.filter(enMarche).length, moteurs: M.length, demandes_inscription: F.inscriptions_attente || 0, tickets_ouverts: F.tickets_ouverts || 0, minutes_utilisation_30j: K.minutes_30j ?? null };
    try { const v = await synthLire(3); iaDonnees.veille = v.find((x) => x.jour < jourIso()) || null; } catch (e) { iaDonnees.veille = null; }
    if (iaDonnees.veille) txt = txt.replace(/\}$/, ',"VEILLE":' + JSON.stringify({ jour: iaDonnees.veille.jour, chiffres: iaDonnees.veille.chiffres }) + ',"AUJOURDHUI":' + JSON.stringify(iaDonnees.chiffres) + "}");
    Object.entries(iaDonnees.noms).forEach(([id, p]) => { if (p && p.length > 2) txt = txt.split('"' + p + '"').join('"' + id + '"'); });   // prénoms restants (cockpit, stock) → pseudonymes
    txt = txt.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[e-mail]");
    // b200 — trop long : on allège (détail par jour, puis liste des arbitres, puis stock) au lieu de couper le texte (JSON invalide, comparaison avec la veille perdue)
    let o2 = null;
    while (txt.length > 24000) { o2 = o2 || JSON.parse(txt);
      if (o2.cockpit && Array.isArray(o2.cockpit.series) && o2.cockpit.series.length > 7) o2.cockpit.series = o2.cockpit.series.slice(-7);
      else if (Array.isArray(o2.arbitres) && o2.arbitres.length > 10) o2.arbitres = o2.arbitres.slice(0, Math.floor(o2.arbitres.length * 0.8));
      else if (Array.isArray(o2.stock_moteurs) && o2.stock_moteurs.length > 10) o2.stock_moteurs = o2.stock_moteurs.slice(-10);
      else return txt.slice(0, 24000);
      txt = JSON.stringify(o2); }
    return txt;
  }
  async function iaAppel(question) {
    // b126 — fonction Supabase admin-ia (le moteur principal n'accepte que son propriétaire, pas le compte admin dédié)
    const donnees = await iaDonnees(), t = await jeton();
    const r = await fetch(SB_URL + "/functions/v1/admin-ia", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ donnees, question: question || "" }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) throw new Error("AUTH_REQUIRED");
    if (!r.ok) throw new Error((j && (j.error || j.message)) || "Erreur " + r.status + " (délai dépassé ou service indisponible)");   // b200 : avant, une panne donnait une réponse vide
    if (!j || j.success === false) throw new Error((j && j.error) || "Réponse illisible du moteur");
    if (!String((j.result || {}).texte || "").trim()) throw new Error("Réponse vide de l'assistant : réessaie dans un moment");
    let rep = (j.result || {}).texte || "", actions = [];
    // b99 — bloc ```actions [...]``` proposé par l'IA : extrait AVANT de remettre les prénoms (les ARB-n servent à retrouver l'arbitre)
    const mb = rep.match(/```actions\s*([\s\S]*?)```/);
    if (mb) { try { actions = JSON.parse(mb[1]); } catch (e) { actions = []; } rep = rep.replace(mb[0], "").trim(); }
    const prenoms = (x) => { let t = String(x || ""); Object.entries(iaDonnees.noms || {}).sort((a, b) => b[0].length - a[0].length || b[0].localeCompare(a[0])).forEach(([id, p]) => { t = t.split(id).join(p); }); return t; };
    iaAppel.synth = null;
    if (!question) { try { const o = JSON.parse(rep.slice(rep.indexOf("{"), rep.lastIndexOf("}") + 1)); if (o && o.meteo) { iaAppel.synth = o; actions = Array.isArray(o.actions) ? o.actions : []; rep = ""; } } catch (e) { /* texte libre : affichage Markdown */ } }
    iaAppel.actions = (Array.isArray(actions) ? actions : []).slice(0, 4);
    iaAppel.prenoms = prenoms;
    return prenoms(rep);
  }
  // b99 — ACTIONS PROPOSÉES : rien ne part sans le clic « Valider » puis la confirmation. Liste blanche stricte.
  const IA_CMD_OK = { synchro: "Relever ses mails + synchroniser", diagnostic: "Diagnostic complet", declencheurs: "Réinstaller les déclencheurs", carburant: "Relever le prix du carburant" };
  const IA_BOUTONS = { profil: "Ouvrir mon profil", guide: "Ouvrir le guide", import: "Importer mes PDF", paiements: "Voir mes paiements" };
  async function iaCibles(ref) {
    if (!cache.arbitres) cache.arbitres = (await admin("arbitres.liste")).data || [];
    const A = cache.arbitres.filter((a) => ["actif", "inscrit"].includes((a.profil || {}).statut));
    if (ref === "tous") return A;
    const q = (iaDonnees.qui || {})[ref]; if (!q) return [];
    const n = (x) => String(x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    return A.filter((a) => n(a.profil.prenom) === n(q.prenom) && (!q.nom || n(a.profil.nom_ffbb) === n(q.nom))).slice(0, 1);
  }
  function iaActionValide(a) {
    if (!a || typeof a !== "object") return false;
    const qui = a.arbitre === "tous" || /^ARB-\d+$/.test(a.arbitre || "");
    if (a.type === "annonce") return qui && typeof a.texte === "string" && a.texte.trim().length >= 5 && a.texte.length <= 400;
    const a_soi = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);   // b200 : « toString », « __proto__ »… refusés
    if (a.type === "commande") return qui && a_soi(IA_CMD_OK, a.commande);
    if (a.type === "ouvrir") return a_soi(SECTIONS, a.page);
    return false;
  }
  function iaRendActions(box, actions) {
    const ok = (actions || []).filter(iaActionValide); if (!ok.length) return;
    const P = iaAppel.prenoms || ((t) => t);
    const lib = (a) => a.type === "annonce" ? "Bannière pour " + (a.arbitre === "tous" ? "tous les arbitres" : P(a.arbitre))
      : a.type === "commande" ? IA_CMD_OK[a.commande] + " — " + (a.arbitre === "tous" ? "tous les moteurs" : "moteur de " + P(a.arbitre))
      : "Ouvrir la page « " + SECTIONS[a.page] + " »";
    box.insertAdjacentHTML("beforeend", '<div class="ia-acts"><p class="mut tiny">Actions proposées · rien n\'est envoyé sans ta validation</p>' + ok.map((a, i) =>
      '<div class="ia-act" data-i="' + i + '"><div><strong>' + esc(lib(a)) + "</strong>" +
      (a.type === "annonce" ? '<p class="ia-act-t">« ' + esc(P(a.texte)) + " »" + (IA_BOUTONS[a.bouton] ? ' <span class="mut tiny">· bouton : ' + esc(IA_BOUTONS[a.bouton]) + "</span>" : "") + "</p>" : "") +
      (a.pourquoi ? '<p class="mut tiny">' + esc(P(a.pourquoi)) + "</p>" : "") +
      '</div><div class="row"><button class="btn sm pri" data-ok>Valider</button><button class="btn sm" data-non>Ignorer</button></div></div>').join("") + "</div>");
    box.querySelectorAll(".ia-act").forEach((el) => {
      const a = ok[Number(el.dataset.i)], fin = (t, cl) => { el.innerHTML = '<p class="' + cl + ' tiny">' + esc(t) + "</p>"; };
      el.querySelector("[data-non]").onclick = () => fin("Ignorée", "mut");
      el.querySelector("[data-ok]").onclick = async (ev) => {
        if (a.type === "ouvrir") { location.hash = "#" + a.page; return; }
        const btn = ev.currentTarget; btn.disabled = true;
        try {
          const cibles = await iaCibles(a.arbitre);
          if (!cibles.length) throw new Error("Arbitre introuvable : vérifie dans la page Arbitres");
          if (a.type === "annonce") {
            const txt = P(a.texte);
            const okB = OUTILS.seuils && OUTILS.seuils.envoi(cibles.length) ? await OUTILS.valider({ titre: "Publier la bannière proposée par l'IA", lignes: ["Pour : <b>" + cibles.length + " arbitre(s)</b>", "<em>" + esc(txt) + "</em>"] }) : await confirmer("Publier la bannière", "Afficher ce message à <strong>" + cibles.length + "</strong> arbitre(s) ?<br><br><em>" + esc(txt) + "</em>", "Publier");   // audit 13/12
            if (!okB) { btn.disabled = false; return; }
            await sbRest("annonces", "POST", cibles.map((c) => ({ user_id: c.id, texte: txt.replace(/\{prenom\}/g, c.profil.prenom || ""), action: IA_BOUTONS[a.bouton] ? a.bouton : null, lib_action: IA_BOUTONS[a.bouton] || null, style: "info" })));
            fin("Bannière publiée pour " + cibles.length + " arbitre(s)", "ok");
          } else {
            const m = cibles.filter((c) => (c.profil || {}).api_url);
            if (!m.length) throw new Error("Aucun moteur rattaché à cet arbitre");
            // b200 — envoi en parallèle ; après un échec partiel, un nouveau clic ne renvoie qu'aux moteurs pas encore servis
            const servis = a._servis || (a._servis = new Set()), reste = m.filter((c) => !servis.has(c.id));
            if (!(await confirmer(IA_CMD_OK[a.commande], "Envoyer « " + esc(IA_CMD_OK[a.commande]) + " » à " + reste.length + " moteur(s)" + (servis.size ? " (déjà envoyé à " + servis.size + ")" : "") + " ? Exécution dans les 10 minutes.", "Envoyer"))) { btn.disabled = false; return; }
            const res = await Promise.allSettled(reste.map((c) => admin("commande.creer", { user_id: c.id, action_moteur: a.commande, params: {} }).then(() => servis.add(c.id))));
            const ko = res.filter((x) => x.status === "rejected").length;
            if (ko) { btn.disabled = false; toast("Envoyé à " + servis.size + " moteur(s), échec pour " + ko + " : reclique pour réessayer seulement ceux-là", "err"); return; }
            fin("Commande envoyée à " + servis.size + " moteur(s)", "ok");
          }
        } catch (e) { btn.disabled = false; toast(e.message, "err"); }
      };
    });
  }
  // b102 — SYNTHÈSE DU JOUR : mise en page (verdict, comparaison avec la veille, actions), historique en base (admin_syntheses).
  const jourIso = (d) => { const x = d ? new Date(d) : new Date(); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  async function synthLire(n) { return (await sbRest("admin_syntheses?select=jour,chiffres,synthese,cree_le&order=jour.desc&limit=" + (n || 14))) || []; }
  // b248 — l'accueil produit la synthèse du jour tout seul s'il n'y en a pas encore (une tentative par jour et par navigateur ; on peut la couper dans Paramètres › Interface).
  let synthEnCours = null;
  function synthProduire() {
    if (synthEnCours) return synthEnCours;
    synthEnCours = (async () => { await iaAppel(""); if (iaAppel.synth) { const P = iaAppel.prenoms || ((x) => x), lisible = JSON.parse(P(JSON.stringify(Object.assign({}, iaAppel.synth, { actions: undefined })))); await synthEcrire(iaDonnees.chiffres, lisible); cache.acSynth = null; } })()
      .finally(() => { synthEnCours = null; });
    return synthEnCours;
  }
  async function synthEcrire(chiffres, synthese) {
    const r = await fetch(SB_URL + "/rest/v1/admin_syntheses?on_conflict=jour", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json", Prefer: "return=minimal,resolution=merge-duplicates" },
      body: JSON.stringify({ jour: jourIso(), chiffres: chiffres || {}, synthese: synthese || null, cree_le: new Date().toISOString() }) });
    if (!r.ok) throw new Error("Historique non enregistré (" + r.status + ")");
  }
  const SY_LIB = { arbitres_actifs_7j: ["Arbitres actifs 7 j", 1], comptes: ["Comptes", 1], matchs_saison: ["Matchs de la saison", 1], a_venir: ["Matchs à venir", 1], reste_a_recevoir: ["Reste à recevoir (€)", -1],
    paiements_en_retard: ["Paiements en retard", -1], moteurs_en_ligne: ["Moteurs en ligne", 1], demandes_inscription: ["Demandes d'inscription", 0], tickets_ouverts: ["Tickets ouverts", -1], minutes_utilisation_30j: ["Minutes d'usage 30 j", 1] };
  function synthDeltas(auj, veille) {   // comparaison calculée (pas l'IA) : sens = mieux / pire / stable
    return Object.keys(SY_LIB).filter((k) => auj && auj[k] != null).map((k) => {
      const a = Number(auj[k]) || 0, v = veille && veille[k] != null ? Number(veille[k]) : null, d = v == null ? null : a - v, bon = SY_LIB[k][1];
      const sens = d == null || d === 0 || bon === 0 ? "stable" : (d > 0) === (bon > 0) ? "mieux" : "pire";
      return { k, l: SY_LIB[k][0], v: a.toLocaleString("fr-FR"), d, sens };
    });
  }
  // b200 — une synthèse mal formée (listes reçues en texte) ne fait plus planter l'Assistant ni l'Accueil
  function synthNorm(o) {
    o = o && typeof o === "object" ? Object.assign({}, o) : {}; const L = (x) => (Array.isArray(x) ? x : []);
    o.a_faire = L(o.a_faire); o.idees = L(o.idees); o.blocs = L(o.blocs).map((b) => Object.assign({}, b, { points: L(b && b.points) }));
    if (!o.meteo || typeof o.meteo !== "object") o.meteo = {};
    return o;
  }
  function synthHtml(o, chiffres, veille, quand) {
    o = synthNorm(o);
    const P = iaAppel.prenoms || ((t) => t), NIV = { ok: ["Tout va bien", "#16A34A", "✓"], attention: ["À surveiller", "#EA580C", "!"], critique: ["Critique", "#DC2626", "✕"] }, n = NIV[o.meteo && o.meteo.niveau] || NIV.attention;
    const D = synthDeltas(chiffres, veille && veille.chiffres);
    const delta = (x) => x.d == null ? '<span class="sy-d">—</span>' : '<span class="sy-d sy-' + x.sens + '">' + (x.d > 0 ? "▲ +" : x.d < 0 ? "▼ " : "= ") + (x.d ? Math.abs(x.d).toLocaleString("fr-FR") : "") + "</span>";
    const URG = { 1: ["Urgent", "#DC2626"], 2: ["Aujourd'hui", "#EA580C"], 3: ["Quand tu peux", "#2563EB"] };
    return '<div class="sy">' +
      '<div class="sy-meteo" style="--c:' + n[1] + '"><span class="sy-ic">' + n[2] + '</span><div><p class="sy-q">' + esc(quand || "") + " · " + n[0] + "</p><h3>" + esc(P(o.meteo && o.meteo.titre || "")) + "</h3><p>" + esc(P(o.meteo && o.meteo.resume || "")) + "</p></div></div>" +
      (D.length ? '<div class="sy-sec"><h4>' + (veille ? "Par rapport à hier (" + esc(new Date(veille.jour).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "short" })) + ")" : "Chiffres du jour <span class=\"mut tiny\">· la comparaison avec la veille commence demain</span>") + '</h4><div class="sy-kpis">' +
        D.map((x) => '<div class="sy-k"><span>' + esc(x.l) + "</span><b>" + esc(x.v) + "</b>" + (veille ? delta(x) : "") + "</div>").join("") + "</div></div>" : "") +
      ((o.a_faire || []).length ? '<div class="sy-sec"><h4>À faire aujourd\'hui</h4><div class="sy-todo">' + o.a_faire.map((a) => { const u = URG[a.urgence] || URG[3];
        return '<a class="sy-t" href="#' + esc(SECTIONS[a.page] ? a.page : "cockpit") + '" style="--c:' + u[1] + '"><span class="sy-u">' + u[0] + "</span><b>" + esc(P(a.titre)) + "</b><span>" + esc(P(a.pourquoi || "")) + "</span><em>" + esc(SECTIONS[a.page] || "") + " ›</em></a>"; }).join("") + "</div></div>" : "") +
      ((o.arbitres || []).length ? '<div class="sy-sec"><h4>Arbitres à suivre</h4><div class="sy-arb">' + o.arbitres.map((a, k) => '<div class="sy-a"><span class="vz-av" style="background:' + VZ.pal[k % VZ.pal.length] + '">' + esc(P(a.id || "?").slice(0, 1)) + "</span><div><b>" + esc(P(a.id || "")) + "</b><p>" + esc(P(a.situation || "")) + '</p><p class="sy-cons">→ ' + esc(P(a.conseil || "")) + "</p></div></div>").join("") + "</div></div>" : "") +
      ((o.blocs || []).length ? '<div class="sy-blocs">' + o.blocs.map((b) => '<div class="sy-b"><h4>' + esc(b.titre) + "</h4><ul>" + (b.points || []).map((x) => "<li>" + esc(P(x)) + "</li>").join("") + "</ul></div>").join("") + "</div>" : "") +
      ((o.idees || []).length || o.bonne_nouvelle ? '<div class="sy-blocs">' + ((o.idees || []).length ? '<div class="sy-b"><h4>Idées d\'amélioration</h4><ul>' + o.idees.map((x) => "<li>" + esc(P(x)) + "</li>").join("") + "</ul></div>" : "") +
        (o.bonne_nouvelle ? '<div class="sy-b sy-bn"><h4>Bonne nouvelle</h4><p>' + esc(P(o.bonne_nouvelle)) + "</p></div>" : "") + "</div>" : "") + "</div>";
  }
  // b202 — RAPPORT AUTOMATIQUE : chaque soir, le serveur fait le rapport et l'envoie par e-mail, sans ouvrir l'admin
  // (fonction serveur « rapport-ia »). Ici : allumer / éteindre, heure, adresse, derniers passages, ce qui manque pour que ça marche.
  async function rapportApi(action, extra) {
    let r;
    try { r = await fetch(SB_URL + "/functions/v1/rapport-ia", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ action }, extra || {})) }); }
    catch (e) { if (/AUTH_REQUIRED/.test(e.message)) throw e; throw Object.assign(new Error("serveur injoignable"), { absent: true }); }   // fonction pas installée : la réponse n'est même pas lisible par la page
    const j = await r.json().catch(() => ({}));
    if (r.status === 404) throw Object.assign(new Error("pas encore installé"), { absent: true });
    if (r.status === 401 || r.status === 403) throw new Error("AUTH_REQUIRED");
    if (!r.ok || j.error) throw new Error(j.error || "Erreur " + r.status);
    return j;
  }
  const RA_NIV = { ok: "Tout va bien", attention: "À surveiller", critique: "Critique" };
  function rapportPassage(x) {   // une ligne du journal → une phrase
    const d = x.details || {}, main = d.declencheur === "admin" ? " · lancé à la main" : "";
    if (x.action === "rapport_ia.envoye") return ["green", (d.envoye_a ? "Affichée et envoyée à " + d.envoye_a : "Affichée ici") + " · " + (RA_NIV[d.niveau] || "") + (d.titre ? " : " + d.titre : "") + main];
    if (x.action === "rapport_ia.sans_ia") return ["orange", (d.envoye_a ? "Affichée et envoyée à " + d.envoye_a : "Affichée ici") + " · chiffres seuls" + (d.erreur_ia ? " (IA : " + d.erreur_ia + ")" : "") + main];
    return ["red", "Échec : " + (d.erreur || d.erreur_mail || "raison inconnue") + main];
  }
  function rapportAutoCarte(box, apres) {
    // b269 (retour du 24/12 : « ma boîte mail est inondée de rapports : je veux la synthèse affichée ici, plus par mail ») — replié sous la synthèse.
    box.innerHTML = '<details class="card ra pa-det"><summary><b>Synthèse automatique</b> <span class="sub" id="raEtat">lecture…</span></summary>' +
      '<p class="mut tiny">Chaque soir, la synthèse du jour se prépare toute seule et s\'affiche sur cette page. L\'IA ne reçoit aucun nom.</p>' +
      '<div id="raCorps"></div></details>';
    const z = (id) => box.querySelector("#" + id), h59 = (h) => String(h).padStart(2, "0") + " h 59";
    let etat = null, occupe = false;
    const rendre = () => {
      if (!etat || etat.absent) {
        z("raEtat").innerHTML = badge("pas installé", "gray");
        z("raCorps").innerHTML = '<p class="ra-info">Le rapport automatique n\'est pas encore installé sur le serveur' + (etat && etat.raison && etat.raison !== "pas encore installé" ? " (" + esc(etat.raison) + ")" : "") + ". Les fichiers sont prêts : l\'installation se fait avec ton accord. D\'ici là, le bouton « Synthèse du jour » continue de marcher quand l\'admin est ouverte.</p>";
        return;
      }
      if (etat.panne) {
        z("raEtat").innerHTML = badge("état illisible", "orange");
        z("raCorps").innerHTML = '<p class="err">Lecture de l\'état impossible : ' + esc(etat.raison || "") + '</p><div class="bm-l"><button class="btn" id="raRelire">Réessayer</button></div>';
        z("raRelire").onclick = charger;
        return;
      }
      const R = etat.reglages || {}, P = etat.pret || {}, manque = [];
      if (!P.base) manque.push("la base n'autorise pas encore le serveur à lire les chiffres");
      if (!P.ia) manque.push("la clé de l'IA est absente du serveur");
      if (R.mail === true && !P.mail) manque.push("l'envoi de mail n'est pas configuré sur le serveur");
      if (!P.minuteur) manque.push("le minuteur n'est pas installé : le rapport ne partira pas tout seul");
      const ancien = R.mail === undefined;   // serveur pas encore mis à jour : il envoie toujours le mail
      z("raEtat").innerHTML = (R.actif ? badge("allumée", P.minuteur && P.base ? "green" : "orange") : badge("éteinte", "gray")) + " · chaque soir à " + h59(R.heure) + " · " + (ancien ? badge("le mail part encore", "orange") + " à " + esc(R.destinataire || "") + " (serveur à mettre à jour)" : R.mail ? "affichée ici et envoyée à " + esc(R.destinataire || "") : "affichée ici, sans mail");
      z("raCorps").innerHTML =
        (manque.length ? '<div class="ra-manque"><b>À régler avant que ça marche :</b><ul>' + manque.map((m) => "<li>" + esc(m) + "</li>").join("") + "</ul></div>" : "") +
        '<div class="bm-l"><label class="f">Heure<select id="raHeure" aria-label="Heure de la synthèse">' + Array.from({ length: 24 }, (_, h) => '<option value="' + h + '"' + (h === R.heure ? " selected" : "") + ">" + h59(h) + "</option>").join("") + "</select></label>" +
        '<label class="cat-case"><input type="checkbox" id="raMail"' + (R.mail === true ? " checked" : "") + '> La recevoir aussi par e-mail</label><label class="f ra-to"' + (R.mail === true ? "" : " hidden") + '>Adresse<input id="raTo" type="email" autocomplete="off" value="' + esc(R.destinataire || "") + '"></label><button class="btn" id="raSauver">Enregistrer</button></div>' +
        '<div class="bm-l"><button class="btn ' + (R.actif ? "bd-off" : "pri") + '" id="raAct">' + (R.actif ? "Éteindre la synthèse automatique" : "Allumer la synthèse automatique") + '</button><button class="btn" id="raGo">Faire la synthèse maintenant</button></div>' +
        '<h4 class="ra-t">Derniers passages</h4>' +
        ((etat.derniers || []).length ? '<ul class="ra-l">' + etat.derniers.map((x) => { const p = rapportPassage(x); return "<li>" + badge(fmt(x.at), p[0]) + " " + esc(p[1]) + "</li>"; }).join("") + "</ul>" : '<p class="mut tiny">Aucune synthèse automatique pour l\'instant.</p>');
      const bloque = (v) => { occupe = v; box.querySelectorAll("button, select, input").forEach((b) => (b.disabled = v)); };
      const faire = async (f) => { if (occupe) return; bloque(true); try { await f(); } catch (e) { if (/AUTH_REQUIRED/.test(e.message)) erreur(e); else toast(e.message, "err"); } finally { bloque(false); } };
      z("raMail").onchange = () => { z("raTo").parentElement.hidden = !z("raMail").checked; };
      z("raSauver").onclick = () => faire(async () => { const mail = z("raMail").checked, j = await rapportApi("regler", Object.assign({ heure: Number(z("raHeure").value), mail }, mail ? { destinataire: z("raTo").value.trim() } : {})); etat.reglages = j.reglages; cache.journal = null; toast("Réglages enregistrés", "ok"); rendre(); });
      z("raAct").onclick = async () => { const v = !R.actif;
        if (!(await confirmer(v ? "Allumer la synthèse automatique" : "Éteindre la synthèse automatique", v ? "Chaque soir à <strong>" + h59(R.heure) + "</strong>, la synthèse du jour se préparera toute seule et s'affichera ici" + (R.mail === false ? ", sans mail" : R.mail ? ", avec un mail à <strong>" + esc(R.destinataire) + "</strong>" : " (le serveur actuel envoie encore un mail à <strong>" + esc(R.destinataire) + "</strong>)") + ". Une synthèse = un appel à l'IA. Allumer ?" : "Plus aucune synthèse ne se fera toute seule tant que tu ne la rallumes pas. Éteindre ?", v ? "Allumer" : "Éteindre"))) return;
        faire(async () => { const j = await rapportApi("regler", { actif: v }); etat.reglages = j.reglages; cache.journal = null; toast(v ? "Synthèse automatique allumée" : "Synthèse automatique éteinte", "ok"); rendre(); }); };
      z("raGo").onclick = async () => {
        if (!(await confirmer("Faire la synthèse maintenant", "La synthèse du jour va être préparée par le serveur et affichée ici" + (R.mail === true ? ", et envoyée à <strong>" + esc(R.destinataire) + "</strong>" : ", sans mail") + ". Compte 1 à 2 minutes (un appel à l'IA).", "Lancer"))) return;
        faire(async () => { z("raGo").textContent = "Synthèse en cours (1 à 2 min)…";
          const j = await rapportApi("lancer", { envoyer: R.mail === true });
          if (j.ok && j.action !== "rapport_ia.echec") toast(j.action === "rapport_ia.sans_ia" ? "Synthèse faite avec les chiffres seuls (IA : " + (j.erreur_ia || "indisponible") + ")" : "Synthèse prête" + (j.envoye_a ? ", envoyée à " + j.envoye_a : ""), j.action === "rapport_ia.sans_ia" ? "err" : "ok");
          else toast("Synthèse en échec : " + (j.erreur || j.erreur_mail || "raison inconnue"), "err");
          cache.journal = null; cache.acSynth = null; await charger(); if (apres) await apres(); });
      };
    };
    const charger = async () => {
      try { etat = await rapportApi("etat"); }
      catch (e) { if (/AUTH_REQUIRED/.test(e.message)) return erreur(e); etat = { absent: !!e.absent, panne: !e.absent, raison: e.message }; }
      rendre();
    };
    charger();
  }
  rendus.synthese = async function () {   // b213 — la conversation a sa propre page (admin-assistant.js)
    const el = $("sec-synthese");
    if (!el.dataset.pret) {
      el.dataset.pret = "1";
      el.innerHTML = '<div class="ia-hero"><div><h2>Assistant d\'exploitation</h2><p>La synthèse lit tous les indicateurs, les compare avec la veille et te propose des actions. Elle se fait toute seule chaque soir et s\'affiche ici.</p></div><button class="btn pri" id="iaSynth">✦ Refaire la synthèse maintenant</button></div>' +
        '<div class="sy-hist" id="iaHist"></div><div id="iaRep"></div>' +
        '<div id="iaAuto"></div>';
      const histo = async (choisi) => {
        let L = []; try { L = await synthLire(14); } catch (e) { $("iaHist").innerHTML = ""; return L; }
        $("iaHist").innerHTML = L.filter((x) => x.synthese).length ? '<span class="mut tiny">Historique :</span>' + L.filter((x) => x.synthese).map((x) => '<button type="button" class="sy-j' + (x.jour === choisi ? " is-on" : "") + '" data-j="' + esc(x.jour) + '">' + esc(new Date(x.jour).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })) + "</button>").join("") : "";
        $("iaHist").querySelectorAll("[data-j]").forEach((b) => (b.onclick = () => { const x = L.find((y) => y.jour === b.dataset.j), v = L.find((y) => y.jour < x.jour); montrer(x.synthese, x.chiffres, v, "Synthèse du " + new Date(x.jour).toLocaleDateString("fr-FR")); histo(x.jour); }));
        return L;
      };
      const montrer = (o, ch, v, quand, acts) => { const box = $("iaRep"); box.innerHTML = '<div class="card ia-r">' + synthHtml(o, ch, v, quand) + "</div>"; if (acts && acts.length) iaRendActions(box.firstElementChild, acts); };
      let iaOccupe = false;   // b200 — une seule demande à la fois (un double clic lançait deux appels payants)
      const go = async (q) => {
        if (iaOccupe) return toast("L'assistant travaille déjà : attends sa réponse", "err");
        iaOccupe = true; ["iaSynth", "iaGo"].forEach((id) => { if ($(id)) $(id).disabled = true; });
        try { await goUne(q); } finally { iaOccupe = false; ["iaSynth", "iaGo"].forEach((id) => { if ($(id)) $(id).disabled = false; }); }
      };
      const goUne = async (q) => {
        const rep = $("iaRep");
        if (q) rep.insertAdjacentHTML("afterbegin", '<div class="card ia-r ia-load"><p class="mut">Question : ' + esc(q) + " · analyse en cours…</p></div>");
        else rep.innerHTML = '<div class="card ia-r ia-load"><p class="mut">Synthèse du jour · lecture des indicateurs et comparaison avec la veille (30 s à 1 min 30)…</p></div>';
        const box = rep.firstElementChild;
        try {
          const t = await iaAppel(q), acts = iaAppel.actions || [];
          if (!q && iaAppel.synth) {
            const P = iaAppel.prenoms || ((x) => x), lisible = JSON.parse(P(JSON.stringify(Object.assign({}, iaAppel.synth, { actions: undefined }))));
            try { await synthEcrire(iaDonnees.chiffres, lisible); cache.acSynth = null; } catch (e) { toast(e.message, "err"); }   // b200 : l'accueil relit la synthèse
            montrer(iaAppel.synth, iaDonnees.chiffres, iaDonnees.veille, "Aujourd'hui " + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), acts); histo(jourIso()); return;
          }
          box.classList.remove("ia-load"); box.innerHTML = '<p class="mut tiny">' + (q ? "Question : " + esc(q) + " · " : "") + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + "</p>" + mdVersHtml(t); iaRendActions(box, acts);
        } catch (e) { if (/AUTH_REQUIRED/.test(e.message)) return erreur(e); box.classList.remove("ia-load"); box.innerHTML = '<p class="err">Assistant indisponible : ' + esc(e.message) + "</p>"; }
      };
      $("iaSynth").onclick = () => go("");
      // à l'ouverture : la dernière synthèse enregistrée (celle du jour si elle existe)
      const derniere = async () => { const L = await histo(jourIso()), d = L.find((x) => x.synthese);
        if (d) { const v = L.find((y) => y.jour < d.jour); montrer(d.synthese, d.chiffres, v, (d.jour === jourIso() ? "Aujourd'hui " : "Synthèse du " + new Date(d.jour).toLocaleDateString("fr-FR") + " ") + new Date(d.cree_le).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })); } };
      rapportAutoCarte($("iaAuto"), derniere);   // b202 — après un rapport lancé à la main, on montre le nouveau rapport
      await derniere();
    }
  };


  // =====================================================================
  // b100 — ACCUEIL ADMIN : la page d'arrivée, même DA que « Utilisation » (kit VZ).
  // Rassemble l'essentiel : état global, chiffres clés, à faire (moniteur du cockpit), activité, argent, raccourcis.
  // =====================================================================
  let acRotation = null;
  rendus.accueil = async function (force) {
    const el = $("sec-accueil");
    if (!el.dataset.pret || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const sur = async (f) => { try { return await f(); } catch (e) { return null; } };
    // b200 — les 4 chargements partent ensemble (avant : l'un après l'autre, ~6 allers-retours avant d'afficher) ;
    // les chiffres d'usage et des arbitres sont partagés avec les pages Utilisation et Tableau des arbitres (plus chargés deux fois).
    await Promise.all([
      force || !cache.cockpit || !cache.cockpitAL ? sur(() => rendus.cockpit(force)) : null,   // calcule le moniteur d'alertes (section cachée)
      force || !cache.appstats ? sur(async () => { cache.appstats = await rpcAdmin("rt_stats_app"); }) : null,
      force || !cache.userstats ? sur(async () => { cache.userstats = await rpcAdmin("rt_stats_users"); }) : null,
      force || !cache.acSynth ? sur(async () => { cache.acSynth = (await synthLire(2)) || []; }) : null,
      sur(async () => { cache.acBq = await chargerBoutique(false); }),   // b246 : commandes de la boutique dans les cases de chiffres (null si boutique absente)
    ]);
    if (courant !== "accueil") return;   // on a changé de page pendant le chargement
    el.dataset.pret = "1";
    const C = cache.cockpit || {}, AL = cache.cockpitAL || [], E = cache.cockpitEtat || ["—", "gray"], S = cache.appstats || {}, K = S.kpi || {}, J = (S.jours || []).slice(-30);
    const U = (cache.userstats || {}).arbitres || [], som = (k) => U.reduce((t, u) => t + (Number(u[k]) || 0), 0), eur = (v) => Math.round(v || 0).toLocaleString("fr-FR") + " €";
    const M = C.moteurs || [], enLigne = M.filter(enMarche).length, ST = C.stock || [], libres = ST.filter((x) => x.statut === "libre").length;
    const F = C.file || {}, h = new Date().getHours(), salut = h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
    const coulEtat = { red: "#E0313C", orange: "#EA580C", green: "#16A34A", gray: "#64748B" }[E[1]] || "#64748B";
    const SEVC = { 1: "#E0313C", 2: "#EA580C", 3: "#F2B705", 4: "#64748B" };
    // b248 (D39, retours de Clément) — un accueil qui ne noie pas : la synthèse IA en tête (produite toute seule), « Et maintenant », 4 chiffres,
    // la liste À faire et l'activité. Les analyses détaillées sont dans Referee Tracker, les rapports dans Assistant IA.
    const SY = (cache.acSynth || []).find((x) => x.jour === jourIso() && x.synthese), SYv = (cache.acSynth || []).find((x) => x.jour < jourIso());
    const NIV = { ok: ["Tout va bien", "#16A34A"], attention: ["À surveiller", "#EA580C"], critique: ["Critique", "#DC2626"] };
    const cleAuto = "rt_admin_synth_auto", autoFaite = localStorage.getItem(cleAuto) === jourIso(), autoOk = regle("admin.interface").synthese_auto !== false && iaAppel && typeof iaAppel === "function";
    let carteSy;
    if (SY) { const o = synthNorm(SY.synthese), n = NIV[o.meteo && o.meteo.niveau] || NIV.attention, Dl = synthDeltas(SY.chiffres, SYv && SYv.chiffres).filter((x) => x.d);
      carteSy = '<div class="card ac-sy" style="--c:' + n[1] + '"><div class="ac-sy-h"><span class="badge" style="background:' + n[1] + ';color:#fff">' + n[0] + '</span><b>' + esc(o.meteo.titre || "Synthèse IA du jour") + '</b><a class="btn sm" href="#synthese">Poser une question ›</a></div><p class="mut">' + esc(o.meteo.resume || "") + "</p>" +
        ((o.a_faire || []).length ? '<ol class="ac-sy-t">' + o.a_faire.slice(0, 3).map((a) => "<li><b>" + esc(a.titre) + "</b> <span class=\"mut\">" + esc(a.pourquoi || "") + "</span></li>").join("") + "</ol>" : "") +
        (Dl.length ? '<div class="ac-sy-d">' + Dl.slice(0, 6).map((x) => '<span class="sy-' + x.sens + '">' + esc(x.l) + " " + (x.d > 0 ? "+" : "") + x.d.toLocaleString("fr-FR") + "</span>").join("") + "</div>" : "") + "</div>"; }
    else if (synthEnCours || (autoOk && !autoFaite)) carteSy = '<div class="card ac-sy ac-sy-att" style="--c:#64748B"><div class="ac-sy-h"><span class="badge" style="background:#64748B;color:#fff">Synthèse IA</span><b>En préparation…</b></div><p class="mut">L\'assistant lit les indicateurs et les compare à hier (30 s à 1 min 30). La page se met à jour toute seule.</p></div>';
    else carteSy = '<div class="card ac-sy" style="--c:#64748B"><div class="ac-sy-h"><span class="badge" style="background:#64748B;color:#fff">Synthèse IA</span><b>Pas encore produite aujourd\'hui</b><button class="btn sm pri" id="acSyGo">Produire maintenant</button></div></div>';
    // b258 (D39) — accueil sur le modèle des grands outils de gestion (Business Central « Role Center », SAP My Home, Shopify Home) :
    // 1. une phrase d'actualité qui tourne (headline), 2. la synthèse IA, 3. les files d'attente en tuiles cliquables (« cues », groupées),
    // 4. quatre chiffres clés avec tendance, 5. les tâches et l'activité. Chaque bloc répond à une question ; le détail est dans les menus.
    const BQ = cache.acBq, CB = BQ ? (BQ.commandes || []) : null, SAVL = BQ ? (BQ.sav || []) : [], cmpt = (k) => Number(compteurs[k]) || 0;
    const dans = (d, n) => d && Date.now() - Date.parse(d) < n * 864e5, vendue = (c) => !["remboursee", "contestee"].includes(c.statut);
    const V7 = CB ? CB.filter((c) => dans(c.cree_le, 7) && vendue(c)) : [], V30 = CB ? CB.filter((c) => dans(c.cree_le, 30) && vendue(c)) : [], somme = (L) => L.reduce((t, c) => t + (Number(c.total) || 0), 0);
    const urgents = AL.filter((a) => a.s <= 2).length;
    const titres = [
      CB ? "Ventes des 7 derniers jours : " + eurC(somme(V7)) + " · " + V7.length + " commande(s)" : null,
      VZ.n(K.actifs_7j) + " arbitre(s) actif(s) sur " + VZ.n(K.comptes) + " cette semaine",
      VZ.n(K.matchs_importes_7j) + " match(s) importé(s) en 7 jours · " + VZ.n(som("a_venir")) + " à venir",
      (urgents ? urgents + " point(s) urgent(s)" : "Rien d'urgent") + " · " + enLigne + "/" + M.length + " moteurs en marche",
    ].filter(Boolean);
    const cue = (n, l, lien, coul) => '<a class="cue' + (n ? " on" : "") + '" href="' + lien + '" style="--c:' + coul + '"><b>' + VZ.n(n) + "</b><span>" + esc(l) + "</span></a>";
    const groupes = [
      CB ? ["Boutique", cue(CB.filter((c) => c.statut === "payee").length, "À commander", "#boutique", "#2563EB") + cue(CB.filter((c) => c.statut === "fournisseur").length, "Chez le fournisseur", "#bons", "#EA580C") +
        cue(CB.filter((c) => c.statut === "marquage").length, "Au flocage", "#of", "#B45309") + cue(SAVL.filter((x) => x.statut === "ouvert").length, "SAV à traiter", "#bqsav", "#D92D20") + cue(CB.filter((c) => retractationATraiter(c)).length, "Rétractations", "#retours", "#D92D20")] : null,
      ["Arbitres", cue(cmpt("inscriptions"), "Inscriptions", "#inscriptions", "#257de0") + cue(cmpt("tickets"), "Tickets ouverts", "#tickets", "#7C3AED") + cue(M.length - enLigne, "Moteurs en retard", "#moteurs", "#EA580C") +
        cue(som("en_retard"), "Paiements en retard", "#paiements", "#16A34A") + cue(cmpt("suivi"), "À relancer", "#suivi", "#64748B")],
    ].filter(Boolean);
    const J2 = J.slice(-14), s7 = (k, a, b) => J2.slice(a, b).reduce((t, d) => t + (d[k] || 0), 0), tr = (k) => (s7(k, 0, 7) ? Math.round(((s7(k, 7, 14) - s7(k, 0, 7)) * 100) / s7(k, 0, 7)) : null);
    const jourCle = (t) => String(t).slice(0, 10), jours30 = Array.from({ length: 30 }, (_, k) => jourCle(new Date(Date.now() - (29 - k) * 864e5).toISOString()));
    const parJour = CB ? jours30.map((jr) => V30.filter((c) => jourCle(c.cree_le) === jr).reduce((t, c) => t + (Number(c.total) || 0), 0) / 100) : null;
    const v30p = CB ? somme(CB.filter((c) => vendue(c) && dans(c.cree_le, 60) && !dans(c.cree_le, 30))) : 0, trV = CB && v30p ? Math.round(((somme(V30) - v30p) * 100) / v30p) : null;
    el.innerHTML =
      '<div class="ac-hero"><div><p class="ac-date">' + esc(new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })) + '</p><h2>' + salut + ' Clément</h2>' +
      '<p class="ac-titre" id="acTitre"><i style="background:' + coulEtat + '"></i>' + esc(titres[0]) + '</p></div><p class="mut tiny ac-maj">Mis à jour à ' + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + "</p></div>" +
      carteSy +
      '<div class="ac-act">' + groupes.map(([t, h]) => "<section><h3>" + esc(t) + '</h3><div class="cues">' + h + "</div></section>").join("") + "</div>" +
      VZ.kpis([
        CB ? { l: "Ventes 30 jours", v: eurC(somme(V30)), serie: parJour, c: "#f47230", tr: trV, pied: V30.length + " commande(s)", lien: "#ca" } : { l: "Ventes", v: "—", pied: "boutique pas encore installée", lien: "#boutique" },
        { l: "Arbitres actifs 7 jours", v: VZ.n(K.actifs_7j), serie: J.map((d) => d.actifs || 0), c: "#257de0", tr: tr("actifs"), pied: "sur " + VZ.n(K.comptes) + " comptes", lien: "#appstats" },
        { l: "Matchs importés 7 jours", v: VZ.n(K.matchs_importes_7j), serie: J.map((d) => d.matchs || 0), c: "#7C3AED", tr: tr("matchs"), pied: VZ.n(som("a_venir")) + " à venir", lien: "#agenda" },
        { l: "Reste à recevoir (arbitres)", v: eur(som("reste_a_recevoir")), c: "#16A34A", pied: som("en_retard") + " paiement(s) en retard", lien: "#paiements" }]) +
      '<div class="vz-g2">' +
      (OUTILS.aFaire ? '<div class="card vz-card af" id="acAFaire"></div>' : VZ.carte("À faire maintenant", AL.length + " point(s) relevés par le moniteur", AL.length ? '<ul class="ac-todo">' + AL.slice(0, 8).map((a) => '<li data-lien="' + esc(a.l) + '"><i style="background:' + (SEVC[a.s] || "#64748B") + '"></i><div><b>' + esc(a.m) + "</b></div></li>").join("") + "</ul>" : '<p class="vide">Rien à signaler.</p>')) +
      VZ.carte("Arbitres actifs par jour", "30 derniers jours", VZ.aire([{ nom: "Arbitres actifs", v: J.map((d) => d.actifs || 0) }], J.map((d) => jj(d.jour)), { h: 200 })) +
      "</div>";
    el.querySelectorAll(".ac-todo li").forEach((li) => li.addEventListener("click", () => (location.hash = li.dataset.lien)));
    if (OUTILS.aFaire) OUTILS.aFaire.monter($("acAFaire"), force).catch(() => {});   // se complète pendant que la page est déjà affichée
    clearInterval(acRotation);   // la phrase d'actualité change toutes les 7 secondes tant qu'on est sur l'accueil
    if (titres.length > 1) { let k = 0; acRotation = setInterval(() => { const z = $("acTitre"); if (!z || courant !== "accueil") return clearInterval(acRotation); k = (k + 1) % titres.length; z.innerHTML = '<i style="background:' + coulEtat + '"></i>' + esc(titres[k]); }, 7000); }
    const lancer = () => synthProduire().then(() => { if (courant === "accueil") rendus.accueil(false).catch(erreur); }, (e) => { if (courant === "accueil") { const z = el.querySelector(".ac-sy"); if (z) z.innerHTML = '<div class="ac-sy-h"><span class="badge" style="background:#64748B;color:#fff">Synthèse IA</span><b>Indisponible : ' + esc(e.message) + '</b></div>'; } });
    if (!SY && autoOk && !autoFaite && !synthEnCours) { localStorage.setItem(cleAuto, jourIso()); lancer(); }
    const go = $("acSyGo"); if (go) go.onclick = () => { go.disabled = true; go.textContent = "En préparation…"; lancer(); };
  };

  // =====================================================================
  // b100 — SERVICES & QUOTAS : ce qu'on consomme sur chaque service gratuit, et quand passer à une offre payante.
  // Mesuré : Supabase (base, fichiers, comptes), adresses de réception (Cloudflare), moteurs (Google), coût IA (Anthropic).
  // Limites = offres gratuites documentées par chaque service (à revérifier si un service change ses conditions).
  // =====================================================================
  // b104 — ANALYSES AVANCÉES (rt_analyses) : retards par payeur, chronologie par arbitre, alerte 21 jours,
  // coût IA par fonction et par arbitre, santé du transfert, prévision du stock de moteurs. Export CSV de chaque tableau.
  const AN_CSV = {};
  function anCsv(nom, entetes, lignes) {
    AN_CSV[nom] = () => { const q = csvCel;
      const t = "﻿" + [entetes.map(q).join(";")].concat(lignes.map((l) => l.map(q).join(";"))).join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([t], { type: "text/csv;charset=utf-8" })); a.download = "referee-tracker-" + nom + "-" + new Date().toISOString().slice(0, 10) + ".csv"; a.click(); };
    return '<button type="button" class="btn sm an-csv" data-csv="' + nom + '">Exporter CSV</button>';
  }
  const anJours = (d) => d ? Math.floor((Date.now() - new Date(d).getTime()) / 864e5) : null;
  const anFeu = (j, vert, orange) => j == null ? ["Jamais", "red"] : j <= vert ? [j === 0 ? "Aujourd'hui" : "Il y a " + j + " j", "green"] : j <= orange ? ["Il y a " + j + " j", "orange"] : ["Il y a " + j + " j", "red"];
  const anEur = (v) => (Number(v) || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  // b170 — rapports DMARC : qui envoie des mails au nom de referee-tracker.fr, et sont-ils authentifiés ?
  // b215 — noms affichés des formules : ceux de la liste officielle (ETUDES-2026-12-12/liste-officielle-packs.json, D14 corrigée : « Élite »). Les codes restent ceux de la base.
  const PACKS = { essentiel: "Essentiel", pro: "Pro", elite: "Élite", option_clips: "Option REF CLIPS", clips: "REF CLIPS seul", fondateur: "Fondateur" };
  /* b176 — Abonnements : vente ouverte ou non, nombre de Fondateurs, état de chaque arbitre (même règle que l'app). null = base pas encore créée. */
  const aboCarteHtml = (D, seul) => {   // seul : la ligne d'un seul arbitre, dans sa fiche
    const ETAT = { complet: ["Accès complet", "blue"], elite: [PACKS.elite, "green"], pro: ["Pro", "green"], essentiel: ["Essentiel", "green"], decouverte: ["Découverte", "blue"], lecture_seule: ["Lecture seule", "orange"] };
    const NOMS = PACKS;
    const jr = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "");
    if (!D) return '<div class="card an-c"><div class="an-h"><h3>Abonnements</h3></div><p class="mut">La base des abonnements n\'est pas encore créée : tout le monde garde l\'accès complet.</p></div>';
    const L = D.liste || [], P = D.paiement || {}, cpt = {};
    L.forEach((a) => { const k = a.etat === "essai" && a.pack === "elite" ? "essai" : a.pack; cpt[k] = (cpt[k] || 0) + 1; });
    const lib = (a) => a.etat === "essai" && a.pack === "elite" ? "Essai jusqu'au " + jr(a.essai_fin) : a.etat === "a_decider" ? "À décider" : (ETAT[a.pack] || [a.pack])[0];
    return '<div class="card an-c"><div class="an-h"><h3>Abonnements</h3><span class="mut tiny">' + (P.actif ? "vente ouverte" : "vente fermée : tout le monde garde l'accès complet") + (Array.isArray(D.testeurs) && D.testeurs.length ? " · " + D.testeurs.length + " compte(s) de test" : "") + "</span></div>" +
      (seul ? "" : '<div class="an-stock">' + [["complet", "accès complet"], ["essai", "en essai"], ["essentiel", "Essentiel"], ["pro", "Pro"], ["elite", PACKS.elite], ["decouverte", "Découverte (gratuit)"], ["lecture_seule", "lecture seule"]]
        .map(([k, l]) => "<div><b>" + (cpt[k] || 0) + "</b><span>" + esc(l) + "</span></div>").join("") +
      "<div><b>" + L.filter((a) => a.formule === "fondateur" && a.payee_jusqu_au).length + "</b><span>Fondateurs</span></div></div>") +
      '<p class="mut tiny" id="aboMsg" role="status"></p>' +
      '<div class="tbl"><table><thead><tr><th>Arbitre</th><th>Formule</th><th>État</th><th>Jusqu\'au</th><th></th></tr></thead><tbody>' +
      L.map((a) => "<tr><td>" + esc(a.prenom || "—") + "</td><td>" + esc(a.formule ? NOMS[a.formule] + (a.option_clips ? " + REF CLIPS" : "") + (a.periode === "mois" ? " · mois" : a.periode === "saison" ? " · saison" : "") : "—") +
        (a.formule_suivante ? '<br><span class="mut tiny">puis ' + esc(NOMS[a.formule_suivante]) + "</span>" : "") + "</td><td>" + esc(lib(a)) + (a.resilie_le ? '<br><span class="mut tiny">résilié le ' + esc(jr(a.resilie_le)) + "</span>" : "") +
        "</td><td>" + esc(jr(a.payee_jusqu_au)) + "</td><td>" +
        // 09/12 — offrir une formule, prolonger un essai ou remettre l'accès complet (fonction rt_admin_offrir, tracée dans le journal)
        (a.user_id ? '<button class="btn sm" type="button" data-abo-modif="' + esc(a.user_id) + '">Modifier</button>' : "") + "</td></tr>" +
        (a.user_id ? '<tr class="abo-form" data-abo-form="' + esc(a.user_id) + '" hidden><td colspan="5">' + aboFormHtml(a, P.actif) + "</td></tr>" : "")).join("") + "</tbody></table></div></div>";
  };
  // 09/12 — formulaire « Modifier » d'une ligne de la carte Abonnements. Fin de saison proposée par défaut (31 août qui suit).
  const aboFinSaison = (d = new Date()) => (d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear()) + "-08-31";
  const aboFormHtml = (a, venteOuverte) => {
    const u = esc(a.user_id), auj = new Date(), iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    return '<form class="abo-modif" data-abo-envoi="' + u + '" data-prenom="' + esc(a.prenom || "") + '">' +
      '<label>Action <select name="quoi"><option value="offrir">Offrir une formule</option><option value="essai">Prolonger l\'essai</option><option value="a_decider">Remettre l\'accès complet (à décider)</option>' + (a.au_mois ? '<option value="resilier">Résilier son abonnement au mois</option>' : "") + '<option value="rembourser">Rembourser sur sa dernière facture</option></select></label> ' +
      '<label>Montant € <input name="montant" inputmode="decimal" maxlength="8" style="width:80px" placeholder="ex. 3,99"></label> <label>Motif <input name="motif" maxlength="200" placeholder="demande par mail…"></label> ' +
      '<label>Formule <select name="formule"><option value="elite">Élite</option><option value="pro">Pro</option><option value="essentiel">Essentiel</option><option value="clips">REF CLIPS seul</option></select></label> ' +
      '<label><input type="checkbox" name="clips"> + REF CLIPS (Essentiel ou Pro)</label> ' +
      '<label>Jusqu\'au <input type="date" name="jusqu_au" value="' + aboFinSaison(auj) + '" min="' + iso(auj) + '"></label> ' +
      '<button class="btn sm" type="submit">Valider</button>' +
      '<span class="mut tiny"> Offrir, essai, à décider : aucun prélèvement. Résilier : plus de prélèvement, accès jusqu\'à la fin payée, mail à l\'arbitre. Rembourser : avoir Stripe, carte recréditée, accès inchangé. Montant et motif servent seulement à « Rembourser » ; tout est tracé dans le journal.' + (venteOuverte ? "" : " Sans effet visible tant que la vente est fermée (tout le monde a l'accès complet).") + "</span></form>";
  };
  const ABO_ERREURS = { abonnement_stripe_en_cours: "cet arbitre paie au mois : résilie d'abord son abonnement (action « Résilier »), sinon il continuerait d'être prélevé.",
    AUCUN_ABONNEMENT: "pas d'abonnement au mois en cours.", AUCUNE_FACTURE: "aucune facture payée connue pour cet arbitre.", MONTANT_TROP_GRAND: "plus que le montant payé sur la dernière facture.", VALIDATION: "montant ou motif manquant (motif : 3 caractères au moins).", PAIEMENT_FERME: "le paiement n'est pas branché.", AUTH: "réservé à l'administrateur (double authentification).", ACTION: "la fonction « paiement » doit être mise à jour.",
    date_invalide: "date invalide (aujourd'hui au plus tôt, un peu plus de deux saisons au plus).", formule_inconnue: "formule inconnue.", arbitre_inconnu: "arbitre introuvable.", AUTH_REQUIRED: "réservé à l'administrateur." };
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-abo-modif]"); if (!b) return;
    const f = document.querySelector('[data-abo-form="' + CSS.escape(b.dataset.aboModif) + '"]'); if (f) f.hidden = !f.hidden;
  });
  document.addEventListener("submit", async (e) => {
    const f = e.target.closest && e.target.closest("[data-abo-envoi]"); if (!f) return;
    e.preventDefault();
    const action = f.quoi.value, formule = f.formule.value, clips = f.clips.checked && (formule === "essentiel" || formule === "pro"), jusqu = f.jusqu_au.value;
    if (action === "resilier" || action === "rembourser") {   // b236 : gestes Stripe par la fonction « paiement » (admin + double authentification)
      const montant = Math.round(Number(String(f.montant.value).trim().replace(/\s/g, "").replace(",", ".")) * 100), motif = f.motif.value.trim(), m = document.getElementById("aboMsg");
      if (action === "rembourser" && (!(montant > 0) || motif.length < 3)) return toast("Indique le montant et le motif du remboursement", "err");
      if (!(await confirmer(action === "resilier" ? "Résilier l'abonnement" : "Rembourser", action === "resilier" ? "Arrêter les prélèvements de <b>" + esc(f.dataset.prenom) + "</b> ? Il garde l'accès jusqu'à la fin de la période payée et reçoit le mail de résiliation." : "Rembourser <b>" + esc(eurC(montant)) + "</b> à <b>" + esc(f.dataset.prenom) + "</b> sur sa dernière facture (avoir Stripe, carte recréditée) ? Motif : " + esc(motif) + ". Un remboursement ne se reprend pas.", action === "resilier" ? "Résilier" : "Rembourser", true))) return;
      const bt = f.querySelector("button"); bt.disabled = true;
      try {
        const r = await fetch(SB_URL + "/functions/v1/paiement", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ action: "admin_" + action, user_id: f.dataset.aboEnvoi, montant, motif }) });
        const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || "Erreur " + r.status);
        const t = action === "resilier" ? "Résilié : plus de prélèvement" + (j.jusqu_au ? ", accès jusqu'au " + fmtD(j.jusqu_au) : "") : "Remboursé " + eurC(montant) + " (avoir " + (j.avoir || "") + ")";
        toast(t, "ok"); if (m) m.textContent = "Fait : " + f.dataset.prenom + " · " + t + ".";
        cache.abos = undefined; if (courant === "abos") await rendus.abos(true).catch(() => {});
      } catch (err) { const cle = Object.keys(ABO_ERREURS).find((k) => String(err.message).includes(k)); toast("Refusé : " + (cle ? ABO_ERREURS[cle] : err.message), "err"); }
      bt.disabled = false; return;
    }
    const NOMS = PACKS, date = jusqu ? jusqu.split("-").reverse().join("/") : "";
    const phrase = action === "offrir" ? "Offrir " + NOMS[formule] + (clips ? " + REF CLIPS" : "") + " à " + f.dataset.prenom + " jusqu'au " + date + " ?"
      : action === "essai" ? "Prolonger l'essai de " + f.dataset.prenom + " jusqu'au " + date + " (toutes les fonctions) ?"
      : "Remettre l'accès complet « à décider » à " + f.dataset.prenom + " (sans date de fin) ?";
    if (!confirm(phrase + "\nAucun prélèvement : c'est offert.")) return;
    const m = document.getElementById("aboMsg"), bt = f.querySelector("button"); bt.disabled = true;
    try {
      const r = await rpcAdmin("rt_admin_offrir", { p_user: f.dataset.aboEnvoi, p_action: action, p_formule: action === "offrir" ? formule : null, p_jusqu_au: action === "a_decider" ? null : jusqu, p_clips: clips });
      if (m) m.textContent = "Fait : " + f.dataset.prenom + " → " + ({ complet: "accès complet", elite: PACKS.elite, pro: "Pro", essentiel: "Essentiel", decouverte: "Découverte", lecture_seule: "lecture seule" }[r && r.pack] || (r && r.pack) || "?") + ".";
      cache.abos = undefined; if (courant === "abos") await rendus.abos(true).catch(() => {});
      const ong = document.querySelector('#drawer:not(.hidden) [data-tab="abo"].on'); if (ong) ong.click();
      const m2 = document.getElementById("aboMsg"); if (m2 && m2 !== m) m2.textContent = m ? m.textContent : "";   // la page est redessinée : le compte rendu y est reporté
    } catch (err) {
      const cle = Object.keys(ABO_ERREURS).find((k) => String(err.message).includes(k));
      if (m) m.textContent = "Refusé : " + (cle ? ABO_ERREURS[cle] : err.message);
    }
    bt.disabled = false;
  });
  // Mois écoulé, trimestre écoulé, année en cours et précédente (dates « AAAA-MM-JJ », fin incluse).
  const periodesRecettes = (d = new Date()) => {
    const p2 = (n) => String(n).padStart(2, "0"), fin = (a, m) => a + "-" + p2(m) + "-" + p2(new Date(a, m, 0).getDate());
    let a = d.getFullYear(), m = d.getMonth(); if (m === 0) { m = 12; a--; }
    const q = Math.floor(d.getMonth() / 3), t = q || 4, at = q ? d.getFullYear() : d.getFullYear() - 1;   // trimestre écoulé
    const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
    return [{ nom: a + "-" + p2(m), libelle: MOIS[m - 1] + " " + a, du: a + "-" + p2(m) + "-01", au: fin(a, m) },
      { nom: at + "-T" + t, libelle: (t === 1 ? "1er" : t + "e") + " trimestre " + at, du: at + "-" + p2(t * 3 - 2) + "-01", au: fin(at, t * 3) },
      ...[d.getFullYear(), d.getFullYear() - 1].map((y) => ({ nom: String(y), libelle: String(y), du: y + "-01-01", au: y + "-12-31" }))];
  };
  // b176 — téléchargement du livre des recettes (fonction « paiement », admin seulement)
  document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest("[data-recettes]"); if (!b) return;
    const a = b.dataset.recettes, m = document.getElementById("recMsg"); b.disabled = true; if (m) m.textContent = "Préparation…";
    try {
      const r = await fetch(SB_URL + "/functions/v1/paiement", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ action: "recettes", du: b.dataset.du, au: b.dataset.au }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error === "PAIEMENT_FERME" ? "Stripe n'est pas encore branché" : (j.error || "Erreur " + r.status));
      const lien = document.createElement("a"); lien.href = URL.createObjectURL(new Blob([j.csv], { type: "text/csv;charset=utf-8" })); lien.download = "livre-des-recettes-" + a + ".csv"; lien.click();
      setTimeout(() => URL.revokeObjectURL(lien.href), 5000);
      if (m) m.textContent = j.lignes + " ligne(s), total " + Number(j.total).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
    } catch (err) { if (m) m.textContent = err.message; }
    b.disabled = false;
  });
  const dmarcCarteHtml = (D) => { const N = (v) => Number(v) || 0, jr = (d) => String(d || "").split("-").reverse().join("/"), SUITE = { reject: "refusé", quarantine: "mis en spam", none: "laissé passer" };
    const tete = '<div class="card an-c"><div class="an-h"><h3>Mails envoyés au nom de referee-tracker.fr</h3>' + (D ? '<span class="mut tiny">' + fmt(D.le) + "</span>" : "") + "</div>";
    if (!D) return tete + '<p class="mut">Aucun rapport lu pour l\'instant : premier résumé au prochain passage du moteur principal (toutes les 6 heures).</p></div>';
    if (!N(D.rapports)) return tete + '<p class="mut">Aucun rapport reçu sur les ' + N(D.jours) + " derniers jours. Les messageries n'en envoient que les jours où elles ont vu des mails à notre nom.</p></div>";
    const E = D.echecs || [], P = D.par || [];
    return tete + '<div class="an-stock"><div><b>' + N(D.total) + "</b><span>mails vus sur " + N(D.jours) + ' j</span></div><div><b>' + N(D.ok) + '</b><span>authentifiés</span></div><div><b>' + N(D.echoues) + '</b><span>non authentifiés</span></div><div><b>' + N(D.refuses) + '</b><span>refusés ou mis en spam</span></div><div><b>' + N(D.rapports) + "</b><span>rapports reçus</span></div></div>" +
      (E.length ? '<ul class="an-l">' + E.map((x) => '<li><span class="an-dot ' + (x.disp === "none" ? "red" : "orange") + '"></span>' + N(x.n) + " mail(s) non authentifié(s) depuis le serveur " + esc(x.ip) + " au nom de " + esc(x.de) + " · " + esc(SUITE[x.disp] || x.disp || "suite inconnue") + " · vu par " + esc(x.vu_par) + "</li>").join("") + (N(D.echecs_autres) ? '<li class="mut">… et ' + N(D.echecs_autres) + " autre(s) serveur(s)</li>" : "") + "</ul>"
        : '<p class="ok-l">✓ Tous les mails vus à notre nom étaient authentifiés.</p>') +
      '<p class="mut tiny">Rapports du ' + esc(jr(D.du)) + " au " + esc(jr(D.au)) + (P.length ? " · " + P.map((x) => esc(x.org) + " : " + N(x.total)).join(" · ") : "") + ". Un mail non authentifié est soit une usurpation (la refuser est le but du réglage), soit un de nos envois mal configuré : à regarder si le serveur est l'un des nôtres.</p></div>"; };
  rendus.analyses = async function (force) {
    const el = $("sec-analyses");
    // b200 — les 3 lectures partent ensemble (avant : l'une après l'autre)
    const cfgVal = (cle) => sbRest("config_globale?select=valeur&cle=eq." + cle).then((r) => (r && r[0] && r[0].valeur) || null, () => null);
    if (force || !cache.analyses) el.innerHTML = '<p class="mut">Chargement des analyses…</p>';
    const [an, ab, dm] = await Promise.all([
      force || !cache.analyses ? rpcAdmin("rt_analyses").then((x) => ({ ok: x }), (e) => ({ err: e })) : null,
      force || cache.auditBoite === undefined ? cfgVal("admin.audit_boite") : cache.auditBoite,
      force || cache.dmarc === undefined ? cfgVal("admin.dmarc") : cache.dmarc,   // b170
      seuilsLire(),   // b205
    ]);
    cache.auditBoite = ab; cache.dmarc = dm;
    if (an && an.err) { el.innerHTML = '<p class="err">' + esc(an.err.message) + "</p>"; return; }
    if (an) cache.analyses = an.ok;
    if (courant !== "analyses") return;
    const AB = cache.auditBoite;
    const D = cache.analyses || {}, A = (D.arbitres || []).filter((a) => a.statut !== "supprime"), PY = D.payeurs || [];
    const enSaison = (() => { const m = new Date().getMonth(); return m >= 8 || m <= 5; })();   // septembre → juin
    // 1. retards par payeur
    const pyT = PY.filter((p) => p.missions || p.du).sort((a, b) => b.du - a.du);
    const totDu = pyT.reduce((t, p) => t + (Number(p.du) || 0), 0), totRet = pyT.reduce((t, p) => t + (Number(p.retard_eur) || 0), 0);
    const delais = pyT.filter((p) => p.delai_saison != null), pire = delais.slice().sort((a, b) => b.delai_saison - a.delai_saison)[0];
    // 3. alerte 21 jours · 4. santé du transfert
    const actifs = A.filter((a) => a.statut === "actif");
    const sans21 = actifs.filter((a) => { const j = anJours(a.dernier_ajout); return j == null || j > SEUILS.sans_convoc_jours; });
    const transfert = actifs.map((a) => ({ a, j: anJours(a.dernier_mail) })).sort((x, y) => (y.j ?? 1e9) - (x.j ?? 1e9));
    // 5. coût IA
    const POSTES = { convocations: "Lecture des convocations", reglement: "Règlement (chat)", evaluations: "Évaluations", rapports: "Rapports", autre: "Boîte mail, support, traduction" };
    const parPoste = {}; A.forEach((a) => { const m = a.ia_mois || {}; Object.keys(POSTES).forEach((k) => (parPoste[k] = (parPoste[k] || 0) + (Number(m[k]) || 0))); });
    const iaTot = Object.values(parPoste).reduce((t, v) => t + v, 0);
    const iaArb = A.map((a) => ({ l: a.prenom, v: Object.keys(POSTES).reduce((t, k) => t + (Number((a.ia_mois || {})[k]) || 0), 0), j30: Number(a.ia_30j) || 0 })).filter((x) => x.v || x.j30).sort((a, b) => b.v - a.v);
    // 6. stock
    const S = D.stock || {}, libres = Number(S.libre) || 0, IS = D.inscriptions_sem || [];
    // b200 — rythme = inscriptions des 4 dernières semaines COMPLÈTES ÷ 4 (le serveur ne renvoie que les semaines avec inscriptions ; la semaine en cours est exclue)
    const ceLundi = (() => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return jourIso(x); })(), debut4 = jourIso(new Date(ceLundi + "T12:00:00").getTime() - 28 * 864e5);
    const rythme = IS.filter((w) => String(w.sem) >= debut4 && String(w.sem) < ceLundi).reduce((t, w) => t + (Number(w.n) || 0), 0) / 4, semaines = rythme ? libres / rythme : null;
    el.innerHTML = '<div class="row tech-actions"><span class="mut tiny">Calculé le ' + fmt(D.genere) + " · saison depuis le " + fmtD(D.debut_saison) + "</span></div>" +
      VZ.hero([
        { v: anEur(totDu), l: "Reste à recevoir (saison)", s: "dont " + anEur(totRet) + " en retard", c: totRet ? "gold" : "green", ic: "€" },
        { v: pire ? pire.delai_saison + " j" : "—", l: "Payeur le plus lent", s: pire ? esc(pire.payeur) + " · délai moyen cette saison" : "pas encore de paiement reçu", c: "navy", ic: "⏱" },
        { v: String(sans21.length), l: "Sans convocation " + SEUILS.sans_convoc_jours + " j", s: enSaison ? "arbitres actifs, en pleine saison" : "hors saison : normal", c: sans21.length && enSaison ? "red" : "green", ic: "!" },
        { v: iaTot.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " $", l: "IA ce mois (moteurs)", s: Object.keys(parPoste).filter((k) => parPoste[k]).length + " fonction(s) utilisée(s)", c: "violet", ic: "✦" },
        { v: semaines == null ? libres + " libres" : semaines >= 52 ? "> 1 an" : semaines < 1 ? "< 1 sem." : Math.floor(semaines) + " sem.", l: "Stock de moteurs", s: libres + " libre(s) · " + rythme.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " inscription(s)/sem.", c: semaines != null && semaines < 3 ? "red" : semaines != null && semaines < 6 ? "gold" : "blue", ic: "⚙" }]) +
      // 1
      '<div class="card an-c"><div class="an-h"><h3>Retards par payeur</h3>' + anCsv("payeurs", ["Payeur", "Missions saison", "Reste dû", "En retard (nb)", "En retard (€)", "Plus ancien retard", "Délai moyen saison (j)", "Délai moyen historique (j)"], pyT.map((p) => [p.payeur, p.missions, p.du, p.retard_n, p.retard_eur, p.plus_ancien || "", p.delai_saison ?? "", p.delai_moyen ?? ""])) + "</div>" +
      '<p class="mut tiny">Délai = jours entre le match et l\'encaissement. Les saisons soldées en bloc sont exclues du délai historique.</p>' +
      '<table class="an-t"><thead><tr><th>Payeur</th><th class="right">Missions</th><th class="right">Reste dû</th><th class="right">En retard</th><th>Plus ancien</th><th>Délai moyen</th></tr></thead><tbody>' +
      pyT.map((p) => { const d = p.delai_saison ?? p.delai_moyen, c = d == null ? "" : d <= 30 ? "green" : d <= 60 ? "orange" : "red";
        return "<tr><td><b>" + esc(p.payeur) + '</b></td><td class="right">' + p.missions + '</td><td class="right">' + anEur(p.du) + '</td><td class="right">' + (p.retard_n ? '<span class="badge red">' + p.retard_n + " · " + anEur(p.retard_eur) + "</span>" : '<span class="mut">—</span>') + "</td><td>" + (p.plus_ancien ? fmtD(p.plus_ancien) + ' <span class="mut tiny">(' + anJours(p.plus_ancien) + " j)</span>" : "—") +
          "</td><td>" + (d == null ? "—" : '<span class="an-bar"><i class="' + c + '" style="width:' + Math.min(100, d / 90 * 100) + '%"></i></span><b>' + d + " j</b>") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<div class="an-g">' +
      // 4
      '<div class="card an-c"><div class="an-h"><h3>Santé du transfert</h3>' + anCsv("transfert", ["Arbitre", "Dernier mail reçu", "Jours", "Mails traités", "Version moteur"], transfert.map((x) => [x.a.prenom, x.a.dernier_mail || "", x.j ?? "", x.a.mails_traites ?? "", x.a.version_moteur || ""])) + "</div>" +
      '<p class="mut tiny">Dernier mail reçu par le moteur de l\'arbitre. Vert ≤ 7 j · orange ≤ ' + SEUILS.sans_convoc_jours + ' j · rouge au-delà ou jamais.</p><ul class="an-l">' +
      transfert.map((x) => { const f = anFeu(x.j, 7, 21); return '<li><span class="an-dot ' + f[1] + '"></span><b>' + esc(x.a.prenom) + '</b><span class="mut tiny">' + (x.a.mails_traites ?? 0) + " mail(s) · moteur " + esc(x.a.version_moteur || "?") + '</span><span class="badge ' + f[1] + '">' + f[0] + "</span></li>"; }).join("") + "</ul></div>" +
      // 3
      '<div class="card an-c"><div class="an-h"><h3>Aucune convocation depuis ' + SEUILS.sans_convoc_jours + ' jours</h3></div>' +
      (sans21.length ? '<ul class="an-l">' + sans21.map((a) => { const j = anJours(a.dernier_ajout); return '<li><span class="an-dot ' + (enSaison ? "red" : "orange") + '"></span><b>' + esc(a.prenom) + '</b><span class="mut tiny">' + (j == null ? "aucune convocation transférée depuis l'inscription" : "dernière il y a " + j + " j") + (a.prochain_match ? " · prochain match " + fmtD(a.prochain_match) : "") + '</span><a class="tiny" href="#arbitres">Fiche ›</a></li>'; }).join("") + "</ul>" +
        '<p class="mut tiny">Cause probable : transfert automatique non configuré, ou arbitre pas désigné. Une relance par mail est prête dans Communication.</p>' : '<p class="ok-l">✓ Tous les arbitres actifs ont reçu une convocation dans les ' + SEUILS.sans_convoc_jours + ' derniers jours.</p>') + "</div>" +
      // 5
      '<div class="card an-c"><div class="an-h"><h3>Usage de l\'IA</h3><span class="mut tiny">sur ton compte personnel : hors charges de la marque</span>' + anCsv("ia", ["Arbitre", "Mois en cours ($)", "30 derniers jours ($)"], iaArb.map((x) => [x.l, x.v.toFixed(3), x.j30.toFixed(3)])) + "</div>" +
      '<h4 class="an-s">Par fonction (mois en cours)</h4>' + VZ.barresH(Object.keys(POSTES).map((k, i) => ({ l: POSTES[k], v: Math.round(parPoste[k] * 100) / 100, c: VZ.pal[i] })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v), (v) => v.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " $") +
      '<h4 class="an-s">Par arbitre</h4>' + VZ.barresH(iaArb.slice(0, 10).map((x) => ({ l: x.l, v: Math.round(x.v * 100) / 100 })), (v) => v.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " $") +
      '<p class="mut tiny">Le moteur principal porte la boîte mail, le support et les traductions : son coût apparaît sous ton prénom.</p></div>' +
      // 6
      '<div class="card an-c"><div class="an-h"><h3>Prévision du stock de moteurs</h3></div>' +
      '<div class="an-stock">' + Object.keys(S).map((k) => '<div><b>' + S[k] + "</b><span>" + esc({ libre: "libres", attribue: "attribués", pret: "prêts", erreur: "en erreur" }[k] || k) + "</span></div>").join("") + "</div>" +
      (IS.length ? VZ.aire([{ nom: "Inscriptions par semaine", v: IS.map((w) => w.n), c: "#2563EB" }], IS.map((w) => jj(w.sem)), { h: 130 }) : "") +
      '<p class="an-prev">' + (semaines == null ? "Pas d'inscription ces 4 dernières semaines : le stock tient." : "Au rythme actuel (" + rythme.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + "/sem.), les " + libres + " moteurs libres seront épuisés vers le <b>" + new Date(Date.now() + semaines * 7 * 864e5).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + "</b>." + (semaines < 4 ? " <b>Prépare un lot de moteurs maintenant</b> (rt-beta.sh)." : "")) + "</p></div>" +
      "</div>" +
      // boîte mail
      '<div class="card an-c"><div class="an-h"><h3>Boîte mail (audit quotidien)</h3>' + (AB ? '<span class="mut tiny">' + fmt(AB.le) + "</span>" : "") + "</div>" +
      (AB ? '<div class="an-stock"><div><b>' + AB.inbox_total + '</b><span>en boîte de réception</span></div><div><b>' + AB.inbox_sans_libelle + '</b><span>sans libellé</span></div><div><b>' + ((AB.libelles || {})["Referee Tracker/À vérifier"] || 0) + '</b><span>à vérifier</span></div><div><b>' + ((AB.libelles || {})["Referee Tracker/Anomalie"] || 0) + '</b><span>anomalies</span></div><div><b>' + AB.verifier_bascules + '</b><span>rangées ce jour</span></div></div>' +
        (AB.problemes && AB.problemes.length ? '<ul class="an-l">' + AB.problemes.map((x) => '<li><span class="an-dot orange"></span>' + esc(x) + "</li>").join("") + "</ul>" : '<p class="ok-l">✓ Aucun mail mal classé détecté.</p>')
        : '<p class="mut">Premier audit au prochain passage du moteur principal (une fois par jour).</p>') + "</div>" +
      dmarcCarteHtml(cache.dmarc) +
      // b268 (retour du 23/12) : la chronologie arbitre par arbitre est retirée d'ici (elle reste dans la fiche de chaque arbitre) ; à la place, les mails envoyés.
      '<div id="anMails"></div>';
    el.querySelectorAll(".an-csv").forEach((b) => (b.onclick = () => AN_CSV[b.dataset.csv]()));
    statsMailsCarte(el.querySelector("#anMails"));
  };

  // b205 — part de l'offre gratuite consommée, service par service (mêmes limites que les cartes ci-dessous) : sert à la liste « À faire ».
  const servicesNiveaux = (D) => [["Base de données (Supabase)", D.db_mo, 500], ["Fichiers (Supabase)", D.storage_mo, 1024], ["Comptes actifs (Supabase)", D.mau_30j, 50000], ["Adresses de réception (Cloudflare)", D.adresses_reception, 200]]
    .map(([nom, v, max]) => ({ nom, pct: Math.round(((Number(v) || 0) / max) * 100) }));
  rendus.services = async function (force) {
    const el = $("sec-services");
    if (force || !cache.services) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.services = await rpcAdmin("rt_services_etat"); }
    const D = cache.services || {}, n1 = (v) => (Number(v) || 0).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    // b200 — une valeur absente compte pour 0 (avant : « NaN % »)
    const jauge = (v, max) => { v = Number(v) || 0; const p = max ? Math.min(100, (v / max) * 100) : 0; const c = p >= 80 ? "#E0313C" : p >= 50 ? "#EA580C" : "#16A34A"; return { p, c, html: '<div class="sv-j"><i style="width:' + Math.max(1.5, p).toFixed(1) + "%;background:" + c + '"></i></div>' }; };
    const ligne = (lib, v, max, unite) => { const j = jauge(v, max); return '<div class="sv-l"><div class="sv-lh"><span>' + esc(lib) + "</span><b>" + n1(v) + " / " + n1(max) + " " + esc(unite) + ' <small style="color:' + j.c + '">' + Math.round(j.p) + " %</small></b></div>" + j.html + "</div>"; };
    const etat = (pcts) => { if (!pcts) return ["Non mesuré ici", "gray"]; const m = Math.max(0, ...pcts.map((x) => Number(x) || 0)); return m >= 80 ? ["Passer en pro bientôt", "red"] : m >= 50 ? ["À surveiller", "orange"] : ["Large marge", "green"]; };
    const carte = (nom, offre, couleur, lignes, pcts, quand, lien) => { const e = etat(pcts); return '<div class="card sv-c"><div class="sv-h"><span class="sv-logo" style="background:' + couleur + '">' + esc(nom.slice(0, 1)) + '</span><div><b>' + esc(nom) + '</b><span class="mut tiny">' + esc(offre) + '</span></div><span class="badge ' + e[1] + '">' + e[0] + "</span></div>" + lignes + '<p class="sv-q"><b>Passer en payant quand :</b> ' + quand + "</p>" + (lien ? '<a class="tiny" href="' + lien + '" target="_blank" rel="noopener">Ouvrir la console ›</a>' : "") + "</div>"; };
    const sb = [(Number(D.db_mo) || 0) / 500 * 100, (Number(D.storage_mo) || 0) / 1024 * 100, (Number(D.mau_30j) || 0) / 50000 * 100];
    const cf = [(Number(D.adresses_reception) || 0) / 200 * 100];
    // b248 (D39, retours de Clément) — Services et coûts : un tableau qu'on lit d'un coup (service, à quoi il sert, où il en est, coût du mois),
    // 4 chiffres en tête, et les limites détaillées repliées. Les coûts variables (Stripe, Boxtal, fournisseurs) sont dans Finance.
    const pct = (v, max) => Math.min(100, Math.round(((Number(v) || 0) / max) * 100)), usd = (v) => (Number(v) || 0).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " $";
    const S = [
      { nom: "Supabase", sert: "base de données, comptes, fonctions", etat: Math.max(sb[0], sb[1], sb[2]), detail: n1(D.db_mo) + " Mo de base sur 500 · " + n1(D.storage_mo) + " Mo de fichiers sur 1 024", cout: 0, palier: "Pro à 25 $/mois quand la base dépasse 400 Mo", lien: "https://supabase.com/dashboard/project/jlstedchnmdteazuqbly", c: "#3ECF8E" },
      { nom: "Cloudflare", sert: "hébergement de l'app, du site, de REF CLIPS ; adresses de réception", etat: cf[0], detail: VZ.n(D.adresses_reception) + " adresses sur 200 · 100 000 requêtes par jour", cout: 0, palier: "Workers Paid à 5 $/mois vers plusieurs centaines d'arbitres actifs", lien: "https://dash.cloudflare.com", c: "#F38020" },
      { nom: "Google", sert: "moteurs des arbitres (Apps Script), Gmail, Drive", etat: pct(D.moteurs_actifs, 20), detail: VZ.n(D.moteurs_actifs) + " moteurs actifs · 90 min d'exécution par jour pour tout le compte", cout: 0, palier: "Workspace à 7 €/mois au-delà de 15 à 20 arbitres actifs", lien: "https://script.google.com", c: "#4285F4" },
      { nom: "Stripe", sert: "paiements des abonnements et de la boutique", etat: null, detail: "1,5 % + 0,25 € par paiement européen, retenus sur les virements", cout: null, palier: "frais variables : voir Finance › Vue d'ensemble", lien: "https://dashboard.stripe.com", c: "#635BFF" },
      { nom: "Boxtal", sert: "étiquettes d'envoi et de retour", etat: null, detail: "payé à l'étiquette", cout: null, palier: "coût par colis : voir Finance", lien: "https://www.boxtal.com", c: "#0B1F3B" },
      { nom: "Pennylane", sert: "facturation et comptabilité (plateforme agréée)", etat: null, detail: "pas encore branché", cout: null, palier: "abonnement à prendre avant l'ouverture (check-list)", lien: "https://app.pennylane.com", c: "#1D4ED8" },
    ];
    // b269 (retour du 24/12) : Anthropic sort de la liste (compte personnel de Clément, pas une charge de la marque) ; Apple et Microsoft y entrent.
    S.push({ nom: "Apple", sert: "compte développeur (App Store)", etat: null, detail: "99 $ par an, à noter dans les charges à l'achat", cout: null, palier: "abonnement annuel obligatoire pour publier l'app", lien: "https://developer.apple.com/account", c: "#111827" },
      { nom: "Microsoft", sert: "boîte mail et outils de bureau", etat: null, detail: "à noter dans les charges si l'abonnement est au nom de la marque", cout: null, palier: "selon l'offre choisie", lien: "https://admin.microsoft.com", c: "#2563EB" });
    S.forEach((x) => { if (x.etat != null) x.etat = Math.round(x.etat); });
    const fixes = S.reduce((t, x) => t + (x.unite === "$" ? 0 : Number(x.cout) || 0), 0), proches = S.filter((x) => x.etat != null && x.etat >= 50).length;
    el.innerHTML = '<p class="mut tiny">Mesuré le ' + fmt(D.genere) + "</p>" +
      VZ.kpis([
        { l: "Abonnements et services ce mois", v: fixes.toLocaleString("fr-FR") + " €", c: "#257de0", pied: fixes ? "à retrouver dans les charges" : "tout est encore sur les offres gratuites" },
        { l: "Services suivis", v: String(S.length), c: "#7C3AED", pied: S.filter((x) => Number(x.cout) > 0).length + " payant(s) ce mois" },
        { l: "Services proches d'une limite", v: String(proches), c: proches ? "#EA580C" : "#16A34A", pied: proches ? "à plus de 50 % de l'offre gratuite" : "large marge partout" },
        { l: "Base de données", v: n1(D.db_mo) + " Mo", c: "#3ECF8E", pied: "sur 500 Mo gratuits" }]) +
      '<div class="card sans"><table class="dense"><thead><tr><th>Service</th><th class="right">Coût du mois</th><th>Utilisation</th><th>Palier payant</th></tr></thead><tbody>' +
      S.map((x) => '<tr title="' + esc(x.sert + " · " + (x.detail || "")) + '"><td><span class="sv-pt" style="background:' + x.c + '"></span><b><a href="' + esc(x.lien) + '" target="_blank" rel="noopener">' + esc(x.nom) + '</a></b></td><td class="num right"><b>' + (x.cout == null ? '<span class="mut">à l\'usage</span>' : x.unite === "$" ? usd(x.cout) : x.cout + " €") + "</b></td><td>" +
        (x.etat == null ? '<span class="mut">—</span>' : '<span class="sv-j"><i style="width:' + Math.min(100, x.etat) + "%;background:" + (x.etat >= 80 ? "#DC2626" : x.etat >= 50 ? "#EA580C" : "#16A34A") + '"></i></span> <b>' + x.etat + " %</b>") + '</td><td class="tiny">' + esc((String(x.palier).match(/[0-9][0-9,. ]*\s?[€$]\s?\/\s?mois/) || [x.cout == null ? "selon l'usage" : "—"])[0]) + "</td></tr>").join("") + "</tbody></table></div>" +
      '<details class="plus"><summary>Détail des limites gratuites</summary><div class="sv-g">' +
      carte("Supabase", "Offre gratuite (Free)", "#3ECF8E", ligne("Base de données", D.db_mo, 500, "Mo") + ligne("Fichiers (Storage)", D.storage_mo, 1024, "Mo") + ligne("Utilisateurs actifs / mois", D.mau_30j, 50000, ""), sb, "la base dépasse 400 Mo (Pro : 25 $/mois).", "https://supabase.com/dashboard/project/jlstedchnmdteazuqbly") +
      carte("Cloudflare", "Email Routing + DNS + Workers (gratuit)", "#F38020", ligne("Adresses de réception", D.adresses_reception, 200, ""), cf, "tu approches 150 arbitres (adresse attrape-tout, gratuite).", "https://dash.cloudflare.com") +
      carte("Google", "Compte gratuit", "#4285F4", ligne("Moteurs actifs (1 par arbitre)", D.moteurs_actifs, 20, "repère"), [D.moteurs_actifs / 20 * 100], "plus de 15 à 20 arbitres actifs : Google Workspace (≈ 7 €/mois).", "https://script.google.com") +
      "</div></details>";
  };

  // =====================================================================
  // b201 — Référencement du site vitrine (www.referee-tracker.fr), 2 sources :
  // 1. Google Search Console : action serveur « seo.google » (compte de service en lecture seule, relevé gardé une journée).
  // 2. État technique : fiche publique /seo-etat.json écrite par le contrôle automatique du site (titres, descriptions, liens…).
  // =====================================================================
  const SITE_VITRINE = "https://www.referee-tracker.fr";
  let seoJours = 28, seoForcer = false;
  const seoPct = (x) => ((Number(x) || 0) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " %";
  const seoPos = (x) => (Number(x) ? Number(x).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : "—");
  const seoChemin = (u) => String(u || "").replace(/^https?:\/\/[^/]+/i, "") || "/";
  const seoLien = (u) => { const c = seoChemin(u); return /^\/[^\s"<>]*$/.test(c) ? '<a href="' + esc(SITE_VITRINE + c) + '" target="_blank" rel="noopener">' + esc(c) + "</a>" : esc(c); };
  const seoNb = (v, unite) => VZ.n(v) + " " + unite + (Number(v) > 1 ? "s" : "");
  async function seoFiche() {   // fiche du contrôle automatique du site ; { err } si elle n'est pas (encore) publiée
    try {
      const r = await fetch(SITE_VITRINE + "/seo-etat.json?t=" + Date.now(), { cache: "no-store" });
      if (!r.ok) return { err: r.status === 404 ? "absente" : "erreur " + r.status };
      const j = await r.json().catch(() => null);
      return j && Array.isArray(j.pages) ? { s: j } : { err: "format inattendu" };
    } catch (e) { return { err: "injoignable" }; }
  }
  rendus.seo = async function (force) {
    const el = $("sec-seo");
    if (force || !cache.seo || !cache.seo.f) {   // b252 : la page Site web ne lit que les chiffres Google (f absent) ; ici on complète avec la fiche du site
      el.innerHTML = '<p class="mut">Chargement…</p>';
      const forcer = seoForcer; seoForcer = false;
      const sur = (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return { erreurAppel: e.message }; };
      const [g, f, bg] = await Promise.all([admin("seo.google", forcer ? { forcer: true } : {}).catch(sur), seoFiche(), admin("seo.bing", forcer ? { forcer: true } : {}).catch(sur)]);   // b281 : + Bing
      cache.seo = { g, f, bg };
    }
    if (courant !== "seo") return;
    const { g, f } = cache.seo, D = g.donnees || null, S = f.s || null;
    el.innerHTML = '<div class="row tech-actions"><span class="mut tiny">Site vitrine <a href="' + SITE_VITRINE + '/" target="_blank" rel="noopener">www.referee-tracker.fr</a>' +
      (D ? " · Google : relevé du " + fmt(D.genere) + ", chiffres jusqu'au " + fmtD(D.fenetre && D.fenetre.fin) : "") + (S ? " · contrôle du site : " + fmt(S.controle) : "") + "</span>" +
      (D ? '<span class="rc-per">' + [[28, "28 jours"], [90, "90 jours"]].map(([n, l]) => '<button class="btn sm' + (n === seoJours ? " pri" : "") + '" data-seoj="' + n + '">' + l + "</button>").join("") + "</span>" : "") +
      (g.configure ? '<button class="btn" id="seoRelire" title="Redemander les chiffres à Google (au plus toutes les 10 minutes)">↻ Relire Google</button>' : "") +
      '<a class="btn" href="https://search.google.com/search-console" target="_blank" rel="noopener">Search Console ›</a><a class="btn" href="https://www.bing.com/webmasters" target="_blank" rel="noopener">Bing Webmaster ›</a></div>' +
      seoGoogle(g) + seoBing(cache.seo.bg || { erreurAppel: "Action inconnue" }) + seoTechnique(f);
    el.querySelectorAll("[data-seoj]").forEach((b) => b.onclick = () => { seoJours = Number(b.dataset.seoj); rendus.seo(false).catch(erreur); });
    const rl = $("seoRelire"); if (rl) rl.onclick = () => { rl.disabled = true; seoForcer = true; rendus.seo(true).catch(erreur); };
    if (D) {
      const cols = (t1, r1) => [{ t: t1, k: "k", r: r1 },
        { t: "Clics", k: "clics", cl: "num right", r: (x) => VZ.n(x.clics) }, { t: "Affichages", k: "impressions", cl: "num right", r: (x) => VZ.n(x.impressions) },
        { t: "Taux de clic", k: "ctr", cl: "num right", r: (x) => seoPct(x.ctr) }, { t: "Position", k: "position", cl: "num right", r: (x) => seoPos(x.position) }];
      tableau($("seoReq"), cols("Recherche dans Google", (x) => esc(x.k)), D.requetes || [], { tri: "Clics", sens: -1, recherche: rechercheCourante, vide: "Pas encore de recherche mesurée (Google masque les recherches trop rares)" });
      tableau($("seoPag"), cols("Page du site", (x) => seoLien(x.k)), D.pages || [], { tri: "Clics", sens: -1, recherche: rechercheCourante, vide: "Aucune page vue dans Google sur la période" });
    }
    if (S) tableau($("seoTech"), [
      { t: "Page", k: (p) => seoChemin(p.url), cl: "nw", r: (p) => seoLien(p.url) },
      { t: "Langue", k: "langue", r: (p) => esc(String(p.langue || "—").toUpperCase()) },
      { t: "Titre", k: "titre", r: (p) => esc(p.titre || "—") + ' <span class="mut tiny">(' + [...String(p.titre || "")].length + ")</span>" },
      { t: "Description", k: "description", r: (p) => '<span class="ellip seo-desc" title="' + esc(p.description || "") + '">' + esc(p.description || "—") + '</span> <span class="mut tiny">(' + [...String(p.description || "")].length + ")</span>" },
      { t: "Indexable", k: (p) => (p.indexable === false ? 0 : 1), r: (p) => (p.indexable == null ? "—" : ouiNon(p.indexable)) },
      { t: "Plan du site", k: (p) => (p.dans_plan === false ? 0 : 1), r: (p) => (p.dans_plan == null ? "—" : ouiNon(p.dans_plan)) },
      { t: "État", k: (p) => (p.problemes || []).length, r: (p) => { const l = Array.isArray(p.problemes) ? p.problemes : []; return l.length ? badge(seoNb(l.length, "problème"), "red") + '<ul class="seo-pb">' + l.map((m) => "<li>" + esc(m) + "</li>").join("") + "</ul>" : badge("OK", "green"); } }],
      S.pages, { tri: "État", sens: -1, recherche: rechercheCourante, vide: "Aucune page dans la fiche" });
  };
  function seoGoogle(g) {
    const titre = '<h2 class="seo-t">Dans Google</h2>';
    if (g.erreurAppel) return titre + '<div class="card"><p>' + (/Action inconnue/i.test(g.erreurAppel) ? "La partie Google n'est pas encore en ligne côté serveur : la fonction « admin » doit être redéployée (avec ton accord)." : "Chiffres Google indisponibles : " + esc(g.erreurAppel)) + "</p></div>";
    const D = g.donnees;
    if (!g.configure && !D) return titre + '<div class="card seo-guide"><p><b>Pas encore relié à Google.</b> Une fois relié, tu verras ici les clics, les affichages, la position moyenne, les recherches et les pages qui amènent sur le site (relu une fois par jour). À faire une seule fois, toi-même :</p><ol>' +
      "<li>Ouvre la <a href=\"https://search.google.com/search-console\" target=\"_blank\" rel=\"noopener\">Search Console</a> avec le compte Google du projet (pas ton compte perso, qui n'y a pas accès). S'il n'y a aucune propriété, ajoute une propriété « Domaine » <b>referee-tracker.fr</b> (Google donne un enregistrement à poser dans le DNS chez Cloudflare).</li>" +
      "<li>Dans <a href=\"https://console.cloud.google.com\" target=\"_blank\" rel=\"noopener\">Google Cloud</a>, avec le même compte : crée un projet (gratuit), active « Google Search Console API », crée un <b>compte de service</b> (aucun rôle à donner), puis une <b>clé JSON</b> : un fichier se télécharge.</li>" +
      "<li>Dans la Search Console : Paramètres › Utilisateurs et autorisations › Ajouter un utilisateur : l'adresse du compte de service (elle finit par <span class=\"mono\">iam.gserviceaccount.com</span>), autorisation <b>Restreint</b> (lecture seule).</li>" +
      "<li>Dans Supabase › Edge Functions › Secrets : ajoute <span class=\"mono\">GSC_COMPTE_SERVICE</span> et colle tout le contenu du fichier JSON. Range ensuite le fichier sur la clé USB « CLEMENT » et supprime-le de l'ordinateur. Ne le colle jamais dans le chat ni sur GitHub.</li>" +
      "<li>Reviens ici : les chiffres s'affichent.</li></ol></div>";
    const err = g.erreur ? '<p class="err">Google : ' + esc(g.erreur) + (D ? " Derniers chiffres connus ci-dessous (relevé du " + fmt(D.genere) + ")." : "") + "</p>" : "";
    if (!D) return titre + err;
    const T = D.total || {}, P = D.total_prec || {}, J = (D.jours || []).slice(-seoJours), lab = J.map((d) => jj(d.d + "T12:00:00"));
    const ecart = (a, b) => (b ? (a >= b ? "+" : "") + Math.round((a - b) * 100 / b) + " % vs 28 j préc." : "");
    const pts = T.ctr != null && P.impressions ? ((T.ctr - P.ctr) * 100 >= 0 ? "+" : "-") + Math.abs((T.ctr - P.ctr) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " pt" : "";
    const gain = T.position && P.position ? P.position - T.position : null;   // position : plus petit = mieux, donc un gain est une baisse
    const A = (D.appareils || []).map((x) => ({ l: { MOBILE: "Téléphone", DESKTOP: "Ordinateur", TABLET: "Tablette" }[String(x.k).toUpperCase()] || x.k, v: x.impressions || 0, c: { MOBILE: "#2563EB", DESKTOP: "#F2B705", TABLET: "#16A34A" }[String(x.k).toUpperCase()] }));
    return titre + err + VZ.hero([
      { v: VZ.n(T.clics), l: "Clics", s: "visites venues de Google, 28 jours", c: "green", ic: "↗", tr: ecart(T.clics || 0, P.clics || 0) },
      { v: VZ.n(T.impressions), l: "Affichages", s: "fois où le site est apparu dans les résultats", c: "blue", ic: "◎", tr: ecart(T.impressions || 0, P.impressions || 0) },
      { v: seoPct(T.ctr), l: "Taux de clic", s: "clics ÷ affichages", c: "gold", ic: "%", tr: pts },
      { v: seoPos(T.position), l: "Position moyenne", s: "1 = premier résultat de Google", c: "violet", ic: "#", tr: gain == null || !Math.round(gain * 10) ? "" : (gain > 0 ? "+" : "-") + Math.abs(gain).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + (Math.abs(gain) >= 2 ? " places" : " place") }]) +
      '<div class="vz-g2">' +
      VZ.carte("Affichages dans Google", "par jour, " + seoJours + " jours", VZ.aire([{ nom: "Affichages", v: J.map((d) => d.impressions || 0) }], lab)) +
      VZ.carte("Clics vers le site", "par jour, " + seoJours + " jours", VZ.aire([{ nom: "Clics", v: J.map((d) => d.clics || 0), c: "#16A34A" }], lab)) +
      '</div><div class="vz-g2">' +
      VZ.carte("Recherches qui font apparaître le site", "28 jours", '<div id="seoReq"></div>') +
      VZ.carte("Appareils", "part des affichages, 28 jours", A.some((x) => x.v) ? VZ.anneau(A, VZ.n(T.impressions), "affichages") : '<p class="vide">Pas encore de données</p>') +
      "</div>" + VZ.carte("Pages du site dans Google", "28 jours", '<div id="seoPag"></div>');
  }
  // b281 (retour de Clément du 26/12 : « la page référencement ne prend pas en compte celui de Bing ») — Bing Webmaster, en lecture seule :
  // clics et affichages sur 28 jours face aux 28 d'avant, et les recherches qui amènent sur le site. Action serveur « seo.bing ».
  function seoBing(b) {
    const titre = '<h2 class="seo-t">Dans Bing</h2>', D = b.donnees;
    if (b.erreurAppel && !/Action inconnue/i.test(b.erreurAppel)) return titre + '<div class="card"><p>Chiffres Bing indisponibles : ' + esc(b.erreurAppel) + "</p></div>";
    if (!D) return titre + '<div class="card seo-guide"><p><b>Pas encore relié à Bing.</b> ' + (b.erreurAppel ? "La partie Bing du serveur n'est pas encore en ligne. " : "") + "Bing compte aussi pour les réponses de Copilot et de ChatGPT, qui s'appuient sur son index. À faire une seule fois, toi-même :</p><ol>" +
      '<li>Ouvre <a href="https://www.bing.com/webmasters" target="_blank" rel="noopener">Bing Webmaster Tools</a> avec le compte du projet, puis « Importer depuis Google Search Console » : le site est ajouté et vérifié sans rien poser de plus.</li>' +
      "<li>Dans Bing Webmaster Tools : Paramètres (la roue) › Accès à l'API › « Clé d'API » › Générer.</li>" +
      '<li>Dans Supabase › Edge Functions › Secrets : ajoute <span class="mono">BING_WEBMASTER_CLE</span> et colle la clé. Ne la colle jamais dans le chat ni sur GitHub.</li></ol></div>';
    const J = D.jours || [], som = (L, k) => L.reduce((t, x) => t + (Number(x[k]) || 0), 0), A1 = J.slice(-28), A0 = J.slice(-56, -28);
    const ev = (k) => { const a = som(A1, k), p = som(A0, k); return A0.length && p > 0 ? (a >= p ? "+ " : "− ") + Math.abs(Math.round(((a - p) / p) * 100)) + " % face aux 28 jours d'avant" : "28 derniers jours"; };
    const clics = som(A1, "clics"), imp = som(A1, "impressions"), R = D.requetes || [];
    return titre + (b.erreur ? '<p class="err">' + esc(b.erreur) + " Chiffres du dernier relevé réussi.</p>" : "") +
      VZ.kpis([{ v: VZ.n(clics), l: "Clics Bing", pied: ev("clics"), c: "#0C8484" }, { v: VZ.n(imp), l: "Affichages", pied: ev("impressions"), c: "#257de0" }, { v: imp ? seoPct(clics / imp) : "—", l: "Taux de clic", c: "#F2B705" }, { v: VZ.n(R.length), l: "Recherches vues", pied: "relevé du " + fmt(D.genere), c: "#64748B" }]) +
      '<div class="card sans"><div class="card-head"><h3>Recherches dans Bing</h3><span class="sub">les ' + R.length + ' premières</span></div>' + (R.length ? '<div class="tbl"><table class="dense"><thead><tr><th>Recherche</th><th class="right">Clics</th><th class="right">Affichages</th><th class="right">Position</th></tr></thead><tbody>' +
        R.map((x) => "<tr><td>" + esc(x.k) + '</td><td class="num right">' + VZ.n(x.clics) + '</td><td class="num right">' + VZ.n(x.impressions) + '</td><td class="num right">' + seoPos(x.position) + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">Bing n\'a encore rien relevé pour ce site.</p>') + "</div>";
  }
  function seoTechnique(f) {
    const titre = '<h2 class="seo-t">État technique du site</h2>';
    if (!f.s) return titre + '<div class="card"><p>' + (f.err === "absente" ? "Le site ne publie pas encore la fiche de son contrôle automatique (seo-etat.json). Elle s'affichera ici dès sa mise en ligne." : "Fiche du contrôle du site illisible (" + esc(f.err) + ").") + "</p></div>";
    const S = f.s, R = S.resume || {}, L = S.pages || [], V = Array.isArray(S.a_venir) ? S.a_venir : [];
    const pb = R.problemes != null ? Number(R.problemes) || 0 : L.reduce((t, p) => t + (Array.isArray(p.problemes) ? p.problemes.length : 0), Array.isArray(S.problemes_site) ? S.problemes_site.length : 0);
    const avenir = V.reduce((t, x) => t + (Number(x.pages) || 0), 0);   // la fiche est refaite à chaque mise à jour du site (contrôle obligatoire avant mise en ligne) : une date ancienne est normale
    const PS = (Array.isArray(S.problemes_site) ? S.problemes_site : []).map((m) => (typeof m === "string" ? m : (m && m.message) || JSON.stringify(m)));   // problèmes de tout le site (plan du site, redirections…)
    return titre +
      (PS.length ? '<div class="card"><b>' + esc(seoNb(PS.length, "problème")) + ' sur tout le site</b><ul class="seo-pb">' + PS.map((m) => "<li>" + esc(m) + "</li>").join("") + "</ul></div>" : "") + VZ.hero([
      { v: VZ.n(R.pages != null ? R.pages : L.filter((p) => p.indexable !== false).length), l: "Pages à référencer", s: "vérifiées par le contrôle automatique", c: "navy", ic: "▤" },
      { v: VZ.n(pb), l: "Problèmes", s: pb ? "à corriger côté site (détail ci-dessous)" : "titres, descriptions, liens, plan du site : tout est bon", c: pb ? "red" : "green", ic: pb ? "!" : "✓" },
      { v: S.controle ? depuis(S.controle) : "—", l: "Dernier contrôle", s: "fait à la dernière mise à jour du site (" + fmtD(S.controle) + ")", c: "cyan", ic: "◷" }].concat(Array.isArray(S.a_venir) ? [   // seulement si le site la fournit
      { v: VZ.n(avenir), l: "Pages prêtes, pas en ligne", s: V.length ? V.map((x) => esc(x.lot) + " " + VZ.n(x.pages)).join(" · ") : "aucune en attente", c: "gold", ic: "⏳" }] : [])) +
      VZ.carte("Pages vérifiées", "titre et description : nombre de caractères entre parenthèses ; « indexable : non » = page volontairement hors de Google (ex. page d'erreur)", '<div id="seoTech"></div>');
  }

  // =====================================================================
  // REF CLIPS — statistiques de l'app d'analyse vidéo (espace « REF CLIPS »).
  // Données : fonction refclips_stats_admin (compte admin + double authentification), lecture seule.
  // =====================================================================
  const RC_CODES = {"V-MAR":"Marcher","V-DRI":"Reprise de dribble","V-PAL":"Porté de balle / Palming","FUM":"Fumble","V-3s":"3 secondes","V-5s":"5 s (LF, remise en jeu)","V-JEM5s":"Joueur étroitement marqué (5 s)","V-8s":"8 secondes","V-14s":"14 secondes","V-24s":"24 secondes","V-OUT":"Sortie de balle","V-REZ":"Retour en zone","V-PIED":"Pied","V-GOAL":"Goaltending / Intervention illégale","V-E2":"Entre-deux","V-LF":"Lancer-franc","V-REJ":"Remise en jeu","F-DEF-POU":"Pousser","F-DEF-HOLD":"Tenir","F-DEF-UIM":"Usage illégal des mains","F-DEF-HDC":"Antenne (handchecking)","F-DEF-OBS":"Obstruction","F-DEF-TIR":"Sur tireur","F-DEF-AOS":"Action de tir (AOS)","F-DEF-REB":"Sur rebond","F-DEF-INT":"Joueur intérieur","F-OFF-CHA":"Charge (passage en force)","F-OFF-ECR":"Écran illégal","F-OFF-DEM":"Démarquage","F-OFF-INT":"Joueur intérieur","F-OFF-TIR":"Du tireur","F-DEMI":"Demi-cercle de non-charge","F-HB":"Hors-ballon","F-BUZ":"Au buzzer","F-PP":"Post play","F-VER":"Verticalité","DF":"Double faute","FAS-C1":"Antisportive C1","FAS-C2":"Antisportive C2","FAS-C3":"Antisportive C3","FAS-C4":"Antisportive C4","FAS-C5":"Antisportive C5","FT-JOU":"Technique joueur (comportement)","FT-SIMU":"Technique joueur (simulation)","FT-ENT":"Technique entraîneur","FT-BAN":"Technique banc","FD-JOU":"Disqualifiante joueur","FD-ENT":"Disqualifiante entraîneur","FD-BAN":"Disqualifiante banc","BAG":"Bagarre","M-AT-BON":"AT bonne position","M-AT-BAD":"AT mauvaise position","M-AT-CRO":"AT croisé","M-AT-AID":"AT aide","M-AT-HZ":"AT hors zone","M-AK-BON":"AK bonne position","M-AK-BAD":"AK mauvaise position","M-AK-AID":"AK aide","M-AK-HZ":"AK hors zone","M-AC-BON":"AC bonne position","M-AC-BAD":"AC mauvaise position","M-AC-AID":"AC aide","M-AC-HZ":"AC hors zone","M-DOU":"Double coup de sifflet","M-TRI":"Triple coup de sifflet","GEST":"Gestuelle","G-JOU":"Gestion joueur","G-ENT":"Gestion entraîneur","G-BAN":"Gestion banc","G-SS":"Situations spéciales","TIR-BUZ":"Tir au buzzer","G-BAG":"Gestion bagarre","G-INC":"Gestion incident","CC":"Commotion cérébrale","G-ARB":"Entre arbitres (info, discussion)","G-ERR":"Erreur","G-ERR-RECT":"Erreur rectifiable","G-VID":"Vidéo","G-TM":"Temps-mort","G-REM":"Remplacement","G-14s24s":"OTM 14 s / 24 s","G-TPS":"OTM temps / chronométreur","G-MQR":"OTM marqueur (faute, score)"};
  const RC_CAT = { VIOLATIONS: ["Violations", "#3B82F6"], FAUTES: ["Fautes", "#E0313C"], MECANIQUE: ["Mécanique", "#16A34A"], GESTION: ["Gestion", "#7C3AED"] };
  const RC_LIB = {
    methode: { tuile: "Clic sur un code (tuiles)", recherche: "Recherche au clavier", favori: "Favori (clic)", favori_clavier: "Favori (touches 1 à 9)", panneau: "Panneau 2 écrans (clic)", panneau_recherche: "Panneau 2 écrans (recherche)" },
    modif: { duree: "Durée ±1 s", code: "Changement de code", prefixe: "Changement de préfixe", qt: "Changement de QT", concerne: "Arbitre concerné", note: "Note ajoutée", suppression: "Suppression", prolongation: "Prolongation (touche ])", debut_ici: "Début placé ici (touche [)" },
    action: { annuler: "Annuler (⌘Z)", relire_clip: "Clip revu en grand", qt_repere: "Repère de QT posé", image_par_image: "Image par image", plein_ecran: "Plein écran" },
    prefixe: { aucun: "Sans préfixe", OUB: "OUB · Oubli", INV: "INV · Invention", INVS: "INVS · Inversion", NOC: "NOC · No call", SIMU: "SIMU · Simulation" },
    match: { referee_tracker: "Liste Referee Tracker", libre: "Hors Referee Tracker" },
    niveau: { SENIOR: "Senior", JEUNE: "Jeune" },
    qualite: { origine: "Qualité d'origine", leger: "Léger pour l'envoi" },
    conversion: { rapide: "Rapide (sans réencodage)", complete: "Complète", echec: "Échec" },
    export: { annule: "Annulé", echec: "Échec" },
    deux_ecrans: { un: "1 écran (fenêtre)", deux: "2 écrans" },
    rt: { connexion: "Connexions", double_auth: "Double authentification", liste_hors_ligne: "Liste hors ligne", match_hors_liste: "Match hors liste" },
    reglage: { refs: "Nombre d'arbitres (2 ou 3)", crewOn: "Arbitre concerné", quality: "Qualité d'export", before: "Secondes avant", after: "Secondes après", favs: "Favoris" },
    temps: { video: "Minutes à regarder la vidéo", "2ecrans": "Minutes en mode 2 écrans" },
  };
  const RC_PERF = { demarrage: "Démarrage de l'app", chargement_video: "Chargement d'une vidéo", conversion: "Conversion d'une vidéo", export: "Export complet", export_par_clip: "Export, par clip" };
  const RC_ENV = { version: "Version de REF CLIPS", os: "Système", os_version: "Version du système", arch: "Processeur", ecrans: "Nombre d'écrans", ecran: "Résolution d'écran", ram_go: "Mémoire (Go)", coeurs: "Cœurs", langue: "Langue", electron: "Moteur Electron" };
  let rcJours = 30;
  const rcFam = (S, f) => Object.entries(S.compteurs || {}).filter(([k]) => k.startsWith(f + ":")).map(([k, v]) => ({ k: k.slice(f.length + 1), v: Number(v) || 0 })).sort((a, b) => b.v - a.v);
  const rcLib = (f, k) => (RC_LIB[f] && RC_LIB[f][k]) || k.replace(/_/g, " ");
  const rcMs = (ms) => (ms == null ? "—" : ms < 1000 ? ms + " ms" : ms < 60000 ? (ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " s" : Math.round(ms / 60000) + " min");
  const rcOs = (o) => ({ mac: "Mac", windows: "PC Windows", linux: "Linux" }[o] || o || "—");
  async function rcDonnees(force) {
    cache.rc = cache.rc || {};
    if (force || !cache.rc[rcJours]) {
      const d = jourIso(Date.now() - rcJours * 864e5);   // b200 : date de Paris (avant : UTC, décalée après minuit)
      cache.rc[rcJours] = Object.assign(await rpcP("refclips_stats_admin", { p_depuis: d }), { genere: new Date().toISOString() });
    }
    return cache.rc[rcJours];
  }
  function rcEntete(id, S) {   // période + export Excel, identiques sur les 6 pages
    return '<div class="row tech-actions rc-ent"><div class="rc-per">' + [[7, "7 jours"], [30, "30 jours"], [90, "90 jours"], [365, "12 mois"]].map(([n, l]) =>
      '<button class="btn sm' + (n === rcJours ? " pri" : "") + '" data-rcj="' + n + '">' + l + "</button>").join("") + '</div><span class="mut tiny">REF CLIPS · données du ' + fmt((S && S.genere) || new Date()) + '</span><button class="btn pri" data-rcx="' + id + '">⬇ Exporter en Excel</button></div>';
  }
  function rcBrancher(el, sec, S) {
    el.querySelectorAll("[data-rcj]").forEach((b) => b.onclick = () => { rcJours = Number(b.dataset.rcj); rendus[sec](false).catch(erreur); });   // b200 : erreur affichée (avant : bloqué sur « Chargement… »)
    el.querySelectorAll("[data-rcx]").forEach((b) => b.onclick = () => { rcExcel(S); toast("Export Excel téléchargé", "ok"); });
  }
  function rcExcel(S) {
    const T = S.totaux || {};
    window.rtXlsx("REF-CLIPS-statistiques-" + rcJours + "j-" + new Date().toISOString().slice(0, 10), [
      { nom: "Indicateurs", lignes: [["Indicateur", "Valeur"]].concat(Object.entries(T).map(([k, v]) => [k.replace(/_/g, " "), v])) },
      { nom: "Par jour", lignes: [["Jour", "Arbitres", "Minutes", "Matchs", "Clips", "Exports"]].concat((S.jours || []).map((d) => [d.jour, d.arbitres, d.minutes, d.matchs, d.clips, d.exports])) },
      { nom: "Arbitres", lignes: [["Arbitre", "Niveau", "1re utilisation", "Dernière", "Jours actifs", "Minutes", "Ouvertures", "Matchs", "Clips", "BEST", "Exports", "Échecs export", "Version", "Système"]]
        .concat((S.arbitres || []).map((a) => [nomSansDoublon(a.nom), a.niveau, a.premier, a.dernier, a.jours, a.minutes, a.ouvertures, a.matchs, a.clips, a.best, a.exports, a.echecs_export, a.version, rcOs(a.os)])) },
      { nom: "Détail", lignes: [["Famille", "Valeur", "Nombre"]].concat(Object.entries(S.compteurs || {}).sort().map(([k, v]) => { const i = k.indexOf(":"); return [k.slice(0, i), rcLib(k.slice(0, i), k.slice(i + 1)), v]; })) },
      { nom: "Performances", lignes: [["Mesure", "Nombre", "Moyenne (ms)", "Max (ms)"]].concat(Object.entries(S.perf || {}).map(([k, p]) => [RC_PERF[k] || k, p.n, p.moyenne_ms, p.max_ms])) },
      { nom: "Environnements", lignes: [["Élément", "Valeur", "Arbitres"]].concat(Object.entries(S.environnements || {}).flatMap(([k, o]) => Object.entries(o).map(([v, n]) => [RC_ENV[k] || k, v, n]))) },
      { nom: "Erreurs", lignes: [["Message", "Où", "Fois", "Arbitres", "Dernière", "Version", "Système"]].concat((S.erreurs || []).map((e) => [e.message, e.lieu, e.n, e.arbitres, e.dernier, e.version, rcOs(e.os)])) }]);
  }
  const rcVide = '<p class="vide">Pas encore de données sur cette période</p>';
  const rcSerie = (S, k) => (S.jours || []).map((d) => Number(d[k]) || 0);
  const rcLabels = (S) => (S.jours || []).map((d) => jj(d.jour));
  const rcBarres = (S, f, n, fmtV) => { const L = rcFam(S, f).slice(0, n || 12); return L.length ? VZ.barresH(L.map((x) => ({ l: rcLib(f, x.k), v: x.v })), fmtV) : rcVide; };
  async function rcPage(sec, corps, sansEntete) {
    const el = $("sec-" + sec);
    if (!cache.rc || !cache.rc[rcJours]) el.innerHTML = '<p class="mut">Chargement…</p>';
    const j = rcJours, S = await rcDonnees(false);
    if (j !== rcJours || courant !== sec) return { el, S };   // b200 — période ou page changée pendant le chargement : on n'affiche pas une réponse périmée
    el.innerHTML = (sansEntete ? "" : rcEntete(sec, S)) + corps(S, S.totaux || {});
    rcBrancher(el, sec, S);
    return { el, S };
  }

  // 1. Vue d'ensemble — b120 : même logique que l'accueil « Application » (en-tête d'état, « À faire », puis chiffres et courbes)
  rendus.rcaccueil = async function (force) {
    if (force) cache.rc = {};
    // b200 — signalements et statistiques chargés ensemble
    await Promise.all([force || !cache.rcsignal ? rpcP("refclips_signalements_admin", {}).then((L) => { cache.rcsignal = L; }, () => { cache.rcsignal = cache.rcsignal || []; }) : null, rcDonnees(false).catch(() => null)]);
    await rcPage("rcaccueil", (S, T) => {
      const cats = Object.keys(RC_CAT).map((k) => ({ l: RC_CAT[k][0], v: Number((S.compteurs || {})["cat:" + k]) || 0, c: RC_CAT[k][1] }));
      const mth = rcFam(S, "methode"), tot = mth.reduce((t, x) => t + x.v, 0);
      const sigNew = (cache.rcsignal || []).filter((x) => x.statut === "nouveau").length, err = S.erreurs || [], nbErr = err.reduce((t, e) => t + (e.n || 0), 0);
      const vers = Object.entries((S.environnements || {}).version || {}).sort((a, b) => b[1] - a[1]), totV = vers.reduce((t, x) => t + x[1], 0);
      const etat = sigNew || T.echecs_export > 2 ? ["À regarder", "#EA580C"] : err.length ? ["Quelques erreurs", "#F2B705"] : ["Tout va bien", "#16A34A"];
      const todo = [];
      if (sigNew) todo.push({ s: 1, t: sigNew + " signalement(s) à lire", d: "envoyés depuis REF CLIPS › Signaler un problème", l: "#rcsignal" });
      if (T.echecs_export) todo.push({ s: 2, t: T.echecs_export + " export(s) en échec", d: "sur " + VZ.n(T.exports + T.echecs_export) + " tentatives", l: "#rcvideos" });
      err.slice(0, 3).forEach((e) => todo.push({ s: 3, t: "Erreur : " + String(e.message || "inconnue").slice(0, 70), d: (e.n || 0) + " fois · " + (e.arbitres || 0) + " arbitre(s) · v" + (e.version || "?"), l: "#rctech" }));
      if (vers.length > 1) todo.push({ s: 4, t: (totV - vers[0][1]) + " arbitre(s) pas sur la version " + vers[0][0], d: "versions en circulation : " + vers.map((v) => v[0] + " (" + v[1] + ")").join(", "), l: "#rctech" });
      const SEVC = { 1: "#E0313C", 2: "#EA580C", 3: "#F2B705", 4: "#64748B" };
      const per = '<div class="rc-per-seg">' + [[7, "7 j"], [30, "30 j"], [90, "90 j"], [365, "12 mois"]].map(([n, l]) => '<button class="btn sm' + (n === rcJours ? " pri" : "") + '" data-rcj="' + n + '">' + l + "</button>").join("") + "</div>";
      return '<div class="ac-hero rc-hero"><div><p class="ac-date">' + esc(new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })) + ' <span class="ac-per">· ' + (rcJours === 365 ? "12 derniers mois" : rcJours + " derniers jours") + '</span></p><h2>REF CLIPS</h2>' +
        '<p class="ac-etat"><i style="background:' + etat[1] + '"></i><b>' + etat[0] + "</b> · " + VZ.n(T.arbitres) + " arbitre(s) actif(s) · " + VZ.n(T.clips) + " clips" + (vers.length ? " · version la plus utilisée : " + esc(vers[0][0]) : "") + "</p></div>" +
        '<div class="ac-hero-b">' + per + '<a class="btn" href="#rcsignal">✉ Signalements' + (sigNew ? " (" + sigNew + ")" : "") + '</a><button class="btn pri" data-rcx="1">Exporter Excel</button></div></div>' +
        VZ.hero([
        { v: VZ.n(T.arbitres), l: "Arbitres actifs", s: VZ.n(T.nouveaux) + " nouveau(x) · " + VZ.n(T.arbitres_total) + " au total", c: "navy", ic: "◉" },
        { v: minutesTxt(T.minutes || 0), l: "Temps d'utilisation", s: T.arbitres ? minutesTxt(Math.round(T.minutes / T.arbitres)) + " par arbitre" : "", c: "blue", ic: "◷" },
        { v: VZ.n(T.matchs), l: "Matchs analysés", s: VZ.n((S.compteurs || {})["match:referee_tracker"] || 0) + " depuis la liste Referee Tracker", c: "violet", ic: "⚑" },
        { v: VZ.n(T.clips), l: "Clips marqués", s: T.matchs ? Math.round(T.clips / T.matchs) + " par match · " + VZ.n(T.best) + " BEST" : VZ.n(T.best) + " BEST", c: "gold", ic: "✂" },
        { v: VZ.n(T.exports), l: "Exports", s: VZ.n(T.clips_exportes) + " clips exportés" + (T.echecs_export ? " · " + T.echecs_export + " échec(s)" : ""), c: T.echecs_export ? "red" : "green", ic: "⬇" },
        { v: VZ.n((S.erreurs || []).reduce((t, e) => t + (e.n || 0), 0)), l: "Erreurs techniques", s: (S.erreurs || []).length + " type(s) différent(s)", c: (S.erreurs || []).length ? "red" : "green", ic: "⚠" }]) +
        '<div class="vz-g2">' +
        VZ.carte("À faire maintenant", todo.length ? todo.length + " point(s)" : "rien d'urgent", todo.length ? '<ul class="ac-todo">' + todo.map((a) => '<li data-lien="' + esc(a.l) + '"><i style="background:' + SEVC[a.s] + '"></i><div><b>' + esc(a.t) + '</b><span class="mut tiny">' + esc(a.d) + "</span></div><span>›</span></li>").join("") + "</ul>" : '<p class="vide">Aucun signalement, aucun échec d\'export, aucune erreur : tout roule.</p>') +
        VZ.carte("Arbitres actifs et clips", "par jour", (S.jours || []).length ? VZ.aire([{ nom: "Arbitres actifs", v: rcSerie(S, "arbitres") }, { nom: "Clips (÷10)", v: rcSerie(S, "clips").map((v) => Math.round(v / 10)), c: "#F2B705" }], rcLabels(S)) : rcVide) +
        "</div><div class=\"vz-g2\">" +
        VZ.carte("Clips par thème", "", cats.some((c) => c.v) ? VZ.anneau(cats, VZ.n(T.clips), "clips") : rcVide) +
        VZ.carte("Comment les arbitres marquent", "part des clips", tot ? VZ.barresH(mth.map((x) => ({ l: rcLib("methode", x.k), v: x.v })), (v) => VZ.n(v) + " (" + pct(v, tot) + ")") : rcVide) +
        "</div>" +
        VZ.carte("Heures d'utilisation", "minutes cumulées", VZ.chaleur(Array.from({ length: 24 }, (_, h) => Number((S.compteurs || {})["heure:" + h]) || 0), minutesTxt));
    }, true);
    $("sec-rcaccueil").querySelectorAll(".ac-todo li").forEach((li) => li.addEventListener("click", () => (location.hash = li.dataset.lien)));
  };

  // 2. Utilisation
  rendus.rcusage = async function (force) {
    if (force) cache.rc = {};
    await rcPage("rcusage", (S, T) => {
      const c = S.compteurs || {}, video = Number(c["temps:video"]) || 0, deux = Number(c["temps:2ecrans"]) || 0;
      return VZ.hero([
        { v: minutesTxt(T.minutes || 0), l: "Temps d'utilisation", s: VZ.n(T.jours_actifs) + " journée(s) d'utilisation", c: "blue", ic: "◷" },
        { v: pct(video, T.minutes), l: "À regarder la vidéo", s: minutesTxt(video), c: "violet", ic: "▶" },
        { v: VZ.n(T.ouvertures), l: "Ouvertures de l'app", s: T.jours_actifs ? (T.ouvertures / T.jours_actifs).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " par jour actif" : "", c: "navy", ic: "↻" },
        { v: minutesTxt(deux), l: "Mode 2 écrans", s: VZ.n(rcFam(S, "deux_ecrans").reduce((t, x) => t + x.v, 0)) + " ouverture(s)", c: "gold", ic: "⧉" }]) +
        '<div class="vz-g2">' +
        VZ.carte("Temps d'utilisation", "minutes par jour", (S.jours || []).length ? VZ.aire([{ nom: "Minutes", v: rcSerie(S, "minutes") }], rcLabels(S)) : rcVide) +
        VZ.carte("Heures d'utilisation", "minutes cumulées", VZ.chaleur(Array.from({ length: 24 }, (_, h) => Number(c["heure:" + h]) || 0), minutesTxt)) +
        "</div><div class=\"vz-g2\">" +
        VZ.carte("Façons de marquer un clip", "", rcBarres(S, "methode")) +
        VZ.carte("Actions", "", rcBarres(S, "action")) +
        "</div><div class=\"vz-g2\">" +
        VZ.carte("Corrections des clips", "", rcBarres(S, "modif")) +
        VZ.carte("Mode 2 écrans", "", rcBarres(S, "deux_ecrans")) +
        "</div><div class=\"vz-g2\">" +
        VZ.carte("Connexion Referee Tracker", "", rcBarres(S, "rt")) +
        VZ.carte("Réglages choisis", "changements faits par les arbitres", rcBarres(S, "reglage", 15)) +
        "</div>";
    });
  };

  // 3. Arbitres
  rendus.rcarbitres = async function (force) {
    if (force) cache.rc = {};
    const { el, S } = await rcPage("rcarbitres", (S) => {
      const A = S.arbitres || [];
      return '<div class="vz-g2">' +
        VZ.carte("Clips par arbitre", "", A.length ? VZ.barresH(A.filter((a) => a.clips).map((a) => ({ l: nomSansDoublon(a.nom) || "—", v: a.clips }))) : rcVide) +
        VZ.carte("Temps d'utilisation par arbitre", "", A.length ? VZ.barresH(A.slice().sort((a, b) => b.minutes - a.minutes).map((a) => ({ l: nomSansDoublon(a.nom) || "—", v: a.minutes })), minutesTxt) : rcVide) +
        '</div><div class="card"><div class="card-head"><h2>Tous les arbitres</h2><span class="sub">' + A.length + ' sur la période · clique sur une colonne pour trier</span></div><div id="rcTab"></div></div>';
    });
    if (!$("rcTab") || courant !== "rcarbitres") return;   // b200 : page quittée pendant le chargement
    tableau($("rcTab"), [
      { t: "Arbitre", k: "nom", r: (a) => "<b>" + esc(nomSansDoublon(a.nom) || "—") + "</b>" },
      { t: "Niveau", k: "niveau", r: (a) => esc(libN(a.niveau || "") || "—") },
      { t: "1re fois", k: "premier", cl: "col-moyen", r: (a) => fmtD(a.premier) },
      { t: "Dernière", k: "dernier", r: (a) => fmtD(a.dernier) },
      colN("Jours", "jours"), { t: "Temps", k: "minutes", cl: "num right", r: (a) => minutesTxt(a.minutes) },
      colN("Matchs", "matchs"), colN("Clips", "clips"), colN("BEST", "best"), colN("Exports", "exports"),
      { t: "Clips / match", k: (a) => (a.matchs ? a.clips / a.matchs : 0), cl: "num right", r: (a) => (a.matchs ? Math.round(a.clips / a.matchs) : "—") },
      { t: "Version", k: "version", r: (a) => esc(a.version || "—") }, { t: "Système", k: "os", r: (a) => esc(rcOs(a.os)) + (a.env && a.env.os_version ? ' <span class="mut tiny">' + esc(a.env.os_version) + "</span>" : "") }],
      S.arbitres || [], { recherche: rechercheCourante });
    void el;
  };

  // 4. Codes et thèmes
  rendus.rccodes = async function (force) {
    if (force) cache.rc = {};
    await rcPage("rccodes", (S, T) => {
      const c = S.compteurs || {}, codes = rcFam(S, "code");
      const cats = Object.keys(RC_CAT).map((k) => ({ l: RC_CAT[k][0], v: Number(c["cat:" + k]) || 0, c: RC_CAT[k][1] }));
      const qts = ["QT1", "QT2", "QT3", "QT4", "PROL"].map((q) => ({ l: q, v: Number(c["qt:" + q]) || 0 }));
      const catDe = (code) => (/^V-|^FUM/.test(code) ? "VIOLATIONS" : /^M-|^GEST/.test(code) ? "MECANIQUE" : /^G-|^TIR-BUZ|^CC$/.test(code) ? "GESTION" : "FAUTES");
      return VZ.hero([
        { v: VZ.n(T.clips), l: "Clips", s: VZ.n(codes.length) + " codes différents utilisés", c: "navy", ic: "✂" },
        { v: VZ.n(T.best), l: "BEST", s: pct(T.best, T.clips) + " des clips", c: "gold", ic: "★" },
        { v: VZ.n(rcFam(S, "prefixe").filter((x) => x.k !== "aucun").reduce((t, x) => t + x.v, 0)), l: "Avec préfixe", s: "OUB, INV, INVS, NOC, SIMU", c: "red", ic: "⚑" },
        { v: VZ.n(Number(c["concerne:collegue"]) || 0), l: "Concernant un collègue", s: "option « arbitre concerné »", c: "violet", ic: "👥" }]) +
        '<div class="vz-g2">' +
        VZ.carte("Clips par thème", "", cats.some((x) => x.v) ? VZ.anneau(cats, VZ.n(T.clips), "clips") : rcVide) +
        VZ.carte("Clips par quart-temps", "", qts.some((x) => x.v) ? VZ.barresH(qts) : rcVide) +
        "</div>" +
        VZ.carte("Codes les plus utilisés", "top 20", codes.length ? VZ.barresH(codes.slice(0, 20).map((x) => ({ l: x.k + (RC_CODES[x.k] ? " · " + RC_CODES[x.k] : ""), v: x.v, c: (RC_CAT[catDe(x.k)] || [])[1] }))) : rcVide) +
        '<div class="vz-g2">' +
        VZ.carte("Préfixes", "", rcBarres(S, "prefixe")) +
        VZ.carte("Matchs créés", "", rcBarres(S, "match")) +
        "</div>" + VZ.carte("Codes jamais utilisés", "sur la période", '<p class="rc-jamais">' + (Object.keys(RC_CODES).filter((k) => !c["code:" + k]).map((k) => '<span title="' + esc(RC_CODES[k]) + '">' + esc(k) + "</span>").join("") || "Tous les codes ont servi") + "</p>");
    });
  };

  // 5. Vidéos et exports
  rendus.rcvideos = async function (force) {
    if (force) cache.rc = {};
    await rcPage("rcvideos", (S, T) => {
      const c = S.compteurs || {}, P = S.perf || {}, vids = Number(c["video:ajout"]) || 0;
      return VZ.hero([
        { v: VZ.n(vids), l: "Vidéos ouvertes", s: minutesTxt(Number(c["video:minutes"]) || 0) + " de match au total", c: "navy", ic: "▶" },
        { v: VZ.n(rcFam(S, "conversion").reduce((t, x) => t + x.v, 0)), l: "Conversions", s: "vidéos illisibles rendues lisibles", c: "violet", ic: "⇄" },
        { v: VZ.n(T.exports), l: "Exports réussis", s: VZ.n(T.clips_exportes) + " clips", c: "green", ic: "⬇" },
        { v: VZ.n(T.echecs_export), l: "Exports annulés ou ratés", s: pct(T.echecs_export, (T.exports || 0) + (T.echecs_export || 0)) + " des exports", c: T.echecs_export ? "red" : "gold", ic: "⚠" },
        { v: rcMs(P.export_par_clip && P.export_par_clip.moyenne_ms), l: "Export, par clip", s: "en moyenne", c: "blue", ic: "⏱" }]) +
        '<div class="vz-g2">' +
        VZ.carte("Résolution des vidéos", "", rcBarres(S, "resolution")) +
        VZ.carte("Formats des vidéos", "", rcBarres(S, "format")) +
        "</div><div class=\"vz-g2\">" +
        VZ.carte("Qualité d'export choisie", "", rcBarres(S, "qualite")) +
        VZ.carte("Conversions et exports ratés", "", rcFam(S, "conversion").concat(rcFam(S, "export")).length ? VZ.barresH(rcFam(S, "conversion").map((x) => ({ l: "Conversion · " + rcLib("conversion", x.k), v: x.v })).concat(rcFam(S, "export").map((x) => ({ l: "Export · " + rcLib("export", x.k), v: x.v, c: "#E0313C" })))) : rcVide) +
        "</div>" + VZ.carte("Exports par jour", "", (S.jours || []).length ? VZ.aire([{ nom: "Exports", v: rcSerie(S, "exports"), c: "#16A34A" }], rcLabels(S)) : rcVide);
    });
  };

  // 6. Technique
  rendus.rctech = async function (force) {
    if (force) cache.rc = {};
    const { S } = await rcPage("rctech", (S) => {
      const E = S.environnements || {}, P = S.perf || {};
      const env = (k) => Object.entries(E[k] || {}).sort((a, b) => b[1] - a[1]).map(([v, n]) => ({ l: k === "os" ? rcOs(v) : v, v: n }));
      return '<div class="vz-g2">' +
        VZ.carte("Versions de REF CLIPS", "arbitres", env("version").length ? VZ.barresH(env("version")) : rcVide) +
        VZ.carte("Systèmes", "arbitres", env("os").length ? VZ.anneau(env("os").map((x, k) => ({ l: x.l, v: x.v, c: VZ.pal[k] })), VZ.n((S.totaux || {}).arbitres), "arbitres") : rcVide) +
        "</div><div class=\"vz-g2\">" +
        VZ.carte("Versions du système", "", env("os_version").length ? VZ.barresH(env("os_version")) : rcVide) +
        VZ.carte("Machines", "processeur · mémoire · écrans", ["arch", "ram_go", "ecrans"].some((k) => env(k).length) ?
          VZ.barresH(env("arch").map((x) => ({ l: "Processeur " + x.l, v: x.v })).concat(env("ram_go").map((x) => ({ l: x.l + " Go de mémoire", v: x.v, c: "#F2B705" })), env("ecrans").map((x) => ({ l: x.l + " écran(s)", v: x.v, c: "#16A34A" })))) : rcVide) +
        "</div>" +
        VZ.carte("Vitesse de l'app", "moyenne et maximum", Object.keys(P).length ? '<table class="t rc-perf"><tr><th>Mesure</th><th class="right">Nombre</th><th class="right">Moyenne</th><th class="right">Max</th></tr>' +
          Object.entries(P).map(([k, p]) => "<tr><td>" + esc(RC_PERF[k] || k) + '</td><td class="right">' + VZ.n(p.n) + '</td><td class="right">' + rcMs(p.moyenne_ms) + '</td><td class="right">' + rcMs(p.max_ms) + "</td></tr>").join("") + "</table>" : rcVide) +
        '<div class="card"><div class="card-head"><h2>Erreurs techniques</h2><span class="sub">messages nettoyés : ni nom de fichier, ni e-mail</span></div><div id="rcErr"></div></div>';
    });
    if (!$("rcErr") || courant !== "rctech") return;   // b200 : page quittée pendant le chargement
    if ((S.erreurs || []).length) tableau($("rcErr"), [{ t: "Message", k: "message", r: (e) => esc(e.message) }, { t: "Où", k: "lieu", r: (e) => '<span class="mut tiny">' + esc(e.lieu || "") + "</span>" },
      colN("Fois", "n"), colN("Arbitres", "arbitres"), { t: "Dernière", k: "dernier", r: (e) => fmt(e.dernier) }, { t: "Version", k: "version", r: (e) => esc(e.version || "") }, { t: "Système", k: "os", r: (e) => esc(rcOs(e.os)) }], S.erreurs, {});
    else $("rcErr").innerHTML = '<p class="vide">Aucune erreur sur la période</p>';
  };

  // 7. Signalements envoyés depuis REF CLIPS (bouton « Signaler un problème ») : lire, répondre par e-mail, marquer vu / réglé.
  const RC_TYPE = { probleme: ["Problème", "red"], idee: ["Idée", "blue"], question: ["Question", "gold"] };
  const RC_STATUT = { nouveau: ["Nouveau", "red"], vu: ["Vu", "orange"], regle: ["Réglé", "green"] };
  let rcTous = false;
  rendus.rcsignal = async function (force) {
    const el = $("sec-rcsignal");
    if (force || !cache.rcsignal) { el.innerHTML = '<p class="mut">Chargement…</p>'; cache.rcsignal = await rpcP("refclips_signalements_admin", {}); }
    const L = cache.rcsignal || [], ouverts = L.filter((s) => s.statut !== "regle");
    compter("rcsignal", L.filter((s) => s.statut === "nouveau").length || "");
    el.innerHTML = '<div class="row tech-actions rc-ent"><div class="rc-per"><button class="btn sm' + (rcTous ? "" : " pri") + '" data-rcs="0">À traiter (' + ouverts.length + ')</button><button class="btn sm' + (rcTous ? " pri" : "") + '" data-rcs="1">Tous (' + L.length + ")</button></div>" +
      '<span class="mut tiny">Messages envoyés depuis REF CLIPS › Signaler un problème · 12 derniers mois</span></div><div class="card"><div id="rcSigT"></div></div>';
    el.querySelectorAll("[data-rcs]").forEach((b) => b.onclick = () => { rcTous = b.dataset.rcs === "1"; rendus.rcsignal(false); });
    const ctx = (c) => Object.entries(c || {}).map(([k, v]) => esc(k.replace(/_/g, " ")) + " : " + esc(v)).join(" · ");
    tableau($("rcSigT"), [
      { t: "Reçu", k: "cree_le", r: (s) => fmt(s.cree_le) },
      { t: "Arbitre", k: "nom", r: (s) => "<b>" + esc(nomSansDoublon(s.nom) || "—") + "</b>" + (mailSur(s.email) ? '<br><a class="tiny" href="mailto:' + encodeURIComponent(s.email) + "?subject=" + encodeURIComponent("REF CLIPS — ton message") + '">' + esc(s.email) + "</a>" : "") },
      { t: "Type", k: "type", r: (s) => badge(...(RC_TYPE[s.type] || [s.type])) },
      { t: "Message", k: "message", r: (s) => '<div style="white-space:pre-wrap;max-width:520px">' + esc(s.message) + '</div><details><summary class="mut tiny">Infos techniques</summary><p class="mut tiny">' + (ctx(s.contexte) || "aucune") + "</p></details>" },
      { t: "Statut", k: "statut", r: (s) => badge(...(RC_STATUT[s.statut] || [s.statut])) },
      { t: "", k: "id", r: (s) => (s.statut === "nouveau" ? '<button class="btn sm" data-act="vu">Vu</button>' : "") + (s.statut !== "regle" ? '<button class="btn sm" data-act="regle">Réglé</button>' : '<button class="btn sm" data-act="nouveau">Rouvrir</button>') }],
      rcTous ? L : ouverts, { recherche: rechercheCourante, action: async (act, s, b) => {
        b.disabled = true;
        try { await rpcP("refclips_signalement_statut", { p_id: s.id, p_statut: act }); s.statut = act; toast("Signalement : " + RC_STATUT[act][0].toLowerCase(), "ok"); }
        catch (e) { erreur(e); }
        rendus.rcsignal(false);
      } });
  };
  function rcCompteur() {   // compteur « nouveaux » dans le menu, chargé après la connexion sans bloquer
    const maj = (L) => { compter("rcsignal", (L || []).filter((s) => s.statut === "nouveau").length || ""); };
    if (cache.rcsignal) { maj(cache.rcsignal); return Promise.resolve(); }   // b200 : déjà chargés par la page affichée (avant : chargés deux fois)
    return rpcP("refclips_signalements_admin", {}).then((L) => { cache.rcsignal = L; maj(L); });
  }

  Object.assign(SECTIONS, { rcsignal: "REF CLIPS · Signalements", rcaccueil: "REF CLIPS · Vue d'ensemble", rcusage: "REF CLIPS · Utilisation", rcarbitres: "REF CLIPS · Arbitres", rccodes: "REF CLIPS · Codes et thèmes", rcvideos: "REF CLIPS · Vidéos et exports", rctech: "REF CLIPS · Technique" });

  // b203 — PAGES ÉCRITES DANS LEUR PROPRE FICHIER (admin-*.js, chargé avant admin.js) : chaque fichier ajoute une fonction à
  // window.RT_ADMIN_PAGES ; elle reçoit ici les outils de l'admin et déclare sa page (rendus.x, SECTIONS.x). Une page qui plante
  // au chargement n'empêche pas les autres de marcher.
  // b205 — reglages.ajouter(…) : un module range ses propres réglages dans la page Paramètres (voir CFG_SPECIAUX).
  const bqOutils = { eurC, refCmd, retractationATraiter, autos: bqAutosMonter, codePiece, ENCOURS: BQ_ENCOURS, lignesAt, alerte: alerteCmd, savEnRetard, badge: bqBadge, statutTxt: (x) => (BQ_STATUTS[x] || [x])[0], ligneTxt: bqLigneTxt, fiche: ficheBq, marquage: marquageTxt, delai: (c) => (BQ_ENCOURS.includes(c.statut) ? badgeDelai(joursAvant(c)) : ""),
    bonLivraison, imprimer, expedier: bqExpedierDlg, charger: chargerBoutique, catalogue: () => chargerCatalogue(false), oublier: () => { cache.boutique = null; }, absente: bqAbsente, ouvrir: (session) => { bqAOuvrir = session; if (courant === "boutique") rendus.boutique(false).catch(erreur); },
    nomStock: (x) => (BQ_STOCK.find(([a, c]) => a === x.article && c === (x.couleur || "")) || [])[2] || x.article + (x.couleur ? " · " + x.couleur : "") };
  // Livre des recettes (fonction « paiement ») : le texte du fichier, pour la page Comptabilité et les boutons d'export.
  // b231 : la réponse entière (csv, et « detail » par ligne de facture quand la fonction le donnera) pour la page Chiffre d'affaires.
  const livreJson = async (du, au) => { const r = await fetch(SB_URL + "/functions/v1/paiement", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (await jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ action: "recettes", du, au }) });
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || "Erreur " + r.status); return j; };
  const livreRecettes = async (du, au) => (await livreJson(du, au)).csv;
  const OUTILS = { moteurCentral: { URL: MC_URL, est: estCentral, lignes: centralLignes }, nvMail, statsMailsCarte, tableau, compteurs, imprimer, csvAchat, PACKS, ouvrirDrawer, fermerDrawer, REGLES, regle, iaRediger, jourIso, waNum, iaAppel, mdVersHtml, invalider, estPage, jeton, SB_URL, SB_KEY, bq: bqOutils, livreRecettes, livreJson, periodesRecettes, aboCarteHtml, lireAbos: () => rpcAdmin("rt_admin_abonnements").catch((e) => { if (/AUTH_REQUIRED/.test(e.message)) throw e; return null; }), recherche: rechercheCourante, csv, dialogue, saisir, fermerDlg, dlgOuvert: () => $("dlg").open, ouvrirFiche, nomDe, naviguer, $, esc, badge, fmt, fmtD, depuis, toast, erreur, confirmer, VZ, cache, rendus, SECTIONS, MODULES, ONGLETS, admin, rpcAdmin, sbRest, bilanApi, rapportApi, compter, courant: () => courant,
    SEUILS, reglages: { ajouter: (s) => { if (s && s.id && s.titre && !cfgConnu(s.id)) CFG_SPECIAUX.push(s); }, rubriques: CFG_RUBRIQUES, maintenance: (v) => v.maintenance === true,
      liste: () => Object.keys(CFG).map((k) => ({ id: k, titre: CFG[k].titre, mots: CFG[k].desc + " " + (CFG_MOTS[k] || "") })).concat(CFG_SPECIAUX.filter((x) => !x.lien).map((x) => ({ id: x.id, titre: x.titre, mots: (x.desc || "") + " " + (x.mots || "") }))) } };
  (Array.isArray(window.RT_ADMIN_PAGES) ? window.RT_ADMIN_PAGES : []).forEach((f) => { try { f(OUTILS); } catch (e) { console.error("Page de l'admin non chargée :", e); } });

  // b205 — ce que le cœur de l'admin verse dans la liste « À faire » (admin-afaire.js). Les autres modules s'y inscrivent eux-mêmes.
  if (OUTILS.aFaire) {
    const nbr = (n, un, plusieurs) => n + " " + (n > 1 ? plusieurs : un);
    // Le moniteur des Indicateurs (moteurs, inscriptions, tickets, paiements, qualité, performances) : calculé par rendus.cockpit.
    OUTILS.aFaire.ajouter({ id: "moniteur", nom: "Indicateurs", lire: () => { if (!cache.cockpitAL) throw new Error("indicateurs illisibles"); return cache.cockpitAL.map((a) => ({ s: a.s, t: a.m, d: a.o, l: a.l })); } });
    OUTILS.aFaire.ajouter({ id: "baremes", nom: "Barèmes proposés", lire: async (force) => { if (force || !cache.bp) cache.bp = (await admin("baremes_proposes.liste")).data || [];
      const n = cache.bp.filter((x) => x.statut === "a_valider").length;
      return n ? [{ cle: "a_valider|" + n, s: 2, t: nbr(n, "barème proposé par un arbitre à valider", "barèmes proposés par des arbitres à valider"), d: "déjà utilisé par son moteur en attendant ta décision", l: "#config/pub.baremes", mod: "Matchs & argent" }] : []; } });
    OUTILS.aFaire.ajouter({ id: "refclips", nom: "REF CLIPS", lire: async (force) => { if (force) cache.rcsignal = null; await rcCompteur();
      const n = (cache.rcsignal || []).filter((x) => x.statut === "nouveau").length;
      return n ? [{ cle: "signalements|" + n, s: 2, t: nbr(n, "signalement REF CLIPS à lire", "signalements REF CLIPS à lire"), d: "envoyés depuis le logiciel (Signaler un problème)", l: "#rcsignal" }] : []; } });
    // Le contrôle automatique du site vitrine publie sa fiche ; pas de fiche = rien à dire (la rubrique Référencement l'explique).
    OUTILS.aFaire.ajouter({ id: "site", nom: "Site vitrine", lire: async () => { const f = await seoFiche(); if (f.err) { if (f.err === "absente") return []; throw new Error(f.err); }
      const n = Number((f.s.resume || {}).problemes) || 0;
      return n ? [{ cle: "problemes|" + n, s: 3, t: nbr(n, "problème relevé sur le site vitrine", "problèmes relevés sur le site vitrine"), d: "titres, descriptions ou liens à corriger", l: "#seo" }] : []; } });
    OUTILS.aFaire.ajouter({ id: "services", nom: "Services", lire: async (force) => { if (force || !cache.services) cache.services = await rpcAdmin("rt_services_etat");
      return servicesNiveaux(cache.services || {}).filter((x) => x.pct >= 80).map((x) => ({ cle: x.nom + "|" + (x.pct >= 95 ? "95" : "80"), s: x.pct >= 95 ? 1 : 2, t: x.nom + " : " + x.pct + " % de l'offre gratuite", d: "prévoir l'offre payante avant le blocage", l: "#services" })); } });
  }
  (OUTILS.reglages.schemas || []).forEach((x) => { CFG[x.cle] = { titre: x.titre, desc: x.desc, schema: true }; CFG_RUB[x.cle] = x.rub; CFG_MOTS[x.cle] = (x.mots || "") + " " + x.groupes.flatMap((g) => g[1]).map((c) => c.l).join(" "); });
  dessinerMenu();
  // b213 — les réglages d'affichage s'appliquent tout de suite, sans recharger.
  OUTILS.reglages.surChangement((cle, v) => {
    if (cle !== "admin.interface") return;
    const d = document.documentElement; let choisi = null; try { choisi = localStorage.getItem("rt_theme"); } catch (e) {}
    const avant = OUTILS._theme; OUTILS._theme = v.theme;
    if (v.theme !== "auto") { if (avant !== undefined && avant !== v.theme) { try { localStorage.removeItem("rt_theme"); } catch (e) {} choisi = null; } d.dataset.theme = choisi || v.theme; }
    else if (!choisi) delete d.dataset.theme;
    d.classList.toggle("compact", v.compact); d.classList.toggle("sans-anim", !v.animations); d.style.setProperty("--zoom", v.zoom / 100);
    dessinerMenu(); if (courant) { document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.mod === moduleDe(courant).id)); majCompteurs(); }
  });
  // Actualisation automatique : jamais pendant une saisie, une fenêtre ouverte ou un onglet caché.
  let derniereMaj = Date.now(); window.addEventListener("hashchange", () => { derniereMaj = Date.now(); });
  setInterval(() => { const min = regle("admin.interface").actualiser_min; if (!min || !courant || Date.now() - derniereMaj < min * 6e4) return;
    if (document.hidden || $("dlg").open || !$("drawer").classList.contains("hidden") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || ["config", "assistant", "synthese", "messages", "communication", "catalogue"].includes(courant)) return;
    derniereMaj = Date.now(); naviguer(true); }, 20000);

  demarrer();
})();
