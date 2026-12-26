-- Contenu publié par les utilisateurs : chacun peut signaler un signalement abusif (règle des stores).
-- Trois personnes différentes : il est masqué en attendant l'examen. L'admin masque ou rétablit.
alter table public.incidents add column if not exists hidden boolean not null default false;
alter table public.incidents add column if not exists reviewed_at timestamptz;
revoke insert, update on public.incidents from anon, authenticated;
grant insert (user_id, category, description, lat, lng, line, station, reporter) on public.incidents to authenticated;
grant select (hidden) on public.incidents to authenticated;

create table public.incident_flags (
  incident_id uuid not null references public.incidents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('faux','insulte','vie_privee')),
  created_at timestamptz not null default now(),
  primary key (incident_id, user_id)
);
create index incident_flags_user_idx on public.incident_flags(user_id, created_at);
alter table public.incident_flags enable row level security;
revoke all on public.incident_flags from anon, authenticated;
create trigger limite_abus before insert on public.incident_flags for each row execute function public.rate_limit('user_id', 'created_at', '24 hours', '20');

alter policy "signalement: lecture 30 jours" on public.incidents using (not hidden and created_at > now() - interval '30 days');
alter policy "signalement: lu par les agents" on public.incidents using (not hidden and public.is_agent() and created_at > now() - interval '90 days');

create function public.flag_incident(p_incident uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Connecte-toi pour continuer.'; end if;
  if not exists (select 1 from public.incidents where id = p_incident and not hidden) then return; end if;
  if exists (select 1 from public.incident_flags where incident_id = p_incident and user_id = auth.uid()) then return; end if;
  insert into public.incident_flags(incident_id, user_id, reason) values (p_incident, auth.uid(), p_reason);
  update public.incidents set hidden = true
    where id = p_incident and reviewed_at is null
      and (select count(*) from public.incident_flags where incident_id = p_incident) >= 3;
end $$;

create function public.admin_flagged_incidents() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  return (select coalesce(json_agg(x order by x.last_flag desc), '[]') from (
    select i.id, i.category, i.description, i.station, i.line, i.created_at, i.hidden, i.reviewed_at,
      count(*) as flags, max(f.created_at) as last_flag, array_agg(distinct f.reason) as reasons
    from public.incident_flags f join public.incidents i on i.id = f.incident_id group by i.id) x);
end $$;

create function public.admin_review_incident(p_incident uuid, p_hide boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  update public.incidents set hidden = p_hide, reviewed_at = now() where id = p_incident;
end $$;

revoke all on function public.flag_incident(uuid, text), public.admin_flagged_incidents(), public.admin_review_incident(uuid, boolean) from public, anon;
grant execute on function public.flag_incident(uuid, text), public.admin_flagged_incidents(), public.admin_review_incident(uuid, boolean) to authenticated;
