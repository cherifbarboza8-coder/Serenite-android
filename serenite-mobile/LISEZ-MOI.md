# Sérénité mobile (Android + iOS)

L'application charge le site publié (https://sereniteapp.com) et ajoute ce que le navigateur ne sait pas faire :

- **suivi GPS écran verrouillé** pendant un trajet partagé (notification permanente sur Android, mode arrière-plan sur iOS) ;
- **écran hors connexion** avec les numéros d'urgence (112, 17, 15, 18, SMS 114) appelables sans Internet ;
- bouton retour Android, écran de démarrage et barre d'état aux couleurs de Sérénité.

Identifiant : `app.serenite.france` (Android et iOS). Version 3.1 (code 5).
Le code est maintenant en clair dans `serenite-mobile/` (plus de zip) ; toute la configuration est à la source.

## Compiler (GitHub Actions)

Onglet **Actions** du dépôt, puis **Run workflow** :

- **Android** : `serenite-apk-test` (APK à installer directement) et `serenite-android-signe` (AAB pour Google Play), signés avec la clé existante (secrets `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_PASSWORD`, inchangés).
- **iOS** : `serenite-ios-simulateur` (appli pour le simulateur iPhone). La compilation pour l'App Store se lance automatiquement dès que les secrets Apple ci-dessous existent.

Chaque envoi sur une branche `claude/...` relance aussi les deux compilations.

## Publier sur l'App Store

Il faut un compte Apple Developer (99 $/an). Ensuite, dans Settings > Secrets and variables > Actions :

| Secret | Contenu |
|---|---|
| `IOS_CERT_P12_BASE64` | certificat « Apple Distribution » exporté en .p12, converti en base64 |
| `IOS_CERT_PASSWORD` | mot de passe du .p12 |
| `IOS_PROFILE_BASE64` | profil de provisionnement App Store pour `app.serenite.france`, en base64 |
| `IOS_PROFILE_NAME` | nom exact de ce profil |
| `IOS_TEAM_ID` | identifiant d'équipe Apple (10 caractères) |

L'IPA produite (`serenite-ios-app-store`) s'envoie avec l'application Transporter (Mac) ou App Store Connect.

**À savoir pour la validation Apple** : Apple refuse les applis qui ne sont qu'un site dans une coque (règle 4.2). Les fonctions natives ci-dessus aident ; plus l'appli en ajoute (alerte SOS native, notifications), plus la validation est sûre. Il faudra aussi justifier la localisation « toujours » avec une vidéo du trajet partagé.

## Google Play

La localisation en arrière-plan exige, dans la Play Console, la déclaration « Localisation en arrière-plan » avec une courte vidéo montrant le trajet partagé et la notification.

## Côté site (Lovable)

Le suivi écran verrouillé ne marche que si le site appelle le module natif quand il tourne dans l'appli :

```js
import { registerPlugin, Capacitor } from '@capacitor/core';
const BackgroundGeolocation = registerPlugin('BackgroundGeolocation');
if (Capacitor.isNativePlatform()) {
  const id = await BackgroundGeolocation.addWatcher(
    { backgroundTitle: 'Trajet partagé en cours', backgroundMessage: 'Sérénité partage votre position', requestPermissions: true, stale: false, distanceFilter: 20 },
    (pos, err) => { if (pos) envoyerPosition(pos.latitude, pos.longitude); }
  );
  // à l'arrivée ou à l'arrêt du partage :
  await BackgroundGeolocation.removeWatcher({ id });
}
```

## Avec Android Studio / Xcode

`npm install`, `npx cap sync`, puis `npx cap open android` ou `npx cap open ios` (Mac uniquement, `pod install` dans `ios/App`).
