-- Renforcement de la sécurité (21/12/2026)

-- 1. Signalements : l'identifiant de l'auteur n'est plus lisible (on ne peut plus relier les signalements d'une même personne).
revoke select on public.incidents from anon, authenticated;
grant select (id, category, reporter, description, lat, lng, line, station, created_at) on public.incidents to anon, authenticated;

-- 2. Alertes SOS : les agents voient la position, pas l'identifiant du compte.
revoke select on public.alerts from anon, authenticated;
grant select (id, first_name, lat, lng, accuracy, line, message, status, taken_by, taken_org, taken_at, created_at, updated_at) on public.alerts to authenticated;

-- 3. Rien pour les visiteurs non connectés sur les données sensibles.
revoke all on public.alerts, public.agents, public.admins, public.ensemble_members, public.ensemble_invites,
  public.ensemble_groups, public.ensemble_participants, public.ensemble_messages, public.ensemble_reports,
  public.trips, public.trip_positions, public.profiles from anon;
revoke all on public.admins from authenticated;

-- 4. Limites anti-abus (par compte) : X lignes au plus sur une période.
create or replace function public.rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  who_col text := tg_argv[0];
  ts_col text := tg_argv[1];
  win interval := tg_argv[2]::interval;
  max_rows int := tg_argv[3]::int;
  n int;
begin
  if auth.uid() is null then return new; end if; -- opérations internes
  execute format('select count(*) from %I.%I where %I = $1 and %I > now() - $2', tg_table_schema, tg_table_name, who_col, ts_col)
    into n using auth.uid(), win;
  if n >= max_rows then
    raise exception 'Trop de demandes en peu de temps. Réessaie un peu plus tard.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.rate_limit() from public, anon, authenticated;

create trigger limite_signalements_10min before insert on public.incidents for each row execute function public.rate_limit('user_id', 'created_at', '10 minutes', '5');
create trigger limite_signalements_jour before insert on public.incidents for each row execute function public.rate_limit('user_id', 'created_at', '24 hours', '30');
create trigger limite_alertes before insert on public.alerts for each row execute function public.rate_limit('user_id', 'created_at', '1 hour', '5');
create trigger limite_trajets before insert on public.trips for each row execute function public.rate_limit('user_id', 'started_at', '24 hours', '40');
create trigger limite_messages before insert on public.ensemble_messages for each row execute function public.rate_limit('user_id', 'created_at', '1 minute', '15');
create trigger limite_departs before insert on public.ensemble_groups for each row execute function public.rate_limit('creator_id', 'created_at', '24 hours', '6');
create trigger limite_signalements_membres before insert on public.ensemble_reports for each row execute function public.rate_limit('reporter_id', 'created_at', '24 hours', '10');
