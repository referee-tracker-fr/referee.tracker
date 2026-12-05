# Banc local (b199)

Faire tourner l'app sans compte ni vraie base : saison inventée (arbitre fictif « Alex Martin »), aucune donnée réelle,
aucun appel à Supabase ni au moteur Google (tout est répondu par `faux-serveur.js`). Le dossier `tests/` n'est jamais publié.

Lancer (PowerShell, depuis la racine du dépôt) :

    powershell -ExecutionPolicy Bypass -File tests/banc/serveur.ps1 -Racine . -Banc tests/banc -Port 8792

Puis ouvrir :
- http://localhost:8792/banc.html : l'app avec le faux serveur (ajouter `?sans_hotel=1` pour une saison sans nuit d'hôtel) ;
- http://localhost:8792/__test/banc.html puis, dans la console, `await lancerTest("virement.test.js")` : les tests Node
  exécutés dans le navigateur (utile quand Node n'est pas installé).

Le faux serveur désactive le cache hors ligne (service worker) pour toujours charger le code tout juste modifié.

## Contrôle des dimensions (b199)
Sur /banc.html, charger tests/banc/audit-responsive.js puis rtAuditDims("nom") : page trop large, élément qui sort de l'écran, texte coupé, petite cible au doigt. Lancé à 320, 360, 375, 414, 768, 1024 et 1440 px le 05/12/2026.
