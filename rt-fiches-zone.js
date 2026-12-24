/* Fiches par zone — contacts et procédures communs, choisis par la base selon le comité, la ligue et le secteur de l'arbitre
   (rt_mes_fiches). Tenus dans l'admin ; l'arbitre signale une erreur ou propose une fiche, rien n'est publié sans l'équipe.
   Table pas encore créée ou réseau coupé : dernière copie lue sur l'appareil, sinon la partie « Ta zone » ne s'affiche pas. */
(function () {
  "use strict";
  const LS = "rt-fiches-zone";
  const FONCTIONS = { repartition: "Répartition", urgence: "Urgence", discipline: "Discipline", medical: "Médical", formation: "Formation", administratif: "Administratif", reglement: "Règlement", autre: "Autre" };
  const NIVEAUX = { comite: "Mon comité", ligue: "Ma ligue", france: "Championnat de France" };
  const DE_MATCH = { departement: "comite", region: "ligue", france: "france" };
  let D = null, demande = null;

  const cle = (o, v) => Object.keys(o).find(k => o[k] === v) || "";
  const dateFr = s => String(s || "").slice(0, 10).split("-").reverse().join("/");

  /* À qui écrire pour CE match : la fiche de répartition du bon niveau, complétée par la fiche « urgence » du même niveau. */
  function choisir(fiches, niveauMatch, otm) {
    const role = otm ? "otm" : "arbitre", niv = DE_MATCH[niveauMatch];
    const l = (fiches || []).filter(f => f.genre === "contact" && f.niveau === niv && (f.pour === "tous" || f.pour === role) && (f.telephone || f.email))
      .sort((a, b) => (b.pour === role) - (a.pour === role));
    const rep = l.find(f => f.fonction === "repartition"), urg = l.find(f => f.fonction === "urgence"), f = rep || urg;
    return f ? { titre: f.titre, tel: f.telephone || (urg && urg.telephone) || "", mail: f.email || (urg && urg.email) || "", a_verifier: !!f.a_verifier } : null;
  }

  const moi = () => SB.emailDuJeton();
  function charger(force) {
    if (demande && !force) return demande;
    if (typeof SB === "undefined" || !SB.actif) return Promise.resolve(null);
    let cd = ""; try { cd = (Profil.config.profil.zones || {}).cd || ""; } catch (e) {}
    demande = SB.write("POST", "rpc/rt_mes_fiches", { p_ligue: rtLigueDuCd_(cd) || null }).then(r => {
      if (!r || !Array.isArray(r.fiches)) return;
      D = r; try { localStorage.setItem(LS, JSON.stringify({ u: moi(), r })); } catch (e) {}
    }).catch(() => {
      demande = null;   // on réessaiera à la prochaine ouverture
      if (!D) try { const c = JSON.parse(localStorage.getItem(LS) || "null"); if (c && c.u && c.u === moi()) D = c.r; } catch (e) {}
    });
    return demande;
  }

  const nomNiveau = n => {
    if (n === "france") return "Championnat de France";
    const t = n === "ligue" ? [D.ligue] : RT_TERRITOIRES_.flatMap(x => x[2]).find(c => "cd" + c[0].toLowerCase() === D.cd);
    return n === "ligue" ? "Ligue " + (rtNomLigue_(String(t[0]).toUpperCase()) || "") : "Comité" + (t ? " " + t[1] + " (" + t[0] + ")" : "");
  };
  function carte(f) {
    const e = escapeHtml, proc = f.genre === "procedure";
    return `<article class="cc-card${proc ? " pr-card " + procCls_(f.importance) : ""}">
      <div class="cc-main">
        <div class="cc-titre"><strong>${e(f.titre)}</strong><span class="badge">${e(FONCTIONS[f.fonction] || "Autre")}</span></div>
        ${f.contenu ? (proc ? `<details class="pr-det"><summary>Voir la procédure</summary><div class="pr-corps">${e(f.contenu)}</div></details>` : `<div class="cc-note fz-txt">${e(f.contenu)}</div>`) : ""}
        <div class="cc-note fz-etat">${f.a_verifier ? `<span class="fz-vieux">Pas encore vérifié cette saison</span>` : `<span>Vérifié le ${dateFr(f.verifie_le)}</span>`} ${f.signalee ? "<span>Erreur signalée, merci</span>" : `<button type="button" class="fz-lien" data-fz-signaler="${f.id}">Signaler une erreur</button>`}</div>
      </div>
      <div class="cc-side">${boutonsContact_(f.email, f.telephone, "", f.lien)}</div>
    </article>`;
  }
  /* genre : « contact » ou « procedure » ; q : recherche déjà normalisée. */
  function html(genre, q) {
    if (!D) return "";
    const tout = D.fiches.filter(f => f.genre === genre);
    const l = q ? tout.filter(f => normaliserRecherche([f.titre, f.contenu, f.telephone, f.email, FONCTIONS[f.fonction]].join(" ")).indexOf(q) >= 0) : tout;
    const niveaux = [D.cd && "comite", D.ligue && "ligue", (D.cf || tout.some(f => f.niveau === "france")) && "france"].filter(Boolean);
    const vides = niveaux.filter(n => !tout.some(f => f.niveau === n));
    const mot = genre === "contact" ? "contact" : "procédure";
    return `<section class="fz" aria-label="Ta zone"><h3 class="fz-t">Ta zone</h3>
      ${D.cd ? "" : `<p class="card-sub">Choisis ton comité dans Mon profil pour voir les contacts et procédures de ta zone.</p>`}
      ${niveaux.map(n => { const x = l.filter(f => f.niveau === n); return x.length ? `<h4 class="ct-group">${escapeHtml(nomNiveau(n))}</h4><div class="cc-grid">${x.map(carte).join("")}</div>` : ""; }).join("")}
      ${q && !l.length ? `<p class="card-sub">Rien dans ta zone pour cette recherche.</p>` : ""}
      ${!q && vides.length ? `<p class="card-sub">${genre === "contact" ? "Pas encore de contact" : "Pas encore de procédure"} pour : ${escapeHtml(vides.map(nomNiveau).join(", "))}. Si tu connais les bonnes informations, propose-les.</p>` : ""}
      <button type="button" class="small-btn secondary" data-fz-proposer="${genre}">Proposer ${genre === "contact" ? "un " : "une "}${mot}</button>
    </section><h3 class="fz-t">${genre === "contact" ? "Mes contacts" : "Mes procédures"}</h3>`;
  }

  async function envoyer(fiche, message, propose) {
    try { await SB.write("POST", "rpc/rt_fiche_signaler", { p_fiche: fiche, p_message: message, p_propose: propose }); }
    catch (e) { throw new Error(String(e.message || "").replace(/^Supabase HTTP \d+ : /, "")); }
    setStatus("Merci, c'est envoyé. L'équipe vérifie avant de publier.", "ok");
  }
  function signaler(id) {
    const f = D && D.fiches.find(x => String(x.id) === String(id)); if (!f) return;
    ouvrirModaleEdition_({ titre: "Signaler une erreur", libOk: "Envoyer", champs: [
      { id: "message", label: "Ce qui est faux dans « " + f.titre + " »", type: "textarea", rows: 3, large: true, required: true },
      { id: "telephone", label: "Bon téléphone (si tu l'as)", type: "tel" }, { id: "email", label: "Bon e-mail (si tu l'as)", type: "email" }],
      onSave: async v => { await envoyer(f.id, v.message, { telephone: v.telephone, email: v.email }); f.signalee = true; rerenderPerso_(); } });
  }
  function proposer(genre) {
    const proc = genre === "procedure";
    ouvrirModaleEdition_({ titre: proc ? "Proposer une procédure" : "Proposer un contact", libOk: "Envoyer",
      note: "Relu par l'équipe, puis visible par les arbitres de la zone. N'envoie pas le numéro personnel de quelqu'un sans son accord.",
      champs: [{ id: "titre", label: "Titre", required: true, large: true }, { id: "niveau", label: "Pour quel niveau", type: "select", options: Object.values(NIVEAUX), value: NIVEAUX.comite },
        { id: "fonction", label: "Sujet", type: "select", options: Object.values(FONCTIONS), value: proc ? FONCTIONS.autre : FONCTIONS.repartition },
        { id: "telephone", label: "Téléphone", type: "tel" }, { id: "email", label: "E-mail", type: "email" }, { id: "contenu", label: proc ? "La procédure" : "Quand le contacter", type: "textarea", rows: proc ? 6 : 3, large: true }],
      onSave: v => { const niveau = cle(NIVEAUX, v.niveau); return envoyer(null, "", Object.assign({}, v, { genre, niveau, zone: niveau === "comite" ? D.cd : D.ligue, fonction: cle(FONCTIONS, v.fonction) })); } });
  }

  if (typeof document !== "undefined") document.addEventListener("click", e => {
    const s = e.target.closest && e.target.closest("[data-fz-signaler]"); if (s) return signaler(s.dataset.fzSignaler);
    const p = e.target.closest && e.target.closest("[data-fz-proposer]"); if (p) proposer(p.dataset.fzProposer);
  });
  window.rtFichesZone = { charger, html, choisir, pour: (niveauMatch, otm) => choisir(D && D.fiches, niveauMatch, otm) };
})();
