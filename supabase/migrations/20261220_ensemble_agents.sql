-- Sérénité : mode Ensemble (réservé aux femmes, par parrainage) + espace forces de sécurité + alertes SOS

-- ========== Admin ==========
create table public.admins (email text primary key);
alter table public.admins enable row level security;  -- aucune politique : invisible pour tous
insert into public.admins (email) values ('cherifbarboza8@gmail.com');

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a join auth.users u on lower(u.email) = lower(a.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

-- Les profils ne peuvent plus modifier que leur prénom (pas leurs droits).
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

-- ========== Mode Ensemble ==========
create table public.ensemble_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sponsor_id uuid references auth.users(id) on delete set null,
  status text not null default 'active' check (status in ('active','banned')),
  joined_at timestamptz not null default now()
);
alter table public.ensemble_members enable row level security;

create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ensemble_members where user_id = auth.uid() and status = 'active');
$$;

create policy "membre: voit son statut" on public.ensemble_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create table public.ensemble_invites (
  code text primary key,
  sponsor_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz
);
alter table public.ensemble_invites enable row level security;
create policy "invitation: voit les siennes" on public.ensemble_invites for select to authenticated
  using (sponsor_id = (select auth.uid()) or public.is_admin());

-- Une membre crée au plus 3 invitations valides à la fois.
create function public.create_invite() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare c text; n int;
begin
  if not public.is_member() then raise exception 'Réservé aux membres'; end if;
  select count(*) into n from public.ensemble_invites
    where sponsor_id = auth.uid() and used_by is null and expires_at > now();
  if n >= 3 then raise exception 'Tu as déjà 3 invitations en attente'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.ensemble_invites (code, sponsor_id) values (c, auth.uid());
  return c;
end $$;

