-- =====================================================================
--  CORREZIONE (versione 2.7.1)
--  Problema: un utente standard non riusciva a salvare (chiudere, modificare)
--  un sotto-task o una storia già pubblicati dopo essere stati in bozza, né
--  quelli riservati di cui è responsabile: compariva "Solo gli amministratori
--  possono creare elementi riservati o in bozza".
--  Causa: l'app salva con "inserisci o aggiorna"; il controllo per i NUOVI
--  elementi scattava anche quando l'elemento esisteva già.
--  Correzione: se l'elemento esiste già, il controllo dei nuovi non si applica;
--  resta il controllo delle modifiche (bozza, riservata e pubblicazione si
--  possono cambiare solo da amministratore). Si può rieseguire.
-- =====================================================================
create or replace function public.proteggi_visibilita() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', ''));
        esiste boolean := false;
begin
  if em = '' or public.is_super() then return new; end if;
  if tg_op = 'UPDATE' and old.bozza
     and (not new.bozza or new.pubblica_dal is distinct from old.pubblica_dal)
     and old.creato_da is not null and lower(old.creato_da) <> em then
    raise exception 'Questa bozza la può pubblicare solo chi l''ha creata';
  end if;
  if public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    execute format('select exists (select 1 from %I.%I where id = $1)', tg_table_schema, tg_table_name)
      into esiste using new.id;
    if esiste then return new; end if;  -- è un salvataggio di un elemento esistente: decide il controllo UPDATE
    if new.riservata or new.bozza or new.pubblica_dal is not null then
      raise exception 'Solo gli amministratori possono creare elementi riservati o in bozza';
    end if;
  elsif new.riservata is distinct from old.riservata or new.bozza is distinct from old.bozza
        or new.pubblica_dal is distinct from old.pubblica_dal then
    raise exception 'Solo gli amministratori possono cambiare riservata, bozza o pubblicazione';
  end if;
  return new;
end $$;
