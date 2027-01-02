-- Page d'administration complète (sereniteapp.com/admin).
-- Règles de confidentialité tenues par le serveur : l'admin ne reçoit jamais de position, de destination, de nom de proche,
-- de départ Ensemble, de discussion, ni le sexe ou le profil d'une personne. Les comptes 13-17 ans ne sont que comptés,
-- sauf recherche par l'e-mail exact (demande d'effacement d'un parent). L'auteur d'un signalement n'est jamais nommé.

/* ---------- Journal des actions et comptes bloqués ---------- */
create table public.admin_journal (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  action text not null,
  target_id uuid references auth.users(id) on delete set null,
  detail text
);
alter table public.admin_journal enable row level security;   -- aucune politique : lisible seulement par les fonctions admin
revoke all on public.admin_journal from public, anon, authenticated;

create table public.account_blocks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  until timestamptz,                                           -- vide : sans limite
  reason text not null check (char_length(reason) between 1 and 200),
  created_at timestamptz not null default now()
);
alter table public.account_blocks enable row level security;
revoke all on public.account_blocks from public, anon, authenticated;

create function public.admin_check() returns void language plpgsql stable security definer set search_path = '' as $$
begin if not public.is_admin() then raise exception 'Réservé à l’administrateur.'; end if; end $$;

create function public.admin_log(p_action text, p_target uuid default null, p_detail text default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.admin_journal (action, target_id, detail) values (p_action, p_target, left(p_detail, 200));
$$;

-- Comptes intouchables : l'administrateur, et le compte de test confié à Apple et Google (réglage « compte_protege »).
create function public.admin_untouchable(p_user uuid) returns text language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.admins a join auth.users u on lower(u.email) = lower(a.email) where u.id = p_user) then 'C’est le compte administrateur.'
    when exists (select 1 from public.app_settings where key = 'compte_protege' and value = p_user::text) then 'C’est le compte de test utilisé par Apple et Google. Retire d’abord sa protection.'
  end;
$$;
create function public.admin_guard(p_user uuid) returns void language plpgsql stable security definer set search_path = '' as $$
declare m text;
begin
  perform public.admin_check();
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'Compte introuvable.'; end if;
  m := public.admin_untouchable(p_user);
  if m is not null then raise exception '%', m; end if;
end $$;
create function public.is_blocked(p_user uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.account_blocks where user_id = p_user and (until is null or until > now()));
$$;

-- Un compte bloqué ne publie plus rien, même pendant la dernière heure de sa session.
create function public.refuse_blocked() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_blocked((to_jsonb(new) ->> tg_argv[0])::uuid) then raise exception 'Ce compte est bloqué. Écris à cabholding@pm.me.'; end if;
  return new;
end $$;
create trigger a_bloque before insert on public.incidents for each row execute function public.refuse_blocked('user_id');
create trigger a_bloque before insert on public.ensemble_messages for each row execute function public.refuse_blocked('user_id');
create trigger a_bloque before insert on public.ensemble_groups for each row execute function public.refuse_blocked('creator_id');
create trigger a_bloque before insert on public.ensemble_participants for each row execute function public.refuse_blocked('user_id');

