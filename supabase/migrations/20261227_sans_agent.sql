-- Aucun agent vérifié n'est inscrit : une alerte ne doit jamais sembler envoyée.
-- Vaut aussi pour les versions déjà installées (6.2.0 et avant), qui affichent ce message puis « Appelle le 17 ».
create function public.alerte_sans_agent() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.agents where status = 'approved') then
    raise exception 'Personne ne peut recevoir cette alerte pour le moment.';
  end if;
  return new;
end $$;
revoke all on function public.alerte_sans_agent() from public, anon, authenticated;
create trigger a_sans_agent before insert on public.alerts for each row execute function public.alerte_sans_agent();

-- L'espace agents est retiré du site : plus de demande d'accès, donc plus de collecte de nom, service ou e-mail professionnel.
revoke insert on public.agents from anon, authenticated;
