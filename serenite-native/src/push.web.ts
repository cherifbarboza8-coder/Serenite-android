// Alertes Ensemble dans le navigateur (Web Push, sans service tiers à installer).
import { SUPABASE_URL } from './config';
import { getLang, t } from './i18n';
import { PushStatus, safeUrl } from './pushState';
import { supabase } from './supabase';

const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
const text = (b: ArrayBuffer | null) => (b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '');
const current = async () => (await navigator.serviceWorker.getRegistration('/app/'))?.pushManager.getSubscription() ?? null;

export async function status(): Promise<PushStatus> {
  // Sur iPhone, les alertes n'existent que pour un site ajouté à l'écran d'accueil.
  if (!supported()) return typeof window !== 'undefined' && iphone() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && (await current()) ? 'on' : 'off';
}

async function register(sub: PushSubscription) {
  const { error } = await supabase.rpc('register_device', { p_kind: 'web', p_token: sub.endpoint, p_p256dh: text(sub.getKey('p256dh')), p_auth: text(sub.getKey('auth')), p_lang: getLang() });
  if (error) throw new Error(/check constraint/.test(error.message) ? t('Ce navigateur n’est pas compatible. Essaie Chrome, Firefox, Edge ou Safari.') : t(error.message));
}

export async function enable(): Promise<PushStatus> {
  const s = await status();
  if (s === 'install' || s === 'unsupported') return s;
  const p = await Notification.requestPermission();
  if (p !== 'granted') return p === 'denied' ? 'denied' : 'off';
  await navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' });
  const reg = await navigator.serviceWorker.ready;
  const res = await fetch(`${SUPABASE_URL}/functions/v1/ensemble-push/vapid`);
  if (!res.ok) throw new Error(t('Pas de connexion. Réessaie dans un instant.'));
  const { key } = await res.json();
  const old = await reg.pushManager.getSubscription();
  if (old && text(old.options.applicationServerKey) !== key) await old.unsubscribe();
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  try { await register(sub); } catch (e) { await sub.unsubscribe().catch(() => {}); throw e; }
  return 'on';
}

export async function refresh() {
  if ((await status()) !== 'on') return;
  const sub = await current();
  if (sub) await register(sub);
}

export async function forgetDevice() {
  if (!supported()) return;
  const sub = await current().catch(() => null);
  if (!sub) return;
  await supabase.rpc('unregister_device', { p_token: sub.endpoint }).then(() => {}, () => {});
  await sub.unsubscribe().catch(() => {});
}

export const openSettings: (() => void) | null = null;

/** Alerte touchée alors que le site est déjà ouvert : le service d'arrière-plan nous envoie l'adresse. */
export function listen(open: (url: string) => void): () => void {
  if (!supported()) return () => {};
  const on = (e: MessageEvent) => { const url = safeUrl(e.data?.open); if (url) open(url); };
  navigator.serviceWorker.addEventListener('message', on);
  return () => navigator.serviceWorker.removeEventListener('message', on);
}
