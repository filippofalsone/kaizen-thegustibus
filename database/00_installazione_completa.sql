-- =====================================================================
--  KAIZEN THE GUSTIBUS – INSTALLAZIONE COMPLETA DEL DATABASE (versione 2.19)
--  Un solo script, in forma unica e pulita, per creare da zero un database
--  uguale a quello in uso: tabelle, controlli automatici, regole di accesso
--  (RLS), permessi, spazio file, attività e Matrice RACI di dicembre 2026.
--
--  Dalla versione 2.19 ogni tabella è scritta già nella sua forma finale.
--  Gli script numerati (01…28) restano nella cartella come storia delle
--  modifiche: servono solo per aggiornare un database già in uso, non per
--  installarne uno nuovo. Questo file contiene già il risultato di tutti.
--
--  Come si usa (progetto Supabase nuovo):
--   1) SQL Editor > New query > incolla tutto > Run
--   2) Inserisci le persone (tabella people) e crea i loro account
--   3) Riesegui solo la sezione "MATRICE RACI" in fondo,
--      così le lettere vengono collegate alle persone appena create.
--  Si può rieseguire: non cancella e non sovrascrive dati.
-- =====================================================================


-- #####################################################################
--  1. TABELLE
--  Ogni tabella con tutte le sue colonne e i suoi vincoli.
-- #####################################################################

-- accessi: ultimo accesso di ogni persona
create table if not exists public.accessi (
  email text not null,
  last_seen timestamp with time zone default now() not null,
  constraint accessi_pkey PRIMARY KEY (email)
);

-- accessi_giorni: giorni in cui ogni persona ha usato l'app
create table if not exists public.accessi_giorni (
  email text not null,
  giorno date not null,
  constraint accessi_giorni_pkey PRIMARY KEY (email, giorno)
);

-- allegati: documenti allegati a storie e sotto-task (i file sono nello spazio "allegati")
create table if not exists public.allegati (
  id uuid default gen_random_uuid() not null,
  tipo text not null,
  rif text not null,
  nome text not null,
  path text not null,
  mime text,
  size integer default 0 not null,
  caricato_da text,
  created_at timestamp with time zone default now() not null,
  constraint allegati_path_key UNIQUE (path),
  constraint allegati_pkey PRIMARY KEY (id),
  constraint allegati_size_check CHECK (((size >= 0) AND (size <= 10485760))),
  constraint allegati_tipo_check CHECK ((tipo = ANY (ARRAY['story'::text, 'task'::text])))
);
create index if not exists allegati_rif_idx ON public.allegati USING btree (tipo, rif);

-- appuntamenti: appuntamenti di storie e sotto-task (Google Calendar)
create table if not exists public.appuntamenti (
  id uuid default gen_random_uuid() not null,
  tipo text not null,
  rif text not null,
  inizio timestamp with time zone not null,
  durata integer default 60 not null,
  titolo text not null,
  luogo text,
  invitati text[] default '{}'::text[] not null,
  creato_da text,
  created_at timestamp with time zone default now() not null,
  constraint appuntamenti_durata_check CHECK (((durata >= 5) AND (durata <= 1440))),
  constraint appuntamenti_pkey PRIMARY KEY (id),
  constraint appuntamenti_tipo_check CHECK ((tipo = ANY (ARRAY['story'::text, 'task'::text])))
);
create index if not exists appuntamenti_rif_idx ON public.appuntamenti USING btree (tipo, rif);

-- categorie: attività della Matrice RACI, divise per area
create table if not exists public.categorie (
  id text not null,
  area text not null,
  nome text not null,
  ordine integer default 0 not null,
  attiva boolean default true not null,
  updated_at timestamp with time zone default now() not null,
  updated_by text,
  constraint categorie_nome_key UNIQUE (nome),
  constraint categorie_pkey PRIMARY KEY (id)
);

-- impostazioni: impostazioni dell'app, modificabili dal super utente
create table if not exists public.impostazioni (
  chiave text not null,
  valore jsonb not null,
  updated_at timestamp with time zone default now() not null,
  updated_by text,
  constraint impostazioni_pkey PRIMARY KEY (chiave)
);

-- letture: notifiche viste e nomi in verde
create table if not exists public.letture (
  persona text not null,
  tipo text not null,
  rif text not null,
  letto_at timestamp with time zone default now() not null,
  constraint letture_pkey PRIMARY KEY (persona, tipo, rif),
  constraint letture_tipo_check CHECK ((tipo = ANY (ARRAY['story'::text, 'task'::text])))
);
create index if not exists letture_rif_idx ON public.letture USING btree (tipo, rif);

-- novita_viste: momento in cui ogni persona ha segnato le novità come viste (uguale su tutti i dispositivi)
create table if not exists public.novita_viste (
  persona text not null,
  visto_at timestamp with time zone default now() not null,
  constraint novita_viste_pkey PRIMARY KEY (persona)
);

-- people: persone del team: nome, email, ruolo nell'app (amministratore, super utente)
create table if not exists public.people (
  name text not null,
  role text default ''::text,
  email text,
  active boolean default true not null,
  is_admin boolean default false not null,
  updated_at timestamp with time zone default now(),
  super_user boolean default false not null,
  constraint people_email_key UNIQUE (email),
  constraint people_pkey PRIMARY KEY (name)
);
create unique index if not exists people_un_solo_super ON public.people USING btree ((true)) WHERE super_user;

-- proposte_ia: proposte notturne di Claude IA per migliorare le descrizioni
create table if not exists public.proposte_ia (
  id uuid default gen_random_uuid() not null,
  tipo text not null,
  rif text not null,
  testo_originale text default ''::text not null,
  testo_proposto text not null,
  problemi text,
  stato text default 'nuova'::text not null,
  creata_at timestamp with time zone default now() not null,
  deciso_da text,
  deciso_at timestamp with time zone,
  constraint proposte_ia_pkey PRIMARY KEY (id),
  constraint proposte_ia_stato_check CHECK ((stato = ANY (ARRAY['nuova'::text, 'usata'::text, 'modificata'::text, 'rifiutata'::text]))),
  constraint proposte_ia_tipo_check CHECK ((tipo = ANY (ARRAY['story'::text, 'task'::text]))),
  constraint proposte_ia_tipo_rif_key UNIQUE (tipo, rif)
);

-- raci: Matrice RACI: per ogni attività chi esegue (R), chi decide (A), chi va consultato (C) e chi va informato (I)
create table if not exists public.raci (
  categoria text not null,
  persona text not null,
  lettera text not null,
  constraint raci_lettera_check CHECK ((lettera = ANY (ARRAY['R'::text, 'A'::text, 'C'::text, 'I'::text]))),
  constraint raci_pkey PRIMARY KEY (categoria, persona),
  constraint raci_categoria_fkey FOREIGN KEY (categoria) REFERENCES public.categorie(id) ON UPDATE CASCADE ON DELETE CASCADE,
  constraint raci_persona_fkey FOREIGN KEY (persona) REFERENCES public.people(name) ON UPDATE CASCADE ON DELETE CASCADE
);
create unique index if not exists raci_una_a ON public.raci USING btree (categoria) WHERE (lettera = 'A'::text);

-- retros: retrospettive: chiudono un ciclo di lavoro
create table if not exists public.retros (
  day date not null,
  orario text default '14:30–16:30'::text,
  nome text default ''::text,
  stato text default 'auto'::text not null,
  stato_da text,
  stato_at timestamp with time zone,
  constraint retros_pkey PRIMARY KEY (day),
  constraint retros_stato_check CHECK ((stato = ANY (ARRAY['auto'::text, 'chiusa'::text, 'aperta'::text])))
);

