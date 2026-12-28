// Envoi des alertes (site : Web Push ; Android : Firebase Cloud Messaging ; iPhone : APNs d'Apple).
// Appelée par la base avec l'identifiant d'un envoi. Cet identifiant est aléatoire, sert une seule fois et disparaît :
// un appel extérieur ne peut donc rien envoyer.
// Seule la clé d'Apple est à fournir, dans les secrets de la fonction : APNS_KEY_P8, APNS_KEY_ID, APNS_TEAM_ID.
// Pour le reste, aucune clé n'est à copier : les clés privées sont créées ici et restent dans la base. Google vérifie la signature
// grâce aux clés publiques publiées sur …/ensemble-push/.well-known/openid-configuration.
import webpush from 'npm:web-push@3.6.7';
import { exportJWK, generateKeyPair, importJWK, importPKCS8, SignJWT } from 'npm:jose@5.9.6';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ISSUER = `${URL_}/functions/v1/ensemble-push`;
const CONTACT = 'mailto:cabholding@pm.me';

type Device = { id: string; kind: 'fcm' | 'web' | 'apns'; token: string; p256dh: string | null; auth: string | null; lang: string };
type Job = { kind: string; params: Record<string, string>; devices: Device[] };

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${fn} ${r.status} ${(await r.text()).slice(0, 200)}`);
  const text = await r.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** Lit une clé dans la base, ou la crée la première fois (la base garde la première si deux appels se croisent). */
async function keyOf<T>(name: string, make: () => Promise<T> | T): Promise<T> {
  return (await rpc<T | null>('push_key', { p_name: name, p_value: null })) ?? (await rpc<T>('push_key', { p_name: name, p_value: await make() }));
}
const vapid = () => keyOf('vapid', () => webpush.generateVAPIDKeys());
const signer = () =>
  keyOf('oidc', async () => {
    const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true });
    const kid = crypto.randomUUID();
    return { kid, priv: await exportJWK(privateKey), pub: { ...(await exportJWK(publicKey)), kid, alg: 'RS256', use: 'sig' } };
  });

/* ---------- Textes : jamais le contenu d'un message, l'écran verrouillé peut être vu ---------- */
function words(kind: string, p: Record<string, string>, lang: string): { title: string; body: string } {
  const fr = lang !== 'en';
  const at = p.at ? new Date(p.at) : null;
  const mins = at ? Math.round((at.getTime() - Date.now()) / 60000) : 0;
  const when = !at ? '' : mins <= 1 ? (fr ? 'maintenant' : 'now') : mins < 90 ? (fr ? `dans ${mins} min` : `in ${mins} min`) : fr ? `dans ${Math.round(mins / 60)} h` : `in ${Math.round(mins / 60)} h`;
  const trip = [p.line, p.station].filter(Boolean).join(' · ');
  switch (kind) {
    case 'departure': return { title: fr ? `${p.who} propose un départ ${when}` : `${p.who} suggests a departure ${when}`, body: trip + (p.direction ? ` → ${p.direction}` : '') };
    case 'joined': return { title: fr ? `${p.who} vient avec toi` : `${p.who} is coming with you`, body: trip };
    case 'message': return { title: fr ? `Nouveau message de ${p.who}` : `New message from ${p.who}`, body: trip };
    case 'there': return { title: fr ? `${p.who} est au point de rendez-vous` : `${p.who} is at the meeting point`, body: trip };
    case 'home': return { title: fr ? `${p.who} est bien rentrée` : `${p.who} is home safe`, body: trip };
    case 'cancelled': return { title: fr ? 'Départ annulé' : 'Departure cancelled', body: trip };
    case 'godchild': return { title: fr ? `${p.who} a rejoint Ensemble` : `${p.who} joined Ensemble`, body: fr ? 'Tu es sa marraine. Merci de veiller sur elle.' : 'You are her sponsor. Thank you for looking out for her.' };
    case 'report': return { title: fr ? 'Signalement dans Ensemble' : 'Report in Ensemble', body: fr ? 'À examiner sur sereniteapp.com/admin' : 'Review it on sereniteapp.com/admin' };
    case 'test': return { title: fr ? 'Les alertes fonctionnent' : 'Alerts are working', body: fr ? 'Les prochaines arriveront ici.' : 'The next ones will show up here.' };
    // Famille : messages prédéfinis entre un mineur et ses parents.
    case 'f_pars': return { title: fr ? `${p.who} : « Je pars »` : `${p.who}: “I’m leaving”`, body: fr ? 'Touche pour suivre le trajet.' : 'Tap to follow the trip.' };
    case 'f_arrive': return { title: fr ? `${p.who} : « C’est bon, j’y suis »` : `${p.who}: “I’m here”`, body: fr ? 'Le partage du trajet est terminé.' : 'Trip sharing has ended.' };
    case 'f_retard': return { title: fr ? `${p.who} : « Je vais être en retard »` : `${p.who}: “I’m going to be late”`, body: '' };
    case 'f_cherche': return { title: fr ? `${p.who} : « Viens me chercher »` : `${p.who}: “Come and get me”`, body: fr ? 'Touche pour voir où c’est.' : 'Tap to see where.' };
    case 'f_appelle': return { title: fr ? `${p.who} : « Appelle-moi »` : `${p.who}: “Call me”`, body: '' };
    case 'f_aide': return { title: fr ? `${p.who} a besoin d’aide` : `${p.who} needs help`, body: fr ? 'Appelle tout de suite. Touche pour voir sa position.' : 'Call right now. Tap to see the location.' };
    case 'f_arret': return { title: fr ? `${p.who} a arrêté le partage du trajet` : `${p.who} stopped sharing the trip`, body: fr ? 'Avant l’arrivée prévue.' : 'Before the planned arrival.' };
    case 'f_ok': return { title: `${p.who} : « OK »`, body: '' };
    case 'f_jarrive': return { title: fr ? `${p.who} : « J’arrive »` : `${p.who}: “I’m on my way”`, body: '' };
    case 'f_ou_es_tu': return { title: fr ? `${p.who} : « Tu es où ? »` : `${p.who}: “Where are you?”`, body: '' };
    default: return { title: 'Sérénité', body: '' };
  }
}

/* ---------- Google : jeton de courte durée, obtenu avec notre propre signature ---------- */
type Fcm = { project: string; provider: string; account?: string };
let cached: { token: string; until: number } | null = null;
async function googleToken(cfg: Fcm): Promise<string> {
  if (cached && cached.until > Date.now()) return cached.token;
  const k = await signer();
  const jwt = await new SignJWT({})
    .setProtectedHeader({ alg: 'RS256', kid: k.kid })
    .setIssuer(ISSUER).setSubject('ensemble-push').setAudience(`https://iam.googleapis.com/${cfg.provider}`)
    .setIssuedAt().setExpirationTime('10m')
    .sign(await importJWK(k.priv, 'RS256'));
  // Portée large, mais les droits réels se limitent au rôle accordé dans Google : envoyer des notifications.
  const scope = 'https://www.googleapis.com/auth/cloud-platform';
  const r = await fetch('https://sts.googleapis.com/v1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grantType: 'urn:ietf:params:oauth:grant-type:token-exchange', audience: `//iam.googleapis.com/${cfg.provider}`, scope, requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token', subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt', subjectToken: jwt }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`sts ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  let token = j.access_token as string;
  if (cfg.account) {
    const i = await fetch(`https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${cfg.account}:generateAccessToken`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: ['https://www.googleapis.com/auth/firebase.messaging'], lifetime: '3600s' }),
    });
    const a = await i.json();
    if (!i.ok) throw new Error(`compte ${i.status} ${JSON.stringify(a).slice(0, 300)}`);
    token = a.accessToken;
  }
  cached = { token, until: Date.now() + 45 * 60000 };
  return token;
}

