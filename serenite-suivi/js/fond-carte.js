// Fond de carte commun (suivi des proches, espace agents) : OpenFreeMap, sans clé ni compte.
// Pas de WebGL, ou OpenFreeMap en panne : on passe aux images OpenStreetMap.
window.fondCarte = function (map) {
  map.setMaxZoom(19);
  map.attributionControl.setPrefix(false).setPosition('topright');
  var OSM = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  var OFM = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>';
  function secours() { L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin' }).addTo(map); }
  map.attributionControl.addAttribution(OSM);
  var webgl = false;
  try { var c = document.createElement('canvas'); webgl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) {}
  if (!webgl || !window.maplibregl || !L.maplibreGL) return secours();
  try {
    var fond = L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/liberty' }).addTo(map);
    map.attributionControl.addAttribution(OFM);
    var pret = false, change = false;
    var gl = fond.getMaplibreMap();
    var remplacer = function () {
      if (pret || change) return;
      change = true;
      map.removeLayer(fond);
      map.attributionControl.removeAttribution(OFM);
      secours();
    };
    gl.on('load', function () { pret = true; });
    gl.on('error', function () { if (!gl.isStyleLoaded()) setTimeout(remplacer, 0); });
    setTimeout(remplacer, 12000);
  } catch (e) { secours(); }
};
