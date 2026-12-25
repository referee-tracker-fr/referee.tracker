// Page de confirmation des liens « ne plus recevoir ces mails » (b-arret, 25/12/2026).
// Le lien du mail arrive ici ; seul le bouton (envoi POST vers le serveur) arrête les mails.
// Pourquoi : certains antivirus de messagerie ouvrent tous les liens d'un mail, ce qui désinscrivait la personne sans qu'elle clique.
(function () {
  "use strict";
  var QUOI = { "aide-inscription": "les mails d'aide au démarrage", "bilan-mensuel": "le bilan du mois", "rappel-convocs": "le rappel « aucune convocation reçue »", "admin-nouveautes": "les mails de nouveautés", "parrainage-suivi": "les mails de parrainage" };
  var q = new URLSearchParams(location.search), f = q.get("f") || "", p = q.get("p") || "", v = q.get("v") || "";
  var texte = document.getElementById("texte"), form = document.getElementById("f");
  // Rien n'est repris tel quel de l'adresse : nom de programme dans la liste, une seule lettre, jeton au format attendu.
  if (!Object.prototype.hasOwnProperty.call(QUOI, f) || !/^[a-z]$/.test(p) || !/^[0-9a-f-]{36}\.[A-Za-z0-9_-]{10,64}$/.test(v)) {
    document.getElementById("titre").textContent = "Lien invalide";
    texte.textContent = "Ce lien n'est pas valable. Tu peux régler tes mails dans l'app : Mon profil, puis Communications.";
    return;
  }
  texte.textContent = "Tu ne recevras plus " + QUOI[f] + ". Le reste de ton compte ne change pas.";
  form.action = "https://jlstedchnmdteazuqbly.supabase.co/functions/v1/" + f + "?" + p + "=" + encodeURIComponent(v);
  form.hidden = false; document.getElementById("note").hidden = false;
  form.addEventListener("submit", function () { var b = document.getElementById("ok"); setTimeout(function () { b.disabled = true; b.textContent = "Un instant…"; }, 0); });
})();
