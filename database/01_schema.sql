-- =====================================================================
--  Kaizen The Gustibus – schema del database (Supabase / PostgreSQL)
--  Eseguire UNA volta in Supabase > SQL Editor > New query > Run
-- =====================================================================

-- ---------- Tabelle ----------
create table if not exists public.people (
  name       text primary key,                 -- nome mostrato nell'app (es. "Manuel")
  role       text default '',
  email      text unique,                      -- email dell'account Supabase di quella persona
  active     boolean not null default true,
  is_admin   boolean not null default false,   -- può gestire persone e cancellare dati
  updated_at timestamptz default now()
);

create table if not exists public.stories (
  id         text primary key,                 -- es. ST-01, DM-100
  title      text not null,
  owner      text default '',                  -- responsabile (nome in people oppure "Tutti")
  members    text[] not null default '{}',     -- altre persone coinvolte
  goal       text default '',
  due        date,
  start      date,
  phase      text not null default 'In corso', -- In valutazione | In corso | Chiusa
  color      text default '#EDEDED',
  status     text not null default 'attiva',   -- attiva | annullata
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  updated_by text
);

create table if not exists public.tasks (
  id           text primary key,               -- es. MAN-49 (dal foglio) oppure t1733... (dall'app)
  descr        text not null,
  story        text references public.stories(id) on update cascade on delete set null,
  owner        text default '',
  members      text[] not null default '{}',
  due          date,                           -- data fare entro
  done         date,                           -- data completata
  status       text not null default 'aperta', -- aperta | fatta | annullata
  prio         text default 'Media',           -- Bassa | Media | Alta
  cad          text default 'Una tantum',      -- cadenza
  note         text default '',
  tipo         text default '',                -- tipo attività
  categoria    text default '',
  sigla        text default '',                -- sigla evento
  ricorrente   text default '',
  minuti       numeric,
  migliorabile text default '',
  chi_poteva   text default '',
  origin       text default '',                -- kaizen di origine
  created_at   timestamptz default now(),
  updated_at   timestamptz default now(),
  updated_by   text
);
create index if not exists tasks_story_idx on public.tasks(story);
create index if not exists tasks_due_idx   on public.tasks(due);

create table if not exists public.retros (
  day    date primary key,
  orario text default '14:30–16:30',
  nome   text default ''
);

-- ---------- Chi modifica e quando ----------
create or replace function public.touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if tg_table_name in ('tasks','stories') then
    new.updated_by := coalesce(auth.jwt() ->> 'email', new.updated_by);
  end if;
  return new;
end $$;

drop trigger if exists touch_tasks on public.tasks;
create trigger touch_tasks before insert or update on public.tasks
  for each row execute function public.touch();
drop trigger if exists touch_stories on public.stories;
create trigger touch_stories before insert or update on public.stories
  for each row execute function public.touch();
drop trigger if exists touch_people on public.people;
create trigger touch_people before insert or update on public.people
  for each row execute function public.touch();

-- ---------- Chi può entrare ----------
-- Membro = utente autenticato la cui email è in people ed è attivo.
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.people
                 where lower(email) = lower(auth.jwt() ->> 'email') and active);
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.people
                 where lower(email) = lower(auth.jwt() ->> 'email') and active and is_admin);
$$;

alter table public.people  enable row level security;
alter table public.stories enable row level security;
alter table public.tasks   enable row level security;
alter table public.retros  enable row level security;

-- pulizia policy (per poter rieseguire lo script)
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename in ('people','stories','tasks','retros')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

-- persone: tutti i membri leggono, solo gli amministratori modificano
create policy people_read   on public.people for select to authenticated using (public.is_member());
create policy people_insert on public.people for insert to authenticated with check (public.is_admin());
create policy people_update on public.people for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy people_delete on public.people for delete to authenticated using (public.is_admin());

