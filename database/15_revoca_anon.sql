-- =====================================================================
--  PULIZIA PERMESSI (versione 2.7)
--  La tabella capacita era rimasta con alcuni permessi tecnici per gli
--  utenti non collegati (anon). Le regole RLS li rendevano comunque inutili:
--  qui li togliamo, come per tutte le altre tabelle. Si può rieseguire.
-- =====================================================================
revoke all on public.capacita from anon;
