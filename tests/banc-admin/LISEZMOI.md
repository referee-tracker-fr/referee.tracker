# Banc local de l'administration (b200, menu par modules depuis b203)

Faire tourner admin.html sans compte ni vraie base : 6 arbitres INVENTÉS (Alex, Sam, Lou, Jules, Eden, Camille),
aucune donnée réelle, aucun appel à Supabase, Google ou Anthropic (tout est répondu par `faux-admin.js`).
Le dossier `tests/` n'est jamais publié (voir `.assetsignore`).

Lancer (PowerShell, depuis la racine du dépôt) :

    powershell -ExecutionPolicy Bypass -File tests/banc-admin/serveur.ps1 -Racine . -Port 8810

Puis ouvrir :
- http://localhost:8810/banc-admin.html : l'admin connectée (double authentification simulée) ;
  `?lent=300` ajoute 300 ms à chaque réponse (pour voir les chargements), `?vide=1` = base vide (0 arbitre) ;
  dans la console, `window.__banc.appels` liste les appels faits et `window.__banc.envois` les messages « envoyés ».
  Page Référencement (`#seo`, b201), chiffres inventés : `?seo=non` (pas relié à Google), `?seo=erreur` (Google refuse,
  derniers chiffres affichés), `?seo=inconnue` (fonction serveur pas encore déployée), `?seo=absent` (le site ne publie
  pas sa fiche), `?seo=pb` (fiche avec des problèmes).
  Rapport automatique (`#assistant`, b202), serveur simulé, rien n'est envoyé : `?rapport=absent` (fonction pas installée),
  `?rapport=panne` (elle répond une erreur), `?rapport=incomplet` (installée mais il manque la base, la clé de l'IA, le mail, le
  minuteur), `?rapport=sansia` (l'IA ne répond pas : chiffres seuls), `?rapport=echec` (le mail ne part pas).
  Automatismes (`#auto`, b203), état inventé : `?auto=ancien` (base pas à jour), `?auto=echec` (dernier rapport raté),
  `?auto=sansrapport` (minuteur du rapport pas installé), `?auto=sansserveur` (interrupteur serveur pas encore déployé).
- http://localhost:8810/__test/syntaxe.html : syntaxe des scripts de l'admin (sans Node) + `tests/admin.test.js`
  (le même contrôle que la CI : chaque lien du menu a sa section, son titre et son code ; versions identiques ;
  protections des envois présentes). En cas de faute de syntaxe, la page indique les lignes en cause.
