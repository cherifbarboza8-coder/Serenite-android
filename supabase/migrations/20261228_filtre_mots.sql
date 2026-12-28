-- Filtre des mots injurieux ou haineux dans tout ce qu'un membre peut lire d'un autre (règle 1.2 de l'App Store).
-- Le mot est masqué, le texte n'est pas refusé : une victime doit pouvoir raconter ce qu'on lui a dit.
create or replace function public.masquer_injures(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(p,
    '\m(encul[ée]e?s?|encul[ée]r?|fdp|fils de putes?|putes?|putains?|salopes?|salopards?|connards?|connasses?|encul|batards?|bâtards?|p[ée]tasses?|poufiasses?|grognasses?|nique ta m[èe]re|ntm|ta gueule'
    || '|p[ée]d[ée]s?|p[ée]dales?|tapettes?|tarlouzes?|gouines?|travelos?|n[ée]gros?|n[èe]gres?|n[ée]gresses?|bougnoules?|bicots?|youpins?|youpines?|bamboulas?|chinetoques?|niakou[ée]s?|ratons|sales? (arabes?|noire?s?|juifs?|juives?|blancs?|blanches?|gays?|musulmane?s?|roms?)'
    || '|fuck\w*|motherfuck\w*|bitch(es)?|whores?|sluts?|cunts?|assholes?|faggots?|fags?|nigg(er|a)s?|kikes?|spics?|chinks?|trann(y|ies))\M',
    '•••', 'gi');
$$;
create or replace function public.filtrer_textes() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'incidents' then new.description := public.masquer_injures(new.description);
  elsif tg_table_name = 'ensemble_messages' then new.body := public.masquer_injures(new.body);
  elsif tg_table_name = 'ensemble_groups' then
    new.note := public.masquer_injures(new.note); new.meeting_point := public.masquer_injures(new.meeting_point);
    new.car := public.masquer_injures(new.car); new.direction := public.masquer_injures(new.direction);
  elsif tg_table_name = 'profiles' then new.display_name := public.masquer_injures(new.display_name);
  end if;
  return new;
end $$;
revoke all on function public.masquer_injures(text), public.filtrer_textes() from public, anon, authenticated;
grant execute on function public.masquer_injures(text) to authenticated, service_role;
create trigger filtre_mots before insert or update of description on public.incidents for each row execute function public.filtrer_textes();
create trigger filtre_mots before insert or update of body on public.ensemble_messages for each row execute function public.filtrer_textes();
create trigger filtre_mots before insert or update of note, meeting_point, car, direction on public.ensemble_groups for each row execute function public.filtrer_textes();
create trigger filtre_mots before insert or update of display_name on public.profiles for each row execute function public.filtrer_textes();
