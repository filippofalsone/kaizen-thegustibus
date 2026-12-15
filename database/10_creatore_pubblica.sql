-- =====================================================================
--  CHI HA CREATO E CHI PUÒ PUBBLICARE UNA BOZZA (versione 2.2)
--  Eseguire UNA volta in SQL Editor, dopo 07 e 09. Si può rieseguire.
--  Una bozza la pubblica solo l'amministratore che l'ha creata
--  (con il pulsante "Pubblica ora" o con la data di pubblicazione).
-- =====================================================================
alter table public.stories add column if not exists creato_da text;
alter table public.tasks   add column if not exists creato_da text;

-- creatore delle righe già esistenti, dallo storico delle modifiche
update public.stories s set creato_da = (select h.chi from public.storico h
  where h.tabella='stories' and h.chiave=s.id and h.azione ilike 'INSERT%' and h.chi is not null order by h.quando limit 1)
  where s.creato_da is null;
update public.tasks t set creato_da = (select h.chi from public.storico h
  where h.tabella='tasks' and h.chiave=t.id and h.azione ilike 'INSERT%' and h.chi is not null order by h.quando limit 1)
  where t.creato_da is null;
update public.stories set creato_da = updated_by where creato_da is null and bozza;
update public.tasks   set creato_da = updated_by where creato_da is null and bozza;

-- il creatore lo scrive il database e non si può cambiare
create or replace function public.imposta_creatore() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text := nullif(auth.jwt() ->> 'email', '');
begin
  if tg_op = 'INSERT' then new.creato_da := coalesce(em, new.creato_da);
  else new.creato_da := old.creato_da; end if;
  return new;
end $$;
drop trigger if exists imposta_creatore_stories on public.stories;
create trigger imposta_creatore_stories before insert or update on public.stories
  for each row execute function public.imposta_creatore();
drop trigger if exists imposta_creatore_tasks on public.tasks;
create trigger imposta_creatore_tasks before insert or update on public.tasks
  for each row execute function public.imposta_creatore();

-- regole: solo gli amministratori impostano riservata e bozza;
-- una bozza la pubblica (o ne cambia la data) solo chi l'ha creata
create or replace function public.proteggi_visibilita() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if em = '' then return new; end if;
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
