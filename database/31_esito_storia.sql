-- =====================================================================
--  31_esito_storia.sql · Kaizen The Gustibus (versione 2.31)
--  Esito della storia: alla chiusura si indica se l'obiettivo è stato
--  raggiunto (raggiunto / in parte / non raggiunto) e si scrive che cosa
--  si è ottenuto e che cosa resta aperto; facoltativa la data di verifica.
--  Tre campi in più nelle storie.
--  Si può rieseguire.
-- =====================================================================
alter table public.stories add column if not exists esito text default ''::text not null;
alter table public.stories add column if not exists esito_ris text default ''::text not null;
alter table public.stories add column if not exists verifica_il date;
do $$ begin alter table public.stories add constraint stories_esito_ris_check check (esito_ris in ('','raggiunto','in parte','non raggiunto')); exception when duplicate_object then null; end $$;
