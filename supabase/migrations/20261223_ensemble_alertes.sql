-- Alertes Ensemble sur le téléphone et le site.

create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('fcm','web')),
  token text not null unique check (char_length(token) between 20 and 1000),
  p256dh text check (char_length(p256dh) <= 200),
  auth text check (char_length(auth) <= 100),
  lang text not null default 'fr' check (lang in ('fr','en')),
  updated_at timestamptz not null default now(),
  tested_at timestamptz,
  -- Adresses d'envoi des navigateurs connus uniquement.
  check (kind = 'fcm' or (p256dh is not null and auth is not null and token ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'))
);
create index push_devices_user_idx on public.push_devices(user_id);

create table public.ensemble_alerts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  departures boolean not null default true,
  messages boolean not null default true,
  scope text not null default 'all' check (scope in ('all','mine')),
  lines text[] not null default '{}' check (cardinality(lines) <= 12),
  city text check (char_length(city) <= 80),
  lat double precision check (lat between -90 and 90),   -- centre de la ville choisie, arrondi (jamais la position)
  lng double precision check (lng between -180 and 180)
);
create table public.push_outbox (
  id uuid primary key default gen_random_uuid(),
  kind text not null, params jsonb not null, users uuid[] not null, created_at timestamptz not null default now()
);
create table public.push_keys (name text primary key, value jsonb not null);
alter table public.push_devices enable row level security;
alter table public.ensemble_alerts enable row level security;
alter table public.push_outbox enable row level security;
alter table public.push_keys enable row level security;
revoke all on public.push_devices, public.ensemble_alerts, public.push_outbox, public.push_keys from anon, authenticated;