-- storico: storico delle modifiche (chi ha cambiato cosa e quando)
create table if not exists public.storico (
  id bigint generated always as identity not null,
  tabella text not null,
  chiave text not null,
  azione text not null,
  chi text,
  quando timestamp with time zone default now() not null,
  prima jsonb,
  dopo jsonb,
  constraint storico_pkey PRIMARY KEY (id)
);
create index if not exists storico_chiave_idx ON public.storico USING btree (tabella, chiave, quando DESC);

-- stories: storie (ST-nn): obiettivi da raggiungere, con responsabile e persone coinvolte
create table if not exists public.stories (
  id text not null,
  title text not null,
  owner text default ''::text,
  members text[] default '{}'::text[] not null,
  goal text default ''::text,
  due date,
  start date,
  phase text default 'In corso'::text not null,
  color text default '#EDEDED'::text,
  status text default 'attiva'::text not null,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  updated_by text,
  riservata boolean default false not null,
  bozza boolean default false not null,
  pubblica_dal date,
  creato_da text,
  constraint stories_pkey PRIMARY KEY (id)
);

-- tasks: sotto-task: il lavoro di ogni giorno, collegato a una storia e a un'attività della Matrice
create table if not exists public.tasks (
  id text not null,
  descr text not null,
  story text,
  owner text default ''::text,
  members text[] default '{}'::text[] not null,
  due date,
  done date,
  status text default 'aperta'::text not null,
  prio text default 'Media'::text,
  cad text default 'Una tantum'::text,
  note text default ''::text,
  tipo text default ''::text,
  categoria text default ''::text,
  sigla text default ''::text,
  ricorrente text default ''::text,
  minuti numeric,
  migliorabile text default ''::text,
  chi_poteva text default ''::text,
  origin text default ''::text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  updated_by text,
  riservata boolean default false not null,
  bozza boolean default false not null,
  pubblica_dal date,
  punti integer,
  creato_da text,
  riportata_da date,
  riporti integer default 0 not null,
  informati text[] default '{}'::text[] not null,
  constraint tasks_pkey PRIMARY KEY (id),
  constraint tasks_punti_check CHECK (((punti IS NULL) OR (punti = ANY (ARRAY[1, 2, 3, 5, 8, 13])))),
  constraint tasks_riporti_check CHECK ((riporti >= 0)),
  constraint tasks_story_fkey FOREIGN KEY (story) REFERENCES public.stories(id) ON UPDATE CASCADE ON DELETE SET NULL
);
comment on column public.tasks.informati is 'Persone da informare (lettera I della Matrice RACI): ricevono gli avvisi, il sotto-task non è tra i loro';
create index if not exists tasks_due_idx ON public.tasks USING btree (due);
create index if not exists tasks_story_idx ON public.tasks USING btree (story);

-- capacita: ore disponibili di ogni persona in ogni ciclo
create table if not exists public.capacita (
  persona text not null,
  retro date not null,
  ore numeric(5,1) not null,
  nota text,
  updated_at timestamp with time zone default now() not null,
  updated_by text,
  constraint capacita_ore_check CHECK (((ore >= (0)::numeric) AND (ore <= (200)::numeric))),
  constraint capacita_pkey PRIMARY KEY (persona, retro),
  constraint capacita_persona_fkey FOREIGN KEY (persona) REFERENCES public.people(name) ON UPDATE CASCADE ON DELETE CASCADE
);



-- #####################################################################
--  2. FUNZIONI
--  Controlli di accesso (is_member, is_admin, is_super, puo_vedere, …),
--  storico, avvisi e funzioni usate dall'app.
-- #####################################################################

set check_function_bodies = off;  -- le funzioni si richiamano tra loro: si controllano all'uso

CREATE OR REPLACE FUNCTION public.admin_accessi()
 RETURNS TABLE(name text, email text, active boolean, is_admin boolean, last_seen timestamp with time zone, last_sign_in timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p.name, p.email, p.active, p.is_admin, a.last_seen, u.last_sign_in_at
  from public.people p
  left join public.accessi a on a.email = lower(p.email)
  left join auth.users u on lower(u.email) = lower(p.email)
  where public.is_admin()
  order by p.name;
$function$;

CREATE OR REPLACE FUNCTION public.admin_impegno()
 RETURNS TABLE(name text, email text, active boolean, is_admin boolean, ultimo_accesso timestamp with time zone, ultimo_login timestamp with time zone, ultima_modifica timestamp with time zone, primo_giorno date, giorni_uso integer, giorni_modifiche integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.allegato_visibile(p_tipo text, p_rif text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case p_tipo
    when 'story' then exists (select 1 from public.stories s where s.id = p_rif
                              and public.puo_vedere(s.owner, s.members, s.riservata, s.bozza, s.pubblica_dal))
    when 'task'  then exists (select 1 from public.tasks t where t.id = p_rif
                              and public.puo_vedere(t.owner, t.members, t.riservata, t.bozza, t.pubblica_dal)
                              and public.storia_visibile(t.story))
    else false end
$function$;

CREATE OR REPLACE FUNCTION public.coinvolto(p_tipo text, p_rif text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case p_tipo
    when 'story' then exists (select 1 from public.stories s where s.id = p_rif
                              and (s.owner = public.my_name() or public.my_name() = any(coalesce(s.members,'{}'::text[]))))
    when 'task'  then exists (select 1 from public.tasks t where t.id = p_rif
                              and (t.owner = public.my_name() or public.my_name() = any(coalesce(t.members,'{}'::text[]))))
    else false end
$function$;

CREATE OR REPLACE FUNCTION public.decidi_proposta_ia()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.imposta_caricatore()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  new.caricato_da := coalesce(nullif(lower(auth.jwt() ->> 'email'), ''), new.caricato_da);
  new.created_at := now();
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.imposta_creatore()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare em text := nullif(auth.jwt() ->> 'email', '');
begin
  if tg_op = 'INSERT' then new.creato_da := coalesce(em, new.creato_da);
  else new.creato_da := old.creato_da; end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.imposta_creatore_app()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.imposta_lettore()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  new.persona := coalesce(nullif(lower(auth.jwt() ->> 'email'), ''), lower(new.persona));
  new.letto_at := now();
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.imposta_novita_viste()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  new.persona := coalesce(nullif(lower(auth.jwt() ->> 'email'), ''), lower(new.persona));
  -- il momento non torna mai indietro (un dispositivo vecchio non annulla "Segna tutte come viste")
  if tg_op = 'UPDATE' and new.visto_at < old.visto_at then
    new.visto_at := old.visto_at;
  end if;
  if new.visto_at > now() then new.visto_at := now(); end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.people
                 where lower(email) = lower(auth.jwt() ->> 'email') and active and is_admin);
$function$;

CREATE OR REPLACE FUNCTION public.is_member()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.people
                 where lower(email) = lower(auth.jwt() ->> 'email') and active);
$function$;

CREATE OR REPLACE FUNCTION public.is_super()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.people
                 where lower(email) = lower(auth.jwt() ->> 'email') and active and super_user);
$function$;

CREATE OR REPLACE FUNCTION public.max_story_num()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(max((substring(id from '^ST-(\d+)$'))::int), 0)
  from public.stories where public.is_member();
$function$;

CREATE OR REPLACE FUNCTION public.my_name()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select name from public.people
  where lower(email) = lower(auth.jwt() ->> 'email') and active limit 1;
$function$;

CREATE OR REPLACE FUNCTION public.oggi()
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$ select (now() at time zone 'Europe/Rome')::date $function$;

CREATE OR REPLACE FUNCTION public.proteggi_profili()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.proteggi_stato_retro()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.proteggi_visibilita()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.puo_vedere(p_owner text, p_members text[], p_riservata boolean, p_bozza boolean, p_dal date)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.is_admin() or (
    public.is_member()
    and not (coalesce(p_bozza, false) and (p_dal is null or p_dal > public.oggi()))
    and (not coalesce(p_riservata, false)
         or p_owner = public.my_name()
         or public.my_name() = any(coalesce(p_members, '{}'::text[]))));
$function$;

CREATE OR REPLACE FUNCTION public.registra_storico()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k text; o jsonb; n jsonb;
begin
  if tg_op <> 'INSERT' then o := to_jsonb(old) - 'updated_at' - 'updated_by'; end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new) - 'updated_at' - 'updated_by'; end if;
  if tg_op = 'UPDATE' and o = n then return new; end if;   -- nessun cambiamento reale
  k := coalesce(n, o) ->> (case tg_table_name when 'people' then 'name' when 'retros' then 'day' else 'id' end);
  insert into public.storico(tabella, chiave, azione, chi, prima, dopo)
  values (tg_table_name, k, tg_op, auth.jwt() ->> 'email', o, n);
  return coalesce(new, old);
