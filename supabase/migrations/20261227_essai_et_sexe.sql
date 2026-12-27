-- 1) Sexe demandé à l'inscription (adultes). Il servira à réserver Ensemble aux femmes : l'utilisateur ne peut pas le changer seul.
create table public.account_sex (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sex text not null check (sex in ('f','h','x')),   -- x : préfère ne pas répondre
  set_at timestamptz not null default now()
);
-- 2) Période d'essai : tant que ensemble_mode = 'essai', tout compte adulte entre dans Ensemble. Ensuite : 'femmes'.
create table public.app_settings (key text primary key, value text not null);
insert into public.app_settings values ('ensemble_mode', 'essai');
alter table public.account_sex enable row level security;
alter table public.app_settings enable row level security;
revoke all on public.account_sex, public.app_settings from anon, authenticated;
alter table public.ensemble_members add column essai boolean not null default false;

create function public.ensemble_mode() returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select value from public.app_settings where key = 'ensemble_mode'), 'femmes');
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m text := new.raw_user_meta_data->>'minor_until'; s text := new.raw_user_meta_data->>'sex'; d date;
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', ''), 60));
  if m is not null then
    if m !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' then raise exception 'date invalide'; end if;
    d := (m || '-01')::date;
    if d > current_date + interval '5 years' + interval '1 month' then raise exception 'âge minimum : 13 ans'; end if;
    if d > current_date then insert into public.minors (child_id, adult_on) values (new.id, d); return new; end if;
  end if;
  if s in ('f','h','x') then insert into public.account_sex (user_id, sex) values (new.id, s); end if;
  -- L'administrateur garde sa vue de gestion : il n'est pas inscrit comme membre.
  if public.ensemble_mode() = 'essai' and not exists (select 1 from public.admins where lower(email) = lower(new.email)) then
    insert into public.ensemble_members (user_id, status, essai) values (new.id, 'active', true) on conflict do nothing;
  end if;
  return new;
end $$;

-- Hors essai, seule une femme peut être membre active, quel que soit le chemin (code, admin, appli modifiée).
create function public.ensemble_women_only() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' and public.ensemble_mode() <> 'essai' then
    if not exists (select 1 from public.account_sex where user_id = new.user_id) then raise exception 'Indique d’abord ton sexe dans Mon compte.'; end if;
    if not exists (select 1 from public.account_sex where user_id = new.user_id and sex = 'f') then raise exception 'Ensemble est réservé aux femmes.'; end if;
  end if;
  return new;
end $$;
create trigger b_femmes before insert or update of status on public.ensemble_members for each row execute function public.ensemble_women_only();

-- Une seule réponse, pour les comptes créés avant la question.
create function public.set_my_sex(p_sex text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'non connecté'; end if;
  if public.is_minor(me) then raise exception 'Cette fonction est réservée aux adultes.'; end if;
  if p_sex is null or p_sex not in ('f','h','x') then raise exception 'Réponse invalide'; end if;
  insert into public.account_sex (user_id, sex) values (me, p_sex) on conflict do nothing;
  if not found then raise exception 'Déjà enregistré. Pour corriger une erreur, écris à cabholding@pm.me.'; end if;
end $$;

create or replace function public.my_ensemble() returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'status', coalesce((select status from public.ensemble_members where user_id = auth.uid()), 'none'),
    'admin', public.is_admin(),
    'can_sponsor', public.can_sponsor(),
    'sponsor_from', (select joined_at + interval '48 hours' from public.ensemble_members where user_id = auth.uid()),
    'essai', public.ensemble_mode() = 'essai',
    'sex', (select sex from public.account_sex where user_id = auth.uid()));
$$;

-- Au lancement : l'admin ferme l'essai. Les accès d'essai et tout compte qui n'est pas celui d'une femme sortent d'Ensemble.
create function public.admin_ensemble_mode(p_mode text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’admin'; end if;
  if p_mode is null or p_mode not in ('essai','femmes') then raise exception 'Mode inconnu'; end if;
  update public.app_settings set value = p_mode where key = 'ensemble_mode';
  if p_mode = 'femmes' then
    delete from public.ensemble_groups g using public.ensemble_members m where m.user_id = g.creator_id
      and (m.essai or not exists (select 1 from public.account_sex s where s.user_id = m.user_id and s.sex = 'f'));
    delete from public.ensemble_participants p using public.ensemble_members m where m.user_id = p.user_id
      and (m.essai or not exists (select 1 from public.account_sex s where s.user_id = m.user_id and s.sex = 'f'));
    delete from public.ensemble_invites i using public.ensemble_members m where m.user_id = i.sponsor_id and i.used_by is null
      and (m.essai or not exists (select 1 from public.account_sex s where s.user_id = m.user_id and s.sex = 'f'));
    delete from public.ensemble_members m where m.status = 'active'
      and (m.essai or not exists (select 1 from public.account_sex s where s.user_id = m.user_id and s.sex = 'f'));
  end if;
end $$;

-- Comptes adultes déjà créés.
insert into public.ensemble_members (user_id, status, essai)
  select u.id, 'active', true from auth.users u where not public.is_minor(u.id)
    and not exists (select 1 from public.admins a where lower(a.email) = lower(u.email))
  on conflict (user_id) do update set essai = true, sponsor_id = null where public.ensemble_members.accepted_at is null and public.ensemble_members.status = 'active';

do $$ declare f text; begin
  foreach f in array array['set_my_sex(text)','admin_ensemble_mode(text)','my_ensemble()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  foreach f in array array['ensemble_mode()','ensemble_women_only()','handle_new_user()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;