/* ---------- Tableau de bord : uniquement des totaux ---------- */
create function public.admin_dashboard() returns json language plpgsql stable security definer set search_path = '' as $$
declare j timestamptz := now() - interval '7 days'; m timestamptz := now() - interval '30 days';
begin
  perform public.admin_check();
  return json_build_object(
    'mode', public.ensemble_mode(),
    'comptes', (select json_build_object('total', count(*), 'confirmes', count(*) filter (where u.email_confirmed_at is not null),
        'j7', count(*) filter (where u.created_at > j), 'j30', count(*) filter (where u.created_at > m),
        'actifs7', count(*) filter (where u.last_sign_in_at > j or exists (select 1 from auth.sessions s where s.user_id = u.id and coalesce(s.refreshed_at at time zone 'utc', s.created_at) > j)),
        'bloques', count(*) filter (where public.is_blocked(u.id))) from auth.users u),
    'jeunes', (select json_build_object('total', count(*), 'autorises', count(*) filter (where approved), 'attente', count(*) filter (where not approved)) from public.minors where adult_on > current_date),
    'trajets', (select json_build_object('total', count(*), 'j7', count(*) filter (where started_at > j), 'j30', count(*) filter (where started_at > m),
        'encours', count(*) filter (where status = 'active'), 'arrives', count(*) filter (where status = 'arrived'), 'arretes', count(*) filter (where status = 'stopped'),
        'duree', round(extract(epoch from percentile_cont(0.5) within group (order by ended_at - started_at) filter (where ended_at is not null)) / 60)) from public.trips),
    'transports', (select coalesce(json_agg(x order by x.n desc), '[]') from (select transport as id, count(*) as n from public.trips group by 1) x),
    'signalements', (select json_build_object('total', count(*), 'j7', count(*) filter (where created_at > j), 'j30', count(*) filter (where created_at > m),
        'visibles', count(*) filter (where not hidden and created_at > m), 'masques', count(*) filter (where hidden),
        'contestes', count(*) filter (where reviewed_at is null and exists (select 1 from public.incident_flags f where f.incident_id = i.id))) from public.incidents i),
    'categories', (select coalesce(json_agg(x order by x.n desc), '[]') from (select category as id, count(*) as n from public.incidents where created_at > m group by 1) x),
    'lignes', (select coalesce(json_agg(x), '[]') from (select line as id, count(*) as n from public.incidents where created_at > m and line is not null group by 1 order by 2 desc, 1 limit 6) x),
    'stations', (select coalesce(json_agg(x), '[]') from (select station as id, count(*) as n from public.incidents where created_at > m and station is not null group by 1 order by 2 desc, 1 limit 6) x),
    'ensemble', json_build_object(
        'actifs', (select count(*) from public.ensemble_members where status = 'active'), 'suspendus', (select count(*) from public.ensemble_members where status = 'suspended'),
        'exclus', (select count(*) from public.ensemble_members where status = 'banned'), 'departs', (select count(*) from public.ensemble_groups where depart_at > now()),
        'plaintes', (select count(*) from public.ensemble_reports where status = 'open'),
        'invitations', (select count(*) from public.ensemble_invites where used_at is null and expires_at > now())),
    'alertes', (select json_build_object('appareils', count(*), 'android', count(*) filter (where kind = 'fcm'), 'iphone', count(*) filter (where kind = 'apns'), 'web', count(*) filter (where kind = 'web')) from public.push_devices),
    'jours', (select json_agg(json_build_object('j', d::date,
        'comptes', (select count(*) from auth.users where (created_at at time zone 'Europe/Paris')::date = d::date),
        'trajets', (select count(*) from public.trips where (started_at at time zone 'Europe/Paris')::date = d::date),
        'signalements', (select count(*) from public.incidents where (created_at at time zone 'Europe/Paris')::date = d::date)) order by d)
      from generate_series((now() at time zone 'Europe/Paris')::date - 29, (now() at time zone 'Europe/Paris')::date, interval '1 day') d),
    'technique', json_build_object('base', pg_catalog.pg_database_size(pg_catalog.current_database()),
        'alertes_en_attente', (select count(*) from public.push_outbox),
        'taches', (select coalesce(json_agg(json_build_object('nom', c.jobname, 'active', c.active, 'etat', r.status, 'quand', r.start_time) order by c.jobname), '[]')
          from cron.job c left join lateral (select d.status, d.start_time from cron.job_run_details d where d.jobid = c.jobid order by d.runid desc limit 1) r on true)));
end $$;

/* ---------- Signalements de la carte ---------- */
create function public.admin_incidents(p_filter text default 'tous', p_category text default null, p_search text default null, p_offset int default 0) returns json
language plpgsql stable security definer set search_path = '' as $$
declare q text := nullif(trim(p_search), ''); r json;
begin
  perform public.admin_check();
  with v as (
    select i.*, (select count(*) from public.incident_flags f where f.incident_id = i.id) as avis,
      (select array_agg(distinct f.reason) from public.incident_flags f where f.incident_id = i.id) as motifs
    from public.incidents i
  ), t as (
    select * from v where (p_category is null or category = p_category)
      and (q is null or strpos(lower(concat_ws(' ', description, station, line)), lower(q)) > 0)
      and case p_filter when 'contestes' then avis > 0 and reviewed_at is null when 'masques' then hidden
        when 'visibles' then not hidden and created_at > now() - interval '30 days' when 'anciens' then created_at <= now() - interval '30 days' else true end
  )
  select json_build_object('total', (select count(*) from t), 'liste', (select coalesce(json_agg(x), '[]') from (
    select t.id, t.category, t.description, t.station, t.line, t.created_at, t.hidden, t.reviewed_at, t.avis, t.motifs,
      t.created_at > now() - interval '30 days' as recent, t.user_id is not null as auteur,
      (select count(*) from public.incidents a where a.user_id = t.user_id) as auteur_total,
      (select count(*) from public.incidents a where a.user_id = t.user_id and a.hidden) as auteur_masques,
      public.is_blocked(t.user_id) as auteur_bloque, public.admin_untouchable(t.user_id) is not null as auteur_protege
    from t order by t.created_at desc limit 30 offset greatest(p_offset, 0)) x)) into r;
  return r;
