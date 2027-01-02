// Administration de Sérénité. Le serveur vérifie l'administrateur à chaque demande et ne renvoie ni position, ni destination, ni discussion.
const sb = window.supabase.createClient('https://rnrfenhyrxppzfuaptaj.supabase.co', 'sb_publishable_Ztl-xmkSiIF7KrEtHm_3tA_WoMnHvex',
  // Session à part, oubliée dès que l'onglet est fermé : elle ne se mélange pas avec celle de l'appli.
  { auth: { storageKey: 'serenite-admin', storage: window.sessionStorage } });
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const page = $('#page'), boite = $('#boite');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nb = (n) => Number(n ?? 0).toLocaleString('fr-FR');
const s = (n, un, plus = un + 's') => `${nb(n)} ${n > 1 ? plus : un}`;
const jour = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const heure = (d) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const CAT = { agression: 'Agression', harcelement: 'Harcèlement', pickpocket: 'Pickpockets', eclairage: 'Zone mal éclairée', arrache: 'Vol à l’arraché', vol: 'Autre vol', arnaque: 'Arnaque, faux agent', suivi: 'Personne suivie', frotteur: 'Attouchements, frotteur', exhibition: 'Exhibition', insultes: 'Insultes, menaces', bagarre: 'Bagarre', accident: 'Accident', suspect: 'Comportement suspect', insecurite: 'Endroit peu rassurant', autre: 'Autre' };
const MOTIF = { faux: 'faux', insulte: 'vise ou insulte quelqu’un', vie_privee: 'vie privée' };
const TRANSPORT = { transports: 'Transports en commun', pied: 'À pied', velo: 'Vélo', voiture: 'Voiture', vtc: 'Taxi, VTC' };
const TACHE = { 'ensemble-purge': 'Effacer les départs et messages Ensemble', 'mineurs-menage': 'Effacer les comptes jeunes non autorisés', 'push-menage': 'Nettoyer les alertes' };
const ICO = {
  accueil: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', signalements: '<path d="M5 21V4h11l-2 4 2 4H5"/>', comptes: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 0 1 0 8M19 15c2 1 3 3 3 6"/>',
  ensemble: '<path d="M12 20S3 15 3 9a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 6-9 11-9 11Z"/>', journal: '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/>',
};
const VUES = { accueil: 'Accueil', signalements: 'Signaler', comptes: 'Comptes', ensemble: 'Ensemble', journal: 'Journal' };
let tableau = null, serie = 'signalements', retracer = null;
const filtres = { signalements: { f: 'tous', c: '', q: '', d: 0 }, comptes: { f: 'tous', q: '', d: 0 } };

/* ---------- Outils ---------- */
async function rpc(nom, args) {
  const { data, error } = await sb.rpc(nom, args);
  if (error) throw new Error(/fetch|network/i.test(error.message) ? 'Pas de connexion. Réessaie dans un instant.' : error.message);
  return data;
}
let minuteur;
function info(t) { const e = $('#info'); e.textContent = t; e.hidden = false; clearTimeout(minuteur); minuteur = setTimeout(() => { e.hidden = true; }, 4000); }
/** Fenêtre de confirmation. `ecrire` : texte à retaper à l'identique avant de pouvoir valider. */
function demander({ titre, texte, champs = '', bouton, rouge, ecrire, faire, fait }) {
  boite.innerHTML = `<form method="dialog"><h2>${esc(titre)}</h2><p>${texte}</p>${champs}
    ${ecrire ? `<label>Pour confirmer, écris : ${esc(ecrire)}<input name="ecrire" autocomplete="off" autocapitalize="off" spellcheck="false"></label>` : ''}
    <p class="err" role="alert"></p><div class="actes"><button type="button" class="clair" data-fermer>Annuler</button><button class="${rouge ? 'rouge' : ''}" ${ecrire ? 'disabled' : ''}>${esc(bouton)}</button></div></form>`;
  const form = $('form', boite), ok = $('button:not([type=button])', boite);
  $('[data-fermer]', boite).onclick = () => boite.close();
  if (ecrire) form.ecrire.oninput = () => { ok.disabled = form.ecrire.value.trim().toLowerCase() !== ecrire.toLowerCase(); };
  form.onsubmit = async (e) => {
    e.preventDefault(); ok.disabled = true; $('.err', boite).textContent = '';
    try { const r = await faire(new FormData(form)); boite.close(); if (fait) info(fait); await afficher(); return r; }
    catch (x) { $('.err', boite).textContent = x.message; ok.disabled = false; }
  };
  boite.showModal();
}
const DUREES = `<label>Durée<select name="duree"><option value="1">1 jour</option><option value="7" selected>7 jours</option><option value="30">30 jours</option><option value="">Sans limite</option></select></label><label>Motif (pour ton journal)<input name="motif" maxlength="150" required placeholder="Exemple : faux signalements répétés"></label>`;
const BLOCAGE = 'La personne sera déconnectée, ses trajets partagés s’arrêteront et elle ne pourra plus se connecter. Les numéros d’urgence restent accessibles sans compte.';
const jours = (f) => (f.get('duree') ? Number(f.get('duree')) : null);
function csv(nom, lignes) {
  const c = (v) => { const t = String(v ?? ''); return `"${(/^[=+\-@\t]/.test(t) ? '\'' + t : t).replace(/"/g, '""')}"`; };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + lignes.map((l) => l.map(c).join(';')).join('\r\n')], { type: 'text/csv' }));
  a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const barres = (liste, noms = {}) => { const max = Math.max(1, ...liste.map((x) => x.n)); return liste.length ? `<div class="barre">${liste.map((x) => `<div><span>${esc(noms[x.id] ?? x.id)}</span><b class="nb">${nb(x.n)}</b><i style="width:${(x.n / max) * 100}%"></i></div>`).join('')}</div>` : '<p class="g">Rien sur les 30 derniers jours.</p>'; };
