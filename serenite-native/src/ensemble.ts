// Mode Ensemble : se regrouper entre femmes parrainées, par ligne, direction, heure et point de rendez-vous.
import { demo, isDemo } from './ensembleDemo';
import { getLang, t } from './i18n';
import { supabase } from './supabase';
import type { IconName } from './ui/Icon';

export type Mode = 'metro' | 'train' | 'tram' | 'bus' | 'marche' | 'taxi';
export type State = 'going' | 'there' | 'home';
export type Departure = {
  id: string; mode: Mode; line: string; direction: string | null; station: string; meeting_point: string | null;
  lat: number | null; lng: number | null; depart_at: string; car: string | null; note: string | null;
  creator_name: string; is_creator: boolean; participants: number; joined: boolean; my_state: State | null;
};
export type Person = { user_id: string; display_name: string; is_me: boolean; state: State };
export type Message = { id: number; body: string; created_at: string; author: string; is_me: boolean };
export type Invite = { code: string | null; label: string | null; expires_at: string; used_at: string | null; member_name: string | null; member_status: string | null };
export type Status = 'none' | 'active' | 'suspended' | 'banned';
export type Sex = 'f' | 'h' | 'x';
export const SEXES: { id: Sex; label: string }[] = [{ id: 'f', label: 'Une femme' }, { id: 'h', label: 'Un homme' }, { id: 'x', label: 'Je préfère ne pas le dire' }];
/** essai : période de test, Ensemble est ouvert à tous les testeurs adultes. */
export type Me = { status: Status; admin: boolean; can_sponsor: boolean; sponsor_from: string | null; ready: boolean; essai?: boolean; sex?: Sex | null };
export type NewDeparture = {
  mode: Mode; line: string; direction: string; station: string; meeting_point: string | null; lat: number | null; lng: number | null;
  depart_at: Date; car: string | null; note: string;
};

export const MODES: { id: Mode; label: string; icon: IconName }[] = [
  { id: 'metro', label: 'Métro / RER', icon: 'train' },
  { id: 'train', label: 'Train', icon: 'train' },
  { id: 'tram', label: 'Tram', icon: 'train' },
  { id: 'bus', label: 'Bus', icon: 'route' },
  { id: 'marche', label: 'À pied', icon: 'walk' },
  { id: 'taxi', label: 'Taxi / VTC', icon: 'taxi' },
];
export const CARS = [
  { id: 'tete', label: 'Tête' },
  { id: 'milieu', label: 'Milieu' },
  { id: 'queue', label: 'Queue' },
] as const;
export const onRails = (m: Mode) => m === 'metro' || m === 'train' || m === 'tram';
export const modeIcon = (m: Mode): IconName => MODES.find((x) => x.id === m)?.icon ?? 'train';

const fail = (error: { message: string } | null) => { if (error) throw new Error(t(error.message)); };

export async function me(): Promise<Me> {
  // Test sur émulateur : la session est fictive, on montre l'aperçu administrateur.
  if (process.env.EXPO_PUBLIC_E2E === '1') return { status: 'none', admin: true, can_sponsor: false, sponsor_from: null, ready: false };
  const { data, error } = await supabase.rpc('my_ensemble');
  if (!error && data) return { ...(data as Omit<Me, 'ready'>), ready: true };
  if (error?.code !== 'PGRST202') throw new Error(error?.message);
  const { data: admin } = await supabase.rpc('is_admin');
  return { status: 'none', admin: admin === true, can_sponsor: false, sponsor_from: null, ready: false };
}

/** Compte créé avant la question : une seule réponse possible. */
export async function setMySex(sex: Sex) {
  const { error } = await supabase.rpc('set_my_sex', { p_sex: sex });
  fail(error);
}

export async function join(code: string, name: string, accept: boolean) {
  const { data, error } = await supabase.rpc('join_ensemble', { p_code: code, p_name: name, p_accept: accept });
  if (error) throw new Error(error.code === 'PGRST202' ? t('Ensemble ouvre très bientôt.') : error.message);
  if (!data?.ok) throw new Error(t(data?.error ?? 'Code invalide ou expiré'));
}

