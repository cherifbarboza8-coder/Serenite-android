-- Ensemble v2 : parrainage suivi, points de rendez-vous, « bien rentrée », blocage, suspension, vue admin, effacement réel.

-- ===== Membres et invitations =====
alter table public.ensemble_members drop constraint ensemble_members_status_check;
alter table public.ensemble_members add constraint ensemble_members_status_check check (status in ('active','suspended','banned'));
alter table public.ensemble_members add column accepted_at timestamptz;
alter table public.ensemble_invites add column label text check (char_length(label) <= 40);
alter table public.ensemble_invites add column founder boolean not null default false;

-- Essais de code ratés (freine ceux qui essaient des codes au hasard).
create table public.ensemble_tries (user_id uuid not null references auth.users(id) on delete cascade, at timestamptz not null default now());
create index ensemble_tries_idx on public.ensemble_tries(user_id, at);
alter table public.ensemble_tries enable row level security;
revoke all on public.ensemble_tries from anon, authenticated;

-- Une marraine doit être membre depuis 48 h (sauf les premières, invitées par l'équipe).
create function public.can_sponsor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ensemble_members where user_id = auth.uid() and status = 'active'
    and (sponsor_id is null or joined_at < now() - interval '48 hours'));
$$;

drop function public.create_invite();
create function public.create_invite(p_label text default null) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare c text; n int;
begin
  if not public.is_member() then raise exception 'Réservé aux membres'; end if;
  if not public.can_sponsor() then raise exception 'Tu pourras parrainer 48 h après ton arrivée dans Ensemble'; end if;
  perform 1 from public.ensemble_members where user_id = auth.uid() for update;
  select count(*) into n from public.ensemble_invites where sponsor_id = auth.uid() and used_by is null and expires_at > now();
  if n >= 3 then raise exception 'Tu as déjà 3 invitations en attente'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.ensemble_invites (code, sponsor_id, label) values (c, auth.uid(), nullif(left(trim(p_label), 40), ''));
  return c;
end $$;

-- L'admin invite les premières marraines ; il ne devient pas membre pour autant.
create function public.admin_create_invite(p_label text default null) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare c text;
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.ensemble_invites (code, sponsor_id, label, founder) values (c, auth.uid(), nullif(left(trim(p_label), 40), ''), true);
  return c;
end $$;

create function public.cancel_invite(p_code text) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.ensemble_invites where code = p_code and sponsor_id = auth.uid() and used_by is null;
$$;

create function public.my_invites() returns table (code text, label text, expires_at timestamptz, used_at timestamptz, member_name text, member_status text)
language sql stable security definer set search_path = '' as $$
  select case when i.used_by is null and i.used_at is null then i.code end, i.label, i.expires_at, i.used_at, nullif(p.display_name, ''), m.status
  from public.ensemble_invites i
  left join public.profiles p on p.id = i.used_by
  left join public.ensemble_members m on m.user_id = i.used_by
  where i.sponsor_id = auth.uid() and (i.used_at is not null or i.expires_at > now())
  order by i.created_at desc limit 100;
$$;

-- Entrée : code + engagement. Renvoie une erreur lisible (pas d'exception, pour compter les essais).
drop function public.redeem_invite(text);
create function public.join_ensemble(p_code text, p_name text, p_accept boolean) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare inv public.ensemble_invites; st text; me uuid := auth.uid(); nm text := left(trim(coalesce(p_name, '')), 40);
begin
  if me is null then return json_build_object('ok', false, 'error', 'Connecte-toi d’abord'); end if;
  if p_accept is not true then return json_build_object('ok', false, 'error', 'Il faut accepter l’engagement'); end if;
  if char_length(nm) < 2 then return json_build_object('ok', false, 'error', 'Indique ton prénom'); end if;
  perform pg_advisory_xact_lock(hashtext('ensemble:' || me::text));
  select status into st from public.ensemble_members where user_id = me;
  if st in ('banned', 'suspended') then return json_build_object('ok', false, 'error', 'Accès refusé'); end if;
  if st = 'active' then return json_build_object('ok', true); end if;
  if (select count(*) from public.ensemble_tries where user_id = me and at > now() - interval '1 hour') >= 5 then
    return json_build_object('ok', false, 'error', 'Trop d’essais. Réessaie dans une heure.');
  end if;
  select * into inv from public.ensemble_invites
    where code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')) and used_at is null and expires_at > now()
      and sponsor_id <> me for update;
  if not found or not (inv.founder or exists (select 1 from public.ensemble_members where user_id = inv.sponsor_id and status = 'active')) then
    insert into public.ensemble_tries (user_id) values (me);
    return json_build_object('ok', false, 'error', 'Code invalide ou expiré');
  end if;
  update public.ensemble_invites set used_by = me, used_at = now() where code = inv.code;
  insert into public.ensemble_members (user_id, sponsor_id, accepted_at) values (me, case when inv.founder then null else inv.sponsor_id end, now());
  update public.profiles set display_name = nm where id = me;
  return json_build_object('ok', true);
end $$;

create function public.my_ensemble() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'status', coalesce((select status from public.ensemble_members where user_id = auth.uid()), 'none'),
    'admin', public.is_admin(),
    'can_sponsor', public.can_sponsor(),
    'sponsor_from', (select joined_at + interval '48 hours' from public.ensemble_members where user_id = auth.uid()));
