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
