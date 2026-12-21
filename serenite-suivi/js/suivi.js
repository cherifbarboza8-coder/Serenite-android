var SUPABASE_URL = 'https://rnrfenhyrxppzfuaptaj.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_Ztl-xmkSiIF7KrEtHm_3tA_WoMnHvex';
  var token = (location.pathname.split('/suivi/')[1] || new URLSearchParams(location.search).get('t') || '').replace(/[^a-f0-9]/gi, '');

  var map = L.map('map', { zoomControl:false }).setView([46.6, 2.4], 5);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom:19, subdomains:'abcd', attribution:'© OpenStreetMap © CARTO' }).addTo(map);
  var meM = null, destM = null, line = null, first = true;
  var $ = function (id) { return document.getElementById(id); };

  function ago(iso) {
    var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return 'à l’instant';
    if (s < 3600) return 'il y a ' + Math.round(s / 60) + ' min';
    return 'il y a ' + Math.floor(s / 3600) + ' h ' + Math.round((s % 3600) / 60) + ' min';
  }
  function esc(t) { var d = document.createElement('div'); d.textContent = t || ''; return d.innerHTML; }

  function render(t) {
    var st = $('status');
    if (!t) { st.className = 'status off'; st.textContent = 'Lien invalide'; $('title').textContent = 'Ce lien de suivi n’existe pas'; $('sub').textContent = 'Vérifiez le lien reçu.'; return false; }
    if (t.status === 'expired') { st.className = 'status off'; st.textContent = 'Lien expiré'; $('title').textContent = 'Ce trajet n’est plus partagé'; $('sub').textContent = 'Les trajets restent visibles 2 heures après leur fin.'; return false; }
    var who = t.traveler_name ? esc(t.traveler_name) : 'Votre proche';
    if (t.status === 'active') { st.className = 'status live'; st.textContent = 'En direct'; $('title').innerHTML = who + ' est en route'; }
    else if (t.status === 'arrived') { st.className = 'status done'; st.textContent = 'Arrivé(e) ✓'; $('title').innerHTML = who + ' est bien arrivé(e)'; }
    else { st.className = 'status done'; st.textContent = 'Partage arrêté'; $('title').innerHTML = who + ' a arrêté le partage'; }
    $('sub').innerHTML = t.destination_label ? 'Destination : ' + esc(t.destination_label) : '';

    if (t.dest_lat != null) {
      var d = [t.dest_lat, t.dest_lng];
      if (!destM) destM = L.marker(d, { icon: L.divIcon({ className:'', html:'<div class="flag">🏁</div>', iconSize:[24,24], iconAnchor:[4,22] }) }).addTo(map); else destM.setLatLng(d);
    }
    if (line) map.removeLayer(line);
    if (t.path && t.path.length > 1) line = L.polyline(t.path, { color:'#1E5B54', weight:4, opacity:.8 }).addTo(map);
    if (t.last) {
      var ll = [t.last.lat, t.last.lng];
      if (!meM) meM = L.marker(ll, { icon: L.divIcon({ className:'', html:'<div class="me"></div>', iconSize:[18,18], iconAnchor:[9,9] }) }).addTo(map); else meM.setLatLng(ll);
      if (first) { map.setView(ll, 16); first = false; } else if (t.status === 'active') map.panTo(ll);
      var stale = t.status === 'active' && (Date.now() - new Date(t.last.at).getTime()) > 5 * 60 * 1000;
      $('fresh').innerHTML = (stale ? '<span class="warn">Dernière position ' + ago(t.last.at) + ' : son téléphone n’envoie plus sa position (réseau, batterie ?). Essayez de l’appeler.</span>' : 'Dernière position ' + ago(t.last.at));
      $('nav').href = 'https://www.google.com/maps/search/?api=1&query=' + t.last.lat + ',' + t.last.lng;
      $('actions').hidden = false;
    } else {
      $('fresh').textContent = 'En attente de la première position…';
      if (first && t.dest_lat != null) { map.setView([t.dest_lat, t.dest_lng], 14); }
    }
    return t.status === 'active';
  }

  function load() {
    if (token.length < 32) { render(null); return; }
    fetch(SUPABASE_URL + '/rest/v1/rpc/get_shared_trip', {
      method: 'POST',
      headers: { 'Content-Type':'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY },
      body: JSON.stringify({ p_token: token })
    }).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (t) { if (render(t)) setTimeout(load, 10000); })
      .catch(function () { $('fresh').textContent = 'Connexion difficile, nouvel essai…'; setTimeout(load, 15000); });
  }
  load();
