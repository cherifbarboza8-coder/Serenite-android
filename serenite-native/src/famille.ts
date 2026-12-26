// Famille : un compte mineur, autorisé par un parent. Messages prédéfinis uniquement, jamais de texte libre.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { getLang, t } from './i18n';
import { colors } from './theme';
import { supabase } from './supabase';
import type { IconName } from './ui/Icon';

export type Kind = 'pars' | 'arrive' | 'retard' | 'cherche' | 'appelle' | 'aide' | 'arret' | 'ok' | 'jarrive' | 'ou_es_tu';
export type Msg = { kind: Kind; at: string; child?: boolean; mine?: boolean; who?: string };
export type Parent = { id: string; name: string; phone: string | null; alerts: boolean };
export type Child = { id: string; name: string; trip: string | null; messages: Msg[] };
export type Family = { status: 'adult' | 'pending' | 'approved'; code?: string | null; parents?: Parent[]; last?: Msg | null; children?: Child[] };

export const WORDS: Record<Kind, string> = {
  pars: 'Je pars', arrive: 'C’est bon, j’y suis', retard: 'Je vais être en retard', cherche: 'Viens me chercher', appelle: 'Appelle-moi',
  aide: 'J’ai besoin d’aide', arret: 'A arrêté le partage du trajet', ok: 'OK', jarrive: 'J’arrive', ou_es_tu: 'Tu es où ?',
};
export const QUICK: { kind: Kind; icon: IconName; color: string; tint: string }[] = [
  { kind: 'arrive', icon: 'check', color: colors.primary, tint: colors.primarySoft },
  { kind: 'retard', icon: 'calendar', color: '#A15C00', tint: '#FDEBCB' },
  { kind: 'cherche', icon: 'pin', color: '#6941C6', tint: '#EDE7FC' },
  { kind: 'appelle', icon: 'phone', color: '#2F5DA8', tint: '#E2EAFB' },
];
export const REPLIES: Kind[] = ['ok', 'jarrive', 'ou_es_tu'];
export const clock = (at: string) => new Date(at).toLocaleTimeString(getLang() === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' });
/** « Maman », « Maman et Papa ». */
export const names = (p: Parent[] = []) => p.map((x) => x.name).join(` ${t('et')} `) || t('tes parents');

/** Mois et année de naissance → âge et mois des 18 ans. La date n'est jamais envoyée pour un adulte. */
export function birth(month: string, year: string): { age: number; until: string } | null {
  const m = Number(month), y = Number(year), now = new Date();
  if (!(m >= 1 && m <= 12) || !(y >= 1900 && y <= now.getFullYear())) return null;
  // Le mois d'anniversaire compte comme non fêté : on ne se trompe jamais dans le sens « trop vieux ».
  const next = m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 };
  const months = (now.getFullYear() - next.y) * 12 + now.getMonth() + 1 - next.m;
  return { age: Math.floor(months / 12), until: `${next.y + 18}-${String(next.m).padStart(2, '0')}` };
}

const E2E = process.env.EXPO_PUBLIC_E2E === '1';
const DEMO: Family = { status: 'adult', code: 'K7M2P9QD', parents: [{ id: 'a', name: 'Maman', phone: '0600000000', alerts: true }], last: { kind: 'jarrive', at: new Date().toISOString(), who: 'Maman' },
  children: [{ id: 'b', name: 'Léa', trip: 'demo', messages: [{ kind: 'pars', at: new Date().toISOString(), child: true }] }] };

let current: Family | undefined;
let owner: string | undefined;
const listeners = new Set<(f: Family | undefined) => void>();
const put = (f: Family | undefined) => { current = f; listeners.forEach((l) => l(f)); };
const key = (u: string) => `serenite.famille.${u}`;

export async function refreshFamily(): Promise<void> {
  if (E2E || !owner) return;
  const me = owner;
  const { data, error } = await supabase.rpc('my_family');
  if (me !== owner) return;
  if (error || !data?.status) throw new Error(error?.message ?? t('Pas de connexion. Réessaie dans un instant.'));
  put(data as Family);
  await AsyncStorage.setItem(key(me), JSON.stringify(data)).catch(() => {});
}
/** Au démarrage : la dernière réponse connue d'abord, la base ensuite. Un compte marqué mineur ne voit jamais l'espace adulte. */
export function openFamily(user: { id: string; user_metadata?: Record<string, unknown> } | undefined) {
  if (owner === user?.id && current) return;
  owner = user?.id;
  put(undefined);
  if (!user) return;
  if (E2E) return put(DEMO);
  const until = String(user.user_metadata?.minor_until ?? '');
  const fallback: Family = until && new Date(`${until}-01`) > new Date() ? { status: 'pending' } : { status: 'adult', children: [] };
  AsyncStorage.getItem(key(user.id)).then((raw) => { if (raw && owner === user.id && !current) put(JSON.parse(raw)); }).catch(() => {});
  refreshFamily().catch(() => {}).finally(() => { if (owner === user.id && !current) put(fallback); });
  setTimeout(() => { if (owner === user.id && !current) put(fallback); }, 4000);
}
export function useFamily() {
  const [f, set] = useState(current);
  useEffect(() => { listeners.add(set); set(current); return () => { listeners.delete(set); }; }, []);
  return f;
}

/** Renvoie vrai si le destinataire a activé les alertes : sinon on propose un SMS. */
export async function say(kind: Kind, child?: string): Promise<boolean> {
  if (E2E) return true;
  const { data, error } = await supabase.rpc('family_say', { p_kind: kind, p_child: child ?? null });
  if (error) throw new Error(t(error.message));
  refreshFamily().catch(() => {});
  return !!data;
}
export async function approve(code: string, name: string, phone: string): Promise<string> {
  const { data, error } = await supabase.rpc('family_approve', { p_code: code, p_name: name, p_phone: phone, p_consent: true });
  if (error) throw new Error(t(error.message));
  if (!data?.ok) throw new Error(t(data?.error ?? 'Réessaie.'));
  await refreshFamily().catch(() => {});
  return data.name;
}
export async function invite(child: string): Promise<string> {
  const { data, error } = await supabase.rpc('family_invite', { p_child: child });
  if (error) throw new Error(t(error.message));
  return data as string;
}
export async function unlink(other: string) {
  const { error } = await supabase.rpc('family_remove', { p_other: other });
  if (error) throw new Error(t(error.message));
  await refreshFamily().catch(() => {});
}
export const spaced = (c: string) => `${c.slice(0, 4)} ${c.slice(4)}`;
