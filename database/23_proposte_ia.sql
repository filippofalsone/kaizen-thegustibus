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