end $function$;

CREATE OR REPLACE FUNCTION public.spazio_occupato()
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'storage'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.storia_visibile(p_id text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p_id is null or coalesce(
    (select public.puo_vedere(s.owner, s.members, s.riservata, s.bozza, s.pubblica_dal)
     from public.stories s where s.id = p_id), true);
$function$;

CREATE OR REPLACE FUNCTION public.touch()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at := now();
  if tg_table_name in ('tasks','stories') then
    new.updated_by := coalesce(auth.jwt() ->> 'email', new.updated_by);
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.touch_access()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e text := lower(auth.jwt() ->> 'email');
begin
  if not public.is_member() then return; end if;
  insert into public.accessi(email, last_seen) values (e, now())
    on conflict (email) do update set last_seen = excluded.last_seen;
  insert into public.accessi_giorni(email, giorno)
    values (e, (now() at time zone 'Europe/Rome')::date)
    on conflict do nothing;
end $function$;

CREATE OR REPLACE FUNCTION public.touch_impostazioni()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  new.updated_at := now();
  new.updated_by := coalesce(nullif(lower(auth.jwt() ->> 'email'), ''), new.updated_by);
  return new;
end $function$;

reset check_function_bodies;


-- #####################################################################
--  3. CONTROLLI AUTOMATICI (TRIGGER)
--  Storico, date di modifica, creatore, protezione di riservate e bozze, …
-- #####################################################################

drop trigger if exists imposta_caricatore on public.allegati;
CREATE TRIGGER imposta_caricatore BEFORE INSERT ON public.allegati FOR EACH ROW EXECUTE FUNCTION public.imposta_caricatore();
drop trigger if exists storico_allegati on public.allegati;
CREATE TRIGGER storico_allegati AFTER INSERT OR DELETE OR UPDATE ON public.allegati FOR EACH ROW EXECUTE FUNCTION public.registra_storico();
drop trigger if exists imposta_creatore_app on public.appuntamenti;
CREATE TRIGGER imposta_creatore_app BEFORE INSERT OR UPDATE ON public.appuntamenti FOR EACH ROW EXECUTE FUNCTION public.imposta_creatore_app();
drop trigger if exists storico_appuntamenti on public.appuntamenti;
CREATE TRIGGER storico_appuntamenti AFTER INSERT OR DELETE OR UPDATE ON public.appuntamenti FOR EACH ROW EXECUTE FUNCTION public.registra_storico();
drop trigger if exists touch_impostazioni on public.impostazioni;
CREATE TRIGGER touch_impostazioni BEFORE INSERT OR UPDATE ON public.impostazioni FOR EACH ROW EXECUTE FUNCTION public.touch_impostazioni();
drop trigger if exists imposta_lettore on public.letture;
CREATE TRIGGER imposta_lettore BEFORE INSERT OR UPDATE ON public.letture FOR EACH ROW EXECUTE FUNCTION public.imposta_lettore();
drop trigger if exists imposta_novita_viste on public.novita_viste;
CREATE TRIGGER imposta_novita_viste BEFORE INSERT OR UPDATE ON public.novita_viste FOR EACH ROW EXECUTE FUNCTION public.imposta_novita_viste();
drop trigger if exists proteggi_profili on public.people;
CREATE TRIGGER proteggi_profili BEFORE INSERT OR DELETE OR UPDATE ON public.people FOR EACH ROW EXECUTE FUNCTION public.proteggi_profili();
drop trigger if exists storico_people on public.people;
CREATE TRIGGER storico_people AFTER INSERT OR DELETE OR UPDATE ON public.people FOR EACH ROW EXECUTE FUNCTION public.registra_storico();
drop trigger if exists touch_people on public.people;
CREATE TRIGGER touch_people BEFORE INSERT OR UPDATE ON public.people FOR EACH ROW EXECUTE FUNCTION public.touch();
drop trigger if exists decidi_proposta_ia on public.proposte_ia;
CREATE TRIGGER decidi_proposta_ia BEFORE UPDATE ON public.proposte_ia FOR EACH ROW EXECUTE FUNCTION public.decidi_proposta_ia();
drop trigger if exists storico_proposte_ia on public.proposte_ia;
CREATE TRIGGER storico_proposte_ia AFTER INSERT OR DELETE OR UPDATE ON public.proposte_ia FOR EACH ROW EXECUTE FUNCTION public.registra_storico();
drop trigger if exists proteggi_stato_retro on public.retros;
CREATE TRIGGER proteggi_stato_retro BEFORE INSERT OR UPDATE ON public.retros FOR EACH ROW EXECUTE FUNCTION public.proteggi_stato_retro();
drop trigger if exists storico_retros on public.retros;
CREATE TRIGGER storico_retros AFTER INSERT OR DELETE OR UPDATE ON public.retros FOR EACH ROW EXECUTE FUNCTION public.registra_storico();
drop trigger if exists imposta_creatore_stories on public.stories;
CREATE TRIGGER imposta_creatore_stories BEFORE INSERT OR UPDATE ON public.stories FOR EACH ROW EXECUTE FUNCTION public.imposta_creatore();
drop trigger if exists proteggi_vis_stories on public.stories;
CREATE TRIGGER proteggi_vis_stories BEFORE INSERT OR UPDATE ON public.stories FOR EACH ROW EXECUTE FUNCTION public.proteggi_visibilita();
drop trigger if exists storico_stories on public.stories;
CREATE TRIGGER storico_stories AFTER INSERT OR DELETE OR UPDATE ON public.stories FOR EACH ROW EXECUTE FUNCTION public.registra_storico();
drop trigger if exists touch_stories on public.stories;
CREATE TRIGGER touch_stories BEFORE INSERT OR UPDATE ON public.stories FOR EACH ROW EXECUTE FUNCTION public.touch();
drop trigger if exists imposta_creatore_tasks on public.tasks;
CREATE TRIGGER imposta_creatore_tasks BEFORE INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.imposta_creatore();
drop trigger if exists proteggi_vis_tasks on public.tasks;
CREATE TRIGGER proteggi_vis_tasks BEFORE INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.proteggi_visibilita();
drop trigger if exists storico_tasks on public.tasks;
CREATE TRIGGER storico_tasks AFTER INSERT OR DELETE OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.registra_storico();
drop trigger if exists touch_tasks on public.tasks;
CREATE TRIGGER touch_tasks BEFORE INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.touch();


-- #####################################################################
--  4. REGOLE DI ACCESSO (RLS) E PERMESSI
--  Ogni persona vede e modifica solo quello che le spetta.
--  Chi non ha fatto l'accesso (anon) non vede nulla.
-- #####################################################################

alter table public.accessi enable row level security;
alter table public.accessi_giorni enable row level security;
alter table public.allegati enable row level security;
alter table public.appuntamenti enable row level security;
alter table public.capacita enable row level security;
alter table public.categorie enable row level security;
alter table public.impostazioni enable row level security;
alter table public.letture enable row level security;
alter table public.novita_viste enable row level security;
alter table public.people enable row level security;
alter table public.proposte_ia enable row level security;
alter table public.raci enable row level security;
alter table public.retros enable row level security;
alter table public.storico enable row level security;
alter table public.stories enable row level security;
alter table public.tasks enable row level security;

drop policy if exists allegati_delete on public.allegati;
create policy allegati_delete on public.allegati for delete to authenticated
  using (public.is_admin() OR (public.is_member() AND (lower(caricato_da) = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text)))));
