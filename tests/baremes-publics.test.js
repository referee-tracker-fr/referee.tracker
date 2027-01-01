// b307 — barèmes publiés par les comités : chaque entrée remplit la carte sans valeur impossible, avec sa source et un calendrier dans l'ordre.
const assert = require("assert"), B = require("../data/baremes-publics.json"), CATS = ["Séniors", "U21", "U20", "U18", "U17", "U15", "U13", "U11"];
const iso = (d) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d); assert(m, d); return m[3] + m[2] + m[1]; };
assert(Object.keys(B).length >= 30);
for (const [cd, x] of Object.entries(B)) {
  assert(/^CD\d{2,3}$/.test(cd) && /^https?:\/\//.test(x.source) && x.saison === "2026-2027", cd);
  const { _plus: P = {}, ...parts } = x.parts;
  assert(Object.entries(parts).length && Object.entries(parts).every(([c, v]) => CATS.includes(c) && v >= 15 && v <= 40), cd);
  if (P.paie_cd && P.paie_cd.mode === "periodes") { let fin = ""; for (const p of P.paie_cd.periodes) { const [d, f, v] = p.map(iso); assert(d > fin && f >= d && v > f, cd + " " + p); fin = f; } }
  else if (P.paie_cd) assert(P.paie_cd.mode === "mois" && P.paie_cd.jour >= 1 && P.paie_cd.jour <= 31, cd);
}
console.log("barèmes publics : " + Object.keys(B).length + " comités");
