# App pour Google Play et l'App Store (coquille Capacitor)

Les fichiers de l'app sont copiés dans `www/`, puis embarqués. Rien ici n'est publié sur app.referee-tracker.fr (`.assetsignore`).

- Première fois : `npm ci`
- Après chaque changement de l'app : `npm run sync -- android`
- Ouvrir dans Android Studio : `npm run android`

À savoir :
- `server.hostname` = app.referee-tracker.fr : les fonctions serveur refusent `https://localhost`. Ne pas le changer après publication, les arbitres perdraient leur session.
- Notifications : ajouter `@capacitor/push-notifications` seulement quand `google-services.json` existe, sinon l'app plante en les activant. Déployer avant la version stores de la fonction `push`.
- `appId` est définitif une fois l'app publiée.
- `google-services.json` et la clé de signature ne vont jamais dans ce dépôt.
