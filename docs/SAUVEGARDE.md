# Sauvegarde de la base (audit 13, D35 ligne 6)

**Chaque nuit à 3 h 30**, GitHub fait une copie complète de la base Supabase avec la méthode officielle de Supabase : les rôles, le schéma et toutes les données, comptes compris. Il **chiffre la copie avec la clé publique** `scripts/rt-backup-public.pem` et l'envoie dans Cloudflare R2, dossier `quotidien/`. Seule la clé privée, rangée sur la clé USB « CLEMENT », peut la relire : jamais sur le Mac, jamais sur GitHub. Rien de lisible n'apparaît dans les journaux GitHub (le dépôt est public).

Pas dans la copie : les **fichiers** des espaces de stockage (PDF importés, photos de la boutique, archives comptables). Les archives comptables ont leur propre copie (D33, SITE ADMIN). Les secrets du coffre (Vault), comme `rt_cron_nouveautes`, ne se relisent pas dans un autre projet : il faut les reposer après une restauration.

## Mise en place (Clément, une fois, environ 15 min)
1. Cloudflare › R2 › créer le bucket `rt-sauvegardes` (offre gratuite : 10 Go). Règle de cycle de vie : supprimer les objets de plus de 90 jours, soit 90 copies quotidiennes.
2. R2 › Gérer les jetons d'API › créer un jeton **« Object Read & Write »** limité au bucket `rt-sauvegardes`. Noter l'adresse S3 du compte, l'identifiant et la clé secrète.
3. Supabase › projet de production › Connect › « Session pooler » : la « Connection string » (URI) avec le mot de passe de la base. Faire de même pour la **base d'essai** (REFEREE TRACKER - ESSAI).
4. GitHub › dépôt referee.tracker › Settings › Secrets and variables › Actions : ajouter `SUPABASE_DB_URL` (production), `SUPABASE_DB_URL_ESSAI` (base d'essai), `R2_ENDPOINT`, `R2_BUCKET` (= rt-sauvegardes), `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. Jamais dans le chat.
5. Actions › « Sauvegarde quotidienne » › Run workflow, essai = **oui** : essai de restauration de bout en bout sur la base d'essai (voir plus bas). Il doit finir en vert.
6. Actions › « Sauvegarde quotidienne » › Run workflow, essai = non : vérifier que 3 fichiers `rt-AAAA-MM-JJ.*` apparaissent dans R2.
Tant que les secrets ne sont pas posés, la tâche se termine sans rien faire.
7. **Le jour de l'ouverture** : GitHub › Settings › Secrets and variables › Actions › onglet **Variables** : `SAUVEGARDE_OBLIGATOIRE` = `oui`. Dès lors, un secret manquant fait ÉCHOUER la tâche (croix rouge et mail de GitHub) au lieu de la laisser verte sans rien sauvegarder.

## Essai de restauration automatique (essai = oui)
GitHub copie la **base d'essai** (jamais la production : le job le vérifie), puis la chiffre avec une clé jetable créée pour l'occasion. Il vérifie qu'une copie abîmée est refusée, déchiffre la bonne et la restaure dans une base Supabase neuve lancée sur sa machine. Il compare enfin le nombre de lignes de chaque table et des comptes. Rien n'est envoyé dans R2. À relancer tous les 3 mois, et après chaque grosse mise à jour de Supabase.

## Restauration d'une vraie sauvegarde (Clément, avec la clé USB)
Outil sur le Mac, une fois : `brew install libpq` (fournit `psql`).
1. Télécharger depuis R2 les 3 fichiers d'une même date dans un dossier.
2. Brancher la clé USB, puis vérifier sans rien écrire : `bash scripts/restaurer.sh <dossier> <AAAA-MM-JJ> /Volumes/CLEMENT/<clé privée>.pem`.
3. Pour restaurer : créer un **projet Supabase neuf**, puis `bash scripts/restaurer.sh <dossier> <AAAA-MM-JJ> /Volumes/CLEMENT/<clé privée>.pem "<Connection string du projet neuf>"`. Le script refuse la base de production. Tout se fait dans une seule transaction : en cas d'erreur, rien n'est gardé.
4. Ensuite : redéployer les fonctions, reposer les secrets (Edge Functions et Vault), changer l'adresse du projet dans l'app, le site et les moteurs. Voir aussi la fiche « Que faire si l'app, la base ou un moteur tombe ».
