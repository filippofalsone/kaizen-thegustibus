-- =====================================================================
--  KAIZEN THE GUSTIBUS – INSTALLAZIONE COMPLETA DEL DATABASE (versione 2.18)
--  Un solo script per creare da zero un database identico a quello in uso:
--  tabelle, regole di accesso (RLS), controlli, storico, categorie RACI.
--  Riunisce, nell'ordine in cui sono stati applicati, gli script 01, 04,
--  05, 06, 07, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25 e 26 (gli script 02, 03 e 08 sono
--  solo dati e non servono per un database nuovo).
--
--  Come si usa (progetto Supabase nuovo):
--   1) SQL Editor > New query > incolla tutto > Run
--   2) Inserisci le persone (tabella people) e crea i loro account
--   3) Riesegui solo la sezione "MATRICE RACI – REFERENTI" in fondo,
--      così i referenti vengono collegati alle persone appena create.
--  Si può rieseguire: non cancella dati.
-- =====================================================================


-- #####################################################################
--  >>> da 01_schema.sql
-- #####################################################################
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


-- #####################################################################
--  >>> da 04_permessi.sql
-- #####################################################################
-- =====================================================================
--  PERMESSI DI BASE (necessari nei progetti Supabase che non espongono
--  automaticamente le nuove tabelle). Si può rieseguire senza problemi.
--  Le regole RLS dello schema continuano a decidere CHI vede COSA.
-- =====================================================================
grant usage on schema public to authenticated;

grant select, insert, update, delete
  on public.people, public.stories, public.tasks, public.retros
  to authenticated;

grant select on public.storico to authenticated;   -- RLS: solo amministratori

grant execute on function public.is_member() to authenticated;
grant execute on function public.is_admin()  to authenticated;

-- chi non ha fatto l'accesso non deve poter toccare nulla
revoke all on public.people, public.stories, public.tasks, public.retros, public.storico from anon;


-- #####################################################################
--  >>> da 05_accessi.sql
-- #####################################################################
-- =====================================================================
--  ACCESSI (per gli amministratori) – eseguire UNA volta in SQL Editor
--  Registra l'ultimo utilizzo dell'app di ogni persona e lo mostra solo
--  agli amministratori, insieme all'ultimo login con password.
--  Si può rieseguire senza problemi.
-- =====================================================================
create table if not exists public.accessi (
  email     text primary key,
  last_seen timestamptz not null default now()
);
alter table public.accessi enable row level security;
revoke all on public.accessi from anon, authenticated;   -- nessun accesso diretto

-- chiamata dall'app a ogni apertura: aggiorna solo la riga di chi è collegato
create or replace function public.touch_access() returns void
language sql security definer set search_path = public as $$
  insert into public.accessi(email, last_seen)
  select lower(auth.jwt() ->> 'email'), now()
  where public.is_member()
  on conflict (email) do update set last_seen = excluded.last_seen;
$$;

-- elenco per gli amministratori (per gli altri restituisce zero righe)
create or replace function public.admin_accessi()
returns table(name text, email text, active boolean, is_admin boolean,
              last_seen timestamptz, last_sign_in timestamptz)
language sql stable security definer set search_path = public as $$
  select p.name, p.email, p.active, p.is_admin, a.last_seen, u.last_sign_in_at
  from public.people p
  left join public.accessi a on a.email = lower(p.email)
  left join auth.users u on lower(u.email) = lower(p.email)
  where public.is_admin()
  order by p.name;
$$;

revoke all on function public.touch_access()  from public, anon;
revoke all on function public.admin_accessi() from public, anon;
grant execute on function public.touch_access()  to authenticated;
grant execute on function public.admin_accessi() to authenticated;


-- #####################################################################
--  >>> da 06_impegno.sql
-- #####################################################################
-- =====================================================================
--  IMPEGNO NELL'USO DELL'APP (solo amministratori) – eseguire UNA volta
--  Richiede 05_accessi.sql già eseguito. Si può rieseguire.
--  Registra i giorni in cui ogni persona apre l'app e li unisce ai giorni
--  in cui ha fatto modifiche (dallo storico, quindi anche il passato).
-- =====================================================================
create table if not exists public.accessi_giorni (
  email  text not null,
  giorno date not null,
  primary key (email, giorno)
);
alter table public.accessi_giorni enable row level security;
revoke all on public.accessi_giorni from anon, authenticated;

-- l'apertura dell'app ora registra anche il giorno (ora italiana)
create or replace function public.touch_access() returns void
language plpgsql security definer set search_path = public as $$
declare e text := lower(auth.jwt() ->> 'email');
begin
  if not public.is_member() then return; end if;
  insert into public.accessi(email, last_seen) values (e, now())
    on conflict (email) do update set last_seen = excluded.last_seen;
  insert into public.accessi_giorni(email, giorno)
    values (e, (now() at time zone 'Europe/Rome')::date)
    on conflict do nothing;
end $$;

create or replace function public.admin_impegno()
returns table(name text, email text, active boolean, is_admin boolean,
              ultimo_accesso timestamptz, ultimo_login timestamptz, ultima_modifica timestamptz,
              primo_giorno date, giorni_uso int, giorni_modifiche int)
language sql stable security definer set search_path = public as $$
  with giorni as (
    select email as e, giorno from public.accessi_giorni
    union
    select lower(chi), (quando at time zone 'Europe/Rome')::date from public.storico where chi is not null
  ),
  modif as (
    select lower(chi) as e, max(quando) as ultima,
           count(distinct (quando at time zone 'Europe/Rome')::date) as gm
    from public.storico where chi is not null group by 1
  )
  select p.name, p.email, p.active, p.is_admin,
         greatest(a.last_seen, m.ultima, u.last_sign_in_at),
         u.last_sign_in_at, m.ultima,
         (select min(g.giorno) from giorni g where g.e = lower(p.email)),
         (select count(*)::int from giorni g where g.e = lower(p.email)),
         coalesce(m.gm, 0)::int
  from public.people p
  left join public.accessi a on a.email = lower(p.email)
  left join modif m on m.e = lower(p.email)
  left join auth.users u on lower(u.email) = lower(p.email)
  where public.is_admin()
  order by p.name;
$$;
revoke all on function public.admin_impegno() from public, anon;
grant execute on function public.admin_impegno() to authenticated;
grant execute on function public.touch_access() to authenticated;


-- #####################################################################
--  >>> da 07_riservate_bozze.sql
-- #####################################################################
-- =====================================================================
--  STORIE E ATTIVITÀ RISERVATE E IN BOZZA (versione 2.0)
--  Eseguire UNA volta in SQL Editor, prima nel progetto di prova.
--  Si può rieseguire senza problemi.
--
--  Riservata: la vedono solo amministratori, responsabile e membri.
--  Bozza:     la vedono solo gli amministratori finché non è pubblicata,
--             a mano (togliendo "Bozza") o da sola dalla data "pubblica_dal".
--  Le attività di una storia nascosta restano nascoste con lei.
--  Solo gli amministratori possono impostare o cambiare questi campi.
-- =====================================================================

alter table public.stories
  add column if not exists riservata   boolean not null default false,
  add column if not exists bozza       boolean not null default false,
  add column if not exists pubblica_dal date;
alter table public.tasks
  add column if not exists riservata   boolean not null default false,
  add column if not exists bozza       boolean not null default false,
  add column if not exists pubblica_dal date;

