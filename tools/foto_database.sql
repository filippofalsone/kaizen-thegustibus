-- Fotografia della struttura del database (tabelle, vincoli, funzioni, trigger, regole, permessi).
-- Si esegue su prova, produzione e su un database installato con 00_installazione_completa.sql
-- e si confrontano i risultati: devono coincidere (a parte tabelle di servizio di Supabase).
select * from (
select 'col' k, c.table_schema||'.'||c.table_name||'.'||c.column_name key, c.data_type||'|'||c.udt_name||'|'||c.is_nullable||'|'||coalesce(c.column_default,'') det
 from information_schema.columns c join information_schema.tables t using(table_schema,table_name) where c.table_schema='public' and t.table_type='BASE TABLE'
union all select 'con', n.nspname||'.'||r.relname||'.'||x.conname, pg_get_constraintdef(x.oid) from pg_constraint x join pg_class r on r.oid=x.conrelid join pg_namespace n on n.oid=r.relnamespace where n.nspname='public'
union all select 'idx', schemaname||'.'||indexname, indexdef from pg_indexes where schemaname='public'
union all select 'fun', n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')', pg_get_function_result(p.oid)||'|'||p.prosecdef::text||'|'||p.provolatile::text||'|'||md5(regexp_replace(regexp_replace(p.prosrc,'--[^\n]*','','g'),'\s+',' ','g'))||'|'||coalesce(array_to_string(p.proconfig,','),'') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
union all select 'trg', n.nspname||'.'||r.relname||'.'||t.tgname, pg_get_triggerdef(t.oid)||'|'||t.tgenabled::text from pg_trigger t join pg_class r on r.oid=t.tgrelid join pg_namespace n on n.oid=r.relnamespace where not t.tgisinternal and n.nspname in ('public','auth','storage')
union all select 'pol', schemaname||'.'||tablename||'.'||policyname, cmd||'|'||array_to_string(roles,',')||'|'||coalesce(qual,'')||'|'||coalesce(with_check,'') from pg_policies where schemaname in ('public','storage')
union all select 'rls', n.nspname||'.'||relname, relrowsecurity::text from pg_class r join pg_namespace n on n.oid=r.relnamespace where n.nspname='public' and relkind='r'
union all select 'grt', table_schema||'.'||table_name||'.'||grantee, string_agg(privilege_type,',' order by privilege_type) from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') group by table_schema,table_name,grantee
union all select 'fgr', n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')', coalesce(array_to_string(p.proacl,','),'default') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
union all select 'bkt', id, coalesce(public::text,'')||'|'||coalesce(file_size_limit::text,'') from storage.buckets
union all select 'pub', pubname||'.'||schemaname||'.'||tablename, '' from pg_publication_tables where pubname='supabase_realtime'
union all select 'seq', schemaname||'.'||sequencename, '' from pg_sequences where schemaname='public'
union all select 'vw', schemaname||'.'||viewname, md5(regexp_replace(definition,'\s+',' ','g')) from pg_views where schemaname='public'
) z order by 1,2
