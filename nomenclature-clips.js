/* nomenclature-clips.js — la liste des codes livrée avec REF CLIPS 2.5 (app/codes.js du dépôt ref-clips), et la règle qui dit si une liste est acceptable :
   la même que dans le logiciel (listeValide). Le réglage « pub.refclips_codes » remplace cette liste sans nouvelle version du logiciel. */
"use strict";
(function (g) {
  const THEMES = [["VIOLATIONS","Violations"],["FAUTES","Fautes"],["MECANIQUE","Mécanique"],["GESTION","Gestion"]];
  const CODES = {
    VIOLATIONS: [["Entre deux et ballon tenu","V-E2"],["Sortie de balle","V-OUT"],["Dribble irrégulier, reprise de dribble, palming, fumble","V-DRI"],["Marcher","V-MAR"],["3 secondes","V-3s"],["5 secondes","V-5s"],["8 secondes","V-8s"],["14 secondes","V-14s"],["24 secondes","V-24s"],["Retour en zone","V-REZ"],["Goaltending / Intervention illégale","V-GT"],["Pied","V-PIED"],["Lancer-franc","V-LF"],["Remise en jeu","V-REJ"]],
    FAUTES: [["Rebond","F-REB"],["Pousser","F-POU"],["Handchecking","F-HDC"],["Usage illégal des mains","F-USA"],["Obstruction","F-OBS"],["Tenir","F-HOLD"],["Passage en force / Charge","F-PF"],["Écran","F-ECR"],["En action de tir","F-AOS"],["Tireur","F-TIR"],["Jeu intérieur / Post play","F-INT"],["Demi-cercle de non charge","F-DEMI"],["Au buzzer","F-BUZZ"],["Faute antisportive","F-FAS"],["Faute antisportive C1","F-FAS-C1"],["Faute antisportive C2","F-FAS-C2"],["Faute antisportive C3","F-FAS-C3"],["Faute antisportive C4","F-FAS-C4"],["Faute technique","F-FT"],["Double faute","F-DF"],["Faute disqualifiante","F-FD"],["Faute flagrante","F-FL"],["Faute disruptive","F-DI"]],
    MECANIQUE: [["Aide","M-AID"],["Hors zone","M-HZ"],["Croisé","M-CRO"],["Double Whistle","M-DW"],["Triple Whistle","M-TW"]],
    GESTION: [["Joueur","G-JOU"],["Entraîneur","G-ENT"],["Banc","G-BAN"],["14s / 24s","G-14-24"],["Temps","G-TPS"],["Temps mort","G-TM"],["Remplacement","G-REM"],["Erreur","G-ERR"],["Erreur rectifiable","G-ER"],["Bagarre","G-BAG"],["Incident","G-INC"],["Situation spéciale","G-SS"],["Commotion cérébrale","G-CC"],["Tir au buzzer","G-TIR BUZZ"],["Arbitrage vidéo arbitre","G-IRS"],["Remise en jeu (HCC)","G-HCC"]]
  };
  const libelleOk = (x) => typeof x === "string" && x.trim() === x && x.length >= 2 && x.length <= 80 && !/[<>\u0000-\u001f]/.test(x), codeOk = (x) => typeof x === "string" && /^[A-Z][A-Za-z0-9 .-]{0,22}[A-Za-z0-9]$/.test(x);
  /** → null si la liste est bonne, sinon ce qui ne va pas, en clair. */
  function refus(n) {
    const cat = n && n.categories, ret = n && n.retires, vus = new Set(); if (!cat || !Array.isArray(ret) || Object.keys(cat).length !== THEMES.length) return "Liste incomplète";
    for (const [k, nom] of THEMES) {
      if (!Array.isArray(cat[k]) || !cat[k].length) return nom + " : garde au moins un code"; if (cat[k].length > 60) return nom + " : 60 codes au plus";
      for (const t of cat[k]) { if (!Array.isArray(t) || !libelleOk(t[0])) return nom + " : un nom est vide ou trop long (2 à 80 caractères)"; if (!codeOk(t[1])) return nom + " : le code « " + String(t[1]).slice(0, 24) + " » n'est pas possible. Commence par une majuscule, puis lettres, chiffres, tirets, points ou espaces, 24 au plus"; const c = t[1].toLowerCase(); if (vus.has(c)) return "Le code « " + t[1] + " » est là deux fois"; vus.add(c); }
    }
    const actifs = new Set(THEMES.flatMap(([k]) => cat[k].map((t) => t[1])));
    if (ret.length > 300) return "Trop de codes retirés (300 au plus)";
    for (const t of ret) { const c = String(t && t[1]).toLowerCase(); if (!Array.isArray(t) || !libelleOk(t[0]) || !codeOk(t[1]) || !cat[t[2]] || vus.has(c) || !(t[3] === null || actifs.has(t[3]))) return "Un code retiré est mal noté : " + String(t && t[1]).slice(0, 24); vus.add(c); }
    return null;
  }
  const N = { THEMES, CODES, refus, defaut: () => ({ categories: JSON.parse(JSON.stringify(CODES)), retires: [] }) };
  if (typeof module !== "undefined") module.exports = N; else g.RT_CLIPS = N;
})(typeof window !== "undefined" ? window : globalThis);
