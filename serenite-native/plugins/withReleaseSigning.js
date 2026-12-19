// Signe la version Android « release » avec la clé Sérénité existante.
// La clé n'est jamais dans le dépôt : la CI la restaure dans android/app/signing.keystore
// et fournit les mots de passe via KS_PASS et KEY_PASS.
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_SIGNING = `
        release {
            if (file("signing.keystore").exists()) {
                storeFile file("signing.keystore")
                storePassword System.getenv("KS_PASS")
                keyAlias "serenite"
                keyPassword System.getenv("KEY_PASS")
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes('signing.keystore')) {
      src = src.replace(/signingConfigs\s*\{/, (m) => m + RELEASE_SIGNING);
      // Dans buildTypes.release, utiliser la clé Sérénité quand elle est présente.
      src = src.replace(
        /(release\s*\{[^}]*?)signingConfig\s+signingConfigs\.debug/,
        '$1signingConfig file("signing.keystore").exists() ? signingConfigs.release : signingConfigs.debug'
      );
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
