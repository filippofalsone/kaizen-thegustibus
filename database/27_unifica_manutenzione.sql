-- 27_unifica_manutenzione.sql · Kaizen The Gustibus
-- Unisce l'attività scritta male "Manuetenzione" in "Manutenzioni".
-- I sotto-task si aggiornano senza toccare date di modifica e storico.
-- Si può rieseguire: se non trova più "Manuetenzione" non cambia nulla.
alter table public.tasks disable trigger user;
update public.tasks set categoria = 'Manutenzioni' where categoria = 'Manuetenzione';
alter table public.tasks enable trigger user;
delete from public.categorie c where c.nome = 'Manuetenzione'
  and not exists (select 1 from public.raci r where r.categoria = c.id);
