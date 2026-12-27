-- =====================================================================
--  30_chiuso_da.sql · Kaizen The Gustibus (versione 2.27)
--  "Chiusa da": per storie e sotto-task il database si segna CHI li ha
--  chiusi e QUANDO, più il motivo scritto da chi chiude al posto del
--  responsabile. Lo fa da solo (regola "imposta_chiusura"), così il dato
--  non dipende dal telefono o dal computer usato. Se si riapre, i tre
--  campi si cancellano.
--  Per le attività già chiuse recupera chi e quando dallo storico.
--  Si può rieseguire.
-- =====================================================================

-- 1. tre campi nuovi
alter table public.tasks   add column if not exists chiuso_da text;
alter table public.tasks   add column if not exists chiuso_at timestamp with time zone;
alter table public.tasks   add column if not exists chiuso_motivo text default ''::text not null;
alter table public.stories add column if not exists chiuso_da text;
alter table public.stories add column if not exists chiuso_at timestamp with time zone;
alter table public.stories add column if not exists chiuso_motivo text default ''::text not null;

-- 2. regola: alla chiusura scrive chi (email di chi è collegato) e quando; alla riapertura cancella
CREATE OR REPLACE FUNCTION public.imposta_chiusura()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare em text := nullif(lower(auth.jwt() ->> 'email'), ''); ora boolean; prima boolean := false;
begin
  if tg_table_name = 'tasks' then
    ora := new.status = 'fatta';
    if tg_op = 'UPDATE' then prima := old.status = 'fatta'; end if;
  else
    ora := new.phase = 'Chiusa' and new.status = 'attiva';
    if tg_op = 'UPDATE' then prima := old.phase = 'Chiusa' and old.status = 'attiva'; end if;
  end if;
  if not ora then
    new.chiuso_da := null; new.chiuso_at := null; new.chiuso_motivo := '';
  elsif not prima then                       -- chiusa adesso
    new.chiuso_da := coalesce(em, lower(new.chiuso_da));
    new.chiuso_at := now();
    new.chiuso_motivo := coalesce(new.chiuso_motivo, '');
  else                                       -- era già chiusa: chi e quando non si cambiano
    new.chiuso_da := old.chiuso_da;
    new.chiuso_at := old.chiuso_at;
    new.chiuso_motivo := coalesce(nullif(old.chiuso_motivo, ''), new.chiuso_motivo, '');
  end if;
  return new;
end $function$;

drop trigger if exists imposta_chiusura on public.tasks;
CREATE TRIGGER imposta_chiusura BEFORE INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.imposta_chiusura();
drop trigger if exists imposta_chiusura on public.stories;
CREATE TRIGGER imposta_chiusura BEFORE INSERT OR UPDATE ON public.stories FOR EACH ROW EXECUTE FUNCTION public.imposta_chiusura();

-- 3. attività già chiuse: chi e quando dall'ultima chiusura registrata nello storico.
--    Durante il recupero le regole sono spente, così non cambiano "modificato il/da",
--    non scrivono nello storico e non fanno comparire novità.
alter table public.tasks disable trigger user;
alter table public.stories disable trigger user;

update public.tasks t set chiuso_da = lower(s.chi), chiuso_at = s.quando
from (select distinct on (chiave) chiave, chi, quando from public.storico
      where tabella = 'tasks' and chi is not null and dopo ->> 'status' = 'fatta'
        and coalesce(prima ->> 'status', '') <> 'fatta'
      order by chiave, quando desc) s
where s.chiave = t.id and t.status = 'fatta' and t.chiuso_at is null;

update public.stories x set chiuso_da = lower(s.chi), chiuso_at = s.quando
from (select distinct on (chiave) chiave, chi, quando from public.storico
      where tabella = 'stories' and chi is not null and dopo ->> 'phase' = 'Chiusa'
        and coalesce(prima ->> 'phase', '') <> 'Chiusa'
      order by chiave, quando desc) s
where s.chiave = x.id and x.phase = 'Chiusa' and x.status = 'attiva' and x.chiuso_at is null;

alter table public.tasks enable trigger user;
alter table public.stories enable trigger user;
