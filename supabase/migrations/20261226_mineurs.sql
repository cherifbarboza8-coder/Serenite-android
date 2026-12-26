-- Comptes mineurs (13 à 17 ans) : inactifs tant qu'un parent n'a pas donné son autorisation depuis son propre compte.
create table public.minors (
  child_id uuid primary key references auth.users(id) on delete cascade,
  adult_on date not null,                         -- mois des 18 ans : le compte devient alors un compte adulte
  approved boolean not null default false,
  code text unique, code_until timestamptz,
  created_at timestamptz not null default now()
);
create table public.family_links (
  child_id uuid not null references public.minors(child_id) on delete cascade,
  parent_id uuid not null references auth.users(id) on delete cascade,
  parent_name text not null check (char_length(parent_name) between 1 and 40),   -- « Maman », vu par l'enfant
  parent_phone text check (parent_phone ~ '^\+?[0-9]{6,15}$'),
  consent_at timestamptz not null default now(),  -- preuve de l'autorisation
  primary key (child_id, parent_id),
  check (child_id <> parent_id)
);
create index family_links_parent_idx on public.family_links(parent_id);
-- Messages prédéfinis uniquement : aucun texte libre.
create table public.family_messages (
  id bigint generated always as identity primary key,
  child_id uuid not null references public.minors(child_id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('pars','arrive','retard','cherche','appelle','aide','arret','ok','jarrive','ou_es_tu')),
  created_at timestamptz not null default now()
);
create index family_messages_idx on public.family_messages(child_id, created_at desc);
alter table public.minors enable row level security;
alter table public.family_links enable row level security;
alter table public.family_messages enable row level security;
revoke all on public.minors, public.family_links, public.family_messages from anon, authenticated;

create function public.is_minor(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.minors where child_id = p_user and adult_on > current_date);
$$;

-- ===== Inscription =====
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m text := new.raw_user_meta_data->>'minor_until'; d date;
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', ''), 60));
  if m is not null then
    if m !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' then raise exception 'date invalide'; end if;
    d := (m || '-01')::date;
    if d > current_date + interval '5 years' + interval '1 month' then raise exception 'âge minimum : 13 ans'; end if;
    if d > current_date then insert into public.minors (child_id, adult_on) values (new.id, d); end if;
  end if;
  return new;
end $$;

-- ===== Ce qu'un compte mineur ne peut pas faire, quelle que soit l'appli utilisée =====
create function public.minor_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare u uuid := (to_jsonb(new)->>'user_id')::uuid;
begin
  if tg_argv[0] = 'jamais' then
    if public.is_minor(u) then raise exception 'Cette fonction est réservée aux adultes.'; end if;
  elsif exists (select 1 from public.minors where child_id = u and adult_on > current_date and not approved) then
    raise exception 'Un parent doit d’abord autoriser ton compte.';
  end if;
  return new;
end $$;
create trigger a_mineur before insert on public.incidents for each row execute function public.minor_guard('jamais');
create trigger a_mineur before insert on public.alerts for each row execute function public.minor_guard('jamais');
create trigger a_mineur before insert or update on public.ensemble_members for each row execute function public.minor_guard('jamais');
create trigger a_mineur before insert or update on public.agents for each row execute function public.minor_guard('jamais');
create trigger a_mineur before insert on public.trips for each row execute function public.minor_guard('autorise');

