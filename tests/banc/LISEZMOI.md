# Banc local (b199)

Faire tourner l'app sans compte ni vraie base : saison inventée (arbitre fictif « Alex Martin »), aucune donnée réelle,
aucun appel à Supabase ni au moteur Google (tout est répondu par `faux-serveur.js`). Le dossier `tests/` n'est jamais publié.

Lancer (PowerShell, depuis la racine du dépôt) :

    powershell -ExecutionPolicy Bypass -File tests/banc/serveur.ps1 -Racine . -Banc tests/banc -Port 8792

Sur Mac (b228) :

    node tests/banc/serveur.mjs 8792

Puis ouvrir :
- http://localhost:8792/banc.html : l'app avec le faux serveur (ajouter `?sans_hotel=1` pour une saison sans nuit d'hôtel) ;
- http://localhost:8792/__test/banc.html puis, dans la console, `await lancerTest("virement.test.js")` : les tests Node
  exécutés dans le navigateur (utile quand Node n'est pas installé).

Le faux serveur désactive le cache hors ligne (service worker) pour toujours charger le code tout juste modifié.

## Contrôle des dimensions (b199)
Sur /banc.html, charger tests/banc/audit-responsive.js puis rtAuditDims("nom") : page trop large, élément qui sort de l'écran, texte coupé, petite cible au doigt. Lancé à 320, 360, 375, 414, 768, 1024 et 1440 px le 05/12/2026.

## Arbitre d'un autre comité (b204)
- http://localhost:8792/banc.html?zone=CD35-BRE : le faux arbitre est rattaché au comité CD35 et à la ligue BRE (sans paramètre : CD67 / LRGEB).
  Dans Argent, la carte « Ton comité : montants à renseigner » apparaît ; ce qu'elle enregistre est gardé en mémoire
  (`window.__banc.tables.baremes_proposes`) et tout ce que l'app envoie est noté dans `window.__banc.ecritures`.
- Pour jouer un comité ou une ligue déjà connus de l'admin, remplir la configuration avant d'ouvrir Argent, par exemple :
  `window.__banc.tables.config_globale.push({ cle: "pub.baremes", valeur: { cd35: { designe: { "Séniors": 33 } }, jours_mois: { bre: 20 } } })`
  (comité connu : seule la question de la ligue reste ; les deux connus : plus de carte).
- `await lancerTest("bareme.test.js")` vérifie ce que la carte envoie (délai, jour fixe du mois suivant, calendrier de périodes).
- Le calcul des montants et des dates se fait dans le moteur, qui n'est pas dans ce dépôt : ses essais sont rangés avec lui.

## Formule Découverte (b239)
- http://localhost:8792/banc.html?formule=decouverte : l'app vue par une personne en gratuit. `&otm=1` : OTM seul. `&abonne=1` : fin d'un abonnement.
  `?formule=essentiel` (ou `pro`, `elite`, `lecture_seule`) : les autres formules.
  `&neuf=1` : compte neuf, en Découverte dès l'inscription (aucun écran « Ton essai est terminé »).
  `?formule=otm_table` (ou `otm_table_pro`) : gamme OTM Tracker ; les matchs d'arbitre restent listés, leur détail est fermé. `&otm=1` : OTM seul.
  Le faux serveur n'envoie que la date des matchs réduits ; leur club s'appelle « SECRET » : ce mot ne doit apparaître nulle part dans l'app.

## Moteur lent, moteur muet, pannes (b205)
- http://localhost:8792/banc.html?moteur_lent=6000 : le faux moteur met 6 secondes à répondre (valeur en millisecondes). Sert à voir ce que
  l'arbitre a sous les yeux pendant l'attente. `?moteur_panne=1` : le moteur ne répond jamais.
- Les appels aux fonctions de la base sont notés dans `window.__banc.rpc` (nom et contenu) : on y lit ce que l'app envoie comme
  mesures techniques (`rt_telemetrie` : erreurs, fermeture anormale).
- La saison inventée contient deux matchs de coupe (« CPE U15M T2 1/8ème », « CPE CMUT. SM - 1er ») pour vérifier l'étiquette.
- `await lancerTest("retours.test.js")` : étiquette de coupe sur les libellés réels, témoin de fermeture anormale.

## Première connexion (b279)
- http://localhost:8792/banc.html?premiere=arbitre (ou `?premiere=otm`) : quelqu'un qui vient de s'inscrire sur le site. L'app doit montrer deux réglages
  (convocations, notifications), puis la visite guidée, et ne jamais ouvrir « Mets ta fiche à jour ».
