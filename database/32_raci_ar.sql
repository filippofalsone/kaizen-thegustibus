-- =====================================================================
--  32_raci_ar.sql · v2.33
--  Matrice RACI: lettera "AR" = referente che esegue anche (vale come A e come R).
--  Resta un solo referente per attività (A oppure AR). Si può rieseguire.
--  Kaizen Docs: chi ha AR è referente (vede tutti i reparti) – vedi script 13 di kaizen-docs.
-- =====================================================================
alter table public.raci drop constraint if exists raci_lettera_check;
alter table public.raci add constraint raci_lettera_check check (lettera in ('R','A','AR','C','I'));
drop index if exists public.raci_una_a;
create unique index if not exists raci_una_a on public.raci using btree (categoria) where (lettera in ('A','AR'));