-- nome della persona collegata
create or replace function public.my_name() returns text
language sql stable security definer set search_path = public as $$
  select name from public.people
  where lower(email) = lower(auth.jwt() ->> 'email') and active limit 1;
$$;

-- oggi, all'ora italiana
create or replace function public.oggi() returns date
language sql stable as $$ select (now() at time zone 'Europe/Rome')::date $$;

-- regola di visibilità di una storia o di un'attività
create or replace function public.puo_vedere(p_owner text, p_members text[],
  p_riservata boolean, p_bozza boolean, p_dal date) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or (
    public.is_member()
    and not (coalesce(p_bozza, false) and (p_dal is null or p_dal > public.oggi()))
    and (not coalesce(p_riservata, false)
         or p_owner = public.my_name()
         or public.my_name() = any(coalesce(p_members, '{}'::text[]))));
$$;

-- un'attività si vede solo se si vede anche la sua storia
create or replace function public.storia_visibile(p_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_id is null or coalesce(
    (select public.puo_vedere(s.owner, s.members, s.riservata, s.bozza, s.pubblica_dal)
     from public.stories s where s.id = p_id), true);
$$;

-- regole di lettura e modifica
drop policy if exists stories_read   on public.stories;
drop policy if exists stories_update on public.stories;
create policy stories_read on public.stories for select to authenticated
  using (public.puo_vedere(owner, members, riservata, bozza, pubblica_dal));
create policy stories_update on public.stories for update to authenticated
  using (public.puo_vedere(owner, members, riservata, bozza, pubblica_dal))
  with check (public.is_member());

drop policy if exists tasks_read   on public.tasks;
drop policy if exists tasks_update on public.tasks;
create policy tasks_read on public.tasks for select to authenticated
  using (public.puo_vedere(owner, members, riservata, bozza, pubblica_dal)
         and public.storia_visibile(story));
create policy tasks_update on public.tasks for update to authenticated
  using (public.puo_vedere(owner, members, riservata, bozza, pubblica_dal)
         and public.storia_visibile(story))
  with check (public.is_member());

-- solo gli amministratori impostano riservata, bozza e data di pubblicazione
create or replace function public.proteggi_visibilita() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') = '' or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if new.riservata or new.bozza or new.pubblica_dal is not null then
      raise exception 'Solo gli amministratori possono creare elementi riservati o in bozza';
    end if;
  elsif new.riservata is distinct from old.riservata or new.bozza is distinct from old.bozza
        or new.pubblica_dal is distinct from old.pubblica_dal then
    raise exception 'Solo gli amministratori possono cambiare riservata, bozza o pubblicazione';
  end if;
  return new;
end $$;
drop trigger if exists proteggi_vis_stories on public.stories;
create trigger proteggi_vis_stories before insert or update on public.stories
  for each row execute function public.proteggi_visibilita();
drop trigger if exists proteggi_vis_tasks on public.tasks;
create trigger proteggi_vis_tasks before insert or update on public.tasks
  for each row execute function public.proteggi_visibilita();

-- numero più alto delle storie ST-nn, comprese quelle che l'utente non vede
-- (serve per dare il codice giusto a una storia nuova)
create or replace function public.max_story_num() returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(max((substring(id from '^ST-(\d+)$'))::int), 0)
  from public.stories where public.is_member();
$$;

revoke all on function public.my_name(), public.puo_vedere(text,text[],boolean,boolean,date),
  public.storia_visibile(text), public.max_story_num() from public, anon;
grant execute on function public.my_name(), public.oggi(),
  public.puo_vedere(text,text[],boolean,boolean,date),
  public.storia_visibile(text), public.max_story_num() to authenticated;


-- #####################################################################
--  >>> da 09_punti_capacita.sql
-- #####################################################################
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


-- #####################################################################
--  >>> da 10_creatore_pubblica.sql
-- #####################################################################
-- =====================================================================
--  CHI HA CREATO E CHI PUÒ PUBBLICARE UNA BOZZA (versione 2.2)
--  Eseguire UNA volta in SQL Editor, dopo 07 e 09. Si può rieseguire.
--  Una bozza la pubblica solo l'amministratore che l'ha creata
--  (con il pulsante "Pubblica ora" o con la data di pubblicazione).
-- =====================================================================
alter table public.stories add column if not exists creato_da text;
alter table public.tasks   add column if not exists creato_da text;

-- creatore delle righe già esistenti, dallo storico delle modifiche
update public.stories s set creato_da = (select h.chi from public.storico h
  where h.tabella='stories' and h.chiave=s.id and h.azione ilike 'INSERT%' and h.chi is not null order by h.quando limit 1)
  where s.creato_da is null;
update public.tasks t set creato_da = (select h.chi from public.storico h
  where h.tabella='tasks' and h.chiave=t.id and h.azione ilike 'INSERT%' and h.chi is not null order by h.quando limit 1)
  where t.creato_da is null;
update public.stories set creato_da = updated_by where creato_da is null and bozza;
update public.tasks   set creato_da = updated_by where creato_da is null and bozza;

-- il creatore lo scrive il database e non si può cambiare
create or replace function public.imposta_creatore() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text := nullif(auth.jwt() ->> 'email', '');
begin
  if tg_op = 'INSERT' then new.creato_da := coalesce(em, new.creato_da);
  else new.creato_da := old.creato_da; end if;
  return new;
end $$;
drop trigger if exists imposta_creatore_stories on public.stories;
create trigger imposta_creatore_stories before insert or update on public.stories
  for each row execute function public.imposta_creatore();
drop trigger if exists imposta_creatore_tasks on public.tasks;
create trigger imposta_creatore_tasks before insert or update on public.tasks
  for each row execute function public.imposta_creatore();

-- regole: solo gli amministratori impostano riservata e bozza;
-- una bozza la pubblica (o ne cambia la data) solo chi l'ha creata
create or replace function public.proteggi_visibilita() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if em = '' then return new; end if;
  if tg_op = 'UPDATE' and old.bozza
     and (not new.bozza or new.pubblica_dal is distinct from old.pubblica_dal)
     and old.creato_da is not null and lower(old.creato_da) <> em then
    raise exception 'Questa bozza la può pubblicare solo chi l''ha creata';
  end if;
  if public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if new.riservata or new.bozza or new.pubblica_dal is not null then
      raise exception 'Solo gli amministratori possono creare elementi riservati o in bozza';
    end if;
  elsif new.riservata is distinct from old.riservata or new.bozza is distinct from old.bozza
        or new.pubblica_dal is distinct from old.pubblica_dal then
    raise exception 'Solo gli amministratori possono cambiare riservata, bozza o pubblicazione';
  end if;
  return new;
end $$;


-- #####################################################################
--  >>> da 11_super_utente.sql
-- #####################################################################
-- =====================================================================
--  SUPER UTENTE (versione 2.2)
--  Uno solo: Filippo. Ha tutti i poteri di amministratore e nessuna restrizione:
--  pubblica le bozze di tutti e decide chi è amministratore.
--  Gli amministratori lavorano come prima, ma non cambiano i profili
--  e non toccano la scheda del super utente.
--  Il super utente si cambia solo da qui (SQL Editor), mai dall'app.
--  Eseguire UNA volta, dopo 07, 09 e 10. Si può rieseguire.
-- =====================================================================
alter table public.people add column if not exists super_user boolean not null default false;
create unique index if not exists people_un_solo_super on public.people ((true)) where super_user;
update public.people set super_user = true, is_admin = true, active = true where name = 'Filippo';

create or replace function public.is_super() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.people
                 where lower(email) = lower(auth.jwt() ->> 'email') and active and super_user);