-- storie e sotto-task: i membri leggono, inseriscono e modificano; cancella solo l'amministratore
-- (nell'app non si cancella: si annulla)
create policy stories_read   on public.stories for select to authenticated using (public.is_member());
create policy stories_insert on public.stories for insert to authenticated with check (public.is_member());
create policy stories_update on public.stories for update to authenticated using (public.is_member()) with check (public.is_member());
create policy stories_delete on public.stories for delete to authenticated using (public.is_admin());

create policy tasks_read   on public.tasks for select to authenticated using (public.is_member());
create policy tasks_insert on public.tasks for insert to authenticated with check (public.is_member());
create policy tasks_update on public.tasks for update to authenticated using (public.is_member()) with check (public.is_member());
create policy tasks_delete on public.tasks for delete to authenticated using (public.is_admin());

-- retrospettive: i membri gestiscono il calendario
create policy retros_read   on public.retros for select to authenticated using (public.is_member());
create policy retros_insert on public.retros for insert to authenticated with check (public.is_member());
create policy retros_update on public.retros for update to authenticated using (public.is_member()) with check (public.is_member());
create policy retros_delete on public.retros for delete to authenticated using (public.is_member());

-- ---------- Aggiornamento in tempo reale ----------
do $$ begin
  begin alter publication supabase_realtime add table public.people;  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.stories; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.tasks;   exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.retros;  exception when duplicate_object then null; end;
end $$;

-- =====================================================================
--  STORICO DELLE MODIFICHE (aggiunto il 02/12/2026)
--  Ogni inserimento, modifica o cancellazione salva il "prima" e il "dopo".
--  Lo leggono solo gli amministratori; nessuno può modificarlo dall'app.
-- =====================================================================
create table if not exists public.storico (
  id         bigint generated always as identity primary key,
  tabella    text not null,
  chiave     text not null,
  azione     text not null,            -- INSERT | UPDATE | DELETE
  chi        text,                     -- email di chi ha fatto la modifica
  quando     timestamptz not null default now(),
  prima      jsonb,
  dopo       jsonb
);
create index if not exists storico_chiave_idx on public.storico(tabella, chiave, quando desc);

create or replace function public.registra_storico() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text; o jsonb; n jsonb;
begin
  if tg_op <> 'INSERT' then o := to_jsonb(old) - 'updated_at' - 'updated_by'; end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new) - 'updated_at' - 'updated_by'; end if;
  if tg_op = 'UPDATE' and o = n then return new; end if;   -- nessun cambiamento reale
  k := coalesce(n, o) ->> (case tg_table_name when 'people' then 'name' when 'retros' then 'day' else 'id' end);
  insert into public.storico(tabella, chiave, azione, chi, prima, dopo)
  values (tg_table_name, k, tg_op, auth.jwt() ->> 'email', o, n);
  return coalesce(new, old);
end $$;

drop trigger if exists storico_tasks on public.tasks;
create trigger storico_tasks after insert or update or delete on public.tasks
  for each row execute function public.registra_storico();
drop trigger if exists storico_stories on public.stories;
create trigger storico_stories after insert or update or delete on public.stories
  for each row execute function public.registra_storico();
drop trigger if exists storico_people on public.people;
create trigger storico_people after insert or update or delete on public.people
  for each row execute function public.registra_storico();
drop trigger if exists storico_retros on public.retros;
create trigger storico_retros after insert or update or delete on public.retros
  for each row execute function public.registra_storico();

alter table public.storico enable row level security;
drop policy if exists storico_read on public.storico;
create policy storico_read on public.storico for select to authenticated using (public.is_admin());
-- nessuna policy di insert/update/delete: lo storico lo scrive solo il database
revoke insert, update, delete on public.storico from anon, authenticated;

-- Retrospettive: da ora solo gli amministratori possono toglierle
drop policy if exists retros_delete on public.retros;
create policy retros_delete on public.retros for delete to authenticated using (public.is_admin());

grant usage on schema public to authenticated;

grant select, insert, update, delete
  on public.people, public.stories, public.tasks, public.retros
  to authenticated;

grant select on public.storico to authenticated;   -- RLS: solo amministratori

grant execute on function public.is_member() to authenticated;
grant execute on function public.is_admin()  to authenticated;

-- chi non ha fatto l'accesso non deve poter toccare nulla
revoke all on public.people, public.stories, public.tasks, public.retros, public.storico from anon;