/* ---------- Départs ---------- */
export async function departures(preview = false): Promise<Departure[]> {
  if (preview) return demo.list();
  const { data, error } = await supabase.rpc('ensemble_departures');
  fail(error);
  return (data as Departure[]) ?? [];
}
export async function departure(id: string): Promise<Departure | null> {
  if (isDemo(id)) return demo.get(id);
  const { data, error } = await supabase.rpc('ensemble_departures', { p_id: id });
  fail(error);
  return (data as Departure[])?.[0] ?? null;
}
export async function create(g: NewDeparture, preview = false): Promise<string> {
  if (preview) return demo.create(g);
  const { data, error } = await supabase
    .from('ensemble_groups')
    .insert({
      mode: g.mode, line: g.line.trim(), direction: g.direction.trim() || null, station: g.station.trim(), meeting_point: g.meeting_point,
      lat: g.lat, lng: g.lng, depart_at: g.depart_at.toISOString(), car: g.car, note: g.note.trim() || null,
    })
    .select('id')
    .single();
  fail(error);
  return data!.id as string;
}
export async function joinDeparture(id: string) {
  if (isDemo(id)) return demo.join(id);
  const { error } = await supabase.from('ensemble_participants').insert({ group_id: id });
  if (error && error.code !== '23505') throw new Error(error.code === '42501' ? t('Ce départ n’est plus disponible.') : t(error.message));
}
export async function leaveDeparture(id: string) {
  if (isDemo(id)) return demo.leave(id);
  const { data: u } = await supabase.auth.getUser();
  const { error } = await supabase.from('ensemble_participants').delete().eq('group_id', id).eq('user_id', u.user?.id ?? '');
  fail(error);
}
export async function cancelDeparture(id: string) {
  if (isDemo(id)) return demo.cancel(id);
  const { error } = await supabase.from('ensemble_groups').delete().eq('id', id);
  fail(error);
}
export async function setState(id: string, state: State) {
  if (isDemo(id)) return demo.state(id, state);
  const { error } = await supabase.rpc('set_my_state', { p_group: id, p_state: state });
  fail(error);
}
export async function people(id: string): Promise<Person[]> {
  if (isDemo(id)) return demo.people(id);
  const { data, error } = await supabase.rpc('group_people', { p_group: id });
  fail(error);
  return (data as Person[]) ?? [];
}
export async function messages(id: string): Promise<Message[]> {
  if (isDemo(id)) return demo.messages(id);
  const { data, error } = await supabase.rpc('group_messages', { p_group: id });
  fail(error);
  return (data as Message[]) ?? [];
}
export async function send(id: string, body: string) {
  if (isDemo(id)) return demo.send(id, body);
  const { error } = await supabase.from('ensemble_messages').insert({ group_id: id, body: body.trim() });
  fail(error);
}

/* ---------- Sécurité entre membres ---------- */
export async function report(user: string, group: string, reason: string) {
  if (isDemo(group)) return;
  const { error } = await supabase.rpc('report_member', { p_user: user, p_group: group, p_reason: reason });
  fail(error);
}
export async function block(user: string, group: string) {
  if (isDemo(group)) return;
  const { error } = await supabase.rpc('block_member', { p_user: user, p_group: group });
  fail(error);
}
export async function blocks(): Promise<{ user_id: string; display_name: string }[]> {
  const { data, error } = await supabase.rpc('my_blocks');
  fail(error);
  return data ?? [];
}
export async function unblock(user: string) {
  const { error } = await supabase.rpc('unblock_member', { p_user: user });
  fail(error);
}
export async function leaveEnsemble() {
  const { error } = await supabase.rpc('leave_ensemble');
  fail(error);
}

/* ---------- Parrainage ---------- */
export const prettyCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;
export async function invites(): Promise<Invite[]> {
  const { data, error } = await supabase.rpc('my_invites');
  fail(error);
  return (data as Invite[]) ?? [];
}
export async function createInvite(label: string, founder = false): Promise<string> {
  const { data, error } = await supabase.rpc(founder ? 'admin_create_invite' : 'create_invite', { p_label: label });
  fail(error);
  return data as string;
}
export async function cancelInvite(code: string) {
  const { error } = await supabase.rpc('cancel_invite', { p_code: code });
  fail(error);
}
export const inviteText = (code: string) =>
  t('Je t’invite dans Ensemble, l’espace entre femmes de Sérénité pour ne plus rentrer seule. Ton code : {code} (valable 7 jours, une seule fois). Ouvre https://sereniteapp.com/app/ensemble?code={code} ou saisis-le dans l’appli, onglet Ensemble.', { code: prettyCode(code) });

/* ---------- Administrateur ---------- */
export async function adminStats(): Promise<{ members: number; suspended: number; departures: number; reports: number }> {
  const { data, error } = await supabase.rpc('admin_ensemble');
  fail(error);
  return data;
}

/* ---------- Affichage ---------- */
export const clock = (iso: string) => new Date(iso).toLocaleTimeString(getLang() === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' });
export function timeLabel(iso: string) {
  const d = new Date(iso);
  const mins = Math.round((d.getTime() - Date.now()) / 60000);
  const hm = clock(iso);
  if (mins < -5) return t('parti à {h}', { h: hm });
  if (mins <= 1) return `${t('maintenant')} · ${hm}`;
  if (mins < 60) return `${t('dans {n} min', { n: mins })} · ${hm}`;
  return d.toDateString() === new Date().toDateString() ? hm : `${t('demain')} · ${hm}`;
}
