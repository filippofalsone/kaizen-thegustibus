-- =====================================================================
--  25 – Persone informate nei sotto-task (versione 2.18)
--  Chi la Matrice RACI indica come "da informare" (I) non entra tra le
--  persone coinvolte: finisce nell'elenco "informati" del sotto-task.
--  Riceve gli avvisi, ma il sotto-task non entra nei suoi elenchi.
--  Si può rieseguire.
-- =====================================================================
alter table public.tasks add column if not exists informati text[] not null default '{}';
comment on column public.tasks.informati is 'Persone da informare (lettera I della Matrice RACI): ricevono gli avvisi, il sotto-task non è tra i loro';