$$;

-- ===== Blocage entre membres =====
create table public.ensemble_blocks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id), check (user_id <> blocked_id)
);
create index ensemble_blocks_blocked_idx on public.ensemble_blocks(blocked_id);
alter table public.ensemble_blocks enable row level security;
revoke all on public.ensemble_blocks from anon, authenticated;

create function public.blocked_with(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ensemble_blocks
    where (user_id = auth.uid() and blocked_id = p_user) or (blocked_id = auth.uid() and user_id = p_user));
$$;
create function public.my_blocks() returns table (user_id uuid, display_name text)
language sql stable security definer set search_path = '' as $$
  select b.blocked_id, coalesce(nullif(p.display_name, ''), 'Membre') from public.ensemble_blocks b
  left join public.profiles p on p.id = b.blocked_id where b.user_id = auth.uid() order by b.created_at desc;
$$;
create function public.unblock_member(p_user uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.ensemble_blocks where user_id = auth.uid() and blocked_id = p_user;
$$;

-- ===== Départs =====
alter table public.ensemble_groups add column mode text not null default 'train' check (mode in ('metro','train','tram','bus','marche','taxi'));
alter table public.ensemble_groups add column meeting_point text check (char_length(meeting_point) <= 80);
alter table public.ensemble_groups add column lat double precision check (lat between -90 and 90);  -- lieu public de rendez-vous, jamais une position en direct
alter table public.ensemble_groups add column lng double precision check (lng between -180 and 180);
alter table public.ensemble_participants add column state text not null default 'going' check (state in ('going','there','home'));
alter table public.ensemble_participants add column state_at timestamptz;

-- Un blocage avec n'importe quelle participante masque le départ, dans les deux sens.
create function public.group_blocked(p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ensemble_participants x where x.group_id = p_group and public.blocked_with(x.user_id))
    or exists (select 1 from public.ensemble_groups g where g.id = p_group and public.blocked_with(g.creator_id));
$$;

create function public.can_join(p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_member() and exists (select 1 from public.ensemble_groups g
    where g.id = p_group and g.depart_at > now() - interval '30 minutes' and not public.group_blocked(g.id));
$$;

drop policy "départ: visible des membres" on public.ensemble_groups;
create policy "départ: visible des membres" on public.ensemble_groups for select to authenticated
  using (public.is_member() and ((depart_at > now() - interval '30 minutes' and not public.group_blocked(id))
    or (depart_at > now() - interval '4 hours' and public.is_participant(id))
    or creator_id = (select auth.uid())));
drop policy "départ: créé par une membre" on public.ensemble_groups;
create policy "départ: créé par une membre" on public.ensemble_groups for insert to authenticated
  with check (public.is_member() and creator_id = (select auth.uid()) and depart_at > now() - interval '10 minutes');

-- On ne sait plus qui participe à un départ que l'on n'a pas rejoint (seulement combien).
drop policy "participation: visible des membres" on public.ensemble_participants;
create policy "participation: visible du groupe" on public.ensemble_participants for select to authenticated
  using (user_id = (select auth.uid()) or public.is_participant(group_id));
drop policy "participation: je rejoins" on public.ensemble_participants;
create policy "participation: je rejoins" on public.ensemble_participants for insert to authenticated
  with check (user_id = (select auth.uid()) and state = 'going' and public.can_join(group_id));
create trigger limite_participations before insert on public.ensemble_participants for each row execute function public.rate_limit('user_id', 'joined_at', '24 hours', '20');

create function public.ensemble_departures(p_id uuid default null) returns table (
  id uuid, mode text, line text, direction text, station text, meeting_point text, lat double precision, lng double precision,
  depart_at timestamptz, car text, note text, creator_name text, is_creator boolean, participants int, joined boolean, my_state text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.mode, g.line, g.direction, g.station, g.meeting_point, g.lat, g.lng, g.depart_at, g.car, g.note,
    coalesce(nullif(p.display_name, ''), 'Membre'), g.creator_id = auth.uid(),
    (select count(*)::int from public.ensemble_participants x where x.group_id = g.id), me.user_id is not null, me.state
  from public.ensemble_groups g
  left join public.profiles p on p.id = g.creator_id
  left join public.ensemble_participants me on me.group_id = g.id and me.user_id = auth.uid()
  where public.is_member() and (p_id is null or g.id = p_id)
    and ((g.depart_at > now() - interval '30 minutes' and not public.group_blocked(g.id))
      or (me.user_id is not null and g.depart_at > now() - interval '4 hours'))
  order by g.depart_at limit 200;
$$;

create function public.set_my_state(p_group uuid, p_state text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_participant(p_group) then raise exception 'Réservé aux participantes'; end if;
  update public.ensemble_participants set state = p_state, state_at = now() where group_id = p_group and user_id = auth.uid();
end $$;

drop function public.group_people(uuid);
create function public.group_people(p_group uuid) returns table (user_id uuid, display_name text, is_me boolean, state text)
language sql stable security definer set search_path = '' as $$
  select p.user_id, coalesce(nullif(pr.display_name, ''), 'Membre'), p.user_id = auth.uid(), p.state
  from public.ensemble_participants p left join public.profiles pr on pr.id = p.user_id
  join public.ensemble_groups g on g.id = p.group_id
  where public.is_participant(p_group) and p.group_id = p_group and g.depart_at > now() - interval '4 hours'
  order by p.joined_at;
$$;

drop policy "message: lu par les participantes" on public.ensemble_messages;
create policy "message: lu par les participantes" on public.ensemble_messages for select to authenticated
  using (public.is_participant(group_id) and not public.blocked_with(user_id)
         and exists (select 1 from public.ensemble_groups g where g.id = group_id and g.depart_at > now() - interval '4 hours'));
drop policy "message: écrit par une participante" on public.ensemble_messages;
create policy "message: écrit par une participante" on public.ensemble_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_participant(group_id)
         and exists (select 1 from public.ensemble_groups g where g.id = group_id and g.depart_at > now() - interval '4 hours'));
create or replace function public.group_messages(p_group uuid) returns table (id bigint, body text, created_at timestamptz, author text, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select m.id, m.body, m.created_at, coalesce(nullif(pr.display_name, ''), 'Membre'), m.user_id = auth.uid()
  from public.ensemble_messages m left join public.profiles pr on pr.id = m.user_id
  join public.ensemble_groups g on g.id = m.group_id
  where public.is_participant(p_group) and m.group_id = p_group and g.depart_at > now() - interval '4 hours' and not public.blocked_with(m.user_id)
  order by m.created_at;
$$;

-- ===== Signaler, suspendre, quitter =====
alter table public.ensemble_reports add column details text check (char_length(details) <= 500);
alter table public.ensemble_reports add column evidence jsonb;  -- messages de la personne signalée, seulement dans ce départ
drop policy "signalement membre: envoyé par une membre" on public.ensemble_reports;  -- passe désormais par report_member

create function public.report_member(p_user uuid, p_group uuid, p_reason text, p_details text default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_user = auth.uid() or not public.is_participant(p_group)
     or not exists (select 1 from public.ensemble_participants where group_id = p_group and user_id = p_user) then
    raise exception 'Cette personne n’est pas dans ton départ';
  end if;
  insert into public.ensemble_reports (reporter_id, reported_id, group_id, reason, details, evidence)
  values (auth.uid(), p_user, p_group, left(p_reason, 500), nullif(left(trim(p_details), 500), ''),
    (select jsonb_agg(jsonb_build_object('at', m.created_at, 'body', m.body) order by m.created_at) from
      (select created_at, body from public.ensemble_messages where group_id = p_group and user_id = p_user order by created_at desc limit 20) m));
  insert into public.ensemble_blocks (user_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
  -- 3 membres différentes en 30 jours : accès suspendu jusqu'à l'examen.
  if (select count(distinct reporter_id) from public.ensemble_reports
      where reported_id = p_user and status = 'open' and created_at > now() - interval '30 days') >= 3 then
    update public.ensemble_members set status = 'suspended' where user_id = p_user and status = 'active';
  end if;
end $$;

create function public.block_member(p_user uuid, p_group uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_participant(p_group) or not exists (select 1 from public.ensemble_participants where group_id = p_group and user_id = p_user) then
    raise exception 'Cette personne n’est pas dans ton départ';
  end if;
  insert into public.ensemble_blocks (user_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
end $$;

create function public.leave_ensemble() returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'Réservé aux membres'; end if; -- une membre suspendue ne peut pas effacer sa suspension
  delete from public.ensemble_groups where creator_id = auth.uid();
  delete from public.ensemble_participants where user_id = auth.uid();
  delete from public.ensemble_invites where sponsor_id = auth.uid() and used_at is null and not founder;
  delete from public.ensemble_members where user_id = auth.uid();
end $$;

-- ===== Admin =====
create or replace function public.admin_ban_member(p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  update public.ensemble_members set status = 'banned' where user_id = p_user;
  delete from public.ensemble_groups where creator_id = p_user;
  delete from public.ensemble_participants where user_id = p_user;
  delete from public.ensemble_invites where sponsor_id = p_user and used_at is null;
  update public.ensemble_reports set status = 'closed' where reported_id = p_user;
end $$;

create function public.admin_restore_member(p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  update public.ensemble_members set status = 'active' where user_id = p_user;
  update public.ensemble_reports set status = 'closed' where reported_id = p_user;
end $$;

create function public.admin_ensemble() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  return json_build_object(
    'members', (select count(*) from public.ensemble_members where status = 'active'),
    'suspended', (select count(*) from public.ensemble_members where status = 'suspended'),
    'departures', (select count(*) from public.ensemble_groups where depart_at > now()),
    'reports', (select count(*) from public.ensemble_reports where status = 'open'));
end $$;

create or replace function public.admin_overview() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  return json_build_object(
    'agents', (select coalesce(json_agg(json_build_object('user_id', a.user_id, 'full_name', a.full_name, 'organization', a.organization,
        'unit', a.unit, 'pro_email', a.pro_email, 'account_email', u.email, 'status', a.status, 'created_at', a.created_at) order by a.created_at desc), '[]')
      from public.agents a join auth.users u on u.id = a.user_id),
    'members', (select coalesce(json_agg(json_build_object('user_id', m.user_id, 'email', u.email, 'name', p.display_name, 'status', m.status,
        'sponsor', su.email, 'joined_at', m.joined_at) order by m.joined_at desc), '[]')
      from public.ensemble_members m join auth.users u on u.id = m.user_id
      left join public.profiles p on p.id = m.user_id left join auth.users su on su.id = m.sponsor_id),
    'reports', (select coalesce(json_agg(json_build_object('id', r.id, 'reason', r.reason, 'details', r.details, 'evidence', r.evidence, 'reported_id', r.reported_id,
        'reported_email', ru.email, 'reporter_email', u.email, 'status', r.status, 'created_at', r.created_at) order by r.created_at desc), '[]')
      from public.ensemble_reports r join auth.users u on u.id = r.reporter_id join auth.users ru on ru.id = r.reported_id)
  );
end $$;

-- ===== Effacement réel (toutes les heures) =====
create function public.ensemble_purge() returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.ensemble_groups where depart_at < now() - interval '4 hours';  -- participantes et messages compris
  delete from public.ensemble_tries where at < now() - interval '1 day';
  delete from public.ensemble_reports where status = 'closed' and created_at < now() - interval '1 year';
$$;
create extension if not exists pg_cron;
select cron.schedule('ensemble-purge', '7 * * * *', 'select public.ensemble_purge()');

-- ===== Droits =====
do $$
declare f text;
begin
  foreach f in array array['can_sponsor()','create_invite(text)','admin_create_invite(text)','cancel_invite(text)','my_invites()',
    'join_ensemble(text,text,boolean)','my_ensemble()','blocked_with(uuid)','my_blocks()','unblock_member(uuid)','can_join(uuid)','group_blocked(uuid)',
    'ensemble_departures(uuid)','set_my_state(uuid,text)','group_people(uuid)','group_messages(uuid)','report_member(uuid,uuid,text,text)',
    'block_member(uuid,uuid)','leave_ensemble()','admin_ban_member(uuid)','admin_restore_member(uuid)','admin_ensemble()','admin_overview()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
revoke execute on function public.ensemble_purge() from public, anon, authenticated;
