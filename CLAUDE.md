# Referee Tracker — l'app (app.referee-tracker.fr)

Propriétaire : Clément, arbitre de basket, non développeur. Réponses en français, tutoiement,
courtes, sans jargon, sans emoji. Expliquer simplement ce qui a été fait. Toujours tester avant de mettre en ligne.

Ce dépôt est PUBLIC : ni secret, ni donnée d'arbitre, ni projet non annoncé, ici comme dans les commits et les PR.
Les règles communes (moteurs, Supabase, sécurité) sont dans le CLAUDE.md du dossier général, hors GitHub.

## Ce que contient ce dépôt
- `index.html` + `app.js` : l'app des arbitres. `rt-auth.js` : connexion, compte, consentements, purge locale. `rt-*.js` : modules.
- `admin.html` + `admin.js` : console d'administration (double authentification, chaque action est vérifiée par le serveur).
- `sw.js` : service worker (un cache par version, les anciens sont effacés).
- `data/` : formulaires officiels et banque QCM Referee Tracker (`questions-rt.json`).
  Ne jamais réintroduire `data/questions.json` (banque retirée pour droits d'auteur).
- `tests/*.test.js` : tests lancés par la CI. `tests/banc/` : l'app sur un faux serveur (voir son LISEZMOI).
- `wrangler.jsonc` / `worker.js` : publication Cloudflare. Le bloc `"previews": {}` doit rester.
- Jamais ici : moteurs Apps Script (`.gs`), sources des fonctions Edge, secrets.

## Conventions
- Une branche par chantier, au nom clair, créée depuis `origin/main`. Jamais de travail direct sur main (main = en ligne).
- Commits en français, qui disent ce que l'arbitre voit changer.
- Chaque changement de l'app monte la version `2026-MM-JJ-bNNN` dans `index.html`, `sw.js` et `admin.html` (la CI ne vérifie que `index.html`).
  Plusieurs branches en attente : les empiler pour éviter les conflits de version.
- Test local : `python3 -m http.server 8765`, en désinscrivant d'abord le service worker.
  `node --check` sur les fichiers touchés, puis chaque `tests/*.test.js`. Vérifier les largeurs 320, 375 et 430 px.
- Tout texte venant d'un utilisateur passe par `escapeHtml` (app) ou `esc` (admin).
- Toute donnée locale propre au compte doit être purgée à la déconnexion : l'ajouter à `Session.clear()` dans `rt-auth.js`.
- Ajouter les fichiers un par un (`git add <fichier>`), pas `git add -A`.

## Mettre en ligne
- « push » : vérifier qu'aucun secret ni `.gs` n'est dans le commit, pousser, ouvrir la PR, attendre `controles` et `gitleaks`.
  `Workers Builds` (copie d'essai) n'est pas bloquant.
- « mets en ligne » : fusionner la PR. Cloudflare publie en 1 à 2 min. Vérifier en ligne avec `?t=` (meta `rt-version`).
- Pas de réécriture de l'historique ni d'envoi forcé sans Clément.
- Aucun envoi aux arbitres (mail, bandeau, notification) sans accord explicite de Clément.

## Décisions prises (ne pas les remettre en cause sans Clément)
- Aucun lien visible avec la fédération : l'app est un outil indépendant.
- Nouveautés et offres : seulement avec consentement (case vide au départ), retirable à tout moment.
- IA : un refus de l'arbitre coupe tout, lecture des convocations comprise. Information dans le navigateur,
  accord demandé seulement dans l'app des stores.
- Clé e-Marque : gardée sur l'appareil, par compte, effacée à la déconnexion.
- QCM : uniquement nos propres questions. Un thème absent de la banque est ignoré.
- Virements : un écart n'est jamais attribué au hasard, l'arbitre choisit le match ou tout passe « à vérifier ».
- Pas de bandeau automatique « Nouvelle version ».

## Travail en cours
Rien ici (dépôt public, et ça vieillit vite) : lire `TODO.md` et la fin de `JOURNAL.md` dans le dossier général.
Avant de commencer : `git fetch`, puis comparer avec `origin/main` et la version en ligne.
