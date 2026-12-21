-- =====================================================================
--  28_allinea_permessi.sql · Kaizen The Gustibus (versione 2.19)
--  Allinea i permessi del database a quelli del file di installazione.
--  Supabase dà in automatico agli utenti collegati anche permessi che
--  l'app non usa mai (svuotare una tabella, crearci collegamenti o
--  controlli). Qui si tolgono: l'app continua a leggere, inserire,
--  modificare e cancellare come prima, sempre con le regole di accesso.
--  Toglie anche la tabella di appoggio backup_manuel_aggiornamento, rimasta
--  in produzione da un aggiornamento di dicembre 2026 (decisione di Filippo, 21/12/2026).
--  Si può rieseguire.
-- =====================================================================
revoke truncate, references, trigger on
  public.people, public.stories, public.tasks, public.retros, public.capacita,
  public.accessi, public.accessi_giorni, public.storico, public.categorie,
  public.raci, public.allegati, public.impostazioni, public.letture,
  public.novita_viste, public.appuntamenti, public.proposte_ia
from anon, authenticated;

drop table if exists public.backup_manuel_aggiornamento;
