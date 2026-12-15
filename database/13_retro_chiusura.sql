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
