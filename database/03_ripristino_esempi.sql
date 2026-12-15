-- =====================================================================
--  ESEMPI DI CONSULTAZIONE E RIPRISTINO DALLO STORICO
--  Da usare nel SQL Editor di Supabase (lì si lavora come proprietario).
--  Esegui una query alla volta, sostituendo i valori tra < >.
-- =====================================================================

-- 1) Ultime 50 modifiche, chi le ha fatte e quando
select quando, chi, tabella, chiave, azione
from public.storico order by quando desc limit 50;

-- 2) Tutta la storia di un sotto-task (es. MAN-49) o di una storia (es. ST-05)
select quando, chi, azione, prima, dopo
from public.storico where chiave = '<MAN-49>' order by quando;

-- 3) Cosa ha cambiato una persona in un giorno
select quando, tabella, chiave, azione, prima, dopo
from public.storico
where chi = '<email@esempio.it>' and quando::date = '<2026-12-15>'
order by quando;

-- 4) Riportare un sotto-task com'era PRIMA di una certa modifica
--    (prendi l'id della riga di storico dalla query 2)
update public.tasks t
set (descr, story, owner, members, due, done, status, prio, cad, note) =
    (select r.descr, r.story, r.owner, r.members, r.due, r.done, r.status, r.prio, r.cad, r.note
     from jsonb_populate_record(null::public.tasks,
            (select prima from public.storico where id = <ID_STORICO>)) r)
where t.id = (select chiave from public.storico where id = <ID_STORICO>);

-- 5) Stessa cosa per una storia
update public.stories s
set (title, owner, members, goal, due, start, phase, color, status) =
    (select r.title, r.owner, r.members, r.goal, r.due, r.start, r.phase, r.color, r.status
     from jsonb_populate_record(null::public.stories,
            (select prima from public.storico where id = <ID_STORICO>)) r)
where s.id = (select chiave from public.storico where id = <ID_STORICO>);

-- 6) Backup completo leggibile da Excel: Table Editor > tabella > Export > CSV
--    (tasks, stories, people, retros, storico)