$$;
grant execute on function public.is_super() to authenticated;

-- profili: solo il super utente nomina o toglie gli amministratori
create or replace function public.proteggi_profili() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') = '' or public.is_super() then
    if tg_op = 'DELETE' then return old; end if;
    if tg_op = 'UPDATE' and new.super_user is distinct from old.super_user
       and coalesce(auth.jwt() ->> 'email', '') <> '' then
      raise exception 'Il super utente si cambia solo dal database';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.super_user then raise exception 'La scheda del super utente non si può eliminare'; end if;
    if old.is_admin then raise exception 'Solo il super utente può eliminare un amministratore'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if new.super_user or new.is_admin then raise exception 'Solo il super utente decide chi è amministratore'; end if;
    return new;
  end if;
  if old.super_user then raise exception 'La scheda del super utente la modifica solo lui'; end if;
  if new.super_user is distinct from old.super_user then raise exception 'Il super utente si cambia solo dal database'; end if;
  if new.is_admin is distinct from old.is_admin then raise exception 'Solo il super utente decide chi è amministratore'; end if;
  return new;
end $$;
drop trigger if exists proteggi_profili on public.people;
create trigger proteggi_profili before insert or update or delete on public.people
  for each row execute function public.proteggi_profili();

-- bozze: le pubblica chi le ha create oppure il super utente
create or replace function public.proteggi_visibilita() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if em = '' or public.is_super() then return new; end if;
  if tg_op = 'UPDATE' and old.bozza
     and (not new.bozza or new.pubblica_dal is distinct from old.pubblica_dal)
     and old.creato_da is not null and lower(old.creato_da) <> em then
    raise exception 'Questa bozza la può pubblicare solo chi l''ha creata';
  end if;
  if public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if new.riservata or new.bozza or new.pubblica_dal is not null then
      raise exception 'Solo gli amministratori possono creare elementi riservati o in bozza';
    end if;
  elsif new.riservata is distinct from old.riservata or new.bozza is distinct from old.bozza
        or new.pubblica_dal is distinct from old.pubblica_dal then
    raise exception 'Solo gli amministratori possono cambiare riservata, bozza o pubblicazione';
  end if;
  return new;
end $$;


-- #####################################################################
--  >>> da 12_categorie_raci.sql
-- #####################################################################
-- =====================================================================
--  CATEGORIE E MATRICE RACI (versione 2.3)
--  Le categorie dei sotto-task sono le attività della Matrice RACI,
--  divise per area; ognuna ha un referente (lettera A).
--  Leggono tutti; modificano solo amministratori e super utente.
--  Eseguire UNA volta in SQL Editor. Si può rieseguire.
-- =====================================================================
create table if not exists public.categorie (
  id      text primary key,
  area    text not null,
  nome    text not null unique,
  ordine  integer not null default 0,
  attiva  boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by text
);
create table if not exists public.raci (
  categoria text not null references public.categorie(id) on update cascade on delete cascade,
  persona   text not null references public.people(name)  on update cascade on delete cascade,
  lettera   text not null check (lettera in ('R','A','C','I')),
  primary key (categoria, persona)
);
-- una sola A (referente) per attività
create unique index if not exists raci_una_a on public.raci (categoria) where lettera = 'A';

alter table public.categorie enable row level security;
alter table public.raci      enable row level security;
drop policy if exists categorie_read  on public.categorie;
drop policy if exists categorie_write on public.categorie;
drop policy if exists raci_read  on public.raci;
drop policy if exists raci_write on public.raci;
create policy categorie_read  on public.categorie for select to authenticated using (public.is_member());
create policy categorie_write on public.categorie for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy raci_read  on public.raci for select to authenticated using (public.is_member());
create policy raci_write on public.raci for all    to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.categorie, public.raci to authenticated;
revoke all on public.categorie, public.raci from anon;

-- Matrice RACI – bacheca 12/2026
insert into public.categorie(id,area,nome,ordine) values
('C01','Direzione e organizzazione','Strategia, budget e obiettivi annuali',1),
('C02','Direzione e organizzazione','Organigramma, ruoli e mansionario',2),
('C03','Direzione e organizzazione','Decisione di nuove assunzioni',3),
('C04','Direzione e organizzazione','Premi e politiche retributive',4),
('C05','Amministrazione e personale','Contabilità, fatturazione e paghe',5),
('C06','Amministrazione e personale','Contratti, presenze e pratiche del personale',6),
('C07','Amministrazione e personale','Selezione del personale (colloqui)',7),
('C08','Amministrazione e personale','Criteri per ferie, permessi e riconoscimenti',8),
('C09','Amministrazione e personale','Piano ferie e permessi di reparto',9),
('C10','Amministrazione e personale','Incontri individuali periodici con la propria squadra',10),
('C11','Amministrazione e personale','Casi delicati (conflitti, collaboratori che vogliono lasciare)',11),
('C12','Amministrazione e personale','Acquisti e rapporti con i fornitori',12),
('C13','Cucina e produzione','Pianificazione della produzione e mise en place',13),
('C14','Cucina e produzione','Turni della cucina',14),
('C15','Cucina e produzione','Coordinamento della linea nei servizi di punta',15),
('C16','Cucina e produzione','Produzione de I Pronti',16),
('C17','HACCP e pizzeria','Piano di autocontrollo e autoverifiche HACCP',17),
('C18','HACCP e pizzeria','Formazione HACCP del personale',18),
('C19','HACCP e pizzeria','Standard e schede tecniche di pizzeria e laboratorio',19),
('C20','HACCP e pizzeria','Coordinamento pizzeria–cucina nel servizio',20),
('C21','Sala','Organizzazione del servizio in sala',21),
('C22','Sala','Turni della sala',22),
('C23','Sala','Prenotazioni e comunicazione alla cucina (gruppi, eventi)',23),
('C24','Sala','Pulizie di sala e aree comuni',24),
('C25','Sala','Reclami e recensioni dei clienti',25),
('C26','Menù e I Pronti','Proposta di nuovi piatti e referenze',26),
('C27','Menù e I Pronti','Verifica di fattibilità (tempi, attrezzature, confezionamento)',27),
('C28','Menù e I Pronti','Approvazione e calendario dei lanci',28),
('C29','Menù e I Pronti','Sviluppo commerciale de I Pronti (Conad, punti vendita)',29),
('C30','Formazione e procedure','Inserimento e affiancamento dei nuovi in cucina',30),
('C31','Formazione e procedure','Inserimento e affiancamento dei nuovi in sala',31),
('C32','Formazione e procedure','Manuale staff e procedure di sala',32),
('C33','Formazione e procedure','Standard e procedure di cucina',33),
('C34','Comunicazione e miglioramento','Stand-up quotidiano',34),
('C35','Comunicazione e miglioramento','Retrospettive e miglioramento continuo',35)
on conflict (id) do nothing;
-- (i referenti RACI sono in fondo allo script: richiedono le persone)

-- Fase delle storie: "In valutazione" diventa "Da fare" (versione 2.3)
update public.stories set phase = 'Da fare' where phase = 'In valutazione';