end $$;
create or replace function public.admin_review_incident(p_incident uuid, p_hide boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_check();
  update public.incidents set hidden = p_hide, reviewed_at = now() where id = p_incident;
  if not found then raise exception 'Signalement introuvable.'; end if;
  perform public.admin_log(case when p_hide then 'Signalement masqué' else 'Signalement gardé visible' end);
end $$;
create function public.admin_delete_incident(p_incident uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_check();
  delete from public.incidents where id = p_incident;
  if not found then raise exception 'Signalement introuvable.'; end if;
  perform public.admin_log('Signalement supprimé');
end $$;

/* ---------- Comptes ---------- */
create function public.admin_accounts(p_filter text default 'tous', p_search text default null, p_offset int default 0) returns json
language plpgsql stable security definer set search_path = '' as $$
declare q text := lower(nullif(trim(p_search), '')); r json;
begin
  perform public.admin_check();
  with v as (
    select u.id, u.email, p.display_name as prenom, u.created_at, u.email_confirmed_at is not null as confirme, public.is_minor(u.id) as jeune,
      greatest(u.last_sign_in_at, (select max(coalesce(s.refreshed_at at time zone 'utc', s.created_at)) from auth.sessions s where s.user_id = u.id))::date as activite,
      e.status as ensemble, (select count(*) from public.incidents i where i.user_id = u.id) as signalements,
      (select count(*) from public.ensemble_reports x where x.reported_id = u.id) as plaintes,
      public.is_blocked(u.id) as bloque, b.until as bloque_jusqu, b.reason as bloque_motif,
      public.admin_untouchable(u.id) as protege
    from auth.users u left join public.profiles p on p.id = u.id left join public.ensemble_members e on e.user_id = u.id left join public.account_blocks b on b.user_id = u.id
  ), t as (
    select * from v where (not jeune or lower(email) = q)
      and (q is null or strpos(lower(concat_ws(' ', email, prenom)), q) > 0)
      and case p_filter when 'bloques' then bloque when 'non_confirmes' then not confirme when 'nouveaux' then created_at > now() - interval '7 days' when 'plaintes' then plaintes > 0 else true end
  )
  select json_build_object('total', (select count(*) from t), 'liste', (select coalesce(json_agg(x), '[]') from (select * from t order by created_at desc limit 30 offset greatest(p_offset, 0)) x)) into r;
  return r;
end $$;
-- p_days vide : sans limite. Coupe les sessions, les trajets en cours et les départs à venir.
create function public.admin_block(p_user uuid, p_days int, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare fin timestamptz := case when p_days is not null then now() + make_interval(days => p_days) end;
begin
  perform public.admin_guard(p_user);
  if p_days is not null and p_days not between 1 and 365 then raise exception 'Durée invalide.'; end if;
  if nullif(trim(p_reason), '') is null then raise exception 'Indique un motif.'; end if;
  insert into public.account_blocks (user_id, until, reason) values (p_user, fin, left(trim(p_reason), 200))
    on conflict (user_id) do update set until = excluded.until, reason = excluded.reason, created_at = now();
  update auth.users set banned_until = coalesce(fin, now() + interval '100 years') where id = p_user;
  delete from auth.sessions where user_id = p_user;
  update public.trips set status = 'stopped', ended_at = now() where user_id = p_user and status = 'active';
  delete from public.ensemble_groups where creator_id = p_user;
  delete from public.ensemble_participants where user_id = p_user;
  perform public.admin_log('Compte bloqué', p_user, coalesce(p_days || ' jour(s)', 'sans limite') || ' · ' || trim(p_reason));
end $$;
create function public.admin_unblock(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_check();
  delete from public.account_blocks where user_id = p_user;
  update auth.users set banned_until = null where id = p_user;
  perform public.admin_log('Compte débloqué', p_user);
end $$;
-- Bloquer l'auteur d'un signalement sans que son nom s'affiche.
create function public.admin_block_author(p_incident uuid, p_days int, p_reason text, p_hide_all boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  perform public.admin_check();
  select user_id into u from public.incidents where id = p_incident;
  if u is null then raise exception 'Ce compte n’existe plus.'; end if;
  perform public.admin_block(u, p_days, p_reason);
  if p_hide_all then
    update public.incidents set hidden = true, reviewed_at = now() where user_id = u and not hidden;
    perform public.admin_log('Signalements d’un auteur masqués');
  end if;
end $$;
-- Demande d'effacement reçue par e-mail (RGPD) : l'e-mail exact doit être retapé.
create function public.admin_delete_account(p_user uuid, p_confirm text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_guard(p_user);
  if not exists (select 1 from auth.users where id = p_user and lower(email) = lower(trim(p_confirm))) then raise exception 'L’e-mail ne correspond pas.'; end if;
  delete from auth.users where id = p_user;
  perform public.admin_log('Compte supprimé à la demande');
end $$;
create function public.admin_protect(p_user uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_check();
  if p_on then
    insert into public.app_settings (key, value) values ('compte_protege', p_user::text) on conflict (key) do update set value = excluded.value;
  else delete from public.app_settings where key = 'compte_protege' and value = p_user::text; end if;
  perform public.admin_log(case when p_on then 'Compte protégé' else 'Protection retirée' end, p_user);
end $$;

/* ---------- Ensemble ---------- */
create or replace function public.admin_ban_member(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_guard(p_user);
  update public.ensemble_members set status = 'banned' where user_id = p_user;
  delete from public.ensemble_groups where creator_id = p_user;
  delete from public.ensemble_participants where user_id = p_user;
  delete from public.ensemble_invites where sponsor_id = p_user and used_at is null;
  update public.ensemble_reports set status = 'closed' where reported_id = p_user;
  perform public.admin_log('Exclusion d’Ensemble', p_user);
end $$;
create or replace function public.admin_restore_member(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_check();
  update public.ensemble_members set status = 'active' where user_id = p_user;
  update public.ensemble_reports set status = 'closed' where reported_id = p_user;
  perform public.admin_log('Accès à Ensemble rétabli', p_user);
end $$;
create or replace function public.admin_set_member(p_email text, p_status text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  perform public.admin_check();
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then raise exception 'Aucun compte avec cet e-mail.'; end if;
  if p_status = 'banned' then perform public.admin_ban_member(u); return; end if;
  if p_status is distinct from 'active' then raise exception 'Statut invalide'; end if;
  insert into public.ensemble_members (user_id, status) values (u, 'active') on conflict (user_id) do update set status = 'active';
  perform public.admin_log('Ajout à Ensemble', u);
end $$;
create or replace function public.admin_create_invite(p_label text default null) returns text language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  perform public.admin_check();
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.ensemble_invites (code, sponsor_id, label, founder) values (c, auth.uid(), nullif(left(trim(p_label), 40), ''), true);
  perform public.admin_log('Invitation créée');
  return c;
end $$;
-- Ce que le passage à « réservé aux femmes » va changer (des totaux, jamais le sexe d'une personne).
create function public.admin_mode_preview() returns json language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_check();
  return (select json_build_object('restent', count(*) filter (where garde), 'sortent', count(*) filter (where not garde)) from (
    select public.admin_untouchable(m.user_id) is not null or (not m.essai and exists (select 1 from public.account_sex s where s.user_id = m.user_id and s.sex = 'f')) as garde
    from public.ensemble_members m where m.status = 'active') x);
end $$;
create or replace function public.admin_ensemble_mode(p_mode text) returns void language plpgsql security definer set search_path = '' as $$
declare dehors uuid[];
begin
  perform public.admin_check();
  if p_mode is null or p_mode not in ('essai','femmes') then raise exception 'Mode inconnu'; end if;
  update public.app_settings set value = p_mode where key = 'ensemble_mode';
  if p_mode = 'femmes' then
    -- Le compte de test confié à Apple et Google garde son accès : sans lui, l'examen échoue.
    select coalesce(array_agg(m.user_id), '{}') into dehors from public.ensemble_members m where m.status = 'active' and public.admin_untouchable(m.user_id) is null
      and (m.essai or not exists (select 1 from public.account_sex s where s.user_id = m.user_id and s.sex = 'f'));
    delete from public.ensemble_groups where creator_id = any(dehors);
    delete from public.ensemble_participants where user_id = any(dehors);
    delete from public.ensemble_invites where sponsor_id = any(dehors) and used_by is null;
    delete from public.ensemble_members where user_id = any(dehors);
  end if;
  perform public.admin_log(case p_mode when 'femmes' then 'Ensemble réservé aux femmes' else 'Ensemble ouvert à l’essai' end);
end $$;

create function public.admin_history() returns json language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_check();
  return (select coalesce(json_agg(x), '[]') from (
    select a.at, a.action, a.detail, u.email as compte from public.admin_journal a left join auth.users u on u.id = a.target_id order by a.id desc limit 100) x);
end $$;

-- Droits : les fonctions admin sont appelables une fois connecté et vérifient elles-mêmes l'administrateur ; les aides internes ne le sont pas.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'admin\_%' or p.proname in ('is_blocked','refuse_blocked')) loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.proname not in ('admin_check','admin_log','admin_untouchable','admin_guard','is_blocked','refuse_blocked') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
