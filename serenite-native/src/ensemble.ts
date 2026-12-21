import { getLang, t } from './i18n';
// Mode Ensemble : se regrouper entre femmes vérifiées par parrainage, par ligne, direction, heure et voiture.
import { supabase } from './supabase';

export type Group = {
  id: string;
  creator_id: string;
  line: string;
  direction: string | null;
  station: string;
  depart_at: string;
  car: 'tete' | 'milieu' | 'queue' | null;
  note: string | null;
  participants: number;
  joined: boolean;
};
export type Person = { user_id: string; display_name: string; is_me: boolean };
export type Message = { id: number; body: string; created_at: string; author: string; is_me: boolean };

export const CARS = [
  { id: 'tete', label: 'Tête' },
  { id: 'milieu', label: 'Milieu' },
  { id: 'queue', label: 'Queue' },
] as const;

export async function membership(): Promise<'none' | 'member' | 'banned'> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return 'none';
  const { data } = await supabase.from('ensemble_members').select('status').eq('user_id', u.user.id).maybeSingle();
  if (!data) return 'none';
  return data.status === 'active' ? 'member' : 'banned';
}

export async function listGroups(): Promise<Group[]> {
  const { data: u } = await supabase.auth.getUser();
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const { data: groups, error } = await supabase
    .from('ensemble_groups')
    .select('*, ensemble_participants(user_id)')
    .gte('depart_at', since)
    .order('depart_at')
    .limit(80);
  if (error) throw error;
  return (groups ?? []).map((g: any) => ({
    ...g,
    participants: g.ensemble_participants?.length ?? 0,
    joined: (g.ensemble_participants ?? []).some((p: any) => p.user_id === u.user?.id),
  }));
}

export async function createGroup(g: { line: string; direction: string; station: string; depart_at: Date; car: string | null; note: string }) {
  const { data, error } = await supabase
    .from('ensemble_groups')
    .insert({
      line: g.line.trim(),
      direction: g.direction.trim() || null,
      station: g.station.trim(),
      depart_at: g.depart_at.toISOString(),
      car: g.car,
      note: g.note.trim() || null,
    })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function joinGroup(id: string) {
  const { error } = await supabase.from('ensemble_participants').insert({ group_id: id });
  if (error && !String(error.message).includes('duplicate')) throw error;
}
export async function leaveGroup(id: string) {
  const { data: u } = await supabase.auth.getUser();
  await supabase.from('ensemble_participants').delete().eq('group_id', id).eq('user_id', u.user?.id ?? '');
}
export async function getGroup(id: string) {
  const { data } = await supabase.from('ensemble_groups').select('*').eq('id', id).maybeSingle();
  return data as Omit<Group, 'participants' | 'joined'> | null;
}
export async function people(id: string): Promise<Person[]> {
  const { data } = await supabase.rpc('group_people', { p_group: id });
  return (data as Person[]) ?? [];
}
export async function messages(id: string): Promise<Message[]> {
  const { data } = await supabase.rpc('group_messages', { p_group: id });
  return (data as Message[]) ?? [];
}
export async function send(id: string, body: string) {
  const { error } = await supabase.from('ensemble_messages').insert({ group_id: id, body: body.trim() });
  if (error) throw error;
}
export async function reportMember(reported: string, group: string, reason: string) {
  const { error } = await supabase.from('ensemble_reports').insert({ reported_id: reported, group_id: group, reason });
  if (error) throw error;
}
export async function createInvite(): Promise<string> {
  const { data, error } = await supabase.rpc('create_invite');
  if (error) throw error;
  return data as string;
}
export async function redeem(code: string) {
  const { error } = await supabase.rpc('redeem_invite', { p_code: code });
  if (error) throw error;
}

export function timeLabel(iso: string) {
  const d = new Date(iso);
  const mins = Math.round((d.getTime() - Date.now()) / 60000);
  const hm = d.toLocaleTimeString(getLang() === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (mins < -5) return t('parti à {h}', { h: hm });
  if (mins <= 1) return `${t('maintenant')} · ${hm}`;
  if (mins < 60) return `${t('dans {n} min', { n: mins })} · ${hm}`;
  return hm;
}
