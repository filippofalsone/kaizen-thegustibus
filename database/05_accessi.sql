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
