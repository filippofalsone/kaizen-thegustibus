-- =====================================================================
--  CHIUSURA SPRINT (versione 2.6)
--  riportata_da = sprint (giorno della retrospettiva) da cui il sotto-task
--                 è stato riportato la prima volta
--  riporti      = quante volte è stato riportato a uno sprint successivo
--  Eseguire UNA volta in SQL Editor. Si può rieseguire.
-- =====================================================================
alter table public.tasks add column if not exists riportata_da date;
alter table public.tasks add column if not exists riporti integer not null default 0;
alter table public.tasks drop constraint if exists tasks_riporti_check;
alter table public.tasks add constraint tasks_riporti_check check (riporti >= 0);