drop policy if exists allegati_insert on public.allegati;
create policy allegati_insert on public.allegati for insert to authenticated
  with check (public.is_member() AND public.allegato_visibile(tipo, rif) AND (path ~~ (((tipo || '/'::text) || rif) || '/%'::text)));
drop policy if exists allegati_read on public.allegati;
create policy allegati_read on public.allegati for select to authenticated
  using (public.is_member() AND public.allegato_visibile(tipo, rif));
drop policy if exists appuntamenti_delete on public.appuntamenti;
create policy appuntamenti_delete on public.appuntamenti for delete to authenticated
  using (public.is_admin() OR (public.is_member() AND (lower(creato_da) = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text)))));
drop policy if exists appuntamenti_insert on public.appuntamenti;
create policy appuntamenti_insert on public.appuntamenti for insert to authenticated
  with check (public.is_member() AND public.allegato_visibile(tipo, rif));
drop policy if exists appuntamenti_read on public.appuntamenti;
create policy appuntamenti_read on public.appuntamenti for select to authenticated
  using (public.is_member() AND public.allegato_visibile(tipo, rif));
drop policy if exists appuntamenti_update on public.appuntamenti;
create policy appuntamenti_update on public.appuntamenti for update to authenticated
  using (public.is_admin() OR (public.is_member() AND (lower(creato_da) = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text)))))
  with check (public.is_member() AND public.allegato_visibile(tipo, rif));
drop policy if exists capacita_read on public.capacita;
create policy capacita_read on public.capacita for select to authenticated
  using (public.is_admin() OR (persona = public.my_name()));
drop policy if exists capacita_write on public.capacita;
create policy capacita_write on public.capacita for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
drop policy if exists categorie_read on public.categorie;
create policy categorie_read on public.categorie for select to authenticated
  using (public.is_member());
drop policy if exists categorie_write on public.categorie;
create policy categorie_write on public.categorie for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
drop policy if exists impostazioni_read on public.impostazioni;
create policy impostazioni_read on public.impostazioni for select to authenticated
  using (public.is_member());
drop policy if exists impostazioni_update on public.impostazioni;
create policy impostazioni_update on public.impostazioni for update to authenticated
  using (public.is_super())
  with check (public.is_super());
drop policy if exists impostazioni_write on public.impostazioni;
create policy impostazioni_write on public.impostazioni for insert to authenticated
  with check (public.is_super());
drop policy if exists letture_insert on public.letture;
create policy letture_insert on public.letture for insert to authenticated
  with check (public.is_member() AND public.allegato_visibile(tipo, rif) AND (persona = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text))));
drop policy if exists letture_read on public.letture;
create policy letture_read on public.letture for select to authenticated
  using (public.is_member() AND public.allegato_visibile(tipo, rif));
drop policy if exists letture_update on public.letture;
create policy letture_update on public.letture for update to authenticated
  using (persona = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text)))
  with check (persona = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text)));
drop policy if exists novita_viste_insert on public.novita_viste;
create policy novita_viste_insert on public.novita_viste for insert to authenticated
  with check (public.is_member() AND (persona = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text))));
drop policy if exists novita_viste_read on public.novita_viste;
create policy novita_viste_read on public.novita_viste for select to authenticated
  using (persona = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text)));
drop policy if exists novita_viste_update on public.novita_viste;
create policy novita_viste_update on public.novita_viste for update to authenticated
  using (persona = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text)))
  with check (persona = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text)));
drop policy if exists people_delete on public.people;
create policy people_delete on public.people for delete to authenticated
  using (public.is_admin());
drop policy if exists people_insert on public.people;
create policy people_insert on public.people for insert to authenticated
  with check (public.is_admin());
drop policy if exists people_read on public.people;
create policy people_read on public.people for select to authenticated
  using (public.is_member());
drop policy if exists people_update on public.people;
create policy people_update on public.people for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());
drop policy if exists proposte_ia_read on public.proposte_ia;
create policy proposte_ia_read on public.proposte_ia for select to authenticated
  using (public.is_member() AND public.allegato_visibile(tipo, rif));
drop policy if exists proposte_ia_update on public.proposte_ia;
create policy proposte_ia_update on public.proposte_ia for update to authenticated
  using (public.is_member() AND public.allegato_visibile(tipo, rif) AND (public.is_admin() OR public.coinvolto(tipo, rif)))
  with check (public.is_member() AND public.allegato_visibile(tipo, rif));
drop policy if exists raci_read on public.raci;
create policy raci_read on public.raci for select to authenticated
  using (public.is_member());
drop policy if exists raci_write on public.raci;
create policy raci_write on public.raci for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
drop policy if exists retros_delete on public.retros;
create policy retros_delete on public.retros for delete to authenticated
  using (public.is_admin());
drop policy if exists retros_insert on public.retros;
create policy retros_insert on public.retros for insert to authenticated
  with check (public.is_member());
drop policy if exists retros_read on public.retros;
create policy retros_read on public.retros for select to authenticated
  using (public.is_member());
drop policy if exists retros_update on public.retros;
create policy retros_update on public.retros for update to authenticated
  using (public.is_member())
  with check (public.is_member());
drop policy if exists storico_read on public.storico;
create policy storico_read on public.storico for select to authenticated
  using (public.is_admin());
drop policy if exists stories_delete on public.stories;
create policy stories_delete on public.stories for delete to authenticated
  using (public.is_admin());
drop policy if exists stories_insert on public.stories;
create policy stories_insert on public.stories for insert to authenticated
  with check (public.is_member());
drop policy if exists stories_read on public.stories;
create policy stories_read on public.stories for select to authenticated
  using (public.puo_vedere(owner, members, riservata, bozza, pubblica_dal));
drop policy if exists stories_update on public.stories;
create policy stories_update on public.stories for update to authenticated
  using (public.puo_vedere(owner, members, riservata, bozza, pubblica_dal))
  with check (public.is_member());
drop policy if exists tasks_delete on public.tasks;
create policy tasks_delete on public.tasks for delete to authenticated
  using (public.is_admin());
