-- =====================================================================
--  IMPOSTAZIONI DELL'APP (versione 2.9)
--  Regole di comportamento modificabili dal super utente, lette da tutti.
--  Valori iniziali:
--   tipo_obbligatorio   true    il Tipo attività è obbligatorio nei sotto-task
--   notifiche_admin     true    amministratori e super utente ricevono in
--                               "Novità" le modifiche fatte dagli utenti
--   chiusura_retro      "17:30" ora in cui il giorno della retrospettiva
--                               l'app passa al ciclo successivo
--   capacita_base       15      ore per ciclo se non indicate per persona
--  Si può rieseguire: non sovrascrive valori già cambiati.
-- =====================================================================
create table if not exists public.impostazioni (
  chiave     text primary key,
  valore     jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);

create or replace function public.touch_impostazioni() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(nullif(lower(auth.jwt() ->> 'email'), ''), new.updated_by);
  return new;
end $$;
drop trigger if exists touch_impostazioni on public.impostazioni;
create trigger touch_impostazioni before insert or update on public.impostazioni
  for each row execute function public.touch_impostazioni();

alter table public.impostazioni enable row level security;
revoke all on public.impostazioni from anon;
grant select, insert, update on public.impostazioni to authenticated;
drop policy if exists impostazioni_read on public.impostazioni;
create policy impostazioni_read on public.impostazioni for select to authenticated
  using (public.is_member());
drop policy if exists impostazioni_write on public.impostazioni;
create policy impostazioni_write on public.impostazioni for insert to authenticated
  with check (public.is_super());
drop policy if exists impostazioni_update on public.impostazioni;
create policy impostazioni_update on public.impostazioni for update to authenticated
  using (public.is_super()) with check (public.is_super());

insert into public.impostazioni (chiave, valore) values
  ('tipo_obbligatorio', 'true'::jsonb),
  ('notifiche_admin',   'true'::jsonb),
  ('chiusura_retro',    '"17:30"'::jsonb),
  ('capacita_base',     '15'::jsonb)
on conflict (chiave) do nothing;
