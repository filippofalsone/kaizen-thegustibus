-- =====================================================================
--  28_allinea_permessi.sql · Kaizen The Gustibus (versione 2.19)
--  Allinea i permessi del database a quelli del file di installazione.
--  Supabase dà in automatico agli utenti collegati anche permessi che
--  l'app non usa mai (svuotare una tabella, crearci collegamenti o
--  controlli). Qui si tolgono: l'app continua a leggere, inserire,
--  modificare e cancellare come prima, sempre con le regole di accesso.
--  Non tocca dati. Si può rieseguire.
-- =====================================================================
revoke truncate, references, trigger on
  public.people, public.stories, public.tasks, public.retros, public.capacita,
  public.accessi, public.accessi_giorni, public.storico, public.categorie,
  public.raci, public.allegati, public.impostazioni, public.letture,
  public.novita_viste, public.appuntamenti, public.proposte_ia
from anon, authenticated;
