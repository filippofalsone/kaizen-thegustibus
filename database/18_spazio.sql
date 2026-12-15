-- =====================================================================
--  SPAZIO OCCUPATO (versione 2.8)
--  Funzione per gli amministratori: quanto occupano il database e i file
--  allegati, per l'indicatore in basso a sinistra nell'app.
--  Limiti del piano gratuito Supabase: database 500 MB, file 1 GB.
--  Per gli utenti non amministratori restituisce null. Si può rieseguire.
-- =====================================================================
create or replace function public.spazio_occupato() returns json
language plpgsql stable security definer set search_path = public, storage as $$
declare db bigint; fl bigint := 0; n int := 0;
begin
  if not public.is_admin() then return null; end if;
  db := pg_database_size(current_database());
  begin
    select coalesce(sum((metadata ->> 'size')::bigint), 0), count(*) into fl, n
      from storage.objects where bucket_id = 'allegati';
  exception when others then fl := 0; n := 0;
  end;
  return json_build_object('db', db, 'db_max', 524288000, 'file', fl, 'file_max', 1073741824, 'file_n', n);
end $$;
revoke all on function public.spazio_occupato() from public, anon;
grant execute on function public.spazio_occupato() to authenticated;
