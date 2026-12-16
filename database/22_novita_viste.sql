-- =====================================================================
--  NOVITÀ VISTE, UGUALI SU TUTTI I DISPOSITIVI (versione 2.13.2)
--  Fino alla 2.13.1 il momento da cui contare le novità ("le ho viste fino
--  a qui") era salvato solo nel browser di ogni dispositivo: la stessa
--  persona poteva vedere 40 novità sull'iPhone e 3 sul computer.
--  Ora è salvato qui, una riga per persona, ed è uguale ovunque.
--  - ognuno legge e scrive solo la propria riga
--  Si può rieseguire.
-- =====================================================================
create table if not exists public.novita_viste (
  persona   text primary key,
  visto_at  timestamptz not null default now()
);

create or replace function public.imposta_novita_viste() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.persona := coalesce(nullif(lower(auth.jwt() ->> 'email'), ''), lower(new.persona));
  -- il momento non torna mai indietro (un dispositivo vecchio non annulla "Segna tutte come viste")
  if tg_op = 'UPDATE' and new.visto_at < old.visto_at then
    new.visto_at := old.visto_at;
  end if;
  if new.visto_at > now() then new.visto_at := now(); end if;
  return new;
end $$;
drop trigger if exists imposta_novita_viste on public.novita_viste;
create trigger imposta_novita_viste before insert or update on public.novita_viste
  for each row execute function public.imposta_novita_viste();

alter table public.novita_viste enable row level security;
revoke all on public.novita_viste from anon;
grant select, insert, update on public.novita_viste to authenticated;
drop policy if exists novita_viste_read on public.novita_viste;
create policy novita_viste_read on public.novita_viste for select to authenticated
  using (persona = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists novita_viste_insert on public.novita_viste;
create policy novita_viste_insert on public.novita_viste for insert to authenticated
  with check (public.is_member() and persona = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists novita_viste_update on public.novita_viste;
create policy novita_viste_update on public.novita_viste for update to authenticated
  using (persona = lower(coalesce(auth.jwt() ->> 'email', '')))
  with check (persona = lower(coalesce(auth.jwt() ->> 'email', '')));