drop policy if exists tasks_insert on public.tasks;
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.is_member());
drop policy if exists tasks_read on public.tasks;
create policy tasks_read on public.tasks for select to authenticated
  using (public.puo_vedere(owner, members, riservata, bozza, pubblica_dal) AND public.storia_visibile(story));
drop policy if exists tasks_update on public.tasks;
create policy tasks_update on public.tasks for update to authenticated
  using (public.puo_vedere(owner, members, riservata, bozza, pubblica_dal) AND public.storia_visibile(story))
  with check (public.is_member());

-- permessi sulle tabelle
grant usage on schema public to authenticated;
revoke all on public.accessi from anon, authenticated;
revoke all on public.accessi_giorni from anon, authenticated;
revoke all on public.allegati from anon, authenticated;
grant delete, insert, select on public.allegati to authenticated;
revoke all on public.appuntamenti from anon, authenticated;
grant delete, insert, select, update on public.appuntamenti to authenticated;
revoke all on public.categorie from anon, authenticated;
grant delete, insert, select, update on public.categorie to authenticated;
revoke all on public.impostazioni from anon, authenticated;
grant insert, select, update on public.impostazioni to authenticated;
revoke all on public.letture from anon, authenticated;
grant insert, select, update on public.letture to authenticated;
revoke all on public.novita_viste from anon, authenticated;
grant insert, select, update on public.novita_viste to authenticated;
revoke all on public.people from anon, authenticated;
grant delete, insert, select, update on public.people to authenticated;
revoke all on public.proposte_ia from anon, authenticated;
grant select, update on public.proposte_ia to authenticated;
revoke all on public.raci from anon, authenticated;
grant delete, insert, select, update on public.raci to authenticated;
revoke all on public.retros from anon, authenticated;
grant delete, insert, select, update on public.retros to authenticated;
revoke all on public.storico from anon, authenticated;
grant select on public.storico to authenticated;
revoke all on public.stories from anon, authenticated;
grant delete, insert, select, update on public.stories to authenticated;
revoke all on public.tasks from anon, authenticated;
grant delete, insert, select, update on public.tasks to authenticated;
revoke all on public.capacita from anon, authenticated;
grant delete, insert, select, update on public.capacita to authenticated;

-- permessi sulle funzioni
revoke all on function public.admin_accessi() from public, anon, authenticated;
grant execute on function public.admin_accessi() to authenticated;
revoke all on function public.admin_impegno() from public, anon, authenticated;
grant execute on function public.admin_impegno() to authenticated;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to public, authenticated;
revoke all on function public.is_member() from public, anon, authenticated;
grant execute on function public.is_member() to public, authenticated;
revoke all on function public.is_super() from public, anon, authenticated;
grant execute on function public.is_super() to public, authenticated;
revoke all on function public.max_story_num() from public, anon, authenticated;
grant execute on function public.max_story_num() to authenticated;
revoke all on function public.my_name() from public, anon, authenticated;
grant execute on function public.my_name() to authenticated;
revoke all on function public.oggi() from public, anon, authenticated;
grant execute on function public.oggi() to public, authenticated;
revoke all on function public.puo_vedere(p_owner text, p_members text[], p_riservata boolean, p_bozza boolean, p_dal date) from public, anon, authenticated;
grant execute on function public.puo_vedere(p_owner text, p_members text[], p_riservata boolean, p_bozza boolean, p_dal date) to authenticated;
revoke all on function public.spazio_occupato() from public, anon, authenticated;
grant execute on function public.spazio_occupato() to authenticated;
revoke all on function public.storia_visibile(p_id text) from public, anon, authenticated;
grant execute on function public.storia_visibile(p_id text) to authenticated;
revoke all on function public.touch_access() from public, anon, authenticated;
grant execute on function public.touch_access() to authenticated;


-- #####################################################################
--  5. AGGIORNAMENTI IN TEMPO REALE
--  Le modifiche di un collega compaiono subito senza ricaricare la pagina.
-- #####################################################################

do $$ begin
  begin alter publication supabase_realtime add table public.people; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.retros; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.stories; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.tasks; exception when duplicate_object then null; end;
end $$;


