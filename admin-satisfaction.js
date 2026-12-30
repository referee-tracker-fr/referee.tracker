/* admin-satisfaction.js — Referee Tracker > Satisfaction (30/12/2026) : la note donnée une fois par trimestre dans l'app. Reçoit les outils de l'admin (OUTILS, admin.js).
   Lecture seule, sans nom. Sous 5 réponses, aucune moyenne n'est affichée : elle ne dirait rien. */
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  "use strict";
  const { $, esc, badge, VZ } = A, MIN = 5, pl = (n, un, des) => VZ.n(n) + " " + (n > 1 ? des || un + "s" : un), nomT = (t) => ({ 1: "1er", 2: "2e", 3: "3e", 4: "4e" })[t.slice(-1)] + " trimestre " + t.slice(0, 4), n10 = (x) => String(x).replace(".", ",") + " sur 10";
  /** Le trimestre en cours, celui d'avant, et ce qu'on a le droit d'en dire. trimestres : réponse de satisfaction.lire ; auj : AAAA-MM-JJ. */
  function bilan(trimestres, auj) {
    const t = auj.slice(0, 4) + "-T" + Math.ceil(Number(auj.slice(5, 7)) / 3), T = trimestres || [], c = T.find((x) => x.t === t) || { t, n: 0, moyenne: null, notes: Array(11).fill(0) }, surs = T.filter((x) => x.n >= MIN), sur = c.n >= MIN, avant = surs.filter((x) => x.t < t).pop() || null;
    return { c, sur, moyenne: sur ? c.moyenne : null, avant, ecart: sur && avant ? Math.round((c.moyenne - avant.moyenne) * 10) / 10 : null, surs, total: T.reduce((s, x) => s + x.n, 0) };
  }
  A.satisfaction = { bilan };

  A.rendus.satisfaction = async function (force) {
    const el = $("sec-satisfaction"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const D = await A.admin("satisfaction.lire").catch((e) => { if (/Action inconnue/.test(e.message)) return { installe: false }; throw e; }); if (A.courant() !== "satisfaction") return;
    const pose = D.installe === true, B = bilan(D.trimestres, A.jourIso()), vide = (x) => (pose ? x : A.mesure(null)), K = D.commentaires || [];
    el.innerHTML = (!pose ? A.encadre("info", "La question n'est pas encore posée dans l'app", "Elle est prête. Il reste à publier la phrase de la page de confidentialité, puis à l'installer sur le serveur.")
        : B.sur ? A.encadre("ok", n10(B.moyenne) + " ce trimestre", B.ecart == null ? "Premier trimestre avec assez de réponses." : (B.ecart === 0 ? "Comme" : (B.ecart > 0 ? "+" : "−") + String(Math.abs(B.ecart)).replace(".", ",") + " point face") + " au " + nomT(B.avant.t) + ".") : A.encadre("info", "Trop peu de réponses pour conclure", pl(B.c.n, "réponse") + " ce trimestre, il en faut " + MIN + ".")) +
      '<div class="tiles"><div class="tile navy"><b>' + (B.moyenne == null ? A.mesure(null) : n10(B.moyenne)) + "</b><span>Note moyenne</span><small>" + esc(nomT(B.c.t)) + '</small></div><div class="tile green"><b>' + vide(VZ.n(B.c.n)) + '</b><span>Réponses</span><small>ce trimestre</small></div><div class="tile"><b>' + vide(VZ.n(B.total)) + '</b><span>Réponses en tout</span><small>gardées 2 ans</small></div><div class="tile"><b>' + vide(VZ.n(K.length)) + "</b><span>Commentaires</span><small>les 100 derniers au plus</small></div></div>" +
      (pose ? '<div class="vz-g2">' + VZ.carte("Trimestre après trimestre", "note moyenne sur 10", B.surs.length > 1 ? VZ.aire([{ nom: "Note moyenne", v: B.surs.map((x) => x.moyenne) }], B.surs.map((x) => x.t.slice(5) + " " + x.t.slice(0, 4)), { type: "lignes", u: " sur 10" }) : '<p class="vide">Il faut deux trimestres avec au moins ' + MIN + " réponses.</p>") +
        VZ.carte("Les notes données", nomT(B.c.t), B.c.n ? VZ.aire([{ nom: "Réponses", v: B.c.notes }], B.c.notes.map((_, i) => String(i)), { type: "barres" }) : '<p class="vide">Aucune réponse ce trimestre.</p>') + '</div><div id="saC"></div>' : "") +
      A.dit("Une carte en bas de l'Accueil, une fois par trimestre : une note de 0 à 10 et un commentaire facultatif. Jamais avant 14 jours, ni dans la semaine du questionnaire bêta. Les noms ne sont pas montrés ici.");
    if (pose) A.tableau($("saC"), [{ t: "Note", k: "note", cl: "num", r: (x) => badge(x.note + " sur 10", x.note >= 9 ? "green" : x.note >= 7 ? "gold" : "red") }, { t: "Commentaire", r: (x) => esc(x.texte) }, { t: "Reçu", k: "le", r: (x) => esc(A.fmtD(x.le)) }], K, { titre: "Commentaires", ouvert: true, resume: pl(K.length, "commentaire"), chercher: K.length > 8 ? "Chercher dans les commentaires" : "", tri: "Reçu", sens: -1, texte: (x) => x.texte, vide: "Aucun commentaire pour l'instant." });
  };
});
