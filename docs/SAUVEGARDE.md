# Sauvegarde de la base (audit 13)

**Chaque dimanche à 3 h 30**, GitHub fait une copie complète de la base Supabase (toutes les tables de l'app, les comptes, les tâches planifiées), la **chiffre avec la clé publique** du dossier `scripts/` et l'envoie dans Cloudflare R2. Seule la clé privée, rangée sur la clé USB « CLEMENT », peut la relire. Rien de lisible n'apparaît dans les journaux GitHub (le dépôt est public).

## Mise en place (Clément, une fois, ≈ 15 min)
1. Cloudflare › R2 › créer le bucket `rt-sauvegardes` (offre gratuite : 10 Go). Règle de cycle de vie : supprimer les objets de plus de 180 jours.
2. R2 › Gérer les jetons d'API › créer un jeton **« Object Read & Write »** limité au bucket `rt-sauvegardes`. Noter l'adresse S3 du compte, l'identifiant et la clé secrète.
3. Supabase › Project Settings › Database › « Connection string » (URI, mode « Session pooler »), avec le mot de passe de la base.
4. GitHub › dépôt referee.tracker › Settings › Secrets and variables › Actions : ajouter `SUPABASE_DB_URL`, `R2_ENDPOINT`, `R2_BUCKET` (= rt-sauvegardes), `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. Jamais dans le chat.
5. Actions › « Sauvegarde hebdomadaire » › Run workflow : vérifier qu'il finit en vert et que 3 fichiers `rt-AAAA-MM-JJ.*` apparaissent dans R2.
Tant que les secrets ne sont pas posés, la tâche se termine sans rien faire.

## Restauration de test (la première fois, puis tous les 3 mois)
1. Créer un **projet Supabase de test** séparé (gratuit) ; récupérer sa « Connection string ».
2. Télécharger depuis R2 les 3 fichiers d'une même date dans un dossier.
3. Brancher la clé USB, puis :
   `bash scripts/restaurer.sh <dossier> <AAAA-MM-JJ> /Volumes/CLEMENT/<clé privée>.pem` → déchiffre et vérifie l'empreinte, sans rien écrire.
   `bash scripts/restaurer.sh <dossier> <AAAA-MM-JJ> /Volumes/CLEMENT/<clé privée>.pem "<URL du projet de TEST>"` → restaure dans le projet de test (le script refuse la base de production).
4. Contrôler dans le projet de test : nombre de matchs, de profils, d'abonnements identiques à la production ce jour-là. Noter la date du test dans JOURNAL.md.
Outils sur le Mac : `brew install postgresql@17` (pour pg_restore).

## En cas de perte de la base de production
Créer un nouveau projet Supabase, restaurer la dernière sauvegarde (étape 3 avec l'URL du nouveau projet), redéployer les fonctions, reposer les secrets, puis changer l'adresse du projet dans l'app. Voir aussi la fiche « Que faire si l'app, la base ou un moteur tombe ».
