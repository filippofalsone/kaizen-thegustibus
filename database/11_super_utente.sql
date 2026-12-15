-- =====================================================================
--  SUPER UTENTE (versione 2.2)
--  Uno solo: Filippo. Ha tutti i poteri di amministratore e nessuna restrizione:
--  pubblica le bozze di tutti e decide chi è amministratore.
--  Gli amministratori lavorano come prima, ma non cambiano i profili
--  e non toccano la scheda del super utente.
--  Il super utente si cambia solo da qui (SQL Editor), mai dall'app.
--  Eseguire UNA volta, dopo 07, 09 e 10. Si può rieseguire.
-- =====================================================================
alter table public.people add column if not exists super_user boolean not null default false;
create unique index if not exists people_un_solo_super on public.people ((true)) where super_user;
update public.people set super_user = true, is_admin = true, active = true where name = 'Filippo';

create or replace function public.is_super() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.people
                 where lower(email) = lower(auth.jwt() ->> 'email') and active and super_user);
$$;
grant execute on function public.is_super() to authenticated;

-- profili: solo il super utente nomina o toglie gli amministratori
create or replace function public.proteggi_profili() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') = '' or public.is_super() then
    if tg_op = 'DELETE' then return old; end if;
    if tg_op = 'UPDATE' and new.super_user is distinct from old.super_user
       and coalesce(auth.jwt() ->> 'email', '') <> '' then
      raise exception 'Il super utente si cambia solo dal database';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.super_user then raise exception 'La scheda del super utente non si può eliminare'; end if;
    if old.is_admin then raise exception 'Solo il super utente può eliminare un amministratore'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if new.super_user or new.is_admin then raise exception 'Solo il super utente decide chi è amministratore'; end if;
    return new;
  end if;
  if old.super_user then raise exception 'La scheda del super utente la modifica solo lui'; end if;
  if new.super_user is distinct from old.super_user then raise exception 'Il super utente si cambia solo dal database'; end if;
  if new.is_admin is distinct from old.is_admin then raise exception 'Solo il super utente decide chi è amministratore'; end if;
  return new;
end $$;
drop trigger if exists proteggi_profili on public.people;
create trigger proteggi_profili before insert or update or delete on public.people
  for each row execute function public.proteggi_profili();

-- bozze: le pubblica chi le ha create oppure il super utente
create or replace function public.proteggi_visibilita() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if em = '' or public.is_super() then return new; end if;
  if tg_op = 'UPDATE' and old.bozza
     and (not new.bozza or new.pubblica_dal is distinct from old.pubblica_dal)
     and old.creato_da is not null and lower(old.creato_da) <> em then
    raise exception 'Questa bozza la può pubblicare solo chi l''ha creata';
  end if;
  if public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if new.riservata or new.bozza or new.pubblica_dal is not null then
      raise exception 'Solo gli amministratori possono creare elementi riservati o in bozza';
    end if;
  elsif new.riservata is distinct from old.riservata or new.bozza is distinct from old.bozza
        or new.pubblica_dal is distinct from old.pubblica_dal then
    raise exception 'Solo gli amministratori possono cambiare riservata, bozza o pubblicazione';
  end if;
  return new;
end $$;
