/* b239 — À coller (ou charger) dans la page du banc : passe toutes les pages et signale ce qui cloche.
   F = page fermée, O = page ouverte. FUITE = le détail d'un match réduit est affiché ; DESSOUS = le vrai contenu dépasse d'une page fermée. */
window.controleFormules = async () => {
  const w = (ms) => new Promise((r) => setTimeout(r, ms)), out = [];
  const f = document.querySelector(".dec-fin button"); if (f) f.click();
  for (const t of ["accueil", "matchs", "troisx3", "paiements", "stats", "estimation", "hotel", "equipement", "alertes", "export", "qcm", "progression", "reglement", "rapports", "monespace", "contacts"]) {
    setActiveTab(t); await w(600);
    const p = document.querySelector(".panel.active"), v = (e) => e.offsetParent && getComputedStyle(e).visibility !== "hidden", pb = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) pb.push("LARGE " + document.documentElement.scrollWidth);
    if (/SECRET [1-9]|SECRET 3x3/.test(document.body.innerText)) pb.push("FUITE");
    [...p.querySelectorAll("[class*=dec-]")].filter(v).forEach((e) => { if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") pb.push("COUPE " + (e.className || e.tagName)); });
    if (p.classList.contains("rt-verrouille")) {
      if ([...p.children].some((c) => !c.classList.contains("rt-verrou") && v(c))) pb.push("DESSOUS");
      if (p.innerText.trim().length < 60) pb.push("VIDE");
    }
    out.push(t + ">" + p.id + (p.classList.contains("rt-verrouille") ? " F" : " O") + (pb.length ? " " + pb.join(",") : ""));
  }
  return out.join(" ; ");
};
