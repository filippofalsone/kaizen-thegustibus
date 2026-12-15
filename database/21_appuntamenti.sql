-- =====================================================================
--  APPUNTAMENTI DI STORIE E SOTTO-TASK (versione 2.12)
--  Il pulsante "📅 Appuntamento" apre Google Calendar già compilato
--  (titolo, data, ora, invitati); qui resta segnato nella storia o nel
--  sotto-task con un bollino e l'elenco degli invitati.
--  - lo crea chiunque veda la storia / il sotto-task
--  - lo vede chi vede la storia / il sotto-task
--  - lo modifica o lo toglie chi l'ha creato o un amministratore
--  Nota: se l'evento viene spostato in Google Calendar, qui va aggiornato
--  a mano (l'app non legge il calendario).
--  Si può rieseguire.
-- =====================================================================
create table if not exists public.appuntamenti (
  id         uuid primary key default gen_random_uuid(),
  tipo       text not null check (tipo in ('story','task')),
  rif        text not null,
  inizio     timestamptz not null,
  durata     integer not null default 60 check (durata between 5 and 1440),
  titolo     text not null,
  luogo      text,
  invitati   text[] not null default '{}',
  creato_da  text,
  created_at timestamptz not null default now()
);
create index if not exists appuntamenti_rif_idx on public.appuntamenti (tipo, rif);

create or replace function public.imposta_creatore_app() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.creato_da := coalesce(nullif(lower(auth.jwt() ->> 'email'), ''), new.creato_da);
    new.created_at := now();
  else
    new.creato_da := old.creato_da;
    new.created_at := old.created_at;
    new.tipo := old.tipo;
    new.rif := old.rif;
  end if;
  return new;
end $$;
drop trigger if exists imposta_creatore_app on public.appuntamenti;
create trigger imposta_creatore_app before insert or update on public.appuntamenti
  for each row execute function public.imposta_creatore_app();

drop trigger if exists storico_appuntamenti on public.appuntamenti;
create trigger storico_appuntamenti after insert or update or delete on public.appuntamenti
  for each row execute function public.registra_storico();

alter table public.appuntamenti enable row level security;
revoke all on public.appuntamenti from anon;
grant select, insert, update, delete on public.appuntamenti to authenticated;
drop policy if exists appuntamenti_read on public.appuntamenti;
create policy appuntamenti_read on public.appuntamenti for select to authenticated
  using (public.is_member() and public.allegato_visibile(tipo, rif));
drop policy if exists appuntamenti_insert on public.appuntamenti;
create policy appuntamenti_insert on public.appuntamenti for insert to authenticated
  with check (public.is_member() and public.allegato_visibile(tipo, rif));
drop policy if exists appuntamenti_update on public.appuntamenti;
create policy appuntamenti_update on public.appuntamenti for update to authenticated
  using (public.is_admin()
         or (public.is_member() and lower(creato_da) = lower(coalesce(auth.jwt() ->> 'email', ''))))
  with check (public.is_member() and public.allegato_visibile(tipo, rif));
drop policy if exists appuntamenti_delete on public.appuntamenti;
create policy appuntamenti_delete on public.appuntamenti for delete to authenticated
  using (public.is_admin()
         or (public.is_member() and lower(creato_da) = lower(coalesce(auth.jwt() ->> 'email', ''))));
