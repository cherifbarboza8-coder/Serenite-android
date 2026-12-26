const { createClient } = window.supabase;
const sb = createClient('https://rnrfenhyrxppzfuaptaj.supabase.co', 'sb_publishable_Ztl-xmkSiIF7KrEtHm_3tA_WoMnHvex');
const $ = (s) => document.querySelector(s);
const app = $('#app');
const esc = (t) => { const d = document.createElement('div'); d.textContent = t ?? ''; return d.innerHTML; };
const ORGS = { police_nationale:'Police nationale', gendarmerie:'Gendarmerie', police_municipale:'Police municipale', gpsr:'GPSR (RATP)', suge:'SUGE (SNCF)', pompiers:'Pompiers', autre:'Autre' };
const date = (d) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
$('#logout').onclick = async () => { await sb.auth.signOut(); location.reload(); };

async function route() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return login();
  $('#logout').hidden = false;
  const { data, error } = await sb.rpc('admin_overview');
  if (error) return app.innerHTML = `<div class="card narrow"><h1>Accès réservé</h1><p class="muted">Ce compte n’est pas administrateur.</p></div>`;
  const { data: flagged } = await sb.rpc('admin_flagged_incidents');
  render(data, flagged ?? []);
}

function login() {
  app.innerHTML = `<div class="card narrow"><h1>Connexion</h1>
    <p class="muted">Réservé à l’administration de Sérénité.</p>
    <div style="display:grid;gap:10px;margin-top:12px"><input id="email" type="email" placeholder="E-mail"><input id="pwd" type="password" placeholder="Mot de passe"><button id="go">Se connecter</button></div>
    <div class="err" id="err"></div></div>`;
  $('#go').onclick = async () => {
    const { error } = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#pwd').value });
    if (error) return $('#err').textContent = 'E-mail ou mot de passe incorrect.';
    route();
  };
}