create function public.redeem_invite(p_code text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare inv public.ensemble_invites;
begin
  if auth.uid() is null then raise exception 'Non connectée'; end if;
  if exists (select 1 from public.ensemble_members where user_id = auth.uid() and status = 'banned') then
    raise exception 'Accès refusé';
  end if;
  select * into inv from public.ensemble_invites
    where code = upper(trim(p_code)) and used_by is null and expires_at > now() for update;
  if not found then raise exception 'Code invalide ou expiré'; end if;
  if inv.sponsor_id = auth.uid() then raise exception 'Code invalide'; end if;
  update public.ensemble_invites set used_by = auth.uid(), used_at = now() where code = inv.code;
  insert into public.ensemble_members (user_id, sponsor_id) values (auth.uid(), inv.sponsor_id)
    on conflict (user_id) do nothing;
  return true;
end $$;

-- Départs groupés : ligne, direction, gare, heure, voiture. Jamais de position en direct.
create table public.ensemble_groups (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  line text not null check (char_length(line) between 1 and 60),
  direction text check (char_length(direction) <= 80),
  station text not null check (char_length(station) between 1 and 80),
  depart_at timestamptz not null check (depart_at < created_at + interval '24 hours'),
  car text check (car in ('tete','milieu','queue')),
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index ensemble_groups_time_idx on public.ensemble_groups(depart_at);
alter table public.ensemble_groups enable row level security;
create policy "départ: visible des membres" on public.ensemble_groups for select to authenticated
  using (public.is_member() and depart_at > now() - interval '1 hour');
create policy "départ: créé par une membre" on public.ensemble_groups for insert to authenticated
  with check (public.is_member() and creator_id = (select auth.uid()));
create policy "départ: supprimé par sa créatrice" on public.ensemble_groups for delete to authenticated
  using (creator_id = (select auth.uid()) or public.is_admin());

create table public.ensemble_participants (
  group_id uuid not null references public.ensemble_groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.ensemble_participants enable row level security;
create policy "participation: visible des membres" on public.ensemble_participants for select to authenticated
  using (public.is_member());
create policy "participation: je rejoins" on public.ensemble_participants for insert to authenticated
  with check (public.is_member() and user_id = (select auth.uid()));
create policy "participation: je quitte" on public.ensemble_participants for delete to authenticated
  using (user_id = (select auth.uid()));

create function public.add_creator_as_participant() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ensemble_participants (group_id, user_id) values (new.id, new.creator_id) on conflict do nothing;
  return new;
end $$;
create trigger ensemble_groups_creator after insert on public.ensemble_groups
  for each row execute function public.add_creator_as_participant();

create function public.is_participant(p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_member() and exists (
    select 1 from public.ensemble_participants where group_id = p_group and user_id = auth.uid());
$$;

-- Prénoms des participantes : visibles seulement par celles qui ont rejoint.
create function public.group_people(p_group uuid) returns table (user_id uuid, display_name text, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select p.user_id, coalesce(nullif(pr.display_name, ''), 'Membre'), p.user_id = auth.uid()
  from public.ensemble_participants p left join public.profiles pr on pr.id = p.user_id
  where public.is_participant(p_group) and p.group_id = p_group
  order by p.joined_at;
$$;

-- Discussion éphémère : visible jusqu'à 2 h après le départ.
create table public.ensemble_messages (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.ensemble_groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index ensemble_messages_group_idx on public.ensemble_messages(group_id, created_at);
alter table public.ensemble_messages enable row level security;
create policy "message: lu par les participantes" on public.ensemble_messages for select to authenticated
  using (public.is_participant(group_id)
         and exists (select 1 from public.ensemble_groups g where g.id = group_id and g.depart_at > now() - interval '2 hours'));
create policy "message: écrit par une participante" on public.ensemble_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_participant(group_id));

create function public.group_messages(p_group uuid) returns table (id bigint, body text, created_at timestamptz, author text, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select m.id, m.body, m.created_at, coalesce(nullif(pr.display_name, ''), 'Membre'), m.user_id = auth.uid()
  from public.ensemble_messages m left join public.profiles pr on pr.id = m.user_id
  join public.ensemble_groups g on g.id = m.group_id
  where public.is_participant(p_group) and m.group_id = p_group and g.depart_at > now() - interval '2 hours'
  order by m.created_at;
$$;

-- Signaler une membre : la marraine et l'admin sont responsables.
create table public.ensemble_reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reported_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid references public.ensemble_groups(id) on delete set null,
  reason text not null check (char_length(reason) between 1 and 500),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now()
);
alter table public.ensemble_reports enable row level security;
create policy "signalement membre: envoyé par une membre" on public.ensemble_reports for insert to authenticated
  with check (public.is_member() and reporter_id = (select auth.uid()));
create policy "signalement membre: lu par l'admin" on public.ensemble_reports for select to authenticated
  using (public.is_admin());

-- ========== Forces de sécurité ==========
create table public.agents (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  organization text not null check (organization in ('police_nationale','gendarmerie','police_municipale','gpsr','suge','pompiers','autre')),
  unit text not null check (char_length(unit) between 2 and 120),
  pro_email text not null check (char_length(pro_email) between 5 and 160),
  full_name text not null check (char_length(full_name) between 2 and 80),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.agents enable row level security;
create policy "agent: voit sa demande" on public.agents for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "agent: fait sa demande" on public.agents for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');

create function public.is_agent() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agents where user_id = auth.uid() and status = 'approved');
$$;

-- Les agents voient les signalements des 90 derniers jours.
create policy "signalement: lu par les agents" on public.incidents for select to authenticated
  using (public.is_agent() and created_at > now() - interval '90 days');
alter table public.incidents add column if not exists line text check (char_length(line) <= 60);
alter table public.incidents add column if not exists station text check (char_length(station) <= 80);

-- Alertes SOS envoyées aux agents, seulement sur geste de la personne.
create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  first_name text check (char_length(first_name) <= 60),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy real,
  line text check (char_length(line) <= 60),
  message text check (char_length(message) <= 300),
  status text not null default 'open' check (status in ('open','taken','closed')),
  taken_by uuid references auth.users(id) on delete set null,
  taken_org text,
  taken_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index alerts_status_idx on public.alerts(status, created_at desc);
alter table public.alerts enable row level security;
create policy "alerte: créée par la personne" on public.alerts for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'open');
create policy "alerte: vue par la personne" on public.alerts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "alerte: vue par les agents" on public.alerts for select to authenticated
  using (public.is_agent() and created_at > now() - interval '6 hours');
-- La personne ne peut que mettre à jour sa position ou clore.
revoke update on public.alerts from authenticated;
grant update (lat, lng, accuracy, updated_at, status) on public.alerts to authenticated;
create policy "alerte: mise à jour par la personne" on public.alerts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and status in ('open','taken','closed'));

create function public.take_alert(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare org text;
begin
  if not public.is_agent() then raise exception 'Réservé aux agents vérifiés'; end if;
  select organization into org from public.agents where user_id = auth.uid();
  update public.alerts set status = 'taken', taken_by = auth.uid(), taken_org = org, taken_at = now()
    where id = p_id and status = 'open';
end $$;

create function public.close_alert_agent(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_agent() then raise exception 'Réservé aux agents vérifiés'; end if;
  update public.alerts set status = 'closed' where id = p_id and taken_by = auth.uid();
end $$;

-- ========== Admin : actions ==========
create function public.admin_review_agent(p_user uuid, p_status text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  if p_status not in ('approved','rejected') then raise exception 'Statut invalide'; end if;
  update public.agents set status = p_status, reviewed_at = now() where user_id = p_user;
end $$;

create function public.admin_set_member(p_email text, p_status text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'Aucun compte avec cet e-mail'; end if;
  if p_status = 'active' then
    insert into public.ensemble_members (user_id, status) values (uid, 'active')
      on conflict (user_id) do update set status = 'active';
  elsif p_status = 'banned' then
    insert into public.ensemble_members (user_id, status) values (uid, 'banned')
      on conflict (user_id) do update set status = 'banned';
    delete from public.ensemble_participants where user_id = uid;
  else raise exception 'Statut invalide'; end if;
end $$;

create function public.admin_ban_member(p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  update public.ensemble_members set status = 'banned' where user_id = p_user;
  delete from public.ensemble_participants where user_id = p_user;
end $$;

create function public.admin_overview() returns json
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
    'reports', (select coalesce(json_agg(json_build_object('id', r.id, 'reason', r.reason, 'reported_id', r.reported_id,
        'reported_email', ru.email, 'reporter_email', u.email, 'status', r.status, 'created_at', r.created_at) order by r.created_at desc), '[]')
      from public.ensemble_reports r join auth.users u on u.id = r.reporter_id join auth.users ru on ru.id = r.reported_id)
  );
end $$;

-- Droits d'exécution
revoke execute on function public.create_invite(), public.redeem_invite(text), public.group_people(uuid), public.group_messages(uuid),
  public.take_alert(uuid), public.close_alert_agent(uuid), public.admin_review_agent(uuid, text), public.admin_set_member(text, text),
  public.admin_ban_member(uuid), public.admin_overview(), public.is_admin(), public.is_member(), public.is_agent(), public.is_participant(uuid)
  from public, anon;
grant execute on function public.create_invite(), public.redeem_invite(text), public.group_people(uuid), public.group_messages(uuid),
  public.take_alert(uuid), public.close_alert_agent(uuid), public.admin_review_agent(uuid, text), public.admin_set_member(text, text),
  public.admin_ban_member(uuid), public.admin_overview(), public.is_admin(), public.is_member(), public.is_agent(), public.is_participant(uuid)
  to authenticated;
revoke execute on function public.add_creator_as_participant() from public, anon, authenticated;
