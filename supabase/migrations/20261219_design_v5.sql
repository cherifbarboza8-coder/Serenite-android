-- Sérénité 5.0 : moyen de transport, qui signale, nouveaux types d'incident (déjà appliqué)
alter table public.trips add column if not exists transport text not null default 'pied'
  check (transport in ('pied','velo','transports','voiture','vtc'));
alter table public.incidents add column if not exists reporter text
  check (reporter in ('enfant','femme','vulnerable','passant'));
alter table public.incidents drop constraint if exists incidents_category_check;
alter table public.incidents add constraint incidents_category_check
  check (category in ('harcelement','agression','vol','eclairage','suivi','accident','suspect','autre'));
-- get_shared_trip renvoie aussi « transport » (voir le projet Supabase).
