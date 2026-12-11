# App pour Google Play et l'App Store (coquille Capacitor)

Les fichiers de l'app sont copiés dans `www/`, puis embarqués. Rien ici n'est publié sur app.referee-tracker.fr (`.assetsignore`).

- Première fois : `npm ci`
- Après chaque changement de l'app : `npm run sync`
- Ouvrir le projet : `npm run android` (Android Studio) ou `npm run ios` (Xcode)

La copie et le numéro de version (`…-b215` devient `1.0.215`) sont automatiques. Un nouveau fichier de l'app s'ajoute dans `copier-app.mjs`.

## À savoir
- `appId` (fr.refereetracker.app) est définitif une fois l'app publiée.
- Adresse interne : `https://app.referee-tracker.fr` sur Android (les fonctions serveur refusent `https://localhost`), `capacitor://localhost` sur iPhone. Ne pas les changer après publication : les arbitres perdraient leur session.
- Version trop ancienne : ligne `pub.stores` de `config_globale`, par exemple `{"min_build": 215, "lien_android": "https://play.google.com/store/apps/details?id=fr.refereetracker.app", "lien_ios": "https://apps.apple.com/…"}`. Sans cette ligne, personne n'est bloqué.

## Le jour où les notifications sont branchées
1. Fichiers Firebase (`android/app/google-services.json`) et clé Apple prêts, fonction `push` version stores déployée avant tout essai.
2. `npm i @capacitor/push-notifications` (pas avant : sans Firebase, l'app Android plante en activant les notifications).
3. Dans `capacitor.config.json`, ajouter `"plugins": {"PushNotifications": {"presentationOptions": ["badge", "sound", "banner", "list"]}}`.
4. Dans Xcode : Signing & Capabilities, « Push Notifications ». Le code de réception est déjà dans `AppDelegate.swift`.

## Signature Android
Créer la clé une seule fois, copie sur la clé USB, jamais dans ce dépôt. Puis `android/keystore.properties` :

    storeFile=/chemin/vers/la/cle.jks
    storePassword=…
    keyAlias=…
    keyPassword=…
