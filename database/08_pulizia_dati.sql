-- =====================================================================
--  PULIZIA DEI DATI (consolidamento v2.0) – eseguire UNA volta in SQL Editor
--  1) Cancella le 5 storie di prova e i loro sotto-task.
--     NON tocca i sotto-task di lavoro che hanno "test" nel titolo
--     (es. i test di produzione di Andrea Zavaglio).
--  2) Ai sotto-task aperti senza scadenza mette la prossima retrospettiva.
--  Lo storico conserva comunque una copia di quello che viene cancellato.
-- =====================================================================
begin;

delete from public.tasks
where story in ('ST-22','ST-26','ST-52','ST-54','ST-59')
returning 'sotto-task cancellato' as azione, id, story, descr;

delete from public.stories
where id in ('ST-22','ST-26','ST-52','ST-54','ST-59')
returning 'storia cancellata' as azione, id, title;

update public.tasks
set due = (select min(day) from public.retros
           where day >= (now() at time zone 'Europe/Rome')::date)
where status = 'aperta' and due is null and coalesce(tipo,'') <> 'Promemoria'
returning 'scadenza aggiunta' as azione, id, owner, due, descr;

commit;
