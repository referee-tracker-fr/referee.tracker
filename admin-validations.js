/* Validation renforcée (b219), bloc 4 du modèle Business Central, adapté à un administrateur seul : au-delà d'un seuil (Paramètres ›
   Validations), une action sensible montre un récapitulatif, demande un motif écrit et n'autorise le clic qu'après quelques secondes.
   Sous le seuil, la confirmation habituelle suffit. Le motif part avec l'action (remboursement : déjà journalisé ; envoi : champ « motif »). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { esc } = A;
  // → Promise<motif (texte) | null si annulé>. Une fenêtre à part : elle peut s'ouvrir par-dessus une autre (remboursement).
  A.valider = ({ titre, lignes, motif }) => new Promise((ok) => {
    const R = A.regle("admin.validations"), d = document.createElement("dialog"); d.className = "dlg vr";
    d.innerHTML = '<form method="dialog"><h2>' + esc(titre) + '</h2><p class="vr-a">Validation renforcée : cette action dépasse un de tes seuils.</p><ul class="vr-l">' + (lignes || []).map((l) => "<li>" + l + "</li>").join("") + "</ul>" +
      '<label class="f">Motif' + (R.motif ? " (obligatoire)" : "") + '<textarea rows="2" maxlength="200" id="vrM">' + esc(motif || "") + '</textarea></label><label class="chk"><input type="checkbox" id="vrC"><span>J\'ai vérifié le montant et les destinataires.</span></label>' +
      '<div class="dlg-actions"><button type="button" class="btn" value="non">Annuler</button><button type="button" class="btn danger" id="vrOk" disabled>Valider</button></div></form>';
    document.body.appendChild(d);
    const m = d.querySelector("#vrM"), c = d.querySelector("#vrC"), b = d.querySelector("#vrOk"); let reste = R.delai_s;
    const maj = () => { b.disabled = reste > 0 || !c.checked || (R.motif && m.value.trim().length < 5); b.textContent = reste > 0 ? "Valider (" + reste + " s)" : "Valider"; };
    const t = setInterval(() => { reste--; maj(); if (reste <= 0) clearInterval(t); }, 1000);
    const fin = (v) => { clearInterval(t); d.close(); d.remove(); ok(v); };
    m.oninput = maj; c.onchange = maj; b.onclick = () => fin(m.value.trim() || "validé"); d.querySelector('[value="non"]').onclick = () => fin(null); d.addEventListener("cancel", (e) => { e.preventDefault(); fin(null); });
    maj(); d.showModal(); m.focus();
  });
  // Seuils : un nombre de 0 = la validation renforcée ne s'applique jamais pour cette action.
  A.seuils = { rembourse: (centimes) => { const s = A.regle("admin.validations").rb_eur; return s > 0 && centimes >= s * 100; },
    envoi: (n) => { const s = A.regle("admin.validations").envoi_n; return s > 0 && n >= s; },
    prix: (avant, apres) => { const s = A.regle("admin.validations").prix_pct; return s > 0 && avant > 0 && apres < avant && (avant - apres) / avant * 100 >= s; } };
});
