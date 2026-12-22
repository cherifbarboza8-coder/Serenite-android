// Fond de carte commun (suivi des proches, espace agents) : OpenFreeMap, sans clé ni compte.
// Si l'appareil ne sait pas afficher ce fond (pas de WebGL), on passe aux images OpenStreetMap.
window.fondCarte = function (map) {
  map.setMaxZoom(19);
  map.attributionControl.setPrefix(false).setPosition('topright');
  var webgl = false;
  try { var c = document.createElement('canvas'); webgl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) {}
  if (webgl && window.maplibregl && L.maplibreGL) {
    try {
      L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/liberty' }).addTo(map);
      map.attributionControl.addAttribution('<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
      return;
    } catch (e) {}
  }
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin', attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
};
