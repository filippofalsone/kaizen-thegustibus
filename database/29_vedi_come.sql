-- =====================================================================
--  29_vedi_come.sql · Kaizen The Gustibus (versione 2.23)
--  "Vedi come": un amministratore (o il super utente) che sceglie un'altra
--  persona in alto vede le sue Novità come le vede lei. Per sapere da quando
--  contarle serve leggere il suo momento "novità viste fino a qui".
--  Questa regola permette agli amministratori di LEGGERLO; scriverlo resta
--  possibile solo alla persona stessa. Non tocca dati. Si può rieseguire.
-- =====================================================================
drop policy if exists novita_viste_read_admin on public.novita_viste;
create policy novita_viste_read_admin on public.novita_viste for select to authenticated
  using (public.is_admin() or public.is_super());
