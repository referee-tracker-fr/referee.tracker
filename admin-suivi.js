/* Arbitres à relancer (b213) : qui décroche, pourquoi, et un message prêt. Délais et textes : Paramètres › Arbitres à relancer.
   Rien ne part tout seul. « Déjà relancé » est gardé sur cet appareil ; la note ajoutée à la fiche, elle, est sur le serveur. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, confirmer, regle } = A, CLE = "rt_admin_relances", J = 864e5;
  const lireR = () => { try { return JSON.parse(localStorage.getItem(CLE) || "{}") || {}; } catch (e) { return {}; } };
  const noter = (id) => { try { const o = lireR(); o[id] = Date.now(); localStorage.setItem(CLE, JSON.stringify(o)); } catch (e) { /* stockage refusé : il reste dans la liste */ } };
  const jours = (d, t) => (d ? Math.floor((t - new Date(d).getTime()) / J) : null);
  // Les raisons, de la plus bloquante à la moins grave ; un arbitre n'apparaît qu'une fois, avec la première.
  function raison(a, R, t) {
    const p = a.profil || {}; if (a.banni || p.statut === "suspendu" || a.admin) return null;
    const vu = [(a.usage || {}).derniere_activite, a.derniere_connexion].filter(Boolean).sort().pop(), inscrit = jours(a.cree, t), abs = jours(vu, t), conv = jours(a.dernier_match, t);
    if (!vu) return R.jamais_venu && ["actif", "moteur_pret"].includes(p.statut) && inscrit >= 3 ? { k: "jamais", t: "n'a jamais ouvert l'app", d: "compte créé il y a " + inscrit + " j", n: inscrit, c: "red" } : null;
    if (p.statut !== "actif") return null;
    if (abs >= R.sans_connexion_j) return { k: "absent", t: "ne vient plus", d: "dernière visite il y a " + abs + " j", n: abs, c: "orange" };
    const att = conv == null ? inscrit : conv; return att >= R.sans_convoc_j ? { k: "convoc", t: conv == null ? "n'a jamais reçu de convocation" : "ne reçoit plus de convocation", d: conv == null ? "inscrit il y a " + inscrit + " j" : "dernière il y a " + conv + " j", n: att, c: "gold" } : null;
  }
  function liste(arbitres, quand) {
    const t = quand || Date.now(), R = regle("admin.suivi"), m = new Date(t).getMonth(), V = lireR(); if (R.ete && m >= 5 && m <= 7) return { pause: true, L: [], vus: [] };
    const T = (arbitres || []).map((a) => ({ a, r: raison(a, R, t) })).filter((x) => x.r), repos = (x) => V[x.a.id] && t - V[x.a.id] < R.repos_j * J;
    const ordre = { jamais: 0, absent: 1, convoc: 2 }; T.sort((x, y) => ordre[x.r.k] - ordre[y.r.k] || y.r.n - x.r.n);
    return { pause: false, L: T.filter((x) => !repos(x)), vus: T.filter(repos) };
  }
  A.suivi = { liste };
  const charger = async (force) => { if (force || !A.cache.arbitres) A.cache.arbitres = (await A.admin("arbitres.liste")).data || []; return A.cache.arbitres; };
  const message = (x) => String(regle("admin.suivi")["msg_" + x.r.k] || "").replace(/\{prenom\}/g, (x.a.profil || {}).prenom || "");
  A.rendus.suivi = async function (force) {
    const el = $("sec-suivi"); if (force || !A.cache.arbitres) { if (!el.innerHTML) el.innerHTML = '<p class="mut">Chargement…</p>'; await charger(force); } if (A.courant() !== "suivi") return;
    const { pause, L, vus } = liste(A.cache.arbitres); A.compter("suivi", L.length);
    el.innerHTML = '<div class="tiles"><div class="tile ' + (L.length ? "orange" : "green") + '"><b>' + L.length + '</b><span>À relancer</span><small>jamais venus, inactifs, sans convocation</small></div><div class="tile"><b>' + vus.length + '</b><span>Déjà relancés</span><small>reviennent après ' + regle("admin.suivi").repos_j + ' jours</small></div><div class="tile"><b>' + (A.cache.arbitres || []).length + '</b><span>Comptes suivis</span></div></div>' +
      '<div class="toolbar"><span class="mut tiny">' + (pause ? "Pause d'été : personne n'est signalé en juin, juillet et août." : L.length ? L.length + " arbitre(s) à relancer. Relis le message avant de l'envoyer." : "Personne à relancer.") + '</span><span class="sp"></span><a class="btn sm" href="#config/admin.suivi">Changer les délais et les textes</a></div>' +
      (L.length ? "" : '<div class="card"><p class="ok-l">✓ ' + (pause ? "Rien à faire avant la rentrée." : "Tous les arbitres actifs viennent et reçoivent leurs convocations.") + "</p></div>") +
      '<div class="su">' + L.map((x, i) => { const p = x.a.profil || {}, w = A.waNum(p.telephone); return '<article class="card" data-i="' + i + '"><div class="card-head"><h3><button type="button" class="af-lien" data-f>' + esc(A.nomDe(p, x.a.email)) + "</button></h3>" + badge(x.r.t, x.r.c) + '</div><p class="mut tiny">' + esc(x.r.d) + (p.niveau ? " · " + esc(p.niveau) : "") + '</p><textarea rows="4" maxlength="600" aria-label="Message">' + esc(message(x)) + '</textarea><div class="row">' +
        (w ? '<a class="btn sm wa-btn" data-w target="_blank" rel="noopener" href="https://wa.me/' + w + '">WhatsApp</a>' : "") + '<button class="btn sm pri" data-m>Envoyer par e-mail…</button><button class="btn sm" data-ia>✦ Adapter</button><button class="btn sm" data-v>C\'est fait</button></div></article>'; }).join("") + "</div>" +
      (vus.length ? '<p class="mut tiny">Déjà relancés (ils reviennent après ' + regle("admin.suivi").repos_j + " jours si rien ne change) : " + esc(vus.map((x) => A.nomDe(x.a.profil, x.a.email)).join(", ")) + "</p>" : "");
    el.querySelectorAll("[data-i]").forEach((z) => { const x = L[Number(z.dataset.i)], txt = z.querySelector("textarea"), q = (s) => z.querySelector(s), a = x.a;
      const fini = async (par) => { noter(a.id); await A.admin("note.ajouter", { user_id: a.id, categorie: "suivi", texte: "Relancé (" + par + ") : " + x.r.t + ", " + x.r.d + "." }).catch(() => {}); A.rendus.suivi(false).catch(A.erreur); };
      q("[data-f]").onclick = () => A.ouvrirFiche(a.id);
      q("[data-v]").onclick = () => fini("à la main");
      if (q("[data-w]")) q("[data-w]").onclick = (e) => { e.currentTarget.href = "https://wa.me/" + A.waNum(a.profil.telephone) + "?text=" + encodeURIComponent(txt.value.trim()); toast("WhatsApp s'ouvre. Clique sur « C'est fait » une fois le message envoyé.", ""); };
      q("[data-ia]").onclick = async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = "L'IA écrit…"; try { txt.value = await A.ia.rediger("Réécris ce message pour relancer un arbitre : chaleureux, 2 ou 3 phrases, sans reproche, sans signature. Garde le prénom s'il y est.", "Situation : " + x.r.t + ", " + x.r.d + "\nMessage de départ : " + txt.value); } catch (y) { toast("IA indisponible : " + y.message, "err"); } b.disabled = false; b.textContent = "✦ Adapter"; };
      q("[data-m]").onclick = async (e) => { const b = e.currentTarget, texte = txt.value.trim().replace(/^(salut|bonjour)\s+[^,\n]{1,30},\s*/i, ""); if (!texte) return toast("Le message est vide", "err"); b.disabled = true;
        try { if (await confirmer("Envoyer la relance", "Envoyer cet e-mail à <strong>" + esc(A.nomDe(a.profil, a.email)) + "</strong> ?<br><br>Bonjour " + esc((a.profil || {}).prenom || "") + ",<br>" + esc(texte), "Envoyer")) { await A.admin("message.envoyer", { cible: a.id, sujet: "On prend de tes nouvelles", texte, canal: "mail", type: "service" }); toast("Relance envoyée ✓", "ok"); A.cache.journal = null; return fini("e-mail"); } } catch (y) { toast(y.message, "err"); } b.disabled = false; };
    });
  };
  A.aFaire.ajouter({ id: "suivi", nom: "Arbitres à relancer", lire: async (force) => { const { L } = liste(await charger(force)); A.compter("suivi", L.length); const n = L.length;
    return n ? [{ cle: L.map((x) => x.a.id + x.r.k).join(), s: 3, t: n + (n > 1 ? " arbitres à relancer" : " arbitre à relancer"), d: L.slice(0, 3).map((x) => A.nomDe(x.a.profil, x.a.email) + " " + x.r.t).join(" · "), l: "#suivi" }] : []; } });
  // Tickets qui attendent depuis trop longtemps, et coût de l'IA (mêmes chiffres que Services & coûts).
  A.aFaire.ajouter({ id: "tickets_vieux", nom: "Tickets", lire: async (force) => { if (force || !A.cache.tickets) A.cache.tickets = (await A.admin("tickets.liste")).data || []; const h = regle("admin.suivi").ticket_h, L = A.cache.tickets.filter((t) => t.statut !== "Fermé" && !t.reponse && Date.now() - new Date(t.created_at) > h * 36e5);
    return L.length ? [{ cle: L.map((t) => t.id).join(), s: 2, t: L.length + (L.length > 1 ? " tickets attendent" : " ticket attend") + " une réponse depuis plus de " + h + " h", d: "l'IA peut préparer la réponse", l: "#tickets" }] : []; } });
});