async function sendFcm(cfg: Fcm, d: Device, m: { title: string; body: string; url: string; tag: string; channel: string }): Promise<'ok' | 'gone'> {
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${cfg.project}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await googleToken(cfg)}`, 'Content-Type': 'application/json' },
    // « data » seul : l'appli affiche l'alerte elle-même, et sait quoi ouvrir quand on la touche.
    body: JSON.stringify({ message: { token: d.token, android: { priority: 'HIGH', ttl: '3600s' }, data: { title: m.title, message: m.body, tag: m.tag, channelId: m.channel, color: '#1E5B54', body: JSON.stringify({ url: m.url }) } } }),
  });
  if (r.ok) return 'ok';
  const text = await r.text();
  if (r.status === 404 || text.includes('UNREGISTERED') || text.includes('not a valid FCM registration token')) return 'gone';
  throw new Error(`fcm ${r.status} ${text.slice(0, 300)}`);
}

/* ---------- Apple : jeton signé avec la clé du compte développeur, à garder entre 20 et 60 minutes ---------- */
const APNS_TOPIC = 'app.serenite.france';
const apns = { p8: Deno.env.get('APNS_KEY_P8'), kid: Deno.env.get('APNS_KEY_ID'), team: Deno.env.get('APNS_TEAM_ID') };
const apnsReady = Boolean(apns.p8 && apns.kid && apns.team);
let apple: { token: string; until: number } | null = null;
async function appleToken(): Promise<string> {
  if (apple && apple.until > Date.now()) return apple.token;
  // Une clé collée sur une seule ligne perd ses retours : on accepte aussi « \n ».
  const key = await importPKCS8(apns.p8!.replace(/\\n/g, '\n').trim(), 'ES256');
  const token = await new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: apns.kid! }).setIssuer(apns.team!).setIssuedAt().sign(key);
  apple = { token, until: Date.now() + 45 * 60000 };
  return token;
}
function apnsBody(m: { title: string; body: string; url: string; tag: string; channel: string }) {
  return JSON.stringify({
    aps: { alert: m.body ? { title: m.title, body: m.body } : { title: m.title }, sound: 'default', 'thread-id': m.tag, 'interruption-level': 'active' },
    body: { url: m.url }, // lu par l'appli quand on touche l'alerte
  });
}
async function sendApns(d: Device, m: { title: string; body: string; url: string; tag: string; channel: string }): Promise<'ok' | 'gone'> {
  const r = await fetch(`https://api.push.apple.com/3/device/${d.token}`, {
    method: 'POST',
    headers: {
      authorization: `bearer ${await appleToken()}`, 'apns-topic': APNS_TOPIC, 'apns-push-type': 'alert', 'apns-priority': '10',
      'apns-expiration': String(Math.floor(Date.now() / 1000) + 3600), 'apns-collapse-id': m.tag.slice(0, 64),
    },
    body: apnsBody(m),
    signal: AbortSignal.timeout(8000),
  });
  if (r.ok) { await r.body?.cancel(); return 'ok'; }
  const reason = String((await r.json().catch(() => ({}))).reason ?? '');
  // Seule une désinscription certaine efface l'appareil ; une clé mal réglée ne doit pas vider la liste.
  if (r.status === 410 || reason === 'BadDeviceToken') return 'gone';
  if (reason === 'ExpiredProviderToken' || reason === 'InvalidProviderToken') apple = null;
  throw new Error(`apns ${r.status} ${reason}`);
}

