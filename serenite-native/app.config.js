// Clé Google Maps (Android). Elle finit de toute façon dans l'APK : elle est donc limitée, dans Google Cloud,
// à l'appli app.serenite.france signée avec la clé Sérénité et au seul « Maps SDK for Android ».
// Un secret GitHub GOOGLE_MAPS_ANDROID_KEY, s'il existe, la remplace. L'iPhone utilise Plans (Apple), sans clé.
const ANDROID_MAPS_KEY = 'AIzaSyAIavcAqt5BKS3R6np7fjYcrHpajRP5Lck';
module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_ANDROID_KEY || ANDROID_MAPS_KEY;
  return {
    ...config,
    plugins: [...(config.plugins || []), ['react-native-maps', key ? { androidGoogleMapsApiKey: key } : {}], './plugins/withKeepRules'],
    extra: { ...(config.extra || {}), googleMapsAndroid: Boolean(key) },
  };
};
