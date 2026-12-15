-- =====================================================================
--  LETTURE DELLE NOTIFICHE (versione 2.10)
--  Chi ha visto l'ultima modifica di una storia o di un sotto-task.
--  - ognuno registra solo le proprie letture (il database scrive l'email)
--  - le letture le vede chi vede la storia o il sotto-task
--  Serve per: spunta "visto" per singola notifica, valida su tutti i
--  dispositivi, e nome in verde nella storia / nel sotto-task.
--  Si può rieseguire.
-- =====================================================================
create table if not exists public.letture (
  persona  text not null,
  tipo     text not null check (tipo in ('story','task')),
  rif      text not null,
  letto_at timestamptz not null default now(),
  primary key (persona, tipo, rif)
);
create index if not exists letture_rif_idx on public.letture (tipo, rif);

create or replace function public.imposta_lettore() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.persona := coalesce(nullif(lower(auth.jwt() ->> 'email'), ''), lower(new.persona));
  new.letto_at := now();
  return new;
end $$;
drop trigger if exists imposta_lettore on public.letture;
create trigger imposta_lettore before insert or update on public.letture
  for each row execute function public.imposta_lettore();

alter table public.letture enable row level security;
revoke all on public.letture from anon;
grant select, insert, update on public.letture to authenticated;
drop policy if exists letture_read on public.letture;
create policy letture_read on public.letture for select to authenticated
  using (public.is_member() and public.allegato_visibile(tipo, rif));
drop policy if exists letture_insert on public.letture;
create policy letture_insert on public.letture for insert to authenticated
  with check (public.is_member() and public.allegato_visibile(tipo, rif)
              and persona = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists letture_update on public.letture;
create policy letture_update on public.letture for update to authenticated
  using (persona = lower(coalesce(auth.jwt() ->> 'email', '')))
  with check (persona = lower(coalesce(auth.jwt() ->> 'email', '')));