async function sendWeb(d: Device, m: { title: string; body: string; url: string; tag: string }): Promise<'ok' | 'gone'> {
  const v = await vapid();
  try {
    await webpush.sendNotification({ endpoint: d.token, keys: { p256dh: d.p256dh!, auth: d.auth! } }, JSON.stringify(m), {
      vapidDetails: { subject: CONTACT, publicKey: v.publicKey, privateKey: v.privateKey }, TTL: 3600, urgency: 'high', timeout: 8000,
    });
    return 'ok';
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) return 'gone';
    throw new Error(`web ${code ?? ''} ${String((e as Error).message).slice(0, 200)}`);
  }
}

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': status === 200 ? 'public, max-age=300' : 'no-store' } });

Deno.serve(async (req) => {
  try {
    const path = new URL(req.url).pathname;
    if (req.method === 'GET') {
      if (path.endsWith('/.well-known/openid-configuration'))
        return json({ issuer: ISSUER, jwks_uri: `${ISSUER}/jwks`, response_types_supported: ['id_token'], subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'] });
      if (path.endsWith('/jwks')) return json({ keys: [(await signer()).pub] });
      if (path.endsWith('/vapid')) return json({ key: (await vapid()).publicKey });
      return json({ error: 'introuvable' }, 404);
    }
    if (req.method !== 'POST') return json({ error: 'méthode' }, 405);
    const { id } = await req.json().catch(() => ({}));
    if (!/^[0-9a-f-]{36}$/.test(String(id))) return json({ error: 'id' }, 400);
    const job = await rpc<Job | null>('push_take', { p_id: id });
    if (!job) return json({ sent: 0 });
    const cfg = job.devices.some((d) => d.kind === 'fcm') ? await rpc<Fcm | null>('push_key', { p_name: 'fcm', p_value: null }) : null;
    const family = job.params.family;
    const url = family ? (family === 'parent' ? '/famille' : '/mineur') : job.params.group ? `/ensemble/${job.params.group}` : '/ensemble';
    const channel = family ? 'famille' : 'ensemble';
    const tag = family ? job.kind : `${job.kind === 'departure' ? 'depart' : job.kind === 'message' ? 'message' : 'groupe'}-${job.params.group ?? job.kind}`;
    let sent = 0;
    const errors: string[] = [];
    const gone: string[] = [];
    const queue = [...job.devices];
    await Promise.all(Array.from({ length: 10 }, async () => {
      for (let d = queue.pop(); d; d = queue.pop()) {
        if ((d.kind === 'fcm' && !cfg) || (d.kind === 'apns' && !apnsReady)) continue;
        const m = { ...words(job.kind, job.params, d.lang), url, tag, channel };
        try {
          const r = d.kind === 'fcm' ? await sendFcm(cfg!, d, m) : d.kind === 'apns' ? await sendApns(d, m) : await sendWeb(d, m);
          if (r === 'ok') sent++;
          else gone.push(d.id);
        } catch (e) { errors.push((e as Error).message); }
      }
    }));
    if (gone.length) await rpc('push_gone', { p_ids: gone });
    // Jamais de jeton ni de prénom dans les journaux.
    console.log(JSON.stringify({ kind: job.kind, devices: job.devices.length, sent, gone: gone.length, errors: [...new Set(errors)].slice(0, 3) }));
    return json({ sent }, 202);
  } catch (e) {
    console.error('envoi impossible :', (e as Error).message);
    return json({ error: 'envoi impossible' }, 500);
  }
});