-- ===== Réservé à la fonction d'envoi =====
create function public.push_key(p_name text, p_value jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_value is not null then insert into public.push_keys (name, value) values (p_name, p_value) on conflict (name) do nothing; end if;
  return (select value from public.push_keys where name = p_name);
end $$;
create function public.push_take(p_id uuid) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare o public.push_outbox;
begin
  delete from public.push_outbox where id = p_id and created_at > now() - interval '15 minutes' returning * into o;
  if o.id is null then return null; end if;
  return json_build_object('kind', o.kind, 'params', o.params, 'devices', (select coalesce(json_agg(json_build_object(
    'id', d.id, 'kind', d.kind, 'token', d.token, 'p256dh', d.p256dh, 'auth', d.auth, 'lang', d.lang)), '[]')
    from public.push_devices d where d.user_id = any(o.users)));
end $$;
create function public.push_gone(p_ids uuid[]) returns void
language sql volatile security definer set search_path = '' as $$ delete from public.push_devices where id = any(p_ids); $$;

-- ===== Appareils et réglages =====
create function public.register_device(p_kind text, p_token text, p_p256dh text, p_auth text, p_lang text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Connecte-toi d’abord'; end if;
  insert into public.push_devices (user_id, kind, token, p256dh, auth, lang)
  values (auth.uid(), p_kind, p_token, p_p256dh, p_auth, case when p_lang = 'en' then 'en' else 'fr' end)
  on conflict (token) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, updated_at = now();
  insert into public.ensemble_alerts (user_id) values (auth.uid()) on conflict do nothing;
  delete from public.push_devices where user_id = auth.uid() and id not in
    (select id from public.push_devices where user_id = auth.uid() order by updated_at desc limit 8);
end $$;
create function public.unregister_device(p_token text) returns void
language sql volatile security definer set search_path = '' as $$ delete from public.push_devices where token = p_token and user_id = auth.uid(); $$;
create function public.my_alerts() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('departures', coalesce(a.departures, true), 'messages', coalesce(a.messages, true), 'scope', coalesce(a.scope, 'all'),
    'lines', coalesce(a.lines, '{}'), 'city', a.city, 'lat', a.lat, 'lng', a.lng)
  from (select 1) x left join public.ensemble_alerts a on a.user_id = auth.uid();
$$;
create function public.save_alerts(p json) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.ensemble_alerts (user_id, departures, messages, scope, lines, city, lat, lng)
  values (auth.uid(), (p->>'departures')::boolean, (p->>'messages')::boolean, p->>'scope',
    (select coalesce(array_agg(left(trim(v), 60)), '{}') from json_array_elements_text(p->'lines') v where trim(v) <> ''),
    left(p->>'city', 80), round((p->>'lat')::numeric, 1)::double precision, round((p->>'lng')::numeric, 1)::double precision)
  on conflict (user_id) do update set departures = excluded.departures, messages = excluded.messages, scope = excluded.scope,
    lines = excluded.lines, city = excluded.city, lat = excluded.lat, lng = excluded.lng;
$$;

-- ===== Envoi =====
create extension if not exists pg_net with schema extensions;
create function public.push_send() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := 'https://rnrfenhyrxppzfuaptaj.supabase.co/functions/v1/ensemble-push', body := jsonb_build_object('id', new.id));
  return null;
exception when others then return null; -- une alerte ne doit jamais bloquer un départ ou un message
end $$;
create trigger push_outbox_send after insert on public.push_outbox for each row execute function public.push_send();

create function public.first_name(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select nullif(display_name, '') from public.profiles where id = p_user), 'Une membre');
$$;
create function public.norm_line(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(translate(lower(p), 'éèêëàâîïôûùç', 'eeeeaaiiouuc'), '[^a-z0-9]', '', 'g');
$$;
create function public.push_queue(p_kind text, p_params jsonb, p_users uuid[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid[];
begin
  select array_agg(distinct d.user_id) into u from public.push_devices d where d.user_id = any(p_users);
  if u is not null then insert into public.push_outbox (kind, params, users) values (p_kind, jsonb_strip_nulls(p_params), u); end if;
end $$;
-- Les autres participantes d'un départ, sans celles qui ont bloqué (ou sont bloquées par) l'autrice.
create function public.push_others(p_group uuid, p_actor uuid) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select array_agg(x.user_id) from public.ensemble_participants x
  join public.ensemble_members m on m.user_id = x.user_id and m.status = 'active'
  where x.group_id = p_group and x.user_id <> p_actor
    and not exists (select 1 from public.ensemble_blocks b where (b.user_id = x.user_id and b.blocked_id = p_actor) or (b.user_id = p_actor and b.blocked_id = x.user_id));
$$;

create function public.push_on_group() returns trigger
language plpgsql security definer set search_path = '' as $$
declare u uuid[];
begin
  if tg_op = 'INSERT' then
    select array_agg(m.user_id) into u from public.ensemble_members m join public.ensemble_alerts a on a.user_id = m.user_id
    where m.status = 'active' and m.user_id <> new.creator_id and a.departures
      and not exists (select 1 from public.ensemble_blocks b where (b.user_id = m.user_id and b.blocked_id = new.creator_id) or (b.user_id = new.creator_id and b.blocked_id = m.user_id))
      and (a.scope = 'all'
        or exists (select 1 from unnest(a.lines) l where public.norm_line(l) = public.norm_line(new.line))
        or (a.lat is not null and new.lat is not null
            and 12742 * asin(sqrt(power(sin(radians(new.lat - a.lat) / 2), 2) + cos(radians(a.lat)) * cos(radians(new.lat)) * power(sin(radians(new.lng - a.lng) / 2), 2))) < 25));
    perform public.push_queue('departure', jsonb_build_object('group', new.id, 'who', public.first_name(new.creator_id), 'line', new.line, 'station', new.station, 'direction', new.direction, 'at', new.depart_at), u);
    return null;
  end if;
  -- Annulé par sa créatrice avant l'heure (pas l'effacement automatique).
  if old.creator_id = auth.uid() and old.depart_at > now() then
    perform public.push_queue('cancelled', jsonb_build_object('line', old.line, 'station', old.station), public.push_others(old.id, old.creator_id));
  end if;
  return old;
exception when others then return case when tg_op = 'DELETE' then old else null end;
end $$;
create trigger push_group_new after insert on public.ensemble_groups for each row execute function public.push_on_group();
create trigger push_group_cancel before delete on public.ensemble_groups for each row execute function public.push_on_group();

create function public.push_on_participant() returns trigger
language plpgsql security definer set search_path = '' as $$
declare g public.ensemble_groups; k text;
begin
  select * into g from public.ensemble_groups where id = new.group_id;
  if tg_op = 'INSERT' then
    if new.user_id = g.creator_id then return null; end if;
    k := 'joined';
  else
    if new.state = old.state or new.state = 'going' then return null; end if;
    k := new.state;
  end if;
  perform public.push_queue(k, jsonb_build_object('group', g.id, 'who', public.first_name(new.user_id), 'line', g.line, 'station', g.station), public.push_others(g.id, new.user_id));
  return null;
exception when others then return null;
end $$;
create trigger push_participant after insert or update of state on public.ensemble_participants for each row execute function public.push_on_participant();

create function public.push_on_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare g public.ensemble_groups; u uuid[];
begin
  select * into g from public.ensemble_groups where id = new.group_id;
  select array_agg(x) into u from unnest(public.push_others(g.id, new.user_id)) x
    where not exists (select 1 from public.ensemble_alerts a where a.user_id = x and not a.messages);
  perform public.push_queue('message', jsonb_build_object('group', g.id, 'who', public.first_name(new.user_id), 'line', g.line, 'station', g.station), u);
  return null;
exception when others then return null;
end $$;
create trigger push_message after insert on public.ensemble_messages for each row execute function public.push_on_message();

create function public.push_on_member() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  select sponsor_id into s from public.ensemble_invites where used_by = new.user_id order by used_at desc limit 1;
  if s is not null then
    -- Le prénom saisi à l'entrée est enregistré juste après : on ne le devine pas ici.
    perform public.push_queue('godchild', jsonb_build_object('who', coalesce((select nullif(label, '') from public.ensemble_invites where used_by = new.user_id order by used_at desc limit 1), public.first_name(new.user_id))), array[s]);
  end if;
  return null;
exception when others then return null;
end $$;
create trigger push_member after insert on public.ensemble_members for each row execute function public.push_on_member();

create function public.push_on_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.push_queue('report', '{}'::jsonb, (select array_agg(u.id) from auth.users u join public.admins a on lower(a.email) = lower(u.email) where u.email_confirmed_at is not null));
  return null;
exception when others then return null;
end $$;
create trigger push_report after insert on public.ensemble_reports for each row execute function public.push_on_report();

-- « Tester » : une alerte vers ses propres appareils, au plus toutes les 20 s.
create function public.test_alert() returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.push_devices where user_id = auth.uid()) then return false; end if;
  if exists (select 1 from public.push_devices where user_id = auth.uid() and tested_at > now() - interval '20 seconds') then
    raise exception 'Attends quelques secondes avant de réessayer';
  end if;
  update public.push_devices set tested_at = now() where user_id = auth.uid();
  perform public.push_queue('test', '{}'::jsonb, array[auth.uid()]);
  return true;
end $$;

select cron.schedule('push-menage', '23 * * * *', $c$delete from public.push_outbox where created_at < now() - interval '15 minutes'; delete from public.push_devices where updated_at < now() - interval '120 days'$c$);

-- ===== Droits =====
do $$
declare f text;
begin
  foreach f in array array['register_device(text,text,text,text,text)','unregister_device(text)','my_alerts()','save_alerts(json)','test_alert()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  foreach f in array array['push_key(text,jsonb)','push_take(uuid)','push_gone(uuid[])'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
  foreach f in array array['push_send()','first_name(uuid)','norm_line(text)','push_queue(text,jsonb,uuid[])','push_others(uuid,uuid)','push_on_group()','push_on_participant()','push_on_message()','push_on_member()','push_on_report()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;
