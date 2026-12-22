const { createClient } = window.supabase;
const sb = createClient('https://rnrfenhyrxppzfuaptaj.supabase.co', 'sb_publishable_Ztl-xmkSiIF7KrEtHm_3tA_WoMnHvex');
const $ = (s) => document.querySelector(s);
const app = $('#app');
const esc = (t) => { const d = document.createElement('div'); d.textContent = t ?? ''; return d.innerHTML; };
const ORGS = { police_nationale:'Police nationale', gendarmerie:'Gendarmerie', police_municipale:'Police municipale', gpsr:'Sûreté RATP (GPSR)', suge:'Sûreté SNCF (SUGE)', pompiers:'Sapeurs-pompiers', autre:'Autre service' };
const CATS = { harcelement:'Harcèlement', agression:'Agression', vol:'Vol', pickpocket:'Pickpockets', arrache:'Vol à l’arraché', arnaque:'Arnaque, faux agent', frotteur:'Attouchements, frotteur', exhibition:'Exhibition', insultes:'Insultes, menaces', bagarre:'Bagarre', eclairage:'Zone mal éclairée', suivi:'Personne suivie', accident:'Accident', suspect:'Comportement suspect', autre:'Autre', peur_adulte:'Enfant : un adulte lui a fait peur', embete:'Enfant : embêté ou volé', endroit_peur:'Enfant : endroit qui fait peur' };
const ago = (iso) => { const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : `il y a ${Math.floor(m/60)} h ${m%60} min`; };

$('#logout').onclick = async () => { await sb.auth.signOut(); location.reload(); };

async function route() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return loginView();
  $('#logout').hidden = false;
  const { data: agent } = await sb.from('agents').select('*').eq('user_id', session.user.id).maybeSingle();
  if (!agent) return requestView();
  if (agent.status === 'pending') return app.innerHTML = `<div class="card narrow"><h1>Demande en cours</h1><p class="muted">Votre demande (${esc(ORGS[agent.organization])}, ${esc(agent.unit)}) est en cours de vérification par l’équipe Sérénité. Nous pourrons vous contacter à ${esc(agent.pro_email)}.</p></div>`;
  if (agent.status === 'rejected') return app.innerHTML = `<div class="card narrow"><h1>Accès non accordé</h1><p class="muted">Votre demande n’a pas été validée. Contactez l’équipe Sérénité depuis votre adresse professionnelle.</p></div>`;
  dashboard(agent);
}

function loginView(signup = false) {
  app.innerHTML = `<div class="card narrow">
    <h1>${signup ? 'Créer un compte' : 'Connexion agents'}</h1>
    <p class="muted">Réservé aux forces de sécurité et de secours. Chaque accès est vérifié par l’équipe Sérénité.</p>
    <label>E-mail</label><input id="email" type="email" autocomplete="email">
    <label>Mot de passe</label><input id="pwd" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}">
    <div class="row" style="margin-top:18px"><button id="go">${signup ? 'Créer le compte' : 'Se connecter'}</button>
    <button class="ghost" id="switch">${signup ? 'J’ai déjà un compte' : 'Créer un compte'}</button></div>
    <div class="err" id="err"></div></div>`;
  $('#switch').onclick = () => loginView(!signup);
  $('#go').onclick = async () => {
    const email = $('#email').value.trim(), password = $('#pwd').value;
    const r = signup ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href } }) : await sb.auth.signInWithPassword({ email, password });
    if (r.error) return $('#err').textContent = r.error.message.includes('Invalid login') ? 'E-mail ou mot de passe incorrect.' : r.error.message;
    if (signup && !r.data.session) return $('#err').textContent = 'Confirmez votre e-mail avec le lien reçu, puis connectez-vous.';
    route();
  };
}

function requestView() {
  app.innerHTML = `<div class="card narrow">
    <h1>Demande d’accès</h1>
    <p class="muted">Indiquez votre service. L’équipe Sérénité vérifie chaque demande auprès de l’adresse professionnelle donnée.</p>
    <label>Nom et prénom</label><input id="name">
    <label>Service</label><select id="org">${Object.entries(ORGS).map(([k,v]) => `<option value="${k}">${v}</option>`).join('')}</select>
    <label>Unité, brigade ou caserne</label><input id="unit" placeholder="Ex. Commissariat de Saint-Germain-en-Laye">
    <label>E-mail professionnel</label><input id="pro" type="email" placeholder="prenom.nom@interieur.gouv.fr">
    <div style="margin-top:18px"><button id="send">Envoyer la demande</button></div>
    <div class="err" id="err"></div></div>`;
  $('#send').onclick = async () => {
    const { error } = await sb.from('agents').insert({ full_name: $('#name').value.trim(), organization: $('#org').value, unit: $('#unit').value.trim(), pro_email: $('#pro').value.trim() });
    if (error) return $('#err').textContent = 'Vérifiez les champs : ' + error.message;
    route();
  };
}

let map, layer, period = 7;
async function dashboard(agent) {
  app.innerHTML = `<div class="grid">
    <div>
      <div class="card" style="margin-bottom:18px"><h2>Alertes en cours</h2><div id="alerts"><p class="muted">Chargement…</p></div></div>
      <div class="card"><h2>Signalements</h2>
        <div class="tabs"><button data-p="1">24 h</button><button data-p="7" class="on">7 jours</button><button data-p="30">30 jours</button><button data-p="90">90 jours</button></div>
        <div id="stats" class="bars"></div></div>
    </div>
    <div id="map"></div></div>`;
  map = L.map('map').setView([48.8566, 2.3522], 11);
  window.fondCarte(map);
  layer = L.layerGroup().addTo(map);
  document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => { period = +b.dataset.p; document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b)); refresh(); });
  refresh(true);
  setInterval(refresh, 10000);
}

