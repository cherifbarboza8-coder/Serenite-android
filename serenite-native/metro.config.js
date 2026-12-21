// Sur le web, expo-location est remplacé par une version qui parle directement au navigateur
// (délais, erreurs remontées) : l'originale peut attendre indéfiniment sur mobile.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');
const config = getDefaultConfig(__dirname);
const webLocation = path.resolve(__dirname, 'src/shims/expo-location.web.ts');
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === 'expo-location') return { type: 'sourceFile', filePath: webLocation };
  return (upstream ?? context.resolveRequest)(context, moduleName, platform);
};
module.exports = config;