-- #####################################################################
--  >>> da 13_retro_chiusura.sql
-- #####################################################################
-- =====================================================================
--  STATO DELLE RETROSPETTIVE (versione 2.4)
--  auto   = si chiude da sola alle 17:30 del suo giorno
--  chiusa = chiusa a mano da un amministratore ("Chiudi ora")
--  aperta = riaperta a mano: resta aperta fino a fine giornata
--  Eseguire UNA volta in SQL Editor. Si può rieseguire.
-- =====================================================================
alter table public.retros add column if not exists stato text not null default 'auto';
alter table public.retros drop constraint if exists retros_stato_check;
alter table public.retros add constraint retros_stato_check check (stato in ('auto','chiusa','aperta'));
alter table public.retros add column if not exists stato_da text;
alter table public.retros add column if not exists stato_at timestamptz;

-- lo stato lo cambiano solo gli amministratori
create or replace function public.proteggi_stato_retro() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') = '' or public.is_admin() then
    if tg_op = 'UPDATE' and new.stato is distinct from old.stato then
      new.stato_da := nullif(auth.jwt() ->> 'email', ''); new.stato_at := now();
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' and new.stato <> 'auto' then new.stato := 'auto'; end if;
  if tg_op = 'UPDATE' and new.stato is distinct from old.stato then
    raise exception 'Solo gli amministratori chiudono o riaprono una retrospettiva';
  end if;
  return new;
end $$;
drop trigger if exists proteggi_stato_retro on public.retros;
create trigger proteggi_stato_retro before insert or update on public.retros
  for each row execute function public.proteggi_stato_retro();


-- #####################################################################
--  >>> da 14_chiusura_sprint.sql
-- #####################################################################
-- =====================================================================
--  CHIUSURA SPRINT (versione 2.6)
--  riportata_da = sprint (giorno della retrospettiva) da cui il sotto-task
--                 è stato riportato la prima volta
--  riporti      = quante volte è stato riportato a uno sprint successivo
--  Eseguire UNA volta in SQL Editor. Si può rieseguire.
-- =====================================================================
alter table public.tasks add column if not exists riportata_da date;
alter table public.tasks add column if not exists riporti integer not null default 0;
alter table public.tasks drop constraint if exists tasks_riporti_check;
alter table public.tasks add constraint tasks_riporti_check check (riporti >= 0);


-- #####################################################################
--  >>> da 15_revoca_anon.sql
-- #####################################################################
-- =====================================================================
--  PULIZIA PERMESSI (versione 2.7)
--  La tabella capacita era rimasta con alcuni permessi tecnici per gli
--  utenti non collegati (anon). Le regole RLS li rendevano comunque inutili:
--  qui li togliamo, come per tutte le altre tabelle. Si può rieseguire.
-- =====================================================================
revoke all on public.capacita from anon;


-- #####################################################################
--  >>> da 16_fix_salvataggio_pubblicate.sql
-- #####################################################################
-- =====================================================================
--  CORREZIONE (versione 2.7.1)
--  Problema: un utente standard non riusciva a salvare (chiudere, modificare)
--  un sotto-task o una storia già pubblicati dopo essere stati in bozza, né
--  quelli riservati di cui è responsabile: compariva "Solo gli amministratori
--  possono creare elementi riservati o in bozza".
--  Causa: l'app salva con "inserisci o aggiorna"; il controllo per i NUOVI
--  elementi scattava anche quando l'elemento esisteva già.
--  Correzione: se l'elemento esiste già, il controllo dei nuovi non si applica;
--  resta il controllo delle modifiche (bozza, riservata e pubblicazione si
--  possono cambiare solo da amministratore). Si può rieseguire.
-- =====================================================================
create or replace function public.proteggi_visibilita() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', ''));
        esiste boolean := false;
begin
  if em = '' or public.is_super() then return new; end if;
  if tg_op = 'UPDATE' and old.bozza
     and (not new.bozza or new.pubblica_dal is distinct from old.pubblica_dal)
     and old.creato_da is not null and lower(old.creato_da) <> em then
    raise exception 'Questa bozza la può pubblicare solo chi l''ha creata';
  end if;
  if public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    execute format('select exists (select 1 from %I.%I where id = $1)', tg_table_schema, tg_table_name)
      into esiste using new.id;
    if esiste then return new; end if;  -- è un salvataggio di un elemento esistente: decide il controllo UPDATE
    if new.riservata or new.bozza or new.pubblica_dal is not null then
      raise exception 'Solo gli amministratori possono creare elementi riservati o in bozza';
    end if;
  elsif new.riservata is distinct from old.riservata or new.bozza is distinct from old.bozza
        or new.pubblica_dal is distinct from old.pubblica_dal then
    raise exception 'Solo gli amministratori possono cambiare riservata, bozza o pubblicazione';
  end if;
  return new;
end $$;


-- #####################################################################
--  >>> da 17_allegati.sql
-- #####################################################################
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


-- #####################################################################
--  >>> da 18_spazio.sql
-- #####################################################################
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


-- #####################################################################
--  >>> da 19_impostazioni.sql
-- #####################################################################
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