-- #####################################################################
--  6. SPAZIO FILE "allegati" (privato, massimo 10 MB a file)
-- #####################################################################

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('allegati', 'allegati', false, 10485760, array[
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/heic',
  'image/heif',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.spreadsheet'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists allegati_file_delete on storage.objects;
create policy allegati_file_delete on storage.objects for delete to authenticated
  using ((bucket_id = 'allegati'::text) AND public.is_member() AND (public.is_admin() OR (owner_id = (auth.uid())::text)));
drop policy if exists allegati_file_insert on storage.objects;
create policy allegati_file_insert on storage.objects for insert to authenticated
  with check ((bucket_id = 'allegati'::text) AND public.is_member() AND public.allegato_visibile((storage.foldername(name))[1], (storage.foldername(name))[2]));
drop policy if exists allegati_file_read on storage.objects;
create policy allegati_file_read on storage.objects for select to authenticated
  using ((bucket_id = 'allegati'::text) AND public.is_member() AND public.allegato_visibile((storage.foldername(name))[1], (storage.foldername(name))[2]));


-- #####################################################################
--  7. DATI DI PARTENZA
--  Impostazioni dell'app e le 45 attività della Matrice RACI (dicembre 2026).
--  Se un dato c'è già, non viene toccato.
-- #####################################################################

insert into public.impostazioni (chiave, valore) values
  ('capacita_base', '15'::jsonb),
  ('chiusura_retro', '"17:30"'::jsonb),
  ('notifiche_admin', 'true'::jsonb),
  ('tipo_obbligatorio', 'true'::jsonb)
on conflict (chiave) do nothing;

insert into public.categorie (id, area, nome, ordine, attiva) values
  ('C01', 'Direzione e organizzazione', 'Strategia, budget e obiettivi annuali', 1, true),
  ('C02', 'Direzione e organizzazione', 'Organigramma, ruoli e mansionario', 2, true),
  ('C03', 'Direzione e organizzazione', 'Decisione di nuove assunzioni', 3, true),
  ('C04', 'Direzione e organizzazione', 'Premi e politiche retributive', 4, true),
  ('C05', 'Amministrazione e personale', 'Contabilità, fatturazione e paghe', 5, true),
  ('C06', 'Amministrazione e personale', 'Contratti, presenze e pratiche del personale', 6, true),
  ('C07', 'Amministrazione e personale', 'Selezione del personale (colloqui)', 7, true),
  ('C08', 'Amministrazione e personale', 'Criteri per ferie, permessi e riconoscimenti', 8, true),
  ('C09', 'Amministrazione e personale', 'Piano ferie e permessi di reparto', 9, true),
  ('C10', 'Amministrazione e personale', 'Incontri individuali periodici con la propria squadra', 10, true),
  ('C11', 'Amministrazione e personale', 'Casi delicati (conflitti, collaboratori che vogliono lasciare)', 11, true),
  ('C12', 'Amministrazione e personale', 'Acquisti e rapporti con i fornitori', 12, true),
  ('C13', 'Cucina e produzione', 'Pianificazione della produzione e mise en place', 13, true),
  ('C14', 'Cucina e produzione', 'Turni della cucina', 14, true),
  ('C15', 'Cucina e produzione', 'Coordinamento della linea nei servizi di punta', 15, true),
  ('C16', 'Cucina e produzione', 'Produzione de I Pronti', 16, true),
  ('C17', 'HACCP e pizzeria', 'Piano di autocontrollo e autoverifiche HACCP', 17, true),
  ('C18', 'HACCP e pizzeria', 'Formazione HACCP del personale', 18, true),
  ('C19', 'HACCP e pizzeria', 'Standard e schede tecniche di pizzeria e laboratorio', 19, true),
  ('C20', 'HACCP e pizzeria', 'Coordinamento pizzeria–cucina nel servizio', 20, true),
  ('C21', 'Sala', 'Organizzazione del servizio in sala', 21, true),
  ('C22', 'Sala', 'Turni della sala', 22, true),
  ('C23', 'Sala', 'Prenotazioni e comunicazione alla cucina (gruppi, eventi)', 23, true),
  ('C24', 'Sala', 'Pulizie di sala e aree comuni', 24, true),
  ('C25', 'Sala', 'Reclami e recensioni dei clienti', 25, true),
  ('C26', 'Menù e I Pronti', 'Proposta di nuovi piatti e referenze', 26, true),
  ('C27', 'Menù e I Pronti', 'Verifica di fattibilità (tempi, attrezzature, confezionamento)', 27, true),
  ('C28', 'Menù e I Pronti', 'Approvazione e calendario dei lanci', 28, true),
  ('C29', 'Menù e I Pronti', 'Sviluppo commerciale de I Pronti (Conad, punti vendita)', 29, true),
  ('C30', 'Formazione e procedure', 'Inserimento e affiancamento dei nuovi in cucina', 30, true),
  ('C31', 'Formazione e procedure', 'Inserimento e affiancamento dei nuovi in sala', 31, true),
  ('C32', 'Formazione e procedure', 'Manuale staff e procedure di sala', 32, true),
  ('C33', 'Formazione e procedure', 'Standard e procedure di cucina', 33, true),
  ('C34', 'Comunicazione e miglioramento', 'Stand-up quotidiano', 34, true),
  ('C35', 'Comunicazione e miglioramento', 'Retrospettive e miglioramento continuo', 35, true),
  ('C36', 'Manutenzioni', 'Manutenzioni', 1, true),
  ('C37', 'Menù e I Pronti', 'Creazione/modifica strumenti di gestione', 30, true),
  ('C38', 'Direzione e organizzazione', 'Formazione', 5, true),
  ('C39', 'Direzione e organizzazione', 'Software Gestionali in uso', 6, true),
  ('C40', 'Amministrazione e Finanza', 'Controllo di Gestione', 1, true),
  ('C41', 'Marketing', 'Social', 1, true),
  ('C42', 'Amministrazione e personale', 'Acquisti ordinari e magazzino', 12, true),
  ('C43', 'Sala', 'Richieste extra e mancate vendite', 25, true),
  ('C44', 'Direzione e organizzazione', 'Nuovi Sviluppi Software', 6, true),
  ('C45', 'Marketing', 'Marketing', 1, true)
on conflict do nothing;


-- >>> da 29_vedi_come.sql (v2.23): gli amministratori leggono il momento "novità viste" di tutti
drop policy if exists novita_viste_read_admin on public.novita_viste;
create policy novita_viste_read_admin on public.novita_viste for select to authenticated
  using (public.is_admin() or public.is_super());

-- ---------------------------------------------------------------------
--  CHIUSA DA (v2.27): chi ha chiuso storie e sotto-task, quando e perché
-- ---------------------------------------------------------------------
-- 1. tre campi nuovi
alter table public.tasks   add column if not exists chiuso_da text;
alter table public.tasks   add column if not exists chiuso_at timestamp with time zone;
alter table public.tasks   add column if not exists chiuso_motivo text default ''::text not null;
alter table public.stories add column if not exists chiuso_da text;
alter table public.stories add column if not exists chiuso_at timestamp with time zone;
alter table public.stories add column if not exists chiuso_motivo text default ''::text not null;

-- 2. regola: alla chiusura scrive chi (email di chi è collegato) e quando; alla riapertura cancella
CREATE OR REPLACE FUNCTION public.imposta_chiusura()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare em text := nullif(lower(auth.jwt() ->> 'email'), ''); ora boolean; prima boolean := false;
begin
  if tg_table_name = 'tasks' then
    ora := new.status = 'fatta';
    if tg_op = 'UPDATE' then prima := old.status = 'fatta'; end if;
  else
    ora := new.phase = 'Chiusa' and new.status = 'attiva';
    if tg_op = 'UPDATE' then prima := old.phase = 'Chiusa' and old.status = 'attiva'; end if;
  end if;
  if not ora then
    new.chiuso_da := null; new.chiuso_at := null; new.chiuso_motivo := '';
  elsif not prima then                       -- chiusa adesso
    new.chiuso_da := coalesce(em, lower(new.chiuso_da));
    new.chiuso_at := now();
    new.chiuso_motivo := coalesce(new.chiuso_motivo, '');
  else                                       -- era già chiusa: chi e quando non si cambiano
    new.chiuso_da := old.chiuso_da;
    new.chiuso_at := old.chiuso_at;
    new.chiuso_motivo := coalesce(nullif(old.chiuso_motivo, ''), new.chiuso_motivo, '');
  end if;
  return new;
end $function$;

drop trigger if exists imposta_chiusura on public.tasks;
CREATE TRIGGER imposta_chiusura BEFORE INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.imposta_chiusura();
drop trigger if exists imposta_chiusura on public.stories;
CREATE TRIGGER imposta_chiusura BEFORE INSERT OR UPDATE ON public.stories FOR EACH ROW EXECUTE FUNCTION public.imposta_chiusura();


-- ---------------------------------------------------------------------
--  ESITO DELLA STORIA (v2.31)
-- ---------------------------------------------------------------------
alter table public.stories add column if not exists esito text default ''::text not null;
alter table public.stories add column if not exists esito_ris text default ''::text not null;
alter table public.stories add column if not exists verifica_il date;
do $$ begin alter table public.stories add constraint stories_esito_ris_check check (esito_ris in ('','raggiunto','in parte','non raggiunto')); exception when duplicate_object then null; end $$;

-- =====================================================================
--  32_raci_ar.sql · v2.33
--  Matrice RACI: lettera "AR" = referente che esegue anche (vale come A e come R).
--  Resta un solo referente per attività (A oppure AR). Si può rieseguire.
--  Kaizen Docs: chi ha AR è referente (vede tutti i reparti) – vedi script 13 di kaizen-docs.
-- =====================================================================
alter table public.raci drop constraint if exists raci_lettera_check;
alter table public.raci add constraint raci_lettera_check check (lettera in ('R','A','AR','C','I'));
drop index if exists public.raci_una_a;
create unique index if not exists raci_una_a on public.raci using btree (categoria) where (lettera in ('A','AR'));

-- #####################################################################
--  MATRICE RACI (lettere R, A, C, I – dicembre 2026)
--  Collega attività e persone. Inserisce solo le righe delle persone che
--  esistono già nella tabella people: se le persone non ci sono ancora,
--  rieseguire questa sezione dopo averle inserite.
--  Non cambia le lettere già presenti (anche quelle modificate dall'app).
-- #####################################################################

create temp table if not exists _raci (cat_nome text, persona text, lettera text);
truncate _raci;
insert into _raci (cat_nome, persona, lettera) values
  ('Strategia, budget e obiettivi annuali', 'Luigi', 'A'),
  ('Strategia, budget e obiettivi annuali', 'Erica', 'C'),
  ('Strategia, budget e obiettivi annuali', 'Tino', 'C'),
  ('Strategia, budget e obiettivi annuali', 'Andrea Andreoletti', 'I'),
  ('Strategia, budget e obiettivi annuali', 'Andrea Zavaglio', 'I'),
  ('Strategia, budget e obiettivi annuali', 'Domenico', 'I'),
  ('Strategia, budget e obiettivi annuali', 'Manuel', 'I'),
  ('Organigramma, ruoli e mansionario', 'Luigi', 'A'),
  ('Organigramma, ruoli e mansionario', 'Erica', 'R'),
  ('Organigramma, ruoli e mansionario', 'Andrea Andreoletti', 'C'),
  ('Organigramma, ruoli e mansionario', 'Andrea Zavaglio', 'C'),
  ('Organigramma, ruoli e mansionario', 'Tino', 'C'),
  ('Organigramma, ruoli e mansionario', 'Carla', 'I'),
  ('Organigramma, ruoli e mansionario', 'Domenico', 'I'),
  ('Organigramma, ruoli e mansionario', 'Francesco', 'I'),
  ('Organigramma, ruoli e mansionario', 'Manuel', 'I'),
  ('Decisione di nuove assunzioni', 'Luigi', 'A'),
  ('Decisione di nuove assunzioni', 'Andrea Andreoletti', 'C'),
  ('Decisione di nuove assunzioni', 'Andrea Zavaglio', 'C'),
  ('Decisione di nuove assunzioni', 'Erica', 'C'),
  ('Decisione di nuove assunzioni', 'Manuel', 'I'),
  ('Premi e politiche retributive', 'Luigi', 'A'),
  ('Premi e politiche retributive', 'Andrea Andreoletti', 'C'),
  ('Premi e politiche retributive', 'Andrea Zavaglio', 'C'),
  ('Premi e politiche retributive', 'Erica', 'C'),
  ('Premi e politiche retributive', 'Manuel', 'I'),
  ('Contabilità, fatturazione e paghe', 'Luigi', 'A'),
  ('Contabilità, fatturazione e paghe', 'Erica', 'R'),
  ('Contratti, presenze e pratiche del personale', 'Erica', 'A'),
  ('Contratti, presenze e pratiche del personale', 'Luigi', 'C'),
  ('Selezione del personale (colloqui)', 'Luigi', 'A'),
  ('Selezione del personale (colloqui)', 'Andrea Andreoletti', 'C'),
  ('Selezione del personale (colloqui)', 'Andrea Zavaglio', 'C'),
  ('Selezione del personale (colloqui)', 'Erica', 'C'),
  ('Selezione del personale (colloqui)', 'Manuel', 'C'),
  ('Criteri per ferie, permessi e riconoscimenti', 'Luigi', 'A'),
  ('Criteri per ferie, permessi e riconoscimenti', 'Erica', 'R'),
  ('Criteri per ferie, permessi e riconoscimenti', 'Andrea Andreoletti', 'C'),
  ('Criteri per ferie, permessi e riconoscimenti', 'Andrea Zavaglio', 'C'),
  ('Criteri per ferie, permessi e riconoscimenti', 'Manuel', 'I'),
  ('Piano ferie e permessi di reparto', 'Erica', 'A'),
  ('Piano ferie e permessi di reparto', 'Andrea Andreoletti', 'R'),
  ('Piano ferie e permessi di reparto', 'Manuel', 'R'),
  ('Piano ferie e permessi di reparto', 'Andrea Zavaglio', 'C'),
  ('Piano ferie e permessi di reparto', 'Luigi', 'I'),
  ('Incontri individuali periodici con la propria squadra', 'Luigi', 'A'),
  ('Incontri individuali periodici con la propria squadra', 'Andrea Andreoletti', 'R'),
  ('Incontri individuali periodici con la propria squadra', 'Andrea Zavaglio', 'R'),
  ('Incontri individuali periodici con la propria squadra', 'Manuel', 'R'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)', 'Luigi', 'A'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)', 'Andrea Andreoletti', 'C'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)', 'Andrea Zavaglio', 'C'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)', 'Manuel', 'C'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)', 'Erica', 'I'),
  ('Acquisti e rapporti con i fornitori', 'Tino', 'A'),
  ('Acquisti e rapporti con i fornitori', 'Andrea Andreoletti', 'C'),
  ('Acquisti e rapporti con i fornitori', 'Andrea Zavaglio', 'C'),
  ('Acquisti e rapporti con i fornitori', 'Erica', 'C'),
  ('Acquisti e rapporti con i fornitori', 'Manuel', 'C'),
  ('Acquisti e rapporti con i fornitori', 'Luigi', 'I'),
  ('Pianificazione della produzione e mise en place', 'Andrea Andreoletti', 'A'),
  ('Pianificazione della produzione e mise en place', 'Francesco', 'R'),
  ('Pianificazione della produzione e mise en place', 'Andrea Zavaglio', 'C'),
  ('Pianificazione della produzione e mise en place', 'Manuel', 'C'),
  ('Pianificazione della produzione e mise en place', 'Tino', 'I'),
  ('Turni della cucina', 'Andrea Andreoletti', 'A'),
  ('Turni della cucina', 'Andrea Zavaglio', 'C'),
  ('Turni della cucina', 'Erica', 'I'),
  ('Coordinamento della linea nei servizi di punta', 'Andrea Andreoletti', 'A'),
  ('Coordinamento della linea nei servizi di punta', 'Andrea Zavaglio', 'C'),
  ('Coordinamento della linea nei servizi di punta', 'Manuel', 'I'),
  ('Produzione de I Pronti', 'Andrea Andreoletti', 'A'),
  ('Produzione de I Pronti', 'Andrea Zavaglio', 'C'),
  ('Piano di autocontrollo e autoverifiche HACCP', 'Andrea Zavaglio', 'A'),
  ('Piano di autocontrollo e autoverifiche HACCP', 'Andrea Andreoletti', 'C'),
  ('Piano di autocontrollo e autoverifiche HACCP', 'Erica', 'C'),
  ('Piano di autocontrollo e autoverifiche HACCP', 'Luigi', 'I'),
  ('Formazione HACCP del personale', 'Andrea Zavaglio', 'A'),
  ('Formazione HACCP del personale', 'Andrea Andreoletti', 'C'),
  ('Formazione HACCP del personale', 'Carla', 'C'),
  ('Formazione HACCP del personale', 'Manuel', 'C'),
  ('Standard e schede tecniche di pizzeria e laboratorio', 'Andrea Zavaglio', 'A'),
  ('Standard e schede tecniche di pizzeria e laboratorio', 'Andrea Andreoletti', 'C'),
  ('Coordinamento pizzeria–cucina nel servizio', 'Andrea Zavaglio', 'A'),
  ('Coordinamento pizzeria–cucina nel servizio', 'Andrea Andreoletti', 'C'),
  ('Coordinamento pizzeria–cucina nel servizio', 'Manuel', 'I'),
  ('Organizzazione del servizio in sala', 'Manuel', 'A'),
  ('Organizzazione del servizio in sala', 'Domenico', 'R'),
  ('Organizzazione del servizio in sala', 'Francesco', 'R'),
  ('Organizzazione del servizio in sala', 'Carla', 'C'),
  ('Turni della sala', 'Manuel', 'A'),
  ('Turni della sala', 'Francesco', 'C'),
  ('Turni della sala', 'Erica', 'I'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)', 'Manuel', 'A'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)', 'Andrea Andreoletti', 'I'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)', 'Andrea Zavaglio', 'I'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)', 'Francesco', 'I'),
  ('Pulizie di sala e aree comuni', 'Manuel', 'A'),
  ('Pulizie di sala e aree comuni', 'Carla', 'R'),
  ('Pulizie di sala e aree comuni', 'Francesco', 'R'),
  ('Pulizie di sala e aree comuni', 'Erica', 'I'),
  ('Reclami e recensioni dei clienti', 'Manuel', 'A'),
  ('Reclami e recensioni dei clienti', 'Andrea Andreoletti', 'C'),
  ('Reclami e recensioni dei clienti', 'Andrea Zavaglio', 'C'),
  ('Reclami e recensioni dei clienti', 'Francesco', 'I'),
  ('Reclami e recensioni dei clienti', 'Luigi', 'I'),
  ('Proposta di nuovi piatti e referenze', 'Luigi', 'A'),
  ('Proposta di nuovi piatti e referenze', 'Domenico', 'R'),
  ('Proposta di nuovi piatti e referenze', 'Andrea Andreoletti', 'C'),
  ('Proposta di nuovi piatti e referenze', 'Andrea Zavaglio', 'C'),
  ('Proposta di nuovi piatti e referenze', 'Manuel', 'C'),
  ('Proposta di nuovi piatti e referenze', 'Tino', 'C'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)', 'Andrea Andreoletti', 'A'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)', 'Andrea Zavaglio', 'R'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)', 'Domenico', 'C'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)', 'Tino', 'C'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)', 'Luigi', 'I'),
  ('Approvazione e calendario dei lanci', 'Luigi', 'A'),
  ('Approvazione e calendario dei lanci', 'Domenico', 'R'),
  ('Approvazione e calendario dei lanci', 'Andrea Andreoletti', 'C'),
  ('Approvazione e calendario dei lanci', 'Andrea Zavaglio', 'C'),
  ('Approvazione e calendario dei lanci', 'Manuel', 'C'),
  ('Approvazione e calendario dei lanci', 'Erica', 'I'),
  ('Approvazione e calendario dei lanci', 'Tino', 'I'),
  ('Sviluppo commerciale de I Pronti (Conad, punti vendita)', 'Luigi', 'A'),
  ('Sviluppo commerciale de I Pronti (Conad, punti vendita)', 'Domenico', 'R'),
  ('Sviluppo commerciale de I Pronti (Conad, punti vendita)', 'Erica', 'C'),
  ('Inserimento e affiancamento dei nuovi in cucina', 'Andrea Andreoletti', 'A'),
  ('Inserimento e affiancamento dei nuovi in cucina', 'Andrea Zavaglio', 'C'),
  ('Inserimento e affiancamento dei nuovi in sala', 'Luigi', 'A'),
  ('Inserimento e affiancamento dei nuovi in sala', 'Carla', 'R'),
  ('Inserimento e affiancamento dei nuovi in sala', 'Manuel', 'R'),
  ('Inserimento e affiancamento dei nuovi in sala', 'Francesco', 'C'),
  ('Manuale staff e procedure di sala', 'Manuel', 'A'),
  ('Manuale staff e procedure di sala', 'Carla', 'C'),
  ('Manuale staff e procedure di sala', 'Francesco', 'C'),
  ('Standard e procedure di cucina', 'Andrea Andreoletti', 'A'),
  ('Standard e procedure di cucina', 'Andrea Zavaglio', 'R'),
  ('Stand-up quotidiano', 'Erica', 'A'),
  ('Stand-up quotidiano', 'Andrea Andreoletti', 'R'),
  ('Stand-up quotidiano', 'Andrea Zavaglio', 'R'),
  ('Stand-up quotidiano', 'Manuel', 'R'),
  ('Stand-up quotidiano', 'Luigi', 'I'),
  ('Retrospettive e miglioramento continuo', 'Luigi', 'A'),
  ('Retrospettive e miglioramento continuo', 'Andrea Andreoletti', 'C'),
  ('Retrospettive e miglioramento continuo', 'Andrea Zavaglio', 'C'),
  ('Retrospettive e miglioramento continuo', 'Carla', 'C'),
  ('Retrospettive e miglioramento continuo', 'Domenico', 'C'),
  ('Retrospettive e miglioramento continuo', 'Erica', 'C'),
  ('Retrospettive e miglioramento continuo', 'Manuel', 'C'),
  ('Retrospettive e miglioramento continuo', 'Tino', 'C'),
  ('Manutenzioni', 'Tino', 'A'),
  ('Manutenzioni', 'Francesco', 'R'),
  ('Manutenzioni', 'Luigi', 'C'),
  ('Manutenzioni', 'Erica', 'I'),
  ('Creazione/modifica strumenti di gestione', 'Luigi', 'A'),
  ('Creazione/modifica strumenti di gestione', 'Erica', 'R'),
  ('Creazione/modifica strumenti di gestione', 'Filippo', 'C'),
  ('Formazione', 'Luigi', 'A'),
  ('Formazione', 'Carla', 'R'),
  ('Formazione', 'Filippo', 'C'),
  ('Software Gestionali in uso', 'Luigi', 'A'),
  ('Software Gestionali in uso', 'Filippo', 'R'),
  ('Software Gestionali in uso', 'Erica', 'C'),
  ('Controllo di Gestione', 'Luigi', 'A'),
  ('Controllo di Gestione', 'Erica', 'R'),
  ('Controllo di Gestione', 'Filippo', 'C'),
  ('Social', 'Francesco', 'A'),
  ('Social', 'Domenico', 'C'),
  ('Social', 'Filippo', 'C'),
  ('Social', 'Luigi', 'C'),
  ('Social', 'Manuel', 'I'),
  ('Acquisti ordinari e magazzino', 'Tino', 'A'),
  ('Acquisti ordinari e magazzino', 'Francesco', 'C'),
  ('Acquisti ordinari e magazzino', 'Erica', 'I'),
  ('Richieste extra e mancate vendite', 'Manuel', 'A'),
  ('Richieste extra e mancate vendite', 'Francesco', 'R'),
  ('Richieste extra e mancate vendite', 'Domenico', 'I'),
  ('Richieste extra e mancate vendite', 'Tino', 'I'),
  ('Nuovi Sviluppi Software', 'Luigi', 'A'),
  ('Nuovi Sviluppi Software', 'Filippo', 'R'),
  ('Nuovi Sviluppi Software', 'Andrea Andreoletti', 'C'),
  ('Nuovi Sviluppi Software', 'Andrea Zavaglio', 'C'),
  ('Nuovi Sviluppi Software', 'Carla', 'C'),
  ('Nuovi Sviluppi Software', 'Domenico', 'C'),
  ('Nuovi Sviluppi Software', 'Erica', 'C'),
  ('Nuovi Sviluppi Software', 'Francesco', 'C'),
  ('Nuovi Sviluppi Software', 'Manuel', 'C'),
  ('Nuovi Sviluppi Software', 'Tino', 'C'),
  ('Marketing', 'Luigi', 'A'),
  ('Marketing', 'Domenico', 'R'),
  ('Marketing', 'Filippo', 'C'),
  ('Marketing', 'Erica', 'I');
insert into public.raci (categoria, persona, lettera)
select c.id, p.name, x.lettera
from _raci x
  join public.categorie c on c.nome = x.cat_nome
  join public.people p on p.name = x.persona
where not (x.lettera = 'A' and exists (select 1 from public.raci r where r.categoria = c.id and r.lettera = 'A'))
on conflict do nothing;
drop table if exists _raci;