-- ===== Code et autorisation =====
create function public.minor_new_code(p_child uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare c text; a text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; b bytea;
begin
  b := extensions.gen_random_bytes(8);
  select string_agg(substr(a, get_byte(b, i) % 32 + 1, 1), '') into c from generate_series(0, 7) i;
  update public.minors set code = c, code_until = now() + interval '24 hours' where child_id = p_child;
  return c;
end $$;

create function public.my_family() returns json
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); m public.minors; c text;
begin
  if me is null then raise exception 'non connecté'; end if;
  select * into m from public.minors where child_id = me and adult_on > current_date;
  if m.child_id is not null then
    if not m.approved then
      c := m.code;
      if c is null or m.code_until < now() + interval '1 hour' then c := public.minor_new_code(me); end if;
    end if;
    return json_build_object('status', case when m.approved then 'approved' else 'pending' end, 'code', c,
      'parents', (select coalesce(json_agg(json_build_object('id', l.parent_id, 'name', l.parent_name, 'phone', l.parent_phone,
          'alerts', exists (select 1 from public.push_devices d where d.user_id = l.parent_id)) order by l.consent_at), '[]')
        from public.family_links l where l.child_id = me),
      'last', (select row_to_json(x) from (select kind, created_at as at, (select l.parent_name from public.family_links l where l.child_id = me and l.parent_id = f.sender_id) as who
        from public.family_messages f where child_id = me and sender_id <> me and created_at > now() - interval '3 hours' order by id desc limit 1) x));
  end if;
  return json_build_object('status', 'adult', 'children', (select coalesce(json_agg(json_build_object(
      'id', l.child_id, 'name', coalesce(nullif(p.display_name, ''), '—'),
      'trip', (select t.share_token from public.trips t where t.user_id = l.child_id and t.status = 'active' and t.started_at > now() - interval '12 hours' order by t.started_at desc limit 1),
      'messages', (select coalesce(json_agg(x), '[]') from (select kind, created_at as at, sender_id = l.child_id as child, sender_id = me as mine
        from public.family_messages f where f.child_id = l.child_id order by id desc limit 5) x)) order by l.consent_at), '[]')
    from public.family_links l join public.minors mi on mi.child_id = l.child_id and mi.adult_on > current_date
    join public.profiles p on p.id = l.child_id where l.parent_id = me));
end $$;

create function public.family_approve(p_code text, p_name text, p_phone text, p_consent boolean) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); m public.minors; ph text := nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'), '');
begin
  if me is null or not exists (select 1 from auth.users where id = me and email_confirmed_at is not null) then raise exception 'Confirme d’abord ton adresse e-mail.'; end if;
  if public.is_minor(me) then raise exception 'Seul un adulte peut donner cette autorisation.'; end if;
  if p_consent is not true then raise exception 'L’autorisation est nécessaire.'; end if;
  if (select count(*) from public.ensemble_tries where user_id = me and at > now() - interval '1 hour') >= 5 then
    return json_build_object('ok', false, 'error', 'Trop d’essais. Réessaie dans une heure.');
  end if;
  select * into m from public.minors where code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')) and code_until > now() and adult_on > current_date for update;
  if m.child_id is null then
    insert into public.ensemble_tries (user_id) values (me);
    return json_build_object('ok', false, 'error', 'Code invalide ou expiré');
  end if;
  if (select count(*) from public.family_links where child_id = m.child_id) >= 4 then return json_build_object('ok', false, 'error', 'Ce compte a déjà quatre adultes.'); end if;
  insert into public.family_links (child_id, parent_id, parent_name, parent_phone) values (m.child_id, me, left(trim(p_name), 40), ph)
    on conflict (child_id, parent_id) do update set parent_name = excluded.parent_name, parent_phone = excluded.parent_phone;
  update public.minors set approved = true, code = null, code_until = null where child_id = m.child_id;
  return json_build_object('ok', true, 'name', (select display_name from public.profiles where id = m.child_id));
end $$;

-- Un parent déjà lié invite l'autre parent. L'enfant seul ne peut ajouter personne.
create function public.family_invite(p_child uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.family_links where child_id = p_child and parent_id = auth.uid()) then raise exception 'Accès refusé'; end if;
  return public.minor_new_code(p_child);