-- #####################################################################
--  >>> da 20_letture.sql
-- #####################################################################
-- =====================================================================
--  LETTURE DELLE NOTIFICHE (versione 2.10)
--  Chi ha visto l'ultima modifica di una storia o di un sotto-task.
--  - ognuno registra solo le proprie letture (il database scrive l'email)
--  - le letture le vede chi vede la storia o il sotto-task
--  Serve per: spunta "visto" per singola notifica, valida su tutti i
--  dispositivi, e nome in verde nella storia / nel sotto-task.
--  Si può rieseguire.
-- =====================================================================
--  >>> da 21_appuntamenti.sql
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


-- =====================================================================
--  >>> da 22_novita_viste.sql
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

-- =====================================================================
--  >>> da 23_proposte_ia.sql
-- =====================================================================
--  PROPOSTE DI CLAUDE IA PER LE DESCRIZIONI (versione 2.15)
--  Ogni notte un controllo pianificato legge storie e sotto-task scritti o
--  modificati nelle ultime 24 ore che non rispettano la traccia
--  (Perché · Che cosa fare · Quando è finito) e scrive qui una proposta.
--  - una sola proposta per elemento, per sempre (vincolo unico tipo+rif)
--  - la vede chi vede l'elemento
--  - decide (usa, modifica e usa, tiene la sua) chi è coinvolto
--    nell'elemento (responsabile o persone coinvolte) o un amministratore
--  - le proposte le inserisce solo il controllo notturno, non l'app
--  Si può rieseguire.
-- =====================================================================
create table if not exists public.proposte_ia (
  id               uuid primary key default gen_random_uuid(),
  tipo             text not null check (tipo in ('story','task')),
  rif              text not null,
  testo_originale  text not null default '',
  testo_proposto   text not null,
  problemi         text,
  stato            text not null default 'nuova'
                   check (stato in ('nuova','usata','modificata','rifiutata')),
  creata_at        timestamptz not null default now(),
  deciso_da        text,
  deciso_at        timestamptz,
  unique (tipo, rif)
);

-- chi è coinvolto in una storia o in un sotto-task
create or replace function public.coinvolto(p_tipo text, p_rif text) returns boolean
language sql stable security definer set search_path = public as $$
  select case p_tipo
    when 'story' then exists (select 1 from public.stories s where s.id = p_rif
                              and (s.owner = public.my_name() or public.my_name() = any(coalesce(s.members,'{}'::text[]))))
    when 'task'  then exists (select 1 from public.tasks t where t.id = p_rif
                              and (t.owner = public.my_name() or public.my_name() = any(coalesce(t.members,'{}'::text[]))))
    else false end
$$;

-- chi decide lo scrive il database; i testi non si possono cambiare
create or replace function public.decidi_proposta_ia() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.tipo := old.tipo; new.rif := old.rif;
  new.testo_originale := old.testo_originale; new.testo_proposto := old.testo_proposto;
  new.problemi := old.problemi; new.creata_at := old.creata_at;
  if old.stato <> 'nuova' then
    raise exception 'Su questa proposta è già stata presa una decisione';
  end if;
  if new.stato = 'nuova' then
    raise exception 'Scegli usata, modificata o rifiutata';
  end if;
  new.deciso_da := coalesce(nullif(lower(auth.jwt() ->> 'email'), ''), new.deciso_da);
  new.deciso_at := now();
  return new;
end $$;
drop trigger if exists decidi_proposta_ia on public.proposte_ia;
create trigger decidi_proposta_ia before update on public.proposte_ia
  for each row execute function public.decidi_proposta_ia();

drop trigger if exists storico_proposte_ia on public.proposte_ia;
create trigger storico_proposte_ia after insert or update or delete on public.proposte_ia
  for each row execute function public.registra_storico();

alter table public.proposte_ia enable row level security;
revoke all on public.proposte_ia from anon;
revoke all on public.proposte_ia from authenticated;
grant select, update on public.proposte_ia to authenticated;
drop policy if exists proposte_ia_read on public.proposte_ia;
create policy proposte_ia_read on public.proposte_ia for select to authenticated
  using (public.is_member() and public.allegato_visibile(tipo, rif));
drop policy if exists proposte_ia_update on public.proposte_ia;
create policy proposte_ia_update on public.proposte_ia for update to authenticated
  using (public.is_member() and public.allegato_visibile(tipo, rif)
         and (public.is_admin() or public.coinvolto(tipo, rif)))
  with check (public.is_member() and public.allegato_visibile(tipo, rif));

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


-- #####################################################################
-- >>> da 24_raci_completa.sql
-- #####################################################################
-- =====================================================================
--  24 – Matrice RACI completa (versione 2.17)
--  Oltre al referente (A) carica, per ogni attività, chi esegue (R),
--  chi va consultato prima (C) e chi va informato dopo (I),
--  dalla "Matrice RACI – bozza" di dicembre 2026.
--  Le righe A (referenti) non vengono toccate: si gestiscono dall'app.
--  Dove la matrice dice "A/R" resta la sola A (il referente esegue anche).
--  Gli "Assistenti di sala" non sono persone dell'app e non sono inclusi.
--  Va eseguito dopo aver creato le persone (tabella people).
--  Si può rieseguire: riporta R, C e I delle attività elencate
--  esattamente come nella matrice.
-- =====================================================================
drop table if exists _raci_rci;
create temp table _raci_rci(cat_nome text, persona text, lettera text);
insert into _raci_rci(cat_nome,persona,lettera) values
  ('Strategia, budget e obiettivi annuali','Erica','C'),
  ('Strategia, budget e obiettivi annuali','Andrea Andreoletti','I'),
  ('Strategia, budget e obiettivi annuali','Andrea Zavaglio','I'),
  ('Strategia, budget e obiettivi annuali','Manuel','I'),
  ('Strategia, budget e obiettivi annuali','Domenico','I'),
  ('Strategia, budget e obiettivi annuali','Tino','C'),
  ('Organigramma, ruoli e mansionario','Erica','R'),
  ('Organigramma, ruoli e mansionario','Andrea Andreoletti','C'),
  ('Organigramma, ruoli e mansionario','Andrea Zavaglio','C'),
  ('Organigramma, ruoli e mansionario','Manuel','I'),
  ('Organigramma, ruoli e mansionario','Carla','I'),
  ('Organigramma, ruoli e mansionario','Domenico','I'),
  ('Organigramma, ruoli e mansionario','Tino','C'),
  ('Decisione di nuove assunzioni','Erica','C'),
  ('Decisione di nuove assunzioni','Andrea Andreoletti','C'),
  ('Decisione di nuove assunzioni','Andrea Zavaglio','C'),
  ('Decisione di nuove assunzioni','Manuel','I'),
  ('Premi e politiche retributive','Erica','C'),
  ('Premi e politiche retributive','Andrea Andreoletti','C'),
  ('Premi e politiche retributive','Andrea Zavaglio','C'),
  ('Premi e politiche retributive','Manuel','I'),
  ('Contabilità, fatturazione e paghe','Erica','R'),
  ('Contratti, presenze e pratiche del personale','Luigi','C'),
  ('Selezione del personale (colloqui)','Erica','C'),
  ('Selezione del personale (colloqui)','Andrea Andreoletti','C'),
  ('Selezione del personale (colloqui)','Andrea Zavaglio','C'),
  ('Selezione del personale (colloqui)','Manuel','C'),
  ('Criteri per ferie, permessi e riconoscimenti','Erica','R'),
  ('Criteri per ferie, permessi e riconoscimenti','Andrea Andreoletti','C'),
  ('Criteri per ferie, permessi e riconoscimenti','Andrea Zavaglio','C'),
  ('Criteri per ferie, permessi e riconoscimenti','Manuel','I'),
  ('Piano ferie e permessi di reparto','Luigi','I'),
  ('Piano ferie e permessi di reparto','Andrea Andreoletti','R'),
  ('Piano ferie e permessi di reparto','Andrea Zavaglio','C'),
  ('Piano ferie e permessi di reparto','Manuel','R'),
  ('Incontri individuali periodici con la propria squadra','Andrea Andreoletti','R'),
  ('Incontri individuali periodici con la propria squadra','Andrea Zavaglio','R'),
  ('Incontri individuali periodici con la propria squadra','Manuel','R'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Erica','I'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Andrea Andreoletti','C'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Andrea Zavaglio','C'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Manuel','C'),
  ('Acquisti e rapporti con i fornitori','Luigi','I'),
  ('Acquisti e rapporti con i fornitori','Erica','C'),
  ('Acquisti e rapporti con i fornitori','Andrea Andreoletti','C'),
  ('Acquisti e rapporti con i fornitori','Andrea Zavaglio','C'),
  ('Acquisti e rapporti con i fornitori','Manuel','C'),
  ('Pianificazione della produzione e mise en place','Andrea Zavaglio','C'),
  ('Pianificazione della produzione e mise en place','Manuel','C'),
  ('Pianificazione della produzione e mise en place','Tino','I'),
  ('Turni della cucina','Erica','I'),
  ('Turni della cucina','Andrea Zavaglio','C'),
  ('Coordinamento della linea nei servizi di punta','Andrea Zavaglio','C'),
  ('Coordinamento della linea nei servizi di punta','Manuel','I'),
  ('Produzione de I Pronti','Andrea Zavaglio','C'),
  ('Piano di autocontrollo e autoverifiche HACCP','Luigi','I'),
  ('Piano di autocontrollo e autoverifiche HACCP','Erica','C'),
  ('Piano di autocontrollo e autoverifiche HACCP','Andrea Andreoletti','C'),
  ('Formazione HACCP del personale','Andrea Andreoletti','C'),
  ('Formazione HACCP del personale','Manuel','C'),
  ('Formazione HACCP del personale','Carla','C'),
  ('Standard e schede tecniche di pizzeria e laboratorio','Andrea Andreoletti','C'),
  ('Coordinamento pizzeria–cucina nel servizio','Andrea Andreoletti','C'),
  ('Coordinamento pizzeria–cucina nel servizio','Manuel','I'),
  ('Organizzazione del servizio in sala','Carla','C'),
  ('Turni della sala','Erica','I'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)','Andrea Andreoletti','I'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)','Andrea Zavaglio','I'),
  ('Pulizie di sala e aree comuni','Erica','I'),
  ('Reclami e recensioni dei clienti','Luigi','I'),
  ('Reclami e recensioni dei clienti','Andrea Andreoletti','C'),
  ('Reclami e recensioni dei clienti','Andrea Zavaglio','C'),
  ('Proposta di nuovi piatti e referenze','Andrea Andreoletti','C'),
  ('Proposta di nuovi piatti e referenze','Andrea Zavaglio','C'),
  ('Proposta di nuovi piatti e referenze','Manuel','C'),
  ('Proposta di nuovi piatti e referenze','Domenico','R'),
  ('Proposta di nuovi piatti e referenze','Tino','C'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Luigi','I'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Andrea Zavaglio','R'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Domenico','C'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Tino','C'),
  ('Approvazione e calendario dei lanci','Erica','I'),
  ('Approvazione e calendario dei lanci','Andrea Andreoletti','C'),
  ('Approvazione e calendario dei lanci','Andrea Zavaglio','C'),
  ('Approvazione e calendario dei lanci','Manuel','C'),
  ('Approvazione e calendario dei lanci','Domenico','R'),
  ('Approvazione e calendario dei lanci','Tino','I'),
  ('Sviluppo commerciale de I Pronti (Conad, punti vendita)','Erica','C'),
  ('Sviluppo commerciale de I Pronti (Conad, punti vendita)','Domenico','R'),
  ('Inserimento e affiancamento dei nuovi in cucina','Andrea Zavaglio','C'),
  ('Inserimento e affiancamento dei nuovi in sala','Manuel','R'),
  ('Inserimento e affiancamento dei nuovi in sala','Carla','R'),
  ('Manuale staff e procedure di sala','Carla','R'),
  ('Standard e procedure di cucina','Andrea Zavaglio','R'),
  ('Stand-up quotidiano','Luigi','I'),
  ('Stand-up quotidiano','Andrea Andreoletti','R'),
  ('Stand-up quotidiano','Andrea Zavaglio','R'),
  ('Stand-up quotidiano','Manuel','R'),
  ('Retrospettive e miglioramento continuo','Erica','C'),
  ('Retrospettive e miglioramento continuo','Andrea Andreoletti','C'),
  ('Retrospettive e miglioramento continuo','Andrea Zavaglio','C'),
  ('Retrospettive e miglioramento continuo','Manuel','C'),
  ('Retrospettive e miglioramento continuo','Carla','C'),
  ('Retrospettive e miglioramento continuo','Domenico','C'),
  ('Retrospettive e miglioramento continuo','Tino','C');

