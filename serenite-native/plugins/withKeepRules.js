// R8 (activé par défaut en version de production) supprimait la base Room de WorkManager :
// l'appli plantait au démarrage (« Failed to create an instance of WorkDatabase »). On garde ces classes.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const RULES = `
# Sérénité : WorkManager / Room (plantage au démarrage sinon)
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class androidx.work.impl.** { *; }
-keep class androidx.work.** { *; }
-keep class androidx.startup.** { *; }
-dontwarn androidx.work.**
`;

module.exports = (config) =>
  withDangerousMod(config, ['android', async (cfg) => {
    const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
    const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (!cur.includes('Sérénité : WorkManager')) fs.writeFileSync(file, cur + RULES);
    return cfg;
  }]);