let fitted = false;
async function refresh(first) {
  const since = new Date(Date.now() - period * 86400000).toISOString();
  const [{ data: alerts }, { data: incidents }, { data: me }] = await Promise.all([
    sb.from('alerts').select('id, first_name, lat, lng, accuracy, line, message, status, taken_by, taken_org, taken_at, created_at, updated_at').neq('status', 'closed').order('created_at', { ascending: false }),
    sb.from('incidents').select('id, category, reporter, description, lat, lng, line, station, created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(2000),
    sb.auth.getUser(),
  ]);
  layer.clearLayers();
  const pts = [];
  (incidents ?? []).forEach((i) => {
    L.circleMarker([i.lat, i.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#C98A2B', fillOpacity: .9 })
      .bindPopup(`<b>${esc(CATS[i.category] ?? i.category)}</b><br>${new Date(i.created_at).toLocaleString('fr-FR')}${i.station ? '<br>' + esc(i.station) : ''}${i.line ? '<br>' + esc(i.line) : ''}${i.description ? '<br>' + esc(i.description) : ''}`).addTo(layer);
    pts.push([i.lat, i.lng]);
  });
  (alerts ?? []).forEach((a) => {
    L.circleMarker([a.lat, a.lng], { radius: 13, color: '#fff', weight: 3, fillColor: '#C62828', fillOpacity: 1 })
      .bindPopup(`<b>Alerte SOS</b><br>${esc(a.first_name || 'Personne')} · ${ago(a.created_at)}<br>Position mise à jour ${ago(a.updated_at)}`).addTo(layer);
    pts.unshift([a.lat, a.lng]);
  });
  if (!fitted && pts.length) { map.fitBounds(pts.slice(0, 200), { maxZoom: 15, padding: [30, 30] }); fitted = true; }

  const uid = me?.user?.id;
  $('#alerts').innerHTML = (alerts ?? []).length ? alerts.map((a) => `
    <div class="alert ${a.status}">
      <div class="row"><span class="tag ${a.status === 'open' ? 'red' : ''}">${a.status === 'open' ? 'Nouvelle' : 'Prise en charge'}</span><b>${esc(a.first_name || 'Personne')}</b><span class="muted">${ago(a.created_at)}</span></div>
      <p class="muted" style="margin:8px 0">Position ${ago(a.updated_at)} · précision ${a.accuracy ? Math.round(a.accuracy) + ' m' : '?'}${a.line ? ' · ' + esc(a.line) : ''}</p>
      <div class="row">
        <button class="small" data-go="${a.lat},${a.lng}">Voir</button>
        <a class="small" href="https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}" target="_blank"><button class="small ghost">Itinéraire</button></a>
        ${a.status === 'open' ? `<button class="small red" data-take="${a.id}">Prendre en charge</button>` : ''}
        ${a.status === 'taken' && a.taken_by === uid ? `<button class="small ghost" data-close="${a.id}">Clore</button>` : ''}
      </div></div>`).join('') : '<p class="muted">Aucune alerte en cours.</p>';
  document.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => map.setView(b.dataset.go.split(',').map(Number), 17));
  document.querySelectorAll('[data-take]').forEach((b) => b.onclick = async () => { await sb.rpc('take_alert', { p_id: b.dataset.take }); refresh(); });
  document.querySelectorAll('[data-close]').forEach((b) => b.onclick = async () => { if (confirm('Clore cette alerte ?')) { await sb.rpc('close_alert_agent', { p_id: b.dataset.close }); refresh(); } });

  // Statistiques : types et heures les plus signalés
  const by = (f) => Object.entries((incidents ?? []).reduce((m, i) => { const k = f(i); if (k) m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const bars = (rows) => { const max = Math.max(1, ...rows.map((r) => r[1])); return rows.map(([k, v]) => `<div><span style="width:150px">${esc(k)}</span><span class="b" style="width:${Math.round(v / max * 160)}px"></span><b>${v}</b></div>`).join(''); };
  const types = by((i) => CATS[i.category] ?? i.category).slice(0, 6);
  const lines = by((i) => i.line).slice(0, 6);
  const hours = by((i) => { const h = new Date(i.created_at).getHours(); return `${String(h).padStart(2, '0')} h – ${String((h + 1) % 24).padStart(2, '0')} h`; }).slice(0, 5);
  $('#stats').innerHTML = `<p class="muted">${(incidents ?? []).length} signalements anonymes</p>
    <h2 style="font-size:15px;margin-top:14px">Par type</h2>${bars(types) || '<p class="muted">—</p>'}
    ${lines.length ? `<h2 style="font-size:15px;margin-top:14px">Lignes les plus citées</h2>${bars(lines)}` : ''}
    <h2 style="font-size:15px;margin-top:14px">Créneaux les plus signalés</h2>${bars(hours) || '<p class="muted">—</p>'}`;
}

sb.auth.onAuthStateChange((e) => { if (e === 'SIGNED_OUT') location.reload(); });
route();