const suite = (total, d) => (total > 30 ? `<div class="actes"><button class="clair" data-page="-30" ${d ? '' : 'disabled'}>Précédents</button><button class="clair" data-page="30" ${d + 30 < total ? '' : 'disabled'}>Suivants</button><span class="g p">${d + 1} à ${Math.min(d + 30, total)} sur ${nb(total)}</span></div>` : '');
const puces = (nom, choix, actif) => `<div class="puces" role="group">${choix.map(([v, t]) => `<button data-${nom}="${v}" aria-pressed="${v === actif}">${t}</button>`).join('')}</div>`;

/* ---------- Connexion ---------- */
function connexion(message = '') {
  document.body.classList.remove('in'); $('#menu').hidden = $('#sortir').hidden = true;
  page.innerHTML = `<form class="bloc etroit"><h1>Connexion</h1><p class="g">Réservé à l’administration de Sérénité.</p>
    <label>E-mail<input name="email" type="email" autocomplete="username" required></label><label>Mot de passe<input name="mdp" type="password" autocomplete="current-password" required></label>
    <p class="err" role="alert">${esc(message)}</p><button>Se connecter</button></form>`;
  $('form', page).onsubmit = async (e) => {
    e.preventDefault(); const f = e.target, b = $('button', f); b.disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.mdp.value });
    if (error) { $('.err', f).textContent = /fetch/i.test(error.message) ? 'Pas de connexion.' : 'E-mail ou mot de passe incorrect.'; b.disabled = false; return; }
    afficher();
  };
}
// « local » : on ferme cette page seulement, l'appli du téléphone reste connectée.
const sortir = async (m) => { tableau = null; await sb.auth.signOut({ scope: 'local' }).catch(() => {}); if (boite.open) boite.close(); connexion(m); };
$('#sortir').onclick = () => sortir();
// Verrou : 20 minutes sans rien toucher.
let dernier = Date.now();
['pointerdown', 'keydown', 'scroll'].forEach((t) => addEventListener(t, () => { dernier = Date.now(); }, { passive: true }));
const verrou = () => { if (!$('#sortir').hidden && Date.now() - dernier > 20 * 60000) sortir('Déconnexion automatique après 20 minutes sans activité.'); };
setInterval(verrou, 30000); document.addEventListener('visibilitychange', verrou);

/* ---------- Navigation ---------- */
const vue = () => (VUES[location.hash.slice(1)] ? location.hash.slice(1) : 'accueil');
function menu() {
  const t = tableau, n = { signalements: t?.signalements.contestes, ensemble: t?.ensemble.plaintes };
  $('#menu').innerHTML = Object.entries(VUES).map(([id, nom]) => `<button data-vue="${id}" ${vue() === id ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[id]}</svg>${id === 'signalements' ? 'Signalés' : nom}${n[id] ? `<span class="pt" aria-label="${n[id]} à traiter">${n[id]}</span>` : ''}</button>`).join('');
  $$('#menu button').forEach((b) => { b.onclick = () => { aller(b.dataset.vue); }; });
}
function aller(v) { if (vue() === v) { afficher(); scrollTo(0, 0); } else location.hash = v; }
addEventListener('hashchange', () => { afficher(); scrollTo(0, 0); });
addEventListener('resize', () => { if (vue() === 'accueil' && $('#g')) retracer?.(); });
let tour = 0;
async function afficher() {
  const moi = ++tour;
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return connexion();
  try {
    tableau = await rpc('admin_dashboard');
    if (moi !== tour) return;
    document.body.classList.add('in'); $('#menu').hidden = $('#sortir').hidden = false; menu();
    await { accueil, signalements, comptes, ensemble, journal }[vue()](moi);
  } catch (x) {
    if (moi !== tour) return;
    if (/Réservé/.test(x.message)) return sortir('Ce compte n’est pas administrateur.');
    page.innerHTML = `<div class="bloc"><h2>Impossible de charger</h2><p class="g">${esc(x.message)}</p><div class="actes"><button id="re">Réessayer</button></div></div>`; $('#re').onclick = afficher;
  }
}

