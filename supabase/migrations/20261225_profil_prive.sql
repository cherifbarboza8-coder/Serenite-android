-- Le profil (« Qui signale ? ») ne quitte plus le téléphone. Compatible avec la 5.9.0 : la colonne reste, toujours vide.
alter table public.incidents drop constraint incidents_category_check;
alter table public.incidents add constraint incidents_category_check check (category = any (array[
  'harcelement','agression','vol','eclairage','suivi','accident','suspect','autre',
  'peur_adulte','embete','endroit_peur',
  'pickpocket','arrache','arnaque','frotteur','exhibition','insultes','bagarre','insecurite'
]));

create or replace function public.incident_sans_profil() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.reporter := null;
  -- Ces types ne servaient qu'aux enfants : ils révélaient l'âge de la personne.
  new.category := case new.category when 'peur_adulte' then 'suspect' when 'embete' then 'harcelement' when 'endroit_peur' then 'insecurite' else new.category end;
  return new;
end $$;
revoke all on function public.incident_sans_profil() from public, anon, authenticated;

drop trigger if exists a_sans_profil on public.incidents;
create trigger a_sans_profil before insert or update on public.incidents for each row execute function public.incident_sans_profil();