end $$;
-- Le parent retire son autorisation, ou l'enfant retire un adulte.
create function public.family_remove(p_other uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.family_links where (child_id = p_other and parent_id = auth.uid()) or (child_id = auth.uid() and parent_id = p_other);
$$;
-- Plus aucun parent : le compte se remet en attente et le trajet en cours s'arrête.
create function public.family_after_remove() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.family_links where child_id = old.child_id) then
    update public.minors set approved = false, code = null, code_until = null, created_at = now() where child_id = old.child_id;
    update public.trips set status = 'stopped', ended_at = now() where user_id = old.child_id and status = 'active';
  end if;
  return null;
end $$;
create trigger family_removed after delete on public.family_links for each row execute function public.family_after_remove();

-- ===== Messages prédéfinis =====
create function public.family_say(p_kind text, p_child uuid default null) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); c uuid := coalesce(p_child, me);
begin
  if c = me then
    if not exists (select 1 from public.minors where child_id = me and approved and adult_on > current_date) then raise exception 'Un parent doit d’abord autoriser ton compte.'; end if;
    if p_kind not in ('pars','arrive','retard','cherche','appelle','aide') then raise exception 'Message inconnu'; end if;
  else
    if not exists (select 1 from public.family_links where child_id = c and parent_id = me) then raise exception 'Accès refusé'; end if;
    if p_kind not in ('ok','jarrive','ou_es_tu') then raise exception 'Message inconnu'; end if;
  end if;
  if p_kind <> 'aide' and (select count(*) from public.family_messages where sender_id = me and created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'Trop de demandes en peu de temps. Réessaie un peu plus tard.';
  end if;
  insert into public.family_messages (child_id, sender_id, kind) values (c, me, p_kind);
  -- Vrai si au moins un destinataire a activé les alertes.
  return case when c = me then exists (select 1 from public.family_links l join public.push_devices d on d.user_id = l.parent_id where l.child_id = me)
    else exists (select 1 from public.push_devices d where d.user_id = c) end;
end $$;
create function public.push_on_family() returns trigger
language plpgsql security definer set search_path = '' as $$
declare child boolean := new.sender_id = new.child_id;
begin
  perform public.push_queue('f_' || new.kind,
    jsonb_build_object('family', case when child then 'parent' else 'child' end, 'who',
      case when child then public.first_name(new.child_id) else (select parent_name from public.family_links where child_id = new.child_id and parent_id = new.sender_id) end),
    case when child then (select array_agg(parent_id) from public.family_links where child_id = new.child_id) else array[new.child_id] end);
  return null;
exception when others then return null;
end $$;
create trigger push_family after insert on public.family_messages for each row execute function public.push_on_family();

-- Fin du trajet d'un mineur : ses parents sont prévenus tout seuls.
create function public.minor_trip_end() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'active' and new.status in ('arrived','stopped') and exists (select 1 from public.minors where child_id = new.user_id and approved and adult_on > current_date) then
    insert into public.family_messages (child_id, sender_id, kind) values (new.user_id, new.user_id, case new.status when 'arrived' then 'arrive' else 'arret' end);
  end if;
  return null;
exception when others then return null;
end $$;
create trigger mineur_fin_trajet after update of status on public.trips for each row execute function public.minor_trip_end();

-- ===== Ménage : 7 jours sans autorisation = compte effacé ; messages gardés 7 jours ; 18 ans = compte adulte. =====
create function public.minors_purge() returns void
language sql volatile security definer set search_path = '' as $$
  delete from auth.users where id in (select child_id from public.minors where not approved and created_at < now() - interval '7 days');
  delete from public.family_messages where created_at < now() - interval '7 days';
  delete from public.minors where adult_on <= current_date;
$$;
select cron.schedule('mineurs-menage', '37 * * * *', 'select public.minors_purge()');

do $$
declare f text;
begin
  foreach f in array array['my_family()','family_approve(text,text,text,boolean)','family_invite(uuid)','family_remove(uuid)','family_say(text,uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  foreach f in array array['is_minor(uuid)','minor_guard()','minor_new_code(uuid)','family_after_remove()','push_on_family()','minor_trip_end()','minors_purge()','handle_new_user()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;