/* ---------- Accueil ---------- */
const SERIES = { signalements: 'Signalements', trajets: 'Trajets', comptes: 'Nouveaux comptes' };
function graphique(liste, cle) {
  const L = Math.max(280, $('#g')?.clientWidth || 600), H = 180, bas = 24, haut = 18, pas = L / liste.length, max = Math.max(1, ...liste.map((x) => x[cle])), y = (v) => (v / max) * (H - bas - haut);
  const d = (j) => new Date(j + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return `<div class="graph"><svg viewBox="0 0 ${L} ${H}" role="img" aria-label="${SERIES[cle]} par jour sur 30 jours"><line x1="0" x2="${L}" y1="${H - bas}" y2="${H - bas}" stroke="#C6D2CD"/><line x1="0" x2="${L}" y1="${haut}" y2="${haut}" stroke="#E2E8E5"/><text x="0" y="${haut - 5}">${nb(max)}</text>
    ${liste.map((x, i) => { const h = y(x[cle]), g = i * pas + 2, w = pas - 4, r = Math.min(4, h); return `<g data-i="${i}" data-t="${d(x.j)} : ${nb(x[cle])}"><rect x="${i * pas}" y="0" width="${pas}" height="${H}"/>${h ? `<path d="M${g} ${H - bas}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>` : ''}</g>`; }).join('')}
    ${[0, 10, 20, 29].map((i) => `<text x="${i === 29 ? L : i * pas}" y="${H - 6}" text-anchor="${i === 29 ? 'end' : 'start'}">${d(liste[i].j)}</text>`).join('')}</svg><div class="bulle" hidden></div></div>`;
}
function survol() {
  const bulle = $('.bulle', page);
  $$('.graph g', page).forEach((g) => { g.onpointerenter = g.onclick = () => { bulle.textContent = g.dataset.t; bulle.hidden = false; bulle.style.left = `${Math.min(88, Math.max(12, ((Number(g.dataset.i) + .5) / 30) * 100))}%`; }; });
  $('.graph svg', page).onpointerleave = () => { bulle.hidden = true; };
}
async function accueil() {
  const t = tableau, c = t.comptes, tr = t.trajets, si = t.signalements, e = t.ensemble;
  const carte = (v, n, nom, petit) => `<button class="chiffre" ${v ? `data-vue="${v}"` : 'disabled style="opacity:1"'}><b class="nb">${nb(n)}</b><span>${nom}</span><small>${petit}</small></button>`;
  page.innerHTML = `<div class="tete"><h1>Accueil</h1><button class="clair" id="maj">Actualiser</button></div>
    ${si.contestes ? `<button class="faire" data-vue="signalements" data-filtre="contestes"><span>${s(si.contestes, 'signalement contesté', 'signalements contestés')} à examiner</span>›</button>` : ''}
    ${e.plaintes ? `<button class="faire" data-vue="ensemble"><span>${s(e.plaintes, 'plainte', 'plaintes')} contre un membre à traiter</span>›</button>` : ''}
    ${si.contestes || e.plaintes ? '' : '<div class="faire ok"><span>Rien à traiter pour le moment.</span></div>'}
    <div class="chiffres">${carte('comptes', c.total, 'Comptes', `+${nb(c.j7)} en 7 jours`)}${carte('comptes', c.actifs7, 'Actifs', 'sur 7 jours')}${carte('', tr.total, 'Trajets partagés', `${nb(tr.encours)} en cours`)}${carte('signalements', si.visibles, 'Signalements visibles', `+${nb(si.j7)} en 7 jours`)}</div>
    <div class="bloc"><div class="tete"><h2>Jour par jour, sur 30 jours</h2></div>${puces('serie', Object.entries(SERIES), serie)}<div id="g"></div>
      <details><summary>Voir les chiffres</summary><div class="defile"><table><thead><tr><th>Jour</th><th>Signalements</th><th>Trajets</th><th>Comptes</th></tr></thead><tbody>${[...t.jours].reverse().map((j) => `<tr class="nb"><td>${jour(j.j + 'T12:00')}</td><td>${j.signalements}</td><td>${j.trajets}</td><td>${j.comptes}</td></tr>`).join('')}</tbody></table></div></details>
      <div class="actes"><button class="clair" id="csv">Télécharger pour Excel</button></div></div>
    <div class="deux"><div class="bloc"><h2>Ce qui est signalé</h2>${barres(t.categories, CAT)}</div>
      <div class="bloc"><h2>Lignes les plus signalées</h2>${barres(t.lignes)}<h2>Stations les plus signalées</h2>${barres(t.stations)}</div>
      <div class="bloc"><h2>Trajets</h2><div class="ligne"><span>Arrivés à destination</span><b class="nb">${nb(tr.arrives)}</b></div><div class="ligne"><span>Arrêtés avant l’arrivée</span><b class="nb">${nb(tr.arretes)}</b></div><div class="ligne"><span>Durée habituelle</span><b>${tr.duree == null ? '–' : `${nb(tr.duree)} min`}</b></div><h2>Moyens de transport</h2>${barres(t.transports, TRANSPORT)}</div>
      <div class="bloc"><h2>Comptes et réglages</h2>
        <div class="ligne"><span>E-mail pas encore confirmé</span><b class="nb">${nb(c.total - c.confirmes)}</b></div><div class="ligne"><span>Comptes bloqués</span><b class="nb">${nb(c.bloques)}</b></div>
        <div class="ligne"><span>Comptes 13-17 ans</span><b class="nb">${nb(t.jeunes.total)}</b></div><div class="ligne"><span>dont en attente d’un parent</span><b class="nb">${nb(t.jeunes.attente)}</b></div>
        <div class="ligne"><span>Téléphones avec alertes</span><b class="nb">${nb(t.alertes.appareils)}</b></div>
        <div class="ligne"><span>Place utilisée par la base</span><b>${(t.technique.base / 1048576).toFixed(0)} Mo</b></div>
        ${t.technique.taches.map((x) => `<div class="ligne"><span>${esc(TACHE[x.nom] ?? x.nom)}<br><span class="g p">${x.quand ? `Dernier passage : ${heure(x.quand)}` : 'Pas encore passé'}</span></span><span class="tag ${x.etat === 'succeeded' ? 'v' : x.etat ? 'r' : ''}" style="align-self:center">${x.etat === 'succeeded' ? 'Marche' : x.etat === 'failed' ? 'Problème' : 'En attente'}</span></div>`).join('')}</div></div>
    <p class="g p">Cette page ne montre jamais la position des gens, leurs destinations, leurs proches ni leurs discussions.</p>`;
  const tracer = () => { $('#g').innerHTML = graphique(t.jours, serie); survol(); $$('[data-serie]', page).forEach((b) => b.setAttribute('aria-pressed', b.dataset.serie === serie)); };
  tracer(); retracer = tracer;
  $$('[data-serie]', page).forEach((b) => { b.onclick = () => { serie = b.dataset.serie; tracer(); }; });
  $$('[data-vue]', page).forEach((b) => { b.onclick = () => { if (b.dataset.filtre) filtres.signalements = { f: b.dataset.filtre, c: '', q: '', d: 0 }; aller(b.dataset.vue); }; });
  $('#maj').onclick = async () => { await afficher(); info('Chiffres à jour.'); };
  $('#csv').onclick = () => csv('serenite-30-jours.csv', [['Jour', 'Signalements', 'Trajets', 'Nouveaux comptes'], ...t.jours.map((j) => [j.j, j.signalements, j.trajets, j.comptes])]);
}

/* ---------- Signalements ---------- */
const chercher = (r, etat, relancer) => {
  const i = $('#q', r); let m;
  i.oninput = () => { clearTimeout(m); m = setTimeout(async () => { etat.q = i.value; etat.d = 0; await relancer(); }, 350); };
};
const args = (e) => ({ p_filter: e.f, p_category: e.c || null, p_search: e.q || null });
async function signalements() {
  const e = filtres.signalements;
  page.innerHTML = `<h1>Signalements</h1>${puces('f', [['tous', 'Tous'], ['contestes', `Contestés (${nb(tableau.signalements.contestes)})`], ['visibles', 'Visibles'], ['masques', 'Masqués'], ['anciens', 'Plus de 30 jours']], e.f)}
    <div class="bloc deux"><label>Chercher<input id="q" type="search" placeholder="Station, ligne ou mot" value="${esc(e.q)}"></label><label>Type<select id="c"><option value="">Tous les types</option>${Object.entries(CAT).map(([v, n]) => `<option value="${v}" ${v === e.c ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div class="bloc" id="liste"><p class="g">Chargement…</p></div>`;
  let n = 0;
  const charger = async () => {
    const moi = ++n, r = await rpc('admin_incidents', { ...args(e), p_offset: e.d });
    if (moi !== n || !$('#liste')) return;
    $$('[data-f]', page).forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === e.f));
    $('#liste').innerHTML = `<div class="tete"><h2>${s(r.total, 'signalement')}</h2>${r.total ? '<button class="nu" id="csv">Excel</button>' : ''}</div>${r.liste.map((i) => `<div class="fiche"><div class="t"><b>${esc(CAT[i.category] ?? i.category)}</b>
        ${i.hidden ? '<span class="tag r">Masqué</span>' : i.recent ? '<span class="tag v">Visible</span>' : '<span class="tag">Expiré</span>'}${i.avis && !i.reviewed_at ? '<span class="tag a">À examiner</span>' : ''}${i.reviewed_at ? '<span class="tag">Examiné</span>' : ''}</div>
        <p class="g p">${[i.station, i.line].filter(Boolean).map(esc).join(', ') || 'Lieu choisi sur la carte'} · ${heure(i.created_at)}</p>${i.description ? `<blockquote>${esc(i.description)}</blockquote>` : ''}
        ${i.avis ? `<p class="p"><b>${s(i.avis, 'avis contre', 'avis contre')}</b> : ${esc((i.motifs ?? []).map((m) => MOTIF[m] ?? m).join(', '))}</p>` : ''}
        <p class="g p">${i.auteur ? `Cet auteur : ${s(i.auteur_total, 'signalement')}, dont ${s(i.auteur_masques, 'masqué')}${i.auteur_bloque ? ' · compte bloqué' : ''}` : 'Compte de l’auteur supprimé'}</p>
        <div class="actes">${i.hidden ? `<button class="clair" data-voir="${i.id}">Rendre visible</button>` : `<button class="rose" data-masquer="${i.id}">Masquer</button>`}${i.avis && !i.reviewed_at && !i.hidden ? `<button class="clair" data-voir="${i.id}">Garder visible</button>` : ''}
        </div><details class="plus"><summary class="s">Plus</summary><div class="actes">${i.auteur && !i.auteur_bloque && !i.auteur_protege ? `<button class="rose" data-auteur="${i.id}">Bloquer l’auteur</button>` : ''}<button class="rose" data-sup="${i.id}">Supprimer</button></div></details></div>`).join('') || '<p class="g">Aucun signalement ici.</p>'}${suite(r.total, e.d)}`;
    const acte = (sel, f) => $$(`[data-${sel}]`, page).forEach((b) => { b.onclick = () => f(b.dataset[sel], b); });
    const revoir = (hide, mot) => async (id, b) => { b.disabled = true; try { await rpc('admin_review_incident', { p_incident: id, p_hide: hide }); info(mot); await afficher(); } catch (x) { info(x.message); b.disabled = false; } };
    acte('masquer', revoir(true, 'Signalement masqué.')); acte('voir', revoir(false, 'Signalement visible.'));
    acte('sup', (id) => demander({ titre: 'Supprimer ce signalement ?', texte: 'Il sera effacé pour toujours. Pour le retirer de la carte sans l’effacer, utilise « Masquer ».', bouton: 'Supprimer', rouge: true, faire: () => rpc('admin_delete_incident', { p_incident: id }), fait: 'Signalement supprimé.' }));
    acte('auteur', (id) => demander({ titre: 'Bloquer l’auteur ?', texte: BLOCAGE, champs: DUREES + '<label class="case"><input type="checkbox" name="tout">Masquer aussi tous ses signalements</label>', bouton: 'Bloquer', rouge: true, faire: (f) => rpc('admin_block_author', { p_incident: id, p_days: jours(f), p_reason: f.get('motif'), p_hide_all: f.has('tout') }), fait: 'Auteur bloqué.' }));
    acte('page', (v) => { e.d += Number(v); charger().then(() => scrollTo(0, 0)); });
    if ($('#csv')) $('#csv').onclick = async () => {
      const tout = []; for (let d = 0; d < Math.min(r.total, 1500); d += 30) tout.push(...(await rpc('admin_incidents', { ...args(e), p_offset: d })).liste);
      csv('serenite-signalements.csv', [['Date', 'Type', 'Station', 'Ligne', 'Texte', 'État', 'Avis contre'], ...tout.map((i) => [heure(i.created_at), CAT[i.category] ?? i.category, i.station, i.line, i.description, i.hidden ? 'Masqué' : i.recent ? 'Visible' : 'Expiré', i.avis])]);
    };
  };
  const sur = () => charger().catch((x) => info(x.message));
  $$('[data-f]', page).forEach((b) => { b.onclick = () => { e.f = b.dataset.f; e.d = 0; sur(); }; });
  $('#c').onchange = (v) => { e.c = v.target.value; e.d = 0; sur(); };
  chercher(page, e, sur); await charger();
}

/* ---------- Comptes ---------- */
async function comptes() {
  const e = filtres.comptes, t = tableau;
  page.innerHTML = `<h1>Comptes</h1>${puces('f', [['tous', 'Tous'], ['nouveaux', 'Nouveaux'], ['non_confirmes', 'E-mail non confirmé'], ['plaintes', 'Avec plainte'], ['bloques', `Bloqués (${nb(t.comptes.bloques)})`]], e.f)}
    <div class="bloc"><label>Chercher<input id="q" type="search" placeholder="Prénom ou e-mail" value="${esc(e.q)}" autocapitalize="off"></label></div><div class="bloc" id="liste"><p class="g">Chargement…</p></div>
    <p class="g p">Les ${s(t.jeunes.total, 'compte')} de 13 à 17 ans ne sont pas dans la liste. Si un parent demande un effacement, cherche l’e-mail exact du compte.</p>`;
  let n = 0;
  const charger = async () => {
    const moi = ++n, r = await rpc('admin_accounts', { p_filter: e.f, p_search: e.q || null, p_offset: e.d });
    if (moi !== n || !$('#liste')) return;
    $$('[data-f]', page).forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === e.f));
    $('#liste').innerHTML = `<h2>${s(r.total, 'compte')}</h2>${r.liste.map((c, k) => { const admin = /administrateur/.test(c.protege ?? ''); return `<div class="fiche"><div class="t"><b>${esc(c.prenom || 'Sans prénom')}</b>${admin ? '<span class="tag v">Toi, administrateur</span>' : c.protege ? '<span class="tag v">Compte de test protégé</span>' : ''}${c.bloque ? '<span class="tag r">Bloqué</span>' : ''}${c.confirme ? '' : '<span class="tag a">E-mail non confirmé</span>'}${c.jeune ? '<span class="tag">13-17 ans</span>' : ''}${c.plaintes ? `<span class="tag a">${s(c.plaintes, 'plainte')}</span>` : ''}</div>
        <p class="p" style="overflow-wrap:anywhere">${esc(c.email)}</p><p class="g p">Inscrit le ${jour(c.created_at)} · ${c.activite ? `vu le ${jour(c.activite)}` : 'jamais connecté'} · ${s(c.signalements, 'signalement')}${c.ensemble ? ` · Ensemble : ${{ active: 'membre', suspended: 'suspendu', banned: 'exclu' }[c.ensemble]}` : ''}</p>
        ${c.bloque ? `<p class="p">Bloqué ${c.bloque_jusqu ? `jusqu’au ${jour(c.bloque_jusqu)}` : 'sans limite'} : ${esc(c.bloque_motif)}</p>` : ''}
        ${admin ? '' : `<details class="plus"><summary class="s">Gérer</summary><div class="actes">${c.confirme ? `<button class="clair" data-mdp="${k}">Envoyer « Mot de passe oublié »</button>` : `<button class="clair" data-conf="${k}">Renvoyer l’e-mail de confirmation</button>`}${c.protege ? `<button class="clair" data-prot="${k}">Retirer la protection</button>` : c.jeune ? '' : `<button class="clair" data-prot="${k}">Protéger</button>`}
          ${c.bloque ? `<button class="clair" data-deb="${k}">Débloquer</button>` : c.protege ? '' : `<button class="rose" data-bloc="${k}">Bloquer</button>`}${c.protege ? '' : `<button class="rose" data-sup="${k}">Supprimer</button>`}</div></details>`}</div>`; }).join('') || '<p class="g">Aucun compte ici.</p>'}${suite(r.total, e.d)}`;
    const acte = (sel, f) => $$(`[data-${sel}]`, page).forEach((b) => { b.onclick = () => f(r.liste[b.dataset[sel]], b.dataset[sel]); });
    const nom = (c) => c.prenom || c.email;
    acte('bloc', (c) => demander({ titre: `Bloquer ${nom(c)} ?`, texte: BLOCAGE, champs: DUREES, bouton: 'Bloquer', rouge: true, faire: (f) => rpc('admin_block', { p_user: c.id, p_days: jours(f), p_reason: f.get('motif') }), fait: 'Compte bloqué.' }));
    acte('deb', (c) => demander({ titre: `Débloquer ${nom(c)} ?`, texte: 'La personne pourra se reconnecter tout de suite.', bouton: 'Débloquer', faire: () => rpc('admin_unblock', { p_user: c.id }), fait: 'Compte débloqué.' }));
    acte('sup', (c) => demander({ titre: `Supprimer le compte de ${nom(c)} ?`, texte: 'À faire seulement si la personne te l’a demandé depuis son adresse e-mail. Son compte et ses trajets seront effacés pour toujours.', bouton: 'Supprimer pour toujours', rouge: true, ecrire: c.email, faire: (f) => rpc('admin_delete_account', { p_user: c.id, p_confirm: f.get('ecrire') }), fait: 'Compte supprimé.' }));
    acte('prot', (c) => demander(c.protege ? { titre: 'Retirer la protection ?', texte: 'Apple et Google se servent de ce compte pour examiner l’appli. Sans protection, il pourra être bloqué ou supprimé.', bouton: 'Retirer', rouge: true, faire: () => rpc('admin_protect', { p_user: c.id, p_on: false }), fait: 'Protection retirée.' } : { titre: `Protéger ${nom(c)} ?`, texte: 'Ce compte deviendra le compte de test donné à Apple et Google : impossible à bloquer, exclure ou supprimer. Un seul compte peut être protégé : il remplacera l’actuel.', bouton: 'Protéger', faire: () => rpc('admin_protect', { p_user: c.id, p_on: true }), fait: 'Compte protégé.' }));
    const courrier = async (p) => { const { error } = await p; if (error) throw new Error(/rate|second/i.test(error.message) ? 'Trop d’e-mails envoyés. Réessaie dans quelques minutes.' : 'L’e-mail n’est pas parti. Réessaie.'); };
    acte('mdp', (c) => demander({ titre: 'Envoyer l’e-mail ?', texte: `${esc(nom(c))} recevra un lien pour choisir un nouveau mot de passe. Son mot de passe actuel marche toujours en attendant.`, bouton: 'Envoyer', faire: () => courrier(sb.auth.resetPasswordForEmail(c.email, { redirectTo: 'https://sereniteapp.com/nouveau-mot-de-passe' })), fait: 'E-mail envoyé.' }));
    acte('conf', (c) => demander({ titre: 'Renvoyer la confirmation ?', texte: `${esc(nom(c))} recevra à nouveau l’e-mail pour activer son compte.`, bouton: 'Envoyer', faire: () => courrier(sb.auth.resend({ type: 'signup', email: c.email, options: { emailRedirectTo: 'https://sereniteapp.com/compte-confirme' } })), fait: 'E-mail envoyé.' }));
    $$('[data-page]', page).forEach((b) => { b.onclick = () => { e.d += Number(b.dataset.page); sur().then(() => scrollTo(0, 0)); }; });
  };
  const sur = () => charger().catch((x) => info(x.message));
  $$('[data-f]', page).forEach((b) => { b.onclick = () => { e.f = b.dataset.f; e.d = 0; sur(); }; });
  chercher(page, e, sur); await charger();
}

/* ---------- Ensemble ---------- */
async function ensemble(moi) {
  const [d, inv, ap] = await Promise.all([rpc('admin_overview'), rpc('my_invites'), rpc('admin_mode_preview')]);
  if (moi !== tour) return;
  const t = tableau.ensemble, essai = tableau.mode === 'essai', ouvertes = d.reports.filter((r) => r.status === 'open'), faites = d.reports.filter((r) => r.status !== 'open');
  const plainte = (r) => `<div class="fiche"><div class="t"><b>${esc(r.reason)}</b><span class="tag ${r.status === 'open' ? 'a' : ''}">${r.status === 'open' ? 'À traiter' : 'Traitée'}</span></div><p class="g p">${heure(r.created_at)}</p>${r.details ? `<blockquote>${esc(r.details)}</blockquote>` : ''}
    <p class="p" style="overflow-wrap:anywhere">Personne signalée : <b>${esc(r.reported_email)}</b><br>Signalée par : ${esc(r.reporter_email)}</p>${(r.evidence ?? []).length ? `<details><summary>Messages gardés pour l’examen (${r.evidence.length})</summary>${r.evidence.map((e) => `<p class="p" style="margin-top:8px"><span class="g">${heure(e.at)}</span><br>${esc(e.body)}</p>`).join('')}</details>` : ''}
    ${r.status === 'open' ? `<div class="actes"><button class="rouge" data-exclure="${r.reported_id}" data-nom="${esc(r.reported_email)}">Exclure d’Ensemble</button><button class="clair" data-rendre="${r.reported_id}">Sans suite</button></div>` : ''}</div>`;
  page.innerHTML = `<h1>Ensemble</h1>
    <div class="chiffres">${[[t.actifs, 'Membres', ''], [t.suspendus + t.exclus, 'Suspendus ou exclus', ''], [t.departs, 'Départs à venir', 'nombre seulement'], [t.invitations, 'Invitations en attente', '']].map(([n, a, b]) => `<div class="chiffre"><b class="nb">${nb(n)}</b><span>${a}</span><small>${b}</small></div>`).join('')}</div>
    <div class="bloc"><h2>Qui peut entrer ?</h2><div class="t"><span class="tag ${essai ? 'a' : 'v'}">${essai ? 'Période d’essai : tous les adultes' : 'Réservé aux femmes'}</span></div>
      <p class="g">${essai ? `Au lancement, réserve l’espace aux femmes. ${s(ap.sortent, 'membre')} devront sortir et repasser par un parrainage, ${s(ap.restent, 'membre')} resteront. Le compte de test garde son accès.` : 'Chaque nouvelle membre entre sur parrainage.'}</p>
      <div class="actes"><button id="mode" class="${essai ? '' : 'clair'}">${essai ? 'Réserver aux femmes' : 'Revenir à la période d’essai'}</button></div></div>
    <div class="bloc"><h2>Plaintes contre un membre</h2>${ouvertes.map(plainte).join('') || '<p class="g">Aucune plainte à traiter.</p>'}${faites.length ? `<details><summary>Plaintes traitées (${faites.length})</summary>${faites.map(plainte).join('')}</details>` : ''}</div>
    <div class="deux"><div class="bloc"><h2>Inviter une marraine</h2><p class="g">Le code marche 7 jours, une seule fois. Elle pourra parrainer tout de suite.</p><form id="inv" class="bloc" style="padding:0"><label>Son prénom (pour t’y retrouver)<input name="nom" maxlength="40"></label><button>Créer un code</button></form>
        ${inv.length ? `<div>${inv.map((i) => `<div class="fiche" style="margin-top:12px"><div class="t">${i.code ? `<b class="nb">${esc(i.code)}</b>` : ''}<span class="g">${esc(i.label ?? '')}</span><span class="tag ${i.code ? '' : 'v'}">${i.code ? `Jusqu’au ${jour(i.expires_at)}` : `Utilisé${i.member_name ? ` par ${esc(i.member_name)}` : ''}`}</span></div>${i.code ? `<div class="actes"><button class="clair" data-copier="${esc(i.code)}">Copier le message</button><button class="nu" data-annuler="${esc(i.code)}">Annuler</button></div>` : ''}</div>`).join('')}</div>` : ''}</div>
      <div class="bloc"><h2>Ajouter un compte directement</h2><form id="aj" class="bloc" style="padding:0"><label>E-mail du compte Sérénité<input name="email" type="email" required></label><p class="err" role="alert"></p><button class="clair">Ajouter à Ensemble</button></form></div></div>
    <div class="bloc"><h2>Membres</h2>${d.members.map((m) => `<div class="fiche"><div class="t"><b>${esc(m.name || 'Sans prénom')}</b>${m.status === 'active' ? '' : `<span class="tag r">${m.status === 'suspended' ? 'Suspendu' : 'Exclu'}</span>`}</div><p class="p" style="overflow-wrap:anywhere">${esc(m.email)}</p><p class="g p">Depuis le ${jour(m.joined_at)} · ${m.sponsor ? `parrainage : ${esc(m.sponsor)}` : 'ajout direct'}</p>
      <div class="actes">${m.status === 'active' ? '' : `<button class="clair" data-rendre="${m.user_id}">Rétablir l’accès</button>`}${m.status === 'banned' ? '' : `<button class="rose" data-exclure="${m.user_id}" data-nom="${esc(m.name || m.email)}">Exclure</button>`}</div></div>`).join('') || '<p class="g">Aucun membre.</p>'}</div>
    <p class="g p">Les départs et les discussions restent entre membres. Seuls les messages joints à une plainte te sont montrés.</p>`;
  $$('[data-exclure]', page).forEach((b) => { b.onclick = () => demander({ titre: `Exclure ${b.dataset.nom} ?`, texte: 'Cette personne n’aura plus accès à Ensemble. Le reste de l’appli continue de marcher pour elle.', bouton: 'Exclure', rouge: true, faire: () => rpc('admin_ban_member', { p_user: b.dataset.exclure }), fait: 'Membre exclu.' }); });
  $$('[data-rendre]', page).forEach((b) => { b.onclick = () => demander({ titre: 'Rétablir ou classer ?', texte: 'La personne garde ou retrouve son accès, et les plaintes contre elle sont classées.', bouton: 'Confirmer', faire: () => rpc('admin_restore_member', { p_user: b.dataset.rendre }), fait: 'C’est fait.' }); });
  $('#mode').onclick = () => demander(essai ? { titre: 'Réserver Ensemble aux femmes ?', texte: `${s(ap.sortent, 'membre')} vont sortir, avec leurs départs et invitations en cours. Ce n’est pas annulable pour eux : il faudra les réinviter.`, bouton: 'Réserver aux femmes', rouge: true, ecrire: 'femmes', faire: () => rpc('admin_ensemble_mode', { p_mode: 'femmes' }), fait: 'Ensemble est réservé aux femmes.' } : { titre: 'Revenir à l’essai ?', texte: 'Tous les nouveaux comptes adultes, femmes et hommes, entreront dans Ensemble.', bouton: 'Rouvrir à tous', rouge: true, ecrire: 'essai', faire: () => rpc('admin_ensemble_mode', { p_mode: 'essai' }), fait: 'Période d’essai rouverte.' });
  $('#inv').onsubmit = async (e) => { e.preventDefault(); const b = $('button', e.target); b.disabled = true; try { await rpc('admin_create_invite', { p_label: e.target.nom.value }); info('Code créé.'); await afficher(); } catch (x) { info(x.message); b.disabled = false; } };
  $('#aj').onsubmit = async (e) => { e.preventDefault(); const f = e.target; $('.err', f).textContent = ''; try { await rpc('admin_set_member', { p_email: f.email.value, p_status: 'active' }); info('Compte ajouté.'); await afficher(); } catch (x) { $('.err', f).textContent = x.message; } };
  $$('[data-annuler]', page).forEach((b) => { b.onclick = () => demander({ titre: 'Annuler ce code ?', texte: 'Il ne marchera plus.', bouton: 'Annuler le code', rouge: true, faire: () => rpc('cancel_invite', { p_code: b.dataset.annuler }), fait: 'Code annulé.' }); });
  $$('[data-copier]', page).forEach((b) => { b.onclick = async () => { const c = b.dataset.copier; try { await navigator.clipboard.writeText(`Je t’invite dans Ensemble, l’espace entre femmes de Sérénité pour ne plus rentrer seule. Ton code : ${c} (valable 7 jours, une seule fois). Ouvre https://sereniteapp.com/app/ensemble?code=${c} ou saisis-le dans l’appli, onglet Ensemble.`); info('Message copié. Colle-le dans un SMS ou WhatsApp.'); } catch { info(`Code : ${c}`); } }; });
}

/* ---------- Journal ---------- */
async function journal(moi) {
  const l = await rpc('admin_history'); if (moi !== tour) return;
  page.innerHTML = `<h1>Journal</h1><p class="g">Tes 100 dernières actions d’administrateur. Si tu vois quelque chose que tu n’as pas fait, change ton mot de passe.</p><div class="bloc">${l.map((a) => `<div class="fiche"><b>${esc(a.action)}</b>${a.detail ? `<p class="p">${esc(a.detail)}</p>` : ''}<p class="g p" style="overflow-wrap:anywhere">${heure(a.at)}${a.compte ? ` · ${esc(a.compte)}` : ''}</p></div>`).join('') || '<p class="g">Aucune action pour le moment.</p>'}</div>`;
}

afficher();
