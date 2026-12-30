# Banc local de l'administration (b200, menu par modules depuis b203, « À faire » et Paramètres depuis b205)

Faire tourner admin.html sans compte ni vraie base : 6 arbitres INVENTÉS (Alex, Sam, Lou, Jules, Eden, Camille),
aucune donnée réelle, aucun appel à Supabase, Google ou Anthropic (tout est répondu par `faux-admin.js`).
Le dossier `tests/` n'est jamais publié (voir `.assetsignore`).

Lancer sur Mac (Node, depuis la racine du dépôt) :

    node tests/banc-admin/serveur.mjs 8810

Lancer sur Windows (PowerShell, depuis la racine du dépôt) :

    powershell -ExecutionPolicy Bypass -File tests/banc-admin/serveur.ps1 -Racine . -Port 8810

Puis ouvrir :
- http://localhost:8810/banc-admin.html : l'admin connectée (double authentification simulée) ;
  `?lent=300` ajoute 300 ms à chaque réponse (pour voir les chargements), `?vide=1` = base vide (0 arbitre) ;
  dans la console, `window.__banc.appels` liste les appels faits et `window.__banc.envois` les messages « envoyés ».
  Page Référencement (`#seo`, b201), chiffres inventés : `?seo=non` (pas relié à Google), `?seo=erreur` (Google refuse,
  derniers chiffres affichés), `?seo=inconnue` (fonction serveur pas encore déployée), `?seo=absent` (le site ne publie
  pas sa fiche), `?seo=pb` (fiche avec des problèmes).
  Rapport automatique (`#synthese`, b202), serveur simulé, rien n'est envoyé : `?rapport=absent` (fonction pas installée),
  `?rapport=panne` (elle répond une erreur), `?rapport=incomplet` (installée mais il manque la base, la clé de l'IA, le mail, le
  minuteur), `?rapport=sansia` (l'IA ne répond pas : chiffres seuls), `?rapport=echec` (le mail ne part pas).
  Automatismes (`#auto`, b203), état inventé : `?auto=ancien` (base pas à jour), `?auto=echec` (dernier rapport raté),
  `?auto=sansrapport` (minuteur du rapport pas installé), `?auto=sansserveur` (interrupteur serveur pas encore déployé).
  Liste « À faire » (`#accueil`, b205) : elle rassemble les points de tous les modules ; `?services=plein` (un service gratuit à 86 %),
  `?services=panne` (lecture des services en panne : « Non vérifié : Services »), `?seo=pb` (problèmes sur le site vitrine),
  `?auto=echec` puis allumer le rapport dans `#auto` (un automatisme en échec). « Plus tard » se range dans le navigateur
  (`localStorage.rt_admin_plus_tard`).
  Paramètres (`#config`, b205) : les réglages s'enregistrent vraiment dans le banc (valeur et historique) ; `#config/admin.seuils`
  ouvre un réglage précis ; `?cfg=ancien` = le serveur d'aujourd'hui (il refuse « Application des arbitres » et « Seuils d'alerte »,
  état des clés inconnu) ; `?seuils=court` = des seuils déjà enregistrés (moteur en retard dès 40 min, 14 jours sans convocation).
  Abonnements et Comptabilité (`#abos`, `#compta`, b212) : `?abos=oui` = la vente et Stripe sont branchés (sinon absents, comme en vrai).
  Chiffre d'affaires (`#ca`, b231 ; Pennylane simulé : `?pennylane=oui` actif, `?pennylane=panne` erreur, sinon pas de clé) : avec `?abos=oui`, faux livre Stripe sur 12 mois (formules, Fondateur, Soutien, boutique, avoir) ; sans, la boutique seule.
  Qonto (`#finance`, `#connexions`, `#ca`) simulé : `?qonto=oui` = relié en lecture seule, `?qonto=cles` = clés posées mais accord pas donné, `?qonto=panne` = illisible, sinon rien n'est relié. Retour de Qonto : `?code=bon&state=qonto-essai` (tout autre code est refusé).
  Boutique (b212, `faux-boutique.js`) : commandes, achats, SAV, stock et produits inventés ; les gestes marchent en mémoire.
  `?boutique=absente` = le serveur d'aujourd'hui (boutique pas installée) ; `?boutique=vide` = installée, sans commande.
  Assistant (`#assistant`, b213) : fausse IA, aucun appel réel. Elle choisit une recherche d'après un mot de la question (ticket, moteur,
  paiement, commande, arbitre) et répond en recopiant ce qu'elle a REÇU : pratique pour vérifier qu'aucun vrai nom ne part. Pour viser un
  outil précis, écrire par exemple `{"outil":"proposer_note","entree":{"arbitre":"ARB-1","texte":"Essai"}}`. `window.__banc.ia` = dernière
  demande envoyée ; `?ia=ancien` = le serveur d'aujourd'hui (pas de conversation), `?ia=panne` = IA indisponible.
  Robot des factures RT Compta (`#compta`, b234) : dépenses inventées arrivées par mail (validée, à vérifier, justificatif TopTex hors totaux) ; `?robot=muet` (plus de passage depuis 3 jours, archive en échec), `?robot=absent` (pas installé).
  Lot A (b236) : fiche arbitre « Changer l'adresse de connexion » et « Exporter ses données (RGPD) », tickets triés par échéance, « Essayer un code » (Codes promos), « Renvoyer la facture » (Registre des pièces, commande) ; `?envoi=gros` = 260 destinataires (au-delà de la limite de 200 : refusé). Rien ne part (`window.__banc.envois`).
  Lot B/C (b236) : Abonnements « Résilier son abonnement au mois » et « Rembourser sur sa dernière facture » ; Service client « Envoyer la réponse » (historique dans la demande) ; Arbitres : cases à cocher + actions groupées ; Moteurs : « Erreurs des 7 derniers jours » + « Relancer », badge « à mettre à jour ».
  Contrôle d'affichage (b221), À FAIRE avant chaque envoi, à 1280, 800 et 375 px : dans la console, `await rtControle()`.
  Il passe toutes les pages : page vide, texte technique (« undefined »), chargement bloqué, éléments coupés à droite, et vérifie
  qu'avec la fiche latérale ouverte rien ne passe devant elle. `problemes` vide = tout va bien.
  Douchette sans matériel : dans l'Atelier, taper `TT-G7H8J9-1` (pièce) ou `TT-K1L2M3` (colis) dans la case « Douchette ».
- http://localhost:8810/__test/syntaxe.html : syntaxe des scripts de l'admin (sans Node) + `tests/admin.test.js`
  (le même contrôle que la CI : chaque lien du menu a sa section, son titre et son code ; versions identiques ;
  protections des envois présentes). En cas de faute de syntaxe, la page indique les lignes en cause.

Compter les demandes : `__appels` dans la console donne chaque demande au serveur (heure, nom, durée) ; `&lent=300` ajoute 300 ms à chaque réponse.
