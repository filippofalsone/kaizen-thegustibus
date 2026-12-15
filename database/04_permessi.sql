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
