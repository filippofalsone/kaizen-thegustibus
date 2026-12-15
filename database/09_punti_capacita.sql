-- =====================================================================
--  STIMA IN PUNTI E CAPACITÀ PER PERSONA (versione 2.2)
--  Eseguire UNA volta in SQL Editor (prima nel progetto di prova). Si può rieseguire.
-- =====================================================================
-- stima della difficoltà del sotto-task, in punti (1, 2, 3, 5, 8, 13)
alter table public.tasks add column if not exists punti integer
  check (punti is null or punti in (1,2,3,5,8,13));

-- ore di lavoro gestionale a disposizione di ogni persona in ciascun ciclo
-- (retro = data della retrospettiva che chiude il ciclo). Se manca, vale 15 ore.
create table if not exists public.capacita (
  persona text not null references public.people(name) on update cascade on delete cascade,
  retro   date not null,
  ore     numeric(5,1) not null check (ore >= 0 and ore <= 200),
  nota    text,
  updated_at timestamptz not null default now(),
  updated_by text,
  primary key (persona, retro)
);
alter table public.capacita enable row level security;
drop policy if exists capacita_read  on public.capacita;
drop policy if exists capacita_write on public.capacita;
-- ognuno vede la propria capacità, gli amministratori tutte
create policy capacita_read on public.capacita for select to authenticated
  using (public.is_admin() or persona = public.my_name());
-- solo gli amministratori la cambiano
create policy capacita_write on public.capacita for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.capacita to authenticated;
