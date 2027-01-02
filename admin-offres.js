/* admin-offres.js — b304 : Offres et réductions sur les abonnements, et préparation de la bascule des testeurs. Reçoit les outils de l'admin (OUTILS, admin.js).
   Une réduction (%, montant, mois offerts) est un code utilisé au paiement : Stripe la calcule. Une formule offerte s'applique tout de suite, sans paiement (rt_admin_offrir).
   Le serveur (retours/serveur/arbitres.ts) peut ne pas être encore installé : la page le dit et n'invente aucun chiffre. */
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  "use strict";
  const { $, esc, badge, toast, dialogue, fermerDlg, confirmer, VZ, cache } = A, J = 864e5;
  const eur = (c) => (c / 100).toFixed(2).replace(".", ",") + " €", pl = (n, un, des) => VZ.n(n) + " " + (n > 1 ? des || un + "s" : un), jour = (d) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
  const relancer = (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; }, plusTard = (e) => /inconnue|en cours de mise|404/i.test(e.message);
  const NOMF = { essentiel: "Essentiel", pro: "Pro", elite: "Élite", clips: "REF CLIPS seul" }, PRIX = { essentiel: { mois: 249, saison: 1999 }, pro: { mois: 499, saison: 3999 }, elite: { mois: 699, saison: 5599 }, clips: { mois: 399, saison: 3199 }, otm_table: { mois: 199, saison: 1599 }, otm_table_pro: { mois: 349, saison: 2799 } };   // 02/01/2027 : + OTM Tracker (une offre sans formule vaut aussi pour elles)
  const reglage = async (cle) => { const c = cache.config || (cache.config = await A.admin("config.get")); return ((c.data || []).find((r) => r.cle === cle) || {}).valeur || null; };
  const grille = async () => { const t = await reglage("pub.tarifs").catch(relancer); return Object.fromEntries(Object.keys(PRIX).map((k) => [k, Object.assign({}, PRIX[k], (t || {})[k] || {})])); };
  const gens = async () => cache.arbitres || (cache.arbitres = (await A.admin("arbitres.liste")).data || []);
  const nom = (a) => A.nomDe(a.profil, a.email), finSaison = () => window.RT_COMMUNS.finSaison();

  /** Ce que coûte une offre pour UNE personne, en centimes, au plus cher (formule la plus chère si l'offre ne la fixe pas). */
  function cout(o, G) {
    const L = (o.formule ? [o.formule] : Object.keys(G)).map((f) => G[f]), saison = o.periode === "saison", mois = o.periode === "mois" || o.type === "mois";
    const un = (p) => { const m = p.mois, s = p.saison, k = o.duree_mois || 1; if (o.type === "mois") return o.valeur * m;
      if (o.type === "formule") return Math.round(Math.max(0, (Date.parse(o.fin + "T12:00:00Z") - Date.now()) / J / 30.4375) * m);
      const r = (prix) => (o.type === "pourcent" ? Math.floor(prix * o.valeur / 100) : Math.min(o.valeur, prix)); return Math.max(saison ? 0 : k * r(m), mois ? 0 : r(s)); };
    return Math.max(...L.map(un));
  }
  const remise = (o) => (o.type === "mois" ? pl(o.valeur, "mois offert", "mois offerts") : o.type === "formule" ? NOMF[o.formule] + " offert" : (o.type === "pourcent" ? "−" + o.valeur + " %" : "−" + eur(o.valeur)) + (o.periode !== "saison" && o.duree_mois > 1 ? " pendant " + o.duree_mois + " mois" : ""));
  const surQuoi = (o) => (o.formule ? NOMF[o.formule] : "Toutes les formules") + (o.type === "mois" || o.periode === "mois" ? ", au mois" : o.periode === "saison" ? ", à la saison" : "");
  const etat = (o, auj) => (!o.actif ? ["Arrêtée", "gray"] : o.debut && o.debut > auj ? ["À venir", "blue"] : o.fin && o.fin < auj ? ["Terminée", "gray"] : o.max_usages && (o.utilises || []).length >= o.max_usages ? ["Plafond atteint", "gray"] : ["En cours", "green"]);
  /** Le message à envoyer : ce qu'on offre, comment en profiter, jusqu'à quand. */
  function message(o, prenom) {
    const salut = "Salut" + (prenom ? " " + prenom : "") + ", ", fin = o.fin ? " C'est valable jusqu'au " + jour(o.fin + "T12:00:00Z") + "." : "";
    if (o.type === "formule") return salut + "je t'offre la formule " + NOMF[o.formule] + " de Referee Tracker jusqu'au " + jour(o.fin + "T12:00:00Z") + ". Tu n'as rien à payer ni à faire : c'est déjà sur ton compte.";
    const quoi = o.type === "mois" ? pl(o.valeur, "mois gratuit", "mois gratuits") + " si tu prends un abonnement au mois" : (o.type === "pourcent" ? o.valeur + " % de réduction" : eur(o.valeur) + " de réduction") + (o.periode !== "saison" && o.duree_mois > 1 ? " pendant " + o.duree_mois + " mois" : "") + (o.formule ? " sur la formule " + NOMF[o.formule] : " sur ton abonnement") + (o.periode === "saison" ? " à la saison" : "");
    return salut + "je t'offre " + quoi + " à Referee Tracker." + ((o.pour || []).length ? " La réduction se met toute seule au moment de payer." : " Ton code : " + o.code + ", à taper au moment de payer.") + fin;
  }
  const codeAuto = () => "MERCI-" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[x % 31]).join("");
  /** « Afficher sur le site » : seulement pour une offre ouverte à tous avec un code. undefined = champ pas envoyé (offre d'avant, serveur pas encore mis à jour). */
  const surSite = (type, nbPour, coche, avant) => { const v = type !== "formule" && !nbPour && coche; return v || avant != null ? v : undefined; };
  A.offres = { cout, message, remise, etat, proposer, envoyer, surSite };

  // ---------- Choisir des arbitres (nouvelle offre, envoi d'un code) ----------
  const groupesDe = (P, abos) => [["", "Personne"], ["tous", "Tout le monde"]].concat(abos.size ? [["testeurs", "Les testeurs (formule à décider)"], ["essai", "Ceux en essai"]] : []).concat([...new Set(P.map((a) => ((a.profil || {}).zones || {}).cd).filter(Boolean))].sort().map((c) => ["cd:" + c, "Comité " + c]));
  const dansGroupe = (g, a, abos) => g === "tous" || (g.startsWith("cd:") ? (((a.profil || {}).zones || {}).cd === g.slice(3)) : (abos.get(a.id) || {}).etat === (g === "testeurs" ? "a_decider" : g === "essai" ? "essai" : "-"));
  const choixGens = (P, coche, groupes, cache) => '<fieldset class="of-l of-qui" id="ofG"' + (cache ? " hidden" : "") + '><legend class="sr-only">Arbitres choisis</legend><label class="f">Cocher un groupe<select id="ofGr">' + groupes.map(([k, l]) => '<option value="' + esc(k) + '">' + esc(l) + '</option>').join("") + '</select></label><div class="case-l">' + P.map((a) => '<label><input type="checkbox" value="' + esc(a.id) + '"' + (coche.has(a.id) ? " checked" : "") + "><span>" + esc(nom(a)) + (a.email && a.email !== nom(a) ? ' <small class="mut">' + esc(a.email) + "</small>" : "") + "</span></label>").join("") + "</div></fieldset>";

  // ---------- Le formulaire (page Offres et fiche d'un arbitre) ----------
  const TYPES = { pourcent: ["Un pourcentage", "La réduction se fait au paiement, sur la page Stripe."], montant: ["Un montant en euros", "La réduction se fait au paiement, sur la page Stripe."], mois: ["Des mois gratuits", "Le premier prélèvement est repoussé. Seulement pour un abonnement au mois."], formule: ["Une formule offerte", "Elle s'ouvre tout de suite, sans carte ni paiement."] };
  async function proposer(qui, base) {
    let G, L; try { [G, L] = await Promise.all([grille(), qui ? [] : gens()]); } catch (e) { return toast(e.message, "err"); }
    const o = base || {}, P = L.filter((a) => !a.banni && !a.admin).sort((a, b) => nom(a).localeCompare(nom(b))), abos = new Map((((cache.abos || {}).liste) || []).map((x) => [x.user_id, x])), coche = new Set(o.pour || []);
    const groupes = groupesDe(P, abos);
    dialogue(base ? "Modifier l'offre " + o.code : qui ? "Une offre pour " + qui.nom : "Nouvelle offre", '<div class="of-f">' +
      '<label class="f of-l">Ce que tu offres<select id="ofT"' + (base ? " disabled" : "") + ">" + Object.entries(TYPES).map(([k, v]) => '<option value="' + k + '"' + (k === o.type ? " selected" : "") + ">" + v[0] + "</option>").join("") + '</select></label><p class="mut of-l" id="ofDit"></p>' +
      '<label class="f" data-p="pourcent">Réduction en %<input id="ofPc" type="number" min="1" max="90" value="' + (o.type === "pourcent" ? o.valeur : 20) + '"></label><label class="f" data-p="montant">Réduction en euros<input id="ofEu" inputmode="decimal" value="' + (o.type === "montant" ? (o.valeur / 100).toFixed(2).replace(".", ",") : "1,00") + '"></label><label class="f" data-p="mois">Nombre de mois gratuits<input id="ofMo" type="number" min="1" max="12" value="' + (o.type === "mois" ? o.valeur : 1) + '"></label>' +
      '<label class="f">Formule<select id="ofF"><option value="" data-toutes>Toutes</option>' + Object.keys(NOMF).map((k) => '<option value="' + k + '"' + (k === o.formule ? " selected" : "") + ">" + NOMF[k] + "</option>").join("") + "</select></label>" +
      '<label class="f" data-p="pourcent montant">Pour un paiement<select id="ofPe"><option value="">Au mois ou à la saison</option><option value="mois">Au mois</option><option value="saison">À la saison</option></select></label>' +
      '<label class="f" data-p="pourcent montant" data-mois>Combien de mois réduits<input id="ofDu" type="number" min="1" max="12" value="' + (o.duree_mois || 1) + '"></label>' +
      '<label class="f" data-p="pourcent montant mois">À partir du (facultatif)<input type="date" id="ofDe" value="' + esc(o.debut || "") + '"></label><label class="f"><span id="ofFiT">Jusqu\'au</span><input type="date" id="ofFi" value="' + esc(o.fin || "") + '"></label>' +
      (qui ? "" : '<label class="f of-l">Pour qui<select id="ofQ"><option value="code" data-code>Tous ceux qui ont le code</option><option value="choix"' + (coche.size ? " selected" : "") + ">Des arbitres que tu choisis</option></select></label>" +
        choixGens(P, coche, groupes, true)) +
      '<label class="f" data-p="pourcent montant mois">Code<input id="ofC" maxlength="24" autocapitalize="characters" value="' + esc(o.code || codeAuto()) + '"' + (base ? " disabled" : "") + '></label><label class="f" data-p="pourcent montant mois"' + (qui ? " data-non" : "") + '>Nombre de places (facultatif)<input id="ofM" type="number" min="1" value="' + (o.max_usages || "") + '"></label>' +
      '<label class="chk of-l" id="ofSz"><input type="checkbox" id="ofS"' + (o.sur_site ? " checked" : "") + "> <span>Afficher cette offre sur le site, avec son code (page Tarifs)</span></label>" +
      '<p class="of-l of-cout" id="ofCo" role="status"></p><p class="err of-l" id="ofE" role="alert"></p></div><div class="dlg-actions"><button type="button" class="btn" id="ofX">Annuler</button><button type="button" class="btn pri" id="ofOk"></button></div>', (b) => {
      const z = (i) => b.querySelector("#" + i), ids = () => (qui ? [qui.user_id] : z("ofQ").value === "code" ? [] : [...b.querySelectorAll("#ofG .case-l input:checked")].map((x) => x.value));
      if (o.periode) z("ofPe").value = o.periode;
      const lire = () => { const t = z("ofT").value; return { code: z("ofC").value.trim().toUpperCase(), type: t, valeur: t === "pourcent" ? Number(z("ofPc").value) : t === "montant" ? Math.round(Number(z("ofEu").value.trim().replace(",", ".")) * 100) : t === "mois" ? Number(z("ofMo").value) : 1, formule: z("ofF").value || null,
        periode: t === "mois" ? "mois" : t === "formule" ? null : z("ofPe").value || null, duree_mois: t === "pourcent" || t === "montant" ? Number(z("ofDu").value) || 1 : 1, debut: t === "formule" ? null : z("ofDe").value || null, fin: z("ofFi").value || null, max_usages: Number(z("ofM").value) || null, pour: ids(), actif: o.actif !== false, sur_site: surSite(t, ids().length, z("ofS").checked, o.sur_site) }; };
      const defaut = (x) => { if (x.type !== "formule" && !/^[A-Z0-9-]{3,24}$/.test(x.code)) return "Le code : 3 à 24 lettres, chiffres ou tirets."; if (x.type === "pourcent" && !(x.valeur >= 1 && x.valeur <= 90)) return "Le pourcentage va de 1 à 90. Pour du gratuit, choisis « Une formule offerte »."; if (x.type === "mois" && !(x.valeur >= 1 && x.valeur <= 12)) return "Les mois gratuits vont de 1 à 12.";
        const prix = Math.min(...(x.formule ? [x.formule] : Object.keys(G)).map((f) => G[f][x.periode === "saison" ? "saison" : "mois"]));   // sans formule : la moins chère fixe le plafond if (x.type === "montant" && !(x.valeur >= 50 && x.valeur <= prix - 50)) return "Le montant va de 0,50 € à " + eur(prix - 50) + " avec ces choix.";
        if (x.type === "formule" && !x.fin) return "Choisis la date de fin."; if (x.type === "formule" && !x.pour.length || !qui && z("ofQ").value === "choix" && !x.pour.length) return "Coche au moins une personne."; if (x.debut && x.fin && x.fin < x.debut) return "La fin est avant le début."; return ""; };
      const montrer = () => { const t = z("ofT").value, saison = z("ofPe").value === "saison"; z("ofDit").textContent = TYPES[t][1]; z("ofFiT").textContent = t === "formule" ? "Offert jusqu'au" : "Jusqu'au (facultatif)";
        b.querySelectorAll("[data-p]").forEach((e) => (e.hidden = !e.dataset.p.split(" ").includes(t) || "non" in e.dataset || ("mois" in e.dataset && saison)));
        z("ofF").querySelector("[data-toutes]").hidden = t === "formule"; if (t === "formule") { if (!z("ofF").value) z("ofF").value = "pro"; if (!z("ofFi").value) z("ofFi").value = finSaison(); }
        z("ofSz").hidden = t === "formule" || ids().length > 0;   // jamais pour une offre réservée à des personnes
        if (!qui) { const code = z("ofQ").querySelector("[data-code]"); code.hidden = t === "formule"; if (t === "formule") z("ofQ").value = "choix"; z("ofG").hidden = z("ofQ").value === "code"; }
        const x = lire(), d = defaut(x), n = x.pour.length ? Math.min(x.pour.length, x.max_usages || Infinity) : x.max_usages, c = d ? 0 : cout(x, G); z("ofE").textContent = "";
        z("ofCo").textContent = d || "Coût : " + eur(c) + " au plus par personne" + (n > 1 ? ", " + eur(c * n) + " au plus pour " + n + " personnes" : n ? "" : ", sans limite de places") + ". C'est de l'argent que tu ne touches pas, pas une dépense."; z("ofOk").textContent = t === "formule" ? "Offrir maintenant" : base ? "Enregistrer" : "Créer l'offre"; };
      const form = b.querySelector(".of-f");   // sur le formulaire, pas sur la fenêtre : elle sert à d'autres
      form.addEventListener("input", montrer); form.addEventListener("change", (e) => { if (e.target.id === "ofGr") b.querySelectorAll("#ofG .case-l input").forEach((i) => { const a = P.find((x) => x.id === i.value); i.checked = dansGroupe(e.target.value, a, abos); }); montrer(); }); montrer();
      z("ofX").onclick = fermerDlg;
      z("ofOk").onclick = async () => { const x = lire(), d = defaut(x), bt = z("ofOk"); if (d) { z("ofE").textContent = d; return; } bt.disabled = true;
        try {
          if (x.type === "formule") { const rate = []; for (const id of x.pour) { try { await A.rpcAdmin("rt_admin_offrir", { p_user: id, p_action: "offrir", p_formule: x.formule, p_jusqu_au: x.fin, p_clips: false }); } catch (e) { relancer(e); rate.push(/abonnement_stripe/.test(e.message) ? "a déjà un abonnement payé au mois" : e.message); } }
            cache.abos = undefined; if (rate.length === x.pour.length) throw new Error(rate[0]); if (rate.length) toast(pl(rate.length, "personne") + " sans changement : " + rate[0], "err"); }
          else await A.admin("offres.enregistrer", Object.assign({ nouveau: !base }, x));
          cache.offres = null; envoi(x, qui); if (A.courant() === "offres") A.rendus.offres(true).catch(A.erreur);
        } catch (e) { bt.disabled = false; z("ofE").textContent = plusTard(e) ? "Les offres ne sont pas encore installées sur le serveur : rien n'a été créé. « Une formule offerte » marche déjà." : e.message; } };
    });
  }
  // Après la création : rien ne part tout seul. Une formule offerte ne se tape pas : message à copier. Un code s'envoie par mail d'ici.
  function envoi(o, qui) {
    if (o.type !== "formule") return envoyer({ source: "abonnement", code: o.code, titre: "Envoyer l'offre " + o.code, sujet: "Une offre pour toi", texte: message(o, "{prenom}"), pour: o.pour || [] });
    dialogue("Formule offerte", '<p class="mut">Rien n\'est parti. Un message à relire et à envoyer toi-même :</p><label class="f">Message<textarea id="oeT" rows="5" maxlength="600">' + esc(message(o, qui && qui.prenom)) + '</textarea></label><div class="dlg-actions"><button type="button" class="btn" id="oeX">Fermer</button><button type="button" class="btn pri" id="oeC">Copier le message</button></div>', (b) => {
      b.querySelector("#oeX").onclick = fermerDlg; b.querySelector("#oeC").onclick = () => navigator.clipboard.writeText(b.querySelector("#oeT").value).then(() => toast("Copié", "ok"), (e) => toast(e.message, "err")); });
  }
  const RAISONS = { refus: ["n'a pas accepté les offres", "n'ont pas accepté les offres"], deja: ["a déjà reçu ce code", "ont déjà reçu ce code"], plein: ["a déjà reçu deux offres ce mois-ci", "ont déjà reçu deux offres ce mois-ci"], suspendu: ["a un compte suspendu", "ont un compte suspendu"] };
  /** Envoyer un code par mail. x : { source, code, titre, sujet, texte, pour } ; « pour » vide = on choisit ici. Le serveur compte, écarte et refuse ; l'écran ne fait que le dire. */
  async function envoyer(x) {
    const fixe = x.pour.length > 0; let L = [];
    if (!fixe) try { L = await gens(); } catch (e) { return toast(e.message, "err"); }
    const P = L.filter((a) => !a.banni && !a.admin).sort((a, b) => nom(a).localeCompare(nom(b))), abos = new Map((((cache.abos || {}).liste) || []).map((y) => [y.user_id, y]));
    dialogue(x.titre, '<div class="of-f">' + (fixe ? "" : choixGens(P, new Set(), groupesDe(P, abos))) +
      '<label class="f of-l">Objet du mail<input id="oeS" maxlength="120" value="' + esc(x.sujet) + '"></label><label class="f of-l">Message<textarea id="oeT" rows="6" maxlength="1500">' + esc(x.texte) + '</textarea></label>' +
      '<p class="mut of-l">{prenom} devient le prénom de chacun' + (x.lot ? " et {code} son code à lui" : "") + '. Le lien pour ne plus recevoir d\'offres est ajouté en bas du mail.</p><p class="of-l of-cout" id="oeN" role="status"></p></div>' +
      '<div class="dlg-actions"><button type="button" class="btn" id="oeX">Plus tard</button><button type="button" class="btn" id="oeE">M\'envoyer un essai</button><button type="button" class="btn pri" id="oeO" disabled>Envoyer</button></div>', (b) => {
      const z = (i) => b.querySelector("#" + i), corps = () => ({ source: x.source, code: x.code, sujet: z("oeS").value, texte: z("oeT").value, a: fixe ? x.pour : [...b.querySelectorAll("#ofG .case-l input:checked")].map((i) => i.value) });
      let n = 0, tour = 0, attente;
      const compter = async () => { const t = ++tour, c = corps(); n = 0; z("oeO").disabled = true; delete z("oeO").dataset.sur; z("oeO").textContent = "Envoyer"; if (!c.a.length) { z("oeN").textContent = "Coche au moins une personne."; return; }
        try { const r = await A.admin("codes.envoyer", Object.assign({ compter: true }, c)); if (t !== tour || !z("oeN")) return; n = r.total;
          z("oeN").textContent = [n ? pl(n, "mail") + " : " + r.noms.join(", ") + (n > r.noms.length ? "…" : "") + "." : "Personne ne peut recevoir ce mail.", ...Object.entries(r.ecartes).filter((y) => y[1]).map(([k, v]) => v + " " + RAISONS[k][v > 1 ? 1 : 0] + "."), r.codes_libres != null && r.codes_libres <= n ? "Il reste " + pl(r.codes_libres, "code") + " dans ce lot." : ""].filter(Boolean).join(" ");
          z("oeO").disabled = !n; z("oeO").textContent = n ? "Envoyer " + pl(n, "mail") : "Envoyer"; }
        catch (e) { if (t === tour && z("oeN")) z("oeN").textContent = plusTard(e) ? "L'envoi n'est pas encore installé sur le serveur. Tu peux copier le message." : e.message; } };
      b.querySelector(".of-f").addEventListener("input", (e) => { if (e.target.id === "oeS") return; if (e.target.id !== "ofGr") { clearTimeout(attente); attente = setTimeout(compter, 400); } });
      if (!fixe) z("ofGr").onchange = (e) => { b.querySelectorAll("#ofG .case-l input").forEach((i) => { i.checked = dansGroupe(e.target.value, P.find((y) => y.id === i.value), abos); }); compter(); };
      z("oeX").onclick = fermerDlg;
      z("oeE").onclick = async (e) => { e.target.disabled = true; try { const r = await A.admin("codes.envoyer", Object.assign({ test: true }, corps())); toast(r.ok ? "Essai envoyé à ton adresse" : "L'essai n'est pas parti", r.ok ? "ok" : "err"); } catch (er) { toast(er.message, "err"); } e.target.disabled = false; };
      z("oeO").onclick = async () => { const o = z("oeO"); if (!o.dataset.sur) { o.dataset.sur = "1"; o.textContent = "Confirmer, envoyer " + pl(n, "mail"); return; }   // deux clics : un mail envoyé ne se rattrape pas
        const c = Object.assign({ attendu: n }, corps()); o.disabled = true;
        try { const r = await A.admin("codes.envoyer", c); toast(pl(r.envoyes, "mail envoyé", "mails envoyés") + (r.echecs.length ? ". Pas parti pour " + r.echecs.join(", ") + " : relance l'envoi, les autres ne le recevront pas deux fois" : "") + (r.reste ? ". Il en reste " + r.reste + " : relance l'envoi" : ""), r.echecs.length ? "err" : "ok"); if (r.echecs.length || r.reste) compter(); else fermerDlg(); } catch (e) { toast(e.message, "err"); compter(); } };
      compter();
    });
  }

  // ---------- La page ----------
  A.rendus.offres = async function (force) {
    const el = $("sec-offres"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const sur = (p) => p.catch(relancer);
    if (force || !cache.offres) cache.offres = await Promise.all([sur(A.admin("offres.liste")), sur(A.admin("offres.bilan"))]);
    if (cache.abos === undefined) cache.abos = await A.lireAbos();
    const [[R, B], G, pp] = [cache.offres, await grille(), await reglage("pub.paiement").catch(relancer)]; if (A.courant() !== "offres") return;
    const pret = !!(R && R.installe), O = pret ? R.data : [], auj = A.jourIso(), cours = O.filter((o) => etat(o, auj)[0] === "En cours"), servi = O.reduce((t, o) => t + o.utilises.length, 0), ouverte = !!(pp && pp.actif), b = B || {}, v = (x) => (x == null ? '<span class="mut">pas encore mesuré</span>' : eur(x));
    const quatre = [["Codes de la boutique", b.remises_boutique], ["Réductions d'abonnement", b.remises_abonnements], ["Mois et formules offerts", b.mois_offerts], ["Parrainage", b.parrainage]], connus = quatre.filter((x) => x[1] != null), total = connus.reduce((t, x) => t + x[1], 0), top = connus.slice().sort((x, y) => y[1] - x[1])[0];
    el.innerHTML = (pret ? ouverte ? "" : A.encadre("info", "La vente est fermée", "Tu peux préparer tes offres. Elles serviront à partir de l'ouverture.") : A.encadre("info", "Les codes de réduction arrivent bientôt", "Il reste à installer la partie serveur. « Une formule offerte » marche déjà.")) +
      '<div class="row of-tete"><button type="button" class="btn pri" id="ofN">Nouvelle offre</button><a class="btn" href="#bqpromos">Codes de la boutique</a></div>' +
      '<div class="tiles"><div class="tile green"><b>' + (pret ? VZ.n(cours.length) : A.mesure(null)) + "</b><span>Offres en cours</span><small>" + (pret ? "sur " + pl(O.length, "créée") : "serveur à installer") + '</small></div><div class="tile navy"><b>' + (pret ? VZ.n(servi) : A.mesure(null)) + "</b><span>Utilisations</span><small>une fois par personne et par offre</small></div>" +
      '<div class="tile gold"><b>' + (connus.length ? eur(total) : A.mesure(null)) + "</b><span>Argent non touché</span><small>" + (connus.length === 4 ? "boutique, abonnements et parrainage" : connus.length ? connus.length + " postes mesurés sur 4" : "serveur à installer") + "</small></div></div>" +
      '<div id="ofL"></div><div class="card"><div class="card-head"><h3>Où part l\'argent offert</h3><span class="sub">depuis le début</span></div>' + (total && connus.length === 4 ? VZ.barresH(connus.map(([l, v]) => ({ l, v })), eur) : '<dl class="kv">' + quatre.map(([l, x]) => "<dt>" + l + "</dt><dd>" + v(x) + "</dd>").join("") + "</dl>") + A.dit(!connus.length ? "Rien n'est encore mesuré." : total ? top[0] + " : c'est le poste le plus cher, " + Math.round(top[1] / total * 100) + " % du total." : "Tu n'as encore rien offert depuis l'ouverture de la vente.") + "</div>";
    $("ofN").onclick = () => proposer(null);
    A.tableau($("ofL"), [{ t: "Offre", k: "code", r: (o) => "<strong>" + esc(remise(o)) + '</strong><br><span class="mut">' + esc(o.code) + "</span>" }, { t: "Pour", cl: "col-moyen", r: (o) => (o.pour.length ? pl(o.pour.length, "arbitre choisi", "arbitres choisis") : "Tous, avec le code") + '<br><span class="mut">' + esc(surQuoi(o)) + "</span>" + (o.sur_site ? "<br>" + badge("affichée sur le site", "blue") : "") },
      { t: "Dates", k: (o) => o.fin || "9", cl: "col-moyen", r: (o) => (o.debut || o.fin ? [o.debut && "du " + jour(o.debut), o.fin && "au " + jour(o.fin)].filter(Boolean).join(" ") : "Sans date") }, { t: "Utilisée", k: (o) => o.utilises.length, cl: "num right", r: (o) => VZ.n(o.utilises.length) + (o.max_usages ? " sur " + VZ.n(o.max_usages) : o.pour.length ? " sur " + VZ.n(o.pour.length) : "") },
      { t: "Coût réel", k: "cout", cl: "num right", r: (o) => eur(o.cout) + '<br><span class="mut">' + eur(cout(o, G)) + " au plus par personne</span>" }, { t: "État", k: (o) => etat(o, auj)[0], r: (o) => badge(...etat(o, auj)) }, { t: "", cl: "actions", r: (o) => '<button type="button" class="btn sm" data-act="message">Envoyer</button> <button type="button" class="btn sm" data-act="modifier">Modifier</button> <button type="button" class="btn sm" data-act="bascule">' + (o.actif ? "Arrêter" : "Relancer") + "</button>" }],
    O, { titre: "Tes offres", resume: pret ? pl(O.length, "offre") : "pas encore installé", ouvert: true, chercher: O.length > 8 ? "Trouver une offre" : "", cases: O.length > 8 ? [{ t: "État", v: (o) => etat(o, auj)[0] }] : [], texte: (o) => [o.code, o.note, o.formule].join(" "), vide: pret ? "Aucune offre pour l'instant. « Nouvelle offre » pour créer la première." : "Les offres s'afficheront ici.", action: async (act, o) => {
      if (act === "message") return envoi(o); if (act === "modifier") return proposer(null, o);
      if (o.actif && !(await confirmer("Arrêter l'offre " + esc(o.code), "Plus personne ne pourra l'utiliser. Ceux qui en profitent déjà la gardent.", "Arrêter"))) return;
      try { await A.admin("offres.activer", { code: o.code, actif: !o.actif }); toast(o.actif ? "Offre arrêtée" : "Offre relancée", "ok"); await A.rendus.offres(true); } catch (e) { toast(e.message, "err"); } } });
  };

  // ---------- Bascule des testeurs (page Abonnements) ----------
  // Preuve : rt_acces_calc donne « complet » à tout compte « a_decider », vente ouverte ou non. Sans geste, un testeur garde donc tout, gratuitement et sans fin.
  const CHOIX = { essai: "15 jours, puis Découverte", complet: "Accès complet sans fin", elite: "Élite offert, fin de saison" };
  /** Décision D28 puis D46 et D50 : 15 jours à partir de l'ouverture (jour compris comme rt_fin_essai), puis la formule gratuite. */
  const finEssai = (ouverture) => new Date(Date.parse(ouverture + "T12:00:00Z") + 15 * J).toISOString().slice(0, 10);
  const msgBascule = (c, prenom, ouverture) => "Salut " + prenom + ", merci d'avoir testé Referee Tracker. " + (c === "complet" ? "Les abonnements ouvrent, mais rien ne change pour toi : tu gardes tout, gratuitement." : c === "elite" ? "Les abonnements ouvrent. Pour te remercier, je t'offre la formule Élite jusqu'à la fin de la saison. Tu n'as rien à payer." :
    "Les abonnements ouvrent" + (ouverture ? " le " + jour(ouverture + "T12:00:00Z") : "") + ". Tu gardes toutes les fonctions pendant 15 jours" + (ouverture ? ", jusqu'au " + jour(finEssai(ouverture) + "T12:00:00Z") : "") + ". Ensuite tu choisis une formule, ou tu continues gratuitement avec Découverte. Rien ne sera prélevé sans ton accord.");
  A.bascule = { finEssai, message: msgBascule, carte: async (z, D) => {
    const T = (D.liste || []).filter((a) => a.etat === "a_decider" && !(D.testeurs || []).includes(a.user_id)); if (!T.length) { z.innerHTML = ""; return; }
    const ouverte = !!(D.paiement || {}).actif, r = await A.admin("bascule.lire").catch(relancer); let local = null; try { local = JSON.parse(localStorage.getItem("rt_admin_bascule") || "null"); } catch (e) { /* illisible : on repart de zéro */ }
    const v = (r && r.valeur) || local || {}, C = Object.assign({}, v.choix), choix = (a) => C[a.user_id] || "essai", ouvertLe = ouverte ? String((D.paiement || {}).ouvert_le || A.jourIso()).slice(0, 10) : v.date || "";
    z.innerHTML = A.replier({ titre: "Tes testeurs à l'ouverture", cle: "abBasc", resume: pl(T.length, "compte") + " à basculer", corps:
      A.encadre("info", "Sans geste de ta part, ils gardent tout gratuitement, sans fin", "Ils ne recevront ni essai ni rappel. Proposition : 15 jours complets à partir de l'ouverture, puis Découverte.") +
      '<div class="of-f"><label class="f">Ouverture prévue<input type="date" id="baD" value="' + esc(ouvertLe) + '"' + (ouverte ? " disabled" : "") + '></label><label class="f">Même choix pour tous<select id="baT"><option value="">Choisir…</option>' + Object.entries(CHOIX).map(([k, l]) => '<option value="' + k + '">' + l + "</option>").join("") + "</select></label></div>" +
      '<div class="ba-l">' + T.map((a) => '<div><b>' + esc(A.nomDe(a, "")) + '</b><select data-ba="' + esc(a.user_id) + '" aria-label="Choix pour ' + esc(a.prenom || "cet arbitre") + '">' + Object.entries(CHOIX).map(([k, l]) => '<option value="' + k + '"' + (k === choix(a) ? " selected" : "") + ">" + l + '</option>').join("") + '</select><button type="button" class="btn sm" data-bm="' + esc(a.user_id) + '">Voir le message</button></div>').join("") + '</div><p id="baR" role="status"></p>' +
      '<div class="row"><button type="button" class="btn' + (ouverte ? "" : " pri") + '" id="baE">Garder ces choix</button><button type="button" class="btn' + (ouverte ? " pri" : "") + '" id="baA"' + (ouverte ? "" : " disabled") + '>Appliquer les choix</button></div><p class="mut">' + (ouverte ? "Appliquer change les accès, sans envoyer de message." : "« Appliquer » se débloque quand la vente est ouverte. D'ici là, rien ne change et rien ne part.") + "</p>" });
    const q = (s) => z.querySelector(s), dire = () => { const n = (k) => T.filter((a) => choix(a) === k).length; q("#baR").textContent = Object.keys(CHOIX).filter(n).map((k) => pl(n(k), "compte") + " : " + CHOIX[k]).join(" · ") + "."; }; dire();
    z.querySelectorAll("[data-ba]").forEach((s) => (s.onchange = () => { C[s.dataset.ba] = s.value; dire(); }));
    q("#baT").onchange = (e) => { if (!e.target.value) return; T.forEach((a) => { C[a.user_id] = e.target.value; }); z.querySelectorAll("[data-ba]").forEach((s) => (s.value = e.target.value)); dire(); };
    z.querySelectorAll("[data-bm]").forEach((b) => (b.onclick = () => { const a = T.find((x) => x.user_id === b.dataset.bm); dialogue("Message pour " + (a.prenom || ""), '<label class="f">Aperçu, rien n\'est envoyé<textarea id="bmT" rows="7">' + esc(msgBascule(choix(a), a.prenom || "", q("#baD").value)) + '</textarea></label><div class="dlg-actions"><button type="button" class="btn" id="bmX">Fermer</button><button type="button" class="btn pri" id="bmC">Copier</button></div>', (d) => { d.querySelector("#bmX").onclick = fermerDlg; d.querySelector("#bmC").onclick = () => navigator.clipboard.writeText(d.querySelector("#bmT").value).then(() => toast("Copié", "ok"), (e) => toast(e.message, "err")); }); }));
    q("#baE").onclick = async () => { const val = { date: q("#baD").value || null, choix: Object.fromEntries(T.map((a) => [a.user_id, choix(a)])) };
      try { await A.admin("bascule.enregistrer", val); toast("Choix gardés", "ok"); } catch (e) { if (!plusTard(e)) return toast(e.message, "err"); try { localStorage.setItem("rt_admin_bascule", JSON.stringify(val)); toast("Choix gardés sur cet appareil", "ok"); } catch (x) { toast(x.message, "err"); } } };
    q("#baA").onclick = async () => { const F = T.filter((a) => choix(a) !== "complet"), fin = finEssai(A.jourIso());
      if (!(await confirmer("Appliquer à " + pl(F.length, "testeur"), "L'essai de 15 jours part d'aujourd'hui, jusqu'au " + esc(jour(fin + "T12:00:00Z")) + ". Aucun message ne part maintenant ; les rappels de fin d'essai partiront 5 jours et 1 jour avant, si les mails d'abonnement sont allumés.", "Appliquer"))) return;
      q("#baA").disabled = true; let faits = 0, err = ""; for (const a of F) { const c = choix(a); try { await A.rpcAdmin("rt_admin_offrir", { p_user: a.user_id, p_action: c === "essai" ? "essai" : "offrir", p_formule: c === "essai" ? null : "elite", p_jusqu_au: c === "essai" ? fin : finSaison(), p_clips: false }); faits++; } catch (e) { relancer(e); err = err || (a.prenom || "") + " : " + e.message; } }
      toast(pl(faits, "compte basculé", "comptes basculés") + (err ? ". Un problème : " + err : ""), err ? "err" : "ok"); cache.abos = undefined; await A.rendus.abos(true); };
  } };
});
