// Ajoute la clé Google Maps (Android) au moment de la compilation, sans l'écrire dans le dépôt.
// Sans clé, l'appli Android garde la carte OpenStreetMap ; l'iPhone utilise Plans (Apple), sans clé.
module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_ANDROID_KEY || '';
  return {
    ...config,
    plugins: [...(config.plugins || []), ['react-native-maps', key ? { androidGoogleMapsApiKey: key } : {}]],
    extra: { ...(config.extra || {}), googleMapsAndroid: Boolean(key) },
  };
};