const MOTIFS = { faux:'faux', insulte:'vise ou insulte quelqu’un', vie_privee:'vie privée' };
function render(d, flagged) {
  const pending = d.agents.filter((a) => a.status === 'pending');
  const open = d.reports.filter((r) => r.status === 'open');
  app.innerHTML = `
  <div class="card"><h1>Tableau de bord</h1><p class="muted">${pending.length} agent(s) à vérifier · ${d.members.filter((m) => m.status === 'active').length} membre(s) Ensemble · ${open.length} signalement(s) de membres</p></div>

  <div class="card"><h2>Agents à vérifier</h2>
    <p class="muted">Vérifie chaque demande : appelle le service ou écris à l’adresse professionnelle avant de valider.</p>
    <table><tr><th>Agent</th><th>Service</th><th>Contact</th><th></th></tr>
    ${d.agents.map((a) => `<tr><td><b>${esc(a.full_name)}</b><br><span class="muted">${date(a.created_at)}</span></td>
      <td>${esc(ORGS[a.organization])}<br><span class="muted">${esc(a.unit)}</span></td>
      <td>${esc(a.pro_email)}<br><span class="muted">compte : ${esc(a.account_email)}</span></td>
      <td>${a.status === 'pending' ? `<div class="row"><button data-ok="${a.user_id}">Valider</button><button class="ghost" data-no="${a.user_id}">Refuser</button></div>` : `<span class="tag">${a.status === 'approved' ? 'Validé' : 'Refusé'}</span>`}</td></tr>`).join('') || '<tr><td class="muted">Aucune demande.</td></tr>'}
    </table></div>

  <div class="card"><h2>Mode Ensemble</h2>
    <p class="muted">Ajoute les premières membres (femmes que tu connais), puis le parrainage prend le relais.</p>
    <div class="row" style="margin:10px 0 16px"><input id="memail" type="email" placeholder="E-mail du compte Sérénité" style="max-width:360px"><button id="add">Ajouter comme membre</button></div>
    <div class="err" id="merr"></div>
    <table><tr><th>Membre</th><th>Marraine</th><th>Depuis</th><th></th></tr>
    ${d.members.map((m) => `<tr><td><b>${esc(m.name || '—')}</b><br><span class="muted">${esc(m.email)}</span></td><td>${esc(m.sponsor || 'Admin')}</td><td>${date(m.joined_at)}</td>
      <td>${m.status === 'active' ? `<button class="red" data-ban="${m.user_id}">Exclure</button>` : `<div class="row"><span class="tag">${m.status === 'suspended' ? 'Suspendue' : 'Exclue'}</span><button class="ghost" data-restore="${m.user_id}">Rétablir</button>${m.status === 'suspended' ? `<button class="red" data-ban="${m.user_id}">Exclure</button>` : ''}</div>`}</td></tr>`).join('') || '<tr><td class="muted">Aucune membre.</td></tr>'}
    </table></div>

  <div class="card"><h2>Signalements de la carte mis en cause</h2>
    <p class="muted">Masqué tout seul après trois avis. Ta décision est définitive.</p>
    <table><tr><th>Signalement</th><th>Motif</th><th>Avis</th><th></th></tr>
    ${flagged.map((i) => `<tr><td><b>${esc(i.category)}</b> ${esc([i.station, i.line].filter(Boolean).join(', '))}<br>${esc(i.description)}<br><span class="muted">${date(i.created_at)}</span></td>
      <td>${esc(i.reasons.map((r) => MOTIFS[r] ?? r).join(', '))}</td><td>${Number(i.flags)}</td>
      <td><div class="row"><span class="tag">${i.hidden ? 'Masqué' : 'Visible'}${i.reviewed_at ? ' · examiné' : ''}</span>${i.hidden ? '' : `<button class="red" data-masquer="${i.id}">Masquer</button>`}${i.hidden || !i.reviewed_at ? `<button class="ghost" data-garder="${i.id}">Garder visible</button>` : ''}</div></td></tr>`).join('') || '<tr><td class="muted">Rien à examiner.</td></tr>'}
    </table></div>

  <div class="card"><h2>Signalements de membres</h2>
    <table><tr><th>Date</th><th>Motif</th><th>Personne signalée</th><th>Par</th><th></th></tr>
    ${d.reports.map((r) => `<tr><td>${date(r.created_at)}</td><td>${esc(r.reason)}${r.details ? `<br><span class="muted">${esc(r.details)}</span>` : ''}${(r.evidence ?? []).length ? `<details><summary>Ses messages (${r.evidence.length})</summary>${r.evidence.map((e) => `<div class="muted">${date(e.at)} · ${esc(e.body)}</div>`).join('')}</details>` : ''}</td><td>${esc(r.reported_email)}</td><td>${esc(r.reporter_email)}</td>
      <td>${r.status === 'open' ? `<div class="row"><button class="red" data-ban="${r.reported_id}">Exclure</button><button class="ghost" data-restore="${r.reported_id}">Sans suite</button></div>` : '<span class="tag">Traité</span>'}</td></tr>`).join('') || '<tr><td class="muted">Aucun signalement.</td></tr>'}
    </table></div>`;

  document.querySelectorAll('[data-ok]').forEach((b) => b.onclick = () => act('admin_review_agent', { p_user: b.dataset.ok, p_status: 'approved' }));
  document.querySelectorAll('[data-no]').forEach((b) => b.onclick = () => act('admin_review_agent', { p_user: b.dataset.no, p_status: 'rejected' }));
  document.querySelectorAll('[data-ban]').forEach((b) => b.onclick = () => confirm('Exclure cette personne du mode Ensemble ?') && act('admin_ban_member', { p_user: b.dataset.ban }));
  document.querySelectorAll('[data-restore]').forEach((b) => b.onclick = () => confirm('Rétablir l’accès et classer les signalements ?') && act('admin_restore_member', { p_user: b.dataset.restore }));
  document.querySelectorAll('[data-masquer]').forEach((b) => b.onclick = () => act('admin_review_incident', { p_incident: b.dataset.masquer, p_hide: true }));
  document.querySelectorAll('[data-garder]').forEach((b) => b.onclick = () => act('admin_review_incident', { p_incident: b.dataset.garder, p_hide: false }));
  $('#add').onclick = async () => {
    const { error } = await sb.rpc('admin_set_member', { p_email: $('#memail').value, p_status: 'active' });
    if (error) return $('#merr').textContent = error.message;
    route();
  };
}
async function act(fn, args) { const { error } = await sb.rpc(fn, args); if (error) alert(error.message); route(); }
route();
