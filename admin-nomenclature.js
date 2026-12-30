/* admin-nomenclature.js — b304 : REF CLIPS › Nomenclature. Clément ajoute, renomme, déplace ou retire un code ; les logiciels installés (2.5 et plus)
   prennent la liste tout seuls, sans nouvelle version. Rangement : réglage « pub.refclips_codes » (vide = la liste livrée avec le logiciel). */
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  "use strict";
  const { $, esc } = A, CLE = "pub.refclips_codes", { THEMES, defaut, refus } = window.RT_CLIPS, copie = (x) => JSON.parse(JSON.stringify(x));
  /** Compare la liste enregistrée et la liste à l'écran. L = { thème: [{ l, c, avant }] }, avant = code d'origine de la ligne. */
  function preparer(avant, L) {
    const categories = Object.fromEntries(THEMES.map(([k]) => [k, L[k].map((x) => [x.l.trim(), x.c.trim()])])), actifs = new Set(Object.values(categories).flat().map((t) => t[1].toLowerCase())), lignes = Object.values(L).flat();
    const vieux = THEMES.flatMap(([k]) => avant.categories[k].map((t) => [t[0], t[1], k])), quitte = vieux.filter((t) => !actifs.has(t[1].toLowerCase())), suite = (c) => { const x = lignes.find((y) => y.avant === c); return x ? x.c.trim() : null; };
    const retires = quitte.map((t) => [...t, suite(t[1])]).concat(avant.retires.filter((t) => !actifs.has(t[1].toLowerCase())).map((t) => { const existe = Object.values(categories).flat().some((x) => x[1] === t[3]); return [t[0], t[1], t[2], existe ? t[3] : t[3] ? suite(t[3]) : null]; }));
    const bilan = { ajoutes: lignes.filter((x) => !x.avant).map((x) => x.c.trim()), changes: lignes.filter((x) => x.avant && x.avant !== x.c.trim()).map((x) => x.avant + " devient " + x.c.trim()), renommes: lignes.filter((x) => { const v = x.avant && vieux.find((t) => t[1] === x.avant); return v && v[0] !== x.l.trim(); }).map((x) => x.c.trim()), retires: quitte.filter((t) => !suite(t[1])).map((t) => t[1]) };
    return { valeur: { categories, retires }, bilan };
  }
  A.nomenclature = { preparer };
  let L = null, avant = null, perso = false;
  const enLignes = (n) => Object.fromEntries(THEMES.map(([k]) => [k, n.categories[k].map(([l, c]) => ({ l, c, avant: c }))]));
  const modifiee = () => { const { valeur } = preparer(avant, L); return JSON.stringify(valeur.categories) !== JSON.stringify(avant.categories); };
  function dessiner() {
    const el = $("sec-rcnomen"), n = Object.values(L).flat().length;
    el.innerHTML = A.encadre("info", n + " codes proposés dans REF CLIPS" + (perso ? ", liste modifiée par toi." : ", la liste officielle."), "Enregistre : les logiciels installés la prennent à leur prochaine ouverture, sans rien retélécharger (version 2.5 et plus). Un code retiré reste lisible dans les matchs déjà analysés.") +
      '<div class="toolbar"><button type="button" class="btn pri" id="nmOk" disabled>Enregistrer</button><button type="button" class="btn" id="nmNon" disabled>Annuler mes changements</button><span class="sp"></span>' + (perso ? '<button type="button" class="btn sm" id="nmOff">Revenir à la liste officielle</button>' : "") + '</div><p class="mut" id="nmMsg" role="status"></p>' +
      '<div class="nm-g">' + THEMES.map(([k, nom]) => '<div class="card nm-c"><h3>' + esc(nom) + ' <span class="mut tiny">' + L[k].length + '</span></h3><div class="nm-l nm-t"><span>Nom</span><span>Code</span></div>' +
        L[k].map((x, i) => '<div class="nm-l" data-k="' + k + '" data-i="' + i + '"><input data-ch="l" maxlength="80" value="' + esc(x.l) + '" aria-label="Nom du code ' + esc(x.c) + '"><input data-ch="c" maxlength="24" value="' + esc(x.c) + '" aria-label="Code de ' + esc(x.l) + '"><button type="button" class="btn sm" data-haut aria-label="Monter ' + esc(x.l) + '" title="Monter"' + (i ? "" : " disabled") + '>↑</button><button type="button" class="btn sm" data-ote aria-label="Retirer ' + esc(x.l) + '" title="Retirer">✕</button></div>').join("") +
        '<button type="button" class="btn sm" data-plus="' + k + '">+ Ajouter un code</button></div>').join("") + "</div>";
    el.querySelectorAll("[data-ch]").forEach((z) => (z.oninput = () => { const d = z.closest(".nm-l").dataset; L[d.k][d.i][z.dataset.ch] = z.value; etat(); }));
    el.querySelectorAll("[data-haut]").forEach((b) => (b.onclick = () => { const d = b.closest(".nm-l").dataset, i = +d.i, T = L[d.k]; [T[i - 1], T[i]] = [T[i], T[i - 1]]; dessiner(); }));
    el.querySelectorAll("[data-ote]").forEach((b) => (b.onclick = () => { const d = b.closest(".nm-l").dataset; L[d.k].splice(+d.i, 1); dessiner(); }));
    el.querySelectorAll("[data-plus]").forEach((b) => (b.onclick = () => { const k = b.dataset.plus; L[k].push({ l: "", c: k[0] + "-" }); dessiner(); const z = el.querySelectorAll('[data-k="' + k + '"] [data-ch="l"]'); z[z.length - 1].focus(); }));
    $("nmNon").onclick = () => { L = enLignes(avant); dessiner(); }; $("nmOk").onclick = () => enregistrer().catch(A.erreur);
    if ($("nmOff")) $("nmOff").onclick = async () => { if (await A.confirmer("Liste officielle", "Remettre la liste livrée avec REF CLIPS ? Tes ajouts ne seront plus proposés.", "Remettre")) await poser({}).catch(A.erreur); };
    etat();
  }
  function etat() { const m = modifiee(), r = m ? refus(preparer(avant, L).valeur) : null; $("nmOk").disabled = !m || !!r; $("nmNon").disabled = !m; $("nmMsg").textContent = r || ""; $("nmMsg").className = r ? "err" : "mut"; }
  async function poser(valeur) {
    try { await A.admin("config.set", { cle: CLE, valeur }); } catch (e) { if (/Clé de configuration inconnue/.test(e.message)) throw new Error("Pas enregistré : le serveur ne connaît pas encore ce réglage."); throw e; }
    A.cache.config = null; L = null; A.toast("Enregistré : pris par les logiciels à leur prochaine ouverture", "ok"); await A.rendus.rcnomen(true);
  }
  async function enregistrer() {
    const { valeur, bilan } = preparer(avant, L), pire = refus(valeur); if (pire) return A.toast(pire, "err");
    const dire = [["Ajoutés", bilan.ajoutes], ["Codes changés", bilan.changes], ["Renommés", bilan.renommes], ["Retirés", bilan.retires]].filter((x) => x[1].length).map(([t, l]) => "<li><b>" + t + "</b> : " + l.map(esc).join(", ") + "</li>").join("");
    if (await A.confirmer("Nouvelle nomenclature", (dire ? "<ul>" + dire + "</ul>" : "Seul l'ordre change.") + "Elle sera proposée à tous les utilisateurs de REF CLIPS.", "Enregistrer")) await poser(valeur);
  }
  A.rendus.rcnomen = async function (force) {
    if (L && !force) return dessiner(); if (L && avant && modifiee()) return dessiner();   // jamais d'actualisation qui efface une saisie
    const c = !force && A.cache.config ? A.cache.config : (A.cache.config = await A.admin("config.get")), v = ((c.data || []).find((r) => r.cle === CLE) || {}).valeur;
    perso = !!(v && v.categories) && !refus(v); avant = perso ? copie(v) : defaut(); L = enLignes(avant); if (A.courant() === "rcnomen") dessiner();
  };
});