-- toglie le R, C e I che non sono più nella matrice (solo per le attività elencate)
delete from public.raci r
 using public.categorie c
 where c.id = r.categoria
   and r.lettera in ('R','C','I')
   and c.nome in (select cat_nome from _raci_rci)
   and not exists (select 1 from _raci_rci x where x.cat_nome = c.nome and x.persona = r.persona);

-- inserisce o aggiorna R, C e I (mai sopra un referente A)
insert into public.raci(categoria, persona, lettera)
select c.id, x.persona, x.lettera
  from _raci_rci x
  join public.categorie c on c.nome = x.cat_nome
  join public.people p on p.name = x.persona
on conflict (categoria, persona) do update
  set lettera = excluded.lettera
  where public.raci.lettera <> 'A';

drop table if exists _raci_rci;


-- #####################################################################
-- >>> da 25_persone_informate.sql
-- #####################################################################
-- =====================================================================
--  25 – Persone informate nei sotto-task (versione 2.18)
--  Chi la Matrice RACI indica come "da informare" (I) non entra tra le
--  persone coinvolte: finisce nell'elenco "informati" del sotto-task.
--  Riceve gli avvisi, ma il sotto-task non entra nei suoi elenchi.
--  Si può rieseguire.
-- =====================================================================
alter table public.tasks add column if not exists informati text[] not null default '{}';
comment on column public.tasks.informati is 'Persone da informare (lettera I della Matrice RACI): ricevono gli avvisi, il sotto-task non è tra i loro';


-- #####################################################################
-- >>> da 26_raci_v2.sql
-- #####################################################################
-- =====================================================================
--  26 – Matrice RACI versione 2 (dicembre 2026) – versione 2.18
--  Matrice validata da Luigi e Filippo il 18/12/2026:
--  - "Software" diventa "Software Gestionali in uso" (anche nei sotto-task già registrati);
--  - nuove attività: Acquisti ordinari e magazzino, Richieste extra e mancate vendite,
--    Nuovi Sviluppi Software, Marketing;
--  - tutte le lettere R, A, C, I riscritte come nella matrice (A/R diventa A).
--  Gli "Assistenti di sala" non sono persone dell'app e non sono inclusi.
--  Va eseguito dopo aver creato le persone (tabella people). Si può rieseguire.
-- =====================================================================
-- 1) "Software" diventa "Software Gestionali in uso"; i sotto-task si aggiornano senza toccare
--    data di modifica e storico (registri sospesi), così non partono notifiche né proposte notturne
update public.categorie set nome = 'Software Gestionali in uso' where id = 'C39' and nome = 'Software';
alter table public.tasks disable trigger user;
update public.tasks set categoria = 'Software Gestionali in uso' where categoria = 'Software';
alter table public.tasks enable trigger user;

-- 2) nuove attività
insert into public.categorie (id, area, nome, ordine) values
  ('C42','Amministrazione e personale','Acquisti ordinari e magazzino',12),
  ('C43','Sala','Richieste extra e mancate vendite',25),
  ('C44','Direzione e organizzazione','Nuovi Sviluppi Software',6),
  ('C45','Marketing','Marketing',1)
on conflict (id) do update set area = excluded.area, nome = excluded.nome;

