-- Signalements adaptés aux enfants et ados.
alter table public.incidents drop constraint incidents_category_check;
alter table public.incidents add constraint incidents_category_check check (category = any (array[
  'harcelement','agression','vol','eclairage','suivi','accident','suspect','autre',
  'peur_adulte','embete','endroit_peur'
]));
