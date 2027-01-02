/* Banc de l'admin (b289), EN AJOUT après faux-listes.js : « Modifier une page » (site.page.…) et « Référencement » (seo.google au format 2, seo.bing, pubs du planning).
   Tout est INVENTÉ et gardé en mémoire. ?jeton=non : pas relié au site, page en lecture ; ?site=change : la page change en ligne juste avant ta première publication ;
   ?site=ancien : serveur pas encore mis à jour. ?seo=non | erreur | inconnue (comme avant), ?seo=vieux : relevé d'avant ce lot, ?seo=sansia ; ?bing=oui.
   02/01/2027 : fréquentation du site (site.frequentation ; ?freq=non : pas installée, ?freq=vide : aucune visite, ?freq=ancien : serveur pas à jour) et réductions de la boutique
   (boutique.reductions.… ; ?reduc=non : pas installées, ?reduc=ancien : serveur pas à jour). */
(function () {
  "use strict";
  const suivant = window.fetch, Q = new URLSearchParams(location.search), J = 864e5, now = Date.now(), jour = (n) => new Date(now - n * J).toISOString().slice(0, 10);
  const ok = (o) => new Response(JSON.stringify(Object.assign({ ok: true }, o)), { status: 200, headers: { "Content-Type": "application/json" } }), ko = (e, s) => new Response(JSON.stringify({ ok: false, error: e }), { status: s || 400, headers: { "Content-Type": "application/json" } });
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // ---------- la page du site ----------
  const IMG = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="#1C7ED6"/><circle cx="300" cy="150" r="90" fill="#F5B400"/></svg>');
  const base = { titre: "Page inventée | Referee Tracker", desc: "Description inventée pour Google.", h1: "Tes matchs, tes frais, au même endroit", p: "Transfère ta convocation : l'app fait le reste.", bouton: "Essayer gratuitement", lien: "/inscription.html", img: IMG, alt: "Dessin inventé", h2: "Une question ?", q: "Puis-je arrêter quand je veux ?", r: "Oui, en un clic <b>test échappement</b>." };
  let dec = 0, V = [["Premier texte", 20, { h1: "Ancien titre inventé" }], ["Prix mis à jour", 9, { h1: "Titre de la semaine dernière" }], ["Bouton changé depuis l'admin", 2, {}]].map((x, k) => ({ version: String(k + 1).repeat(40), le: new Date(now - x[1] * J).toISOString(), titre: x[0], E: Object.assign({}, base, x[2]) })), change = Q.get("site") === "change";
  const E = () => V[V.length - 1].E, sha = () => "sha-" + V.length + "-" + dec, n = (k) => 10 + dec + k;
  const lire = () => { const e = E(), t = (k, i, v) => '<rt-t data-rt="' + n(i) + '">' + esc(v) + "</rt-t>";
    return { configure: true, sha: sha(), morceaux: [[1, e.titre, "Titre de l'onglet"], [2, e.desc, "Description pour Google"], [3, e.h1, "Grand titre"], [4, e.p, "Paragraphe"], [6, e.bouton, "Lien ou bouton", n(5)], [8, e.h2, "Titre"], [9, e.q, "Question"], [10, e.r, "Paragraphe"]].map((x) => Object.assign({ i: n(x[0]), texte: x[1], genre: x[2] }, x[3] ? { lien: x[3] } : {})), liens: [{ i: n(5), href: e.lien }], images: [{ i: n(7), src: e.img, alt: e.alt }],
      html: '<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width"><title>x</title><style>body{margin:0;font:18px/1.6 sans-serif;background:#060D1F;color:#fff}main{max-width:900px;margin:auto;padding:60px 24px}h1{font-size:44px;line-height:1.1}.btn{display:inline-block;background:#F5B400;color:#111;padding:14px 26px;border-radius:12px;font-weight:700;text-decoration:none}img{display:block;max-width:100%;height:auto;margin:40px 0}details{border-top:1px solid #345;padding:16px 0}</style></head><body><main><h1>' + t("h1", 3, e.h1) + "</h1><p>" + t("p", 4, e.p) + '</p><p><a class="btn" href="#" data-rt-lien="' + n(5) + '">' + t("b", 6, e.bouton) + '</a></p><img data-rt-img="' + n(7) + '" src="' + esc(e.img) + '" alt="' + esc(e.alt) + '"><section><h2>' + t("h2", 8, e.h2) + "</h2><details><summary>" + t("q", 9, e.q) + "</summary><p>" + t("r", 10, e.r) + "</p></details></section></main></body></html>" }; };
  const site = (b) => {
    if (Q.get("site") === "ancien") return ko("Action inconnue");
    if (Q.get("jeton") === "non") return b.action === "site.page.lire" ? ok({ configure: false, html: lire().html }) : ko("Pas encore relié au site");
    if (b.action === "site.page.lire") return ok(lire());
    if (b.action === "site.page.versions") return ok({ versions: V.slice(-10).reverse().map((v) => ({ version: v.version, le: v.le, titre: v.titre })) });
    if (change) { change = false; dec += 3; }   // quelqu'un d'autre vient de publier : tout est décalé
    if (b.sha !== sha()) return ko("La page a changé depuis que tu l'as ouverte : recharge-la avant de publier", 409);
    const poser = (titre, e) => V.push({ version: String(V.length + 1).repeat(40).slice(0, 40), le: new Date().toISOString(), titre, E: e });
    if (b.action === "site.page.revenir") { const v = V.find((x) => x.version === b.version); if (!v) return ko("Version inconnue pour cette page"); poser("Page remise à sa version du " + v.le.slice(0, 10) + " depuis l'admin", v.E); return ok({ n: 1 }); }
    const e = Object.assign({}, E()), K = { 1: "titre", 2: "desc", 3: "h1", 4: "p", 6: "bouton", 8: "h2", 9: "q", 10: "r" };
    for (const x of b.modifs || []) { const k = x.i - n(0), c = x.quoi === "texte" ? K[k] : x.quoi === "lien" ? "lien" : x.quoi === "alt" ? "alt" : "img"; if (!c || e[c] !== x.avant) return ko("La page a changé depuis que tu l'as ouverte : recharge-la avant de publier", 409); e[c] = x.quoi === "image" ? "data:image/png;base64," + x.fichier : x.apres; }
    poser("Page modifiée depuis l'admin (" + b.modifs.length + ")", e); return ok({ n: b.modifs.length });
  };
  // ---------- référencement ----------
  const S = Q.get("seo") || "", vide = Q.get("vide") === "1";
  const som = (L) => { const t = (k) => L.reduce((a, x) => a + x[k], 0), i = t("impressions"); return { clics: t("clics"), impressions: i, ctr: i ? t("clics") / i : 0, position: i ? L.reduce((a, x) => a + x.position * x.impressions, 0) / i : 0 }; };
  function google(b) {
    if (S === "inconnue") return ko("Action inconnue"); if (vide || S === "non") return ok({ configure: false, donnees: null });
    const N = S === "vieux" ? 90 : 240, jours = Array.from({ length: N }, (_, i) => { const a = N - 1 - i, imp = Math.max(0, Math.round(150 - a * 0.5 + 25 * Math.sin(i / 3.1))), cl = Math.round(imp * (0.05 + 0.015 * Math.sin(i))); return { d: jour(a + 3), clics: cl, impressions: imp, ctr: imp ? cl / imp : 0, position: Math.round((9 + a * 0.03 + Math.sin(i / 2)) * 10) / 10 }; });
    const L = (P, f) => P.map(([k, c, i, p, c0, i0, p0]) => ({ k, clics: Math.round(c * f), impressions: Math.round(i * f), position: p, av: { clics: Math.round(c0 * f), impressions: Math.round(i0 * f), position: p0 } }));
    const pages = [["/", 90, 1500, 5.2, 70, 1300, 6], ["/tarifs.html", 31, 420, 7.1, 12, 300, 9.4], ["/guides/indemnites-arbitre-basket.html", 24, 900, 8.8, 41, 1200, 7.2], ["/guides/devenir-arbitre-basket.html", 6, 310, 12, 6, 310, 12]].map((x) => ["https://www.referee-tracker.fr" + x[0]].concat(x.slice(1)));
    const req = [["nom de l'app", 60, 200, 1.4, 48, 170, 1.6], ["application arbitre basket", 25, 640, 6.2, 9, 410, 9], ["indemnités arbitre", 12, 700, 9.5, 22, 820, 7.8], ["<b>test échappement</b>", 0, 15, 30, 0, 0, null]];
    const mv = {}; [[7, 0.25], [28, 1], [90, 2.6]].forEach(([k, f]) => { mv[k] = { pages: L(pages, f), requetes: L(req, f) }; });
    const d = { format: 2, genere: new Date(b.forcer ? now : now - 72e5).toISOString(), site: "sc-domain:exemple.test", fenetre: { debut: jour(30), fin: jour(3) }, precedente: { debut: jour(58), fin: jour(31) }, total: som(jours.slice(-28)), total_prec: som(jours.slice(-56, -28)), jours, mouvements: mv, requetes: mv[28].requetes, pages: mv[28].pages,
      ia: S === "sansia" ? null : { depuis: "2026-05-18", jours: jours.filter((x) => x.d >= "2026-05-18").map((x, i) => ({ d: x.d, clics: x.d >= "2026-12-01" ? i % 3 : 0, impressions: Math.round(x.impressions * 0.12) })) }, appareils: [{ k: "MOBILE", impressions: 2900 }, { k: "DESKTOP", impressions: 900 }, { k: "TABLET", impressions: 60 }] };
    if (S === "vieux") { d.format = 1; delete d.mouvements; delete d.ia; }
    return ok({ configure: true, donnees: d, erreur: S === "erreur" ? "Le compte de service n'a pas accès à la propriété Search Console" : undefined });
  }
  const bing = () => (Q.get("bing") === "oui" ? ok({ configure: true, donnees: { jours: Array.from({ length: 90 }, (_, i) => ({ jour: jour(92 - i), clics: i % 4, impressions: 10 + (i % 9) })), requetes: [{ k: "arbitre basket logiciel", clics: 9, impressions: 80, position: 4.2 }] } }) : ok({ configure: false, donnees: null }));
  const PUBS = [{ id: "fx1", date: jour(12), canal: "pub_meta", titre: "Campagne inventée A", budget: 50, depense: 42.5, impressions: 8200, clics: 130, resultats: 6 }, { id: "fx2", date: jour(4), canal: "pub_google", titre: "Campagne inventée B", budget: 30 }, { id: "fx3", date: jour(60), canal: "pub_google", titre: "Campagne inventée C", budget: 30, depense: 28, impressions: 2100, clics: 40, resultats: 1 }];
  // ---------- fréquentation du site : chiffres INVENTÉS ----------
  function frequentation(b) {
    const F = Q.get("freq"), P = { installe: F !== "non", du: b.du, au: b.au }; if (F === "ancien") return ko("Action inconnue"); if (F === "non") return ok(P);
    if (F === "vide") return ok(Object.assign(P, { depuis_le: null, total: 0, jours: [], pages: [], sources: [], appareils: {}, langues: {}, entonnoir: { tarifs: 0, panier: 0, inscription: 0 }, abonnements: null, boutique: null }));
    const jours = []; for (let d = b.du, i = 0; d <= b.au && i < 400; d = new Date(Date.parse(d + "T12:00:00Z") + J).toISOString().slice(0, 10), i++) jours.push({ jour: d, vues: 40 + (i * 37) % 90 });
    const total = jours.reduce((t, x) => t + x.vues, 0), part = (L, k) => L.map(([n, p]) => ({ [k]: n, vues: Math.round(total * p) }));
    return ok(Object.assign(P, { depuis_le: jour(400), total, jours, pages: part([["/", 0.3], ["/tarifs.html", 0.16], ["/boutique/", 0.14], ["/application/", 0.1], ["/otm/", 0.08], ["/clips/", 0.07], ["/guides/arbitre-basket-indemnites-kilometriques-bareme-de-la-saison.html", 0.06], ["/en/", 0.04], ["/panier.html", 0.03], ["/inscription.html", 0.02]], "chemin"),
      sources: part([["direct", 0.4], ["google.com", 0.25], ["google.fr", 0.1], ["instagram.com", 0.1], ["bing.com", 0.05], ["l.facebook.com", 0.04], ["un-site-de-basket-au-nom-tres-long.exemple.test", 0.03]], "source"),
      appareils: { telephone: Math.round(total * 0.66), ordinateur: Math.round(total * 0.3), tablette: Math.round(total * 0.04) }, langues: { fr: Math.round(total * 0.93), en: Math.round(total * 0.07) },
      entonnoir: { tarifs: Math.round(total * 0.16), panier: Math.round(total * 0.03), inscription: Math.round(total * 0.02) }, abonnements: { inscriptions: 7 }, boutique: { visite: 640, vue: 1210, ajout: 96, panier: 58, retrait: 9, paiement: 31, commandes: 22 } }));
  }
  // ---------- réductions de la boutique : gardées en mémoire, mêmes refus que le serveur pour l'essentiel ----------
  const h = (n) => new Date(now + n * 36e5).toISOString();
  let RED = [{ id: "00000000-0000-4000-8000-0000000000a1", nom: "Soldes d'hiver inventés", pct: 20, debut: h(-48), fin: h(240), articles: [], cree_le: h(-60) }, { id: "00000000-0000-4000-8000-0000000000a2", nom: "Rentrée inventée", pct: 15, debut: h(2000), fin: h(2300), articles: ["hoodie-arch"], cree_le: h(-10) },
    { id: "00000000-0000-4000-8000-0000000000a3", nom: "Black Friday inventé", pct: 30, debut: h(-900), fin: h(-800), articles: [], cree_le: h(-950) }];
  function reductions(b) {
    const R = Q.get("reduc"), a = b.action.slice(20), x = RED.find((r) => r.id === b.id), t = new Date().toISOString(); if (R === "ancien") return ko("Action inconnue");
    if (a === "liste") return ok({ installe: R !== "non", data: R === "non" ? [] : RED.slice().sort((p, q) => (p.debut < q.debut ? 1 : -1)) });
    if (a === "creer") { if (!(b.pct >= 5 && b.pct <= 70) || !b.fin) return ko("Pourcentage : un nombre entier de 5 à 70"); const n = { id: "00000000-0000-4000-8000-" + String(Date.now()).slice(-12), nom: b.nom, pct: b.pct, debut: b.debut || t, fin: b.fin, articles: b.articles || [], cree_le: t }; RED.push(n); return ok({ id: n.id, debut: n.debut, fin: n.fin }); }
    if (a === "arreter") { if (!x || x.debut > t || x.fin <= t) return ko("Cette réduction n'est pas en cours : rien à arrêter", 409); x.fin = t; return ok(); }
    if (a === "supprimer") { if (!x || x.debut <= t) return ko("Cette réduction a déjà commencé : arrête-la au lieu de la supprimer", 409); RED = RED.filter((r) => r !== x); return ok(); }
    return ko("Action inconnue");
  }
  window.fetch = async function (url, init) {
    const u = String(url && url.url ? url.url : url); let b = null; if (/\/functions\/v1\/admin$/.test(u)) try { b = JSON.parse(init.body); } catch (e) { b = null; }
    if (b && b.action === "site.frequentation") return frequentation(b); if (b && /^boutique\.reductions\./.test(b.action)) return reductions(b);
    if (b && /^site\.page\./.test(b.action)) return site(b); if (b && b.action === "seo.google") return google(b); if (b && b.action === "seo.bing") return bing();
    const r = await suivant(url, init); if (!b || b.action !== "config.get" || vide) return r;
    const j = await r.json(); if (!(j.data || []).some((x) => x.cle === "admin.communication")) j.data = (j.data || []).concat([{ cle: "admin.communication", valeur: { liste: PUBS, clubs: Q.get("clubs") === "non" ? [] : window.__banc.clubs || [] } }]); return ok(j);
  };
})();
