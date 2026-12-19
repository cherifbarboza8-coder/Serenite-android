-- Base de données Sérénité (projet Supabase « serenite »)
-- Si besoin, à coller tel quel dans Supabase > SQL Editor > Run.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profil: lecture perso" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profil: modif perso" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', ''), 60));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  share_token text not null unique default (replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','')),
  traveler_name text check (char_length(traveler_name) <= 60),
  contact_name text check (char_length(contact_name) <= 60),
  destination_label text check (char_length(destination_label) <= 200),
  dest_lat double precision, dest_lng double precision,
  status text not null default 'active' check (status in ('active','arrived','stopped')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  last_lat double precision, last_lng double precision, last_accuracy real, last_at timestamptz
);
create index trips_user_idx on public.trips(user_id, started_at desc);
alter table public.trips enable row level security;
create policy "trajet: lecture perso" on public.trips for select to authenticated using (user_id = (select auth.uid()));
create policy "trajet: création perso" on public.trips for insert to authenticated with check (user_id = (select auth.uid()));
create policy "trajet: modif perso" on public.trips for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "trajet: suppression perso" on public.trips for delete to authenticated using (user_id = (select auth.uid()));

create table public.trip_positions (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy real,
  recorded_at timestamptz not null default now()
);
create index trip_positions_trip_idx on public.trip_positions(trip_id, recorded_at desc);
alter table public.trip_positions enable row level security;
create policy "position: lecture perso" on public.trip_positions for select to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));
create policy "position: ajout sur trajet actif perso" on public.trip_positions for insert to authenticated
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid()) and t.status = 'active'));

create function public.trip_position_update_last() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.trips set last_lat = new.lat, last_lng = new.lng, last_accuracy = new.accuracy, last_at = new.recorded_at
  where id = new.trip_id and (last_at is null or last_at <= new.recorded_at);
  return new;
end $$;
create trigger trip_positions_last after insert on public.trip_positions
  for each row execute function public.trip_position_update_last();

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  category text not null check (category in ('harcelement','agression','vol','eclairage','suivi','autre')),
  description text check (char_length(description) <= 500),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  created_at timestamptz not null default now()
);
create index incidents_geo_idx on public.incidents(created_at desc, lat, lng);
alter table public.incidents enable row level security;
create policy "signalement: lecture 30 jours" on public.incidents for select to authenticated
  using (created_at > now() - interval '30 days');
create policy "signalement: ajout" on public.incidents for insert to authenticated with check (user_id = (select auth.uid()));
create policy "signalement: suppression perso" on public.incidents for delete to authenticated using (user_id = (select auth.uid()));

create function public.get_shared_trip(p_token text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare t public.trips; result json;
begin
  if p_token is null or char_length(p_token) < 32 then return null; end if;
  select * into t from public.trips where share_token = p_token;
  if not found then return null; end if;
  if t.status = 'active' and t.started_at < now() - interval '12 hours' then return json_build_object('status','expired'); end if;
  if t.status <> 'active' and coalesce(t.ended_at, now()) < now() - interval '2 hours' then return json_build_object('status','expired'); end if;
  select json_build_object(
    'status', t.status, 'traveler_name', t.traveler_name, 'contact_name', t.contact_name,
    'destination_label', t.destination_label, 'dest_lat', t.dest_lat, 'dest_lng', t.dest_lng,
    'started_at', t.started_at, 'ended_at', t.ended_at,
    'last', case when t.last_at is null then null else json_build_object('lat', t.last_lat, 'lng', t.last_lng, 'accuracy', t.last_accuracy, 'at', t.last_at) end,
    'path', coalesce((select json_agg(json_build_array(p.lat, p.lng) order by p.recorded_at)
                      from (select lat, lng, recorded_at from public.trip_positions where trip_id = t.id order by recorded_at desc limit 300) p), '[]'::json)
  ) into result;
  return result;
end $$;
revoke all on function public.get_shared_trip(text) from public;
grant execute on function public.get_shared_trip(text) to anon, authenticated;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.trip_position_update_last() from public, anon, authenticated;
