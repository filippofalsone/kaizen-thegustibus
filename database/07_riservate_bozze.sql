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
