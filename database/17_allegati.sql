-- =====================================================================
--  ALLEGATI A STORIE E SOTTO-TASK (versione 2.8)
--  - tabella public.allegati: un record per documento
--  - spazio file privato "allegati" (Supabase Storage), max 10 MB per file
--  - regole: vede e allega chi vede la storia/il sotto-task (riservate e
--    bozze comprese); toglie chi l'ha caricato o un amministratore
--  Percorso dei file: <story|task>/<codice>/<id>_<nome>
--  Eseguire UNA volta in SQL Editor. Si può rieseguire.
-- =====================================================================

-- 1) Tabella
create table if not exists public.allegati (
  id          uuid primary key default gen_random_uuid(),
  tipo        text not null check (tipo in ('story','task')),
  rif         text not null,
  nome        text not null,
  path        text not null unique,
  mime        text,
  size        integer not null default 0 check (size >= 0 and size <= 10485760),
  caricato_da text,
  created_at  timestamptz not null default now()
);
create index if not exists allegati_rif_idx on public.allegati (tipo, rif);

-- 2) Chi vede l'elemento a cui è allegato
create or replace function public.allegato_visibile(p_tipo text, p_rif text) returns boolean
language sql stable security definer set search_path = public as $$
  select case p_tipo
    when 'story' then exists (select 1 from public.stories s where s.id = p_rif
                              and public.puo_vedere(s.owner, s.members, s.riservata, s.bozza, s.pubblica_dal))
    when 'task'  then exists (select 1 from public.tasks t where t.id = p_rif
                              and public.puo_vedere(t.owner, t.members, t.riservata, t.bozza, t.pubblica_dal)
                              and public.storia_visibile(t.story))
    else false end
$$;

-- 3) Chi ha caricato: lo scrive il database, non l'app
create or replace function public.imposta_caricatore() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.caricato_da := coalesce(nullif(lower(auth.jwt() ->> 'email'), ''), new.caricato_da);
  new.created_at := now();
  return new;
end $$;
drop trigger if exists imposta_caricatore on public.allegati;
create trigger imposta_caricatore before insert on public.allegati
  for each row execute function public.imposta_caricatore();

drop trigger if exists storico_allegati on public.allegati;
create trigger storico_allegati after insert or update or delete on public.allegati
  for each row execute function public.registra_storico();

-- 4) Regole di accesso alla tabella
alter table public.allegati enable row level security;
revoke all on public.allegati from anon;
grant select, insert, delete on public.allegati to authenticated;
drop policy if exists allegati_read on public.allegati;
create policy allegati_read on public.allegati for select to authenticated
  using (public.is_member() and public.allegato_visibile(tipo, rif));
drop policy if exists allegati_insert on public.allegati;
create policy allegati_insert on public.allegati for insert to authenticated
  with check (public.is_member() and public.allegato_visibile(tipo, rif)
              and path like tipo || '/' || rif || '/%');
drop policy if exists allegati_delete on public.allegati;
create policy allegati_delete on public.allegati for delete to authenticated
  using (public.is_admin()
         or (public.is_member() and lower(caricato_da) = lower(coalesce(auth.jwt() ->> 'email', ''))));

-- 5) Spazio file privato
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('allegati', 'allegati', false, 10485760, array[
  'application/pdf','image/jpeg','image/png','image/gif','image/webp','image/heic','image/heif',
  'text/plain','text/csv',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.text','application/vnd.oasis.opendocument.spreadsheet'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 6) Regole di accesso ai file (stesse della tabella)
drop policy if exists "allegati_file_read" on storage.objects;
create policy "allegati_file_read" on storage.objects for select to authenticated
  using (bucket_id = 'allegati' and public.is_member()
         and public.allegato_visibile((storage.foldername(name))[1], (storage.foldername(name))[2]));
drop policy if exists "allegati_file_insert" on storage.objects;
create policy "allegati_file_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'allegati' and public.is_member()
              and public.allegato_visibile((storage.foldername(name))[1], (storage.foldername(name))[2]));
drop policy if exists "allegati_file_delete" on storage.objects;
create policy "allegati_file_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'allegati' and public.is_member()
         and (public.is_admin() or owner_id = auth.uid()::text));