-- 3) lettere della matrice
drop table if exists _raci_v2;
create temp table _raci_v2(cat_nome text, persona text, lettera text);
insert into _raci_v2(cat_nome, persona, lettera) values
  ('Strategia, budget e obiettivi annuali','Luigi','A'),
  ('Strategia, budget e obiettivi annuali','Erica','C'),
  ('Strategia, budget e obiettivi annuali','Andrea Andreoletti','I'),
  ('Strategia, budget e obiettivi annuali','Andrea Zavaglio','I'),
  ('Strategia, budget e obiettivi annuali','Manuel','I'),
  ('Strategia, budget e obiettivi annuali','Domenico','I'),
  ('Strategia, budget e obiettivi annuali','Tino','C'),
  ('Organigramma, ruoli e mansionario','Luigi','A'),
  ('Organigramma, ruoli e mansionario','Erica','R'),
  ('Organigramma, ruoli e mansionario','Andrea Andreoletti','C'),
  ('Organigramma, ruoli e mansionario','Andrea Zavaglio','C'),
  ('Organigramma, ruoli e mansionario','Manuel','I'),
  ('Organigramma, ruoli e mansionario','Francesco','I'),
  ('Organigramma, ruoli e mansionario','Carla','I'),
  ('Organigramma, ruoli e mansionario','Domenico','I'),
  ('Organigramma, ruoli e mansionario','Tino','C'),
  ('Formazione','Luigi','A'),
  ('Formazione','Carla','R'),
  ('Formazione','Filippo','C'),
  ('Software Gestionali in uso','Luigi','A'),
  ('Software Gestionali in uso','Erica','C'),
  ('Software Gestionali in uso','Filippo','R'),
  ('Nuovi Sviluppi Software','Luigi','A'),
  ('Nuovi Sviluppi Software','Erica','C'),
  ('Nuovi Sviluppi Software','Andrea Andreoletti','C'),
  ('Nuovi Sviluppi Software','Andrea Zavaglio','C'),
  ('Nuovi Sviluppi Software','Manuel','C'),
  ('Nuovi Sviluppi Software','Francesco','C'),
  ('Nuovi Sviluppi Software','Carla','C'),
  ('Nuovi Sviluppi Software','Domenico','C'),
  ('Nuovi Sviluppi Software','Tino','C'),
  ('Nuovi Sviluppi Software','Filippo','R'),
  ('Decisione di nuove assunzioni','Luigi','A'),
  ('Decisione di nuove assunzioni','Erica','C'),
  ('Decisione di nuove assunzioni','Andrea Andreoletti','C'),
  ('Decisione di nuove assunzioni','Andrea Zavaglio','C'),
  ('Decisione di nuove assunzioni','Manuel','I'),
  ('Premi e politiche retributive','Luigi','A'),
  ('Premi e politiche retributive','Erica','C'),
  ('Premi e politiche retributive','Andrea Andreoletti','C'),
  ('Premi e politiche retributive','Andrea Zavaglio','C'),
  ('Premi e politiche retributive','Manuel','I'),
  ('Contabilità, fatturazione e paghe','Luigi','A'),
  ('Contabilità, fatturazione e paghe','Erica','R'),
  ('Contratti, presenze e pratiche del personale','Luigi','C'),
  ('Contratti, presenze e pratiche del personale','Erica','A'),
  ('Selezione del personale (colloqui)','Luigi','A'),
  ('Selezione del personale (colloqui)','Erica','C'),
  ('Selezione del personale (colloqui)','Andrea Andreoletti','C'),
  ('Selezione del personale (colloqui)','Andrea Zavaglio','C'),
  ('Selezione del personale (colloqui)','Manuel','C'),
  ('Criteri per ferie, permessi e riconoscimenti','Luigi','A'),
  ('Criteri per ferie, permessi e riconoscimenti','Erica','R'),
  ('Criteri per ferie, permessi e riconoscimenti','Andrea Andreoletti','C'),
  ('Criteri per ferie, permessi e riconoscimenti','Andrea Zavaglio','C'),
  ('Criteri per ferie, permessi e riconoscimenti','Manuel','I'),
  ('Piano ferie e permessi di reparto','Luigi','I'),
  ('Piano ferie e permessi di reparto','Erica','A'),
  ('Piano ferie e permessi di reparto','Andrea Andreoletti','R'),
  ('Piano ferie e permessi di reparto','Andrea Zavaglio','C'),
  ('Piano ferie e permessi di reparto','Manuel','R'),
  ('Incontri individuali periodici con la propria squadra','Luigi','A'),
  ('Incontri individuali periodici con la propria squadra','Andrea Andreoletti','R'),
  ('Incontri individuali periodici con la propria squadra','Andrea Zavaglio','R'),
  ('Incontri individuali periodici con la propria squadra','Manuel','R'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Luigi','A'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Erica','I'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Andrea Andreoletti','C'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Andrea Zavaglio','C'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Manuel','C'),
  ('Acquisti e rapporti con i fornitori','Luigi','I'),
  ('Acquisti e rapporti con i fornitori','Erica','C'),
  ('Acquisti e rapporti con i fornitori','Andrea Andreoletti','C'),
  ('Acquisti e rapporti con i fornitori','Andrea Zavaglio','C'),
  ('Acquisti e rapporti con i fornitori','Manuel','C'),
  ('Acquisti e rapporti con i fornitori','Tino','A'),
  ('Acquisti ordinari e magazzino','Erica','I'),
  ('Acquisti ordinari e magazzino','Francesco','C'),
  ('Acquisti ordinari e magazzino','Tino','A'),
  ('Pianificazione della produzione e mise en place','Andrea Andreoletti','A'),
  ('Pianificazione della produzione e mise en place','Andrea Zavaglio','C'),
  ('Pianificazione della produzione e mise en place','Manuel','C'),
  ('Pianificazione della produzione e mise en place','Francesco','R'),
  ('Pianificazione della produzione e mise en place','Tino','I'),
  ('Turni della cucina','Erica','I'),
  ('Turni della cucina','Andrea Andreoletti','A'),
  ('Turni della cucina','Andrea Zavaglio','C'),
  ('Coordinamento della linea nei servizi di punta','Andrea Andreoletti','A'),
  ('Coordinamento della linea nei servizi di punta','Andrea Zavaglio','C'),
  ('Coordinamento della linea nei servizi di punta','Manuel','I'),
  ('Produzione de I Pronti','Andrea Andreoletti','A'),
  ('Produzione de I Pronti','Andrea Zavaglio','C'),
  ('Piano di autocontrollo e autoverifiche HACCP','Luigi','I'),
  ('Piano di autocontrollo e autoverifiche HACCP','Erica','C'),
  ('Piano di autocontrollo e autoverifiche HACCP','Andrea Andreoletti','C'),
  ('Piano di autocontrollo e autoverifiche HACCP','Andrea Zavaglio','A'),
  ('Formazione HACCP del personale','Andrea Andreoletti','C'),
  ('Formazione HACCP del personale','Andrea Zavaglio','A'),
  ('Formazione HACCP del personale','Manuel','C'),
  ('Formazione HACCP del personale','Carla','C'),
  ('Standard e schede tecniche di pizzeria e laboratorio','Andrea Andreoletti','C'),
  ('Standard e schede tecniche di pizzeria e laboratorio','Andrea Zavaglio','A'),
  ('Coordinamento pizzeria–cucina nel servizio','Andrea Andreoletti','C'),
  ('Coordinamento pizzeria–cucina nel servizio','Andrea Zavaglio','A'),
  ('Coordinamento pizzeria–cucina nel servizio','Manuel','I'),
  ('Organizzazione del servizio in sala','Manuel','A'),
  ('Organizzazione del servizio in sala','Francesco','R'),
  ('Organizzazione del servizio in sala','Carla','C'),
  ('Organizzazione del servizio in sala','Domenico','R'),
  ('Turni della sala','Erica','I'),
  ('Turni della sala','Manuel','A'),
  ('Turni della sala','Francesco','C'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)','Andrea Andreoletti','I'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)','Andrea Zavaglio','I'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)','Manuel','A'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)','Francesco','I'),
  ('Pulizie di sala e aree comuni','Erica','I'),
  ('Pulizie di sala e aree comuni','Manuel','A'),
  ('Pulizie di sala e aree comuni','Francesco','R'),
  ('Pulizie di sala e aree comuni','Carla','R'),
  ('Reclami e recensioni dei clienti','Luigi','I'),
  ('Reclami e recensioni dei clienti','Andrea Andreoletti','C'),
  ('Reclami e recensioni dei clienti','Andrea Zavaglio','C'),
  ('Reclami e recensioni dei clienti','Manuel','A'),
  ('Reclami e recensioni dei clienti','Francesco','I'),
  ('Richieste extra e mancate vendite','Manuel','A'),
  ('Richieste extra e mancate vendite','Francesco','R'),
  ('Richieste extra e mancate vendite','Domenico','I'),
  ('Richieste extra e mancate vendite','Tino','I'),
  ('Proposta di nuovi piatti e referenze','Luigi','A'),
  ('Proposta di nuovi piatti e referenze','Andrea Andreoletti','C'),
  ('Proposta di nuovi piatti e referenze','Andrea Zavaglio','C'),
  ('Proposta di nuovi piatti e referenze','Manuel','C'),
  ('Proposta di nuovi piatti e referenze','Domenico','R'),
  ('Proposta di nuovi piatti e referenze','Tino','C'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Luigi','I'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Andrea Andreoletti','A'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Andrea Zavaglio','R'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Domenico','C'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Tino','C'),
  ('Approvazione e calendario dei lanci','Luigi','A'),
  ('Approvazione e calendario dei lanci','Erica','I'),
  ('Approvazione e calendario dei lanci','Andrea Andreoletti','C'),
  ('Approvazione e calendario dei lanci','Andrea Zavaglio','C'),
  ('Approvazione e calendario dei lanci','Manuel','C'),
  ('Approvazione e calendario dei lanci','Domenico','R'),
  ('Approvazione e calendario dei lanci','Tino','I'),
  ('Sviluppo commerciale de I Pronti (Conad, punti vendita)','Luigi','A'),
  ('Sviluppo commerciale de I Pronti (Conad, punti vendita)','Erica','C'),
  ('Sviluppo commerciale de I Pronti (Conad, punti vendita)','Domenico','R'),
  ('Creazione/modifica strumenti di gestione','Luigi','A'),
  ('Creazione/modifica strumenti di gestione','Erica','R'),
  ('Creazione/modifica strumenti di gestione','Filippo','C'),
  ('Inserimento e affiancamento dei nuovi in cucina','Andrea Andreoletti','A'),
  ('Inserimento e affiancamento dei nuovi in cucina','Andrea Zavaglio','C'),
  ('Inserimento e affiancamento dei nuovi in sala','Luigi','A'),
  ('Inserimento e affiancamento dei nuovi in sala','Manuel','R'),
  ('Inserimento e affiancamento dei nuovi in sala','Francesco','C'),
  ('Inserimento e affiancamento dei nuovi in sala','Carla','R'),
  ('Manuale staff e procedure di sala','Manuel','A'),
  ('Manuale staff e procedure di sala','Francesco','C'),
  ('Manuale staff e procedure di sala','Carla','C'),
  ('Standard e procedure di cucina','Andrea Andreoletti','A'),
  ('Standard e procedure di cucina','Andrea Zavaglio','R'),
  ('Stand-up quotidiano','Luigi','I'),
  ('Stand-up quotidiano','Erica','A'),
  ('Stand-up quotidiano','Andrea Andreoletti','R'),
  ('Stand-up quotidiano','Andrea Zavaglio','R'),
  ('Stand-up quotidiano','Manuel','R'),
  ('Retrospettive e miglioramento continuo','Luigi','A'),
  ('Retrospettive e miglioramento continuo','Erica','C'),
  ('Retrospettive e miglioramento continuo','Andrea Andreoletti','C'),
  ('Retrospettive e miglioramento continuo','Andrea Zavaglio','C'),
  ('Retrospettive e miglioramento continuo','Manuel','C'),
  ('Retrospettive e miglioramento continuo','Carla','C'),
  ('Retrospettive e miglioramento continuo','Domenico','C'),
  ('Retrospettive e miglioramento continuo','Tino','C'),
  ('Controllo di Gestione','Luigi','A'),
  ('Controllo di Gestione','Erica','R'),
  ('Controllo di Gestione','Filippo','C'),
  ('Marketing','Luigi','A'),
  ('Marketing','Erica','I'),
  ('Marketing','Domenico','R'),
  ('Marketing','Filippo','C'),
  ('Social','Luigi','C'),
  ('Social','Manuel','I'),
  ('Social','Francesco','A'),
  ('Social','Domenico','C'),
  ('Social','Filippo','C'),
  ('Manutenzioni','Luigi','C'),
  ('Manutenzioni','Erica','I'),
  ('Manutenzioni','Francesco','R'),
  ('Manutenzioni','Tino','A');

delete from public.raci r using public.categorie c
 where c.id = r.categoria and c.nome in (select cat_nome from _raci_v2);
insert into public.raci (categoria, persona, lettera)
select c.id, x.persona, x.lettera
  from _raci_v2 x
  join public.categorie c on c.nome = x.cat_nome
  join public.people p on p.name = x.persona
on conflict (categoria, persona) do update set lettera = excluded.lettera;
drop table if exists _raci_v2;


-- >>> da 27_unifica_manutenzione.sql
-- 27_unifica_manutenzione.sql · Kaizen The Gustibus
-- Unisce l'attività scritta male "Manuetenzione" in "Manutenzioni".
-- I sotto-task si aggiornano senza toccare date di modifica e storico.
-- Si può rieseguire: se non trova più "Manuetenzione" non cambia nulla.
alter table public.tasks disable trigger user;
update public.tasks set categoria = 'Manutenzioni' where categoria = 'Manuetenzione';
alter table public.tasks enable trigger user;
delete from public.categorie c where c.nome = 'Manuetenzione'
  and not exists (select 1 from public.raci r where r.categoria = c.id);


-- #####################################################################
--  MATRICE RACI – REFERENTI (lettera A)
--  Collega ogni attività al suo referente. Inserisce solo le righe delle
--  persone che esistono già nella tabella people: se le persone non ci sono
--  ancora, rieseguire questa sezione dopo averle inserite.
-- #####################################################################
insert into public.raci(categoria,persona,lettera)
select v.categoria, v.persona, v.lettera from (values
('C01','Luigi','A'),
('C02','Luigi','A'),
('C03','Luigi','A'),
('C04','Luigi','A'),
('C05','Luigi','A'),
('C06','Erica','A'),
('C07','Luigi','A'),
('C08','Luigi','A'),
('C09','Erica','A'),
('C10','Luigi','A'),
('C11','Luigi','A'),
('C12','Tino','A'),
('C13','Andrea Andreoletti','A'),
('C14','Andrea Andreoletti','A'),
('C15','Andrea Andreoletti','A'),
('C16','Andrea Andreoletti','A'),
('C17','Andrea Zavaglio','A'),
('C18','Andrea Zavaglio','A'),
('C19','Andrea Zavaglio','A'),
('C20','Andrea Zavaglio','A'),
('C21','Manuel','A'),
('C22','Manuel','A'),
('C23','Manuel','A'),
('C24','Manuel','A'),
('C25','Manuel','A'),
('C26','Luigi','A'),
('C27','Andrea Andreoletti','A'),
('C28','Luigi','A'),
('C29','Luigi','A'),
('C30','Andrea Andreoletti','A'),
('C31','Luigi','A'),
('C32','Manuel','A'),
('C33','Andrea Andreoletti','A'),
('C34','Erica','A'),
('C35','Luigi','A')
) as v(categoria,persona,lettera)
where exists (select 1 from public.people p where p.name = v.persona)
  and exists (select 1 from public.categorie c where c.id = v.categoria)
on conflict do nothing;
