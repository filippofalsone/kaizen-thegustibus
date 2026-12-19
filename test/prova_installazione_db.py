# Prova: il file di installazione del database (v2.19, forma unica)
# Si esegue due volte su un database vuoto (PGlite) e si controlla che:
# ci siano tutte le tabelle con le regole di accesso attive, chi non ha fatto l'accesso
# non abbia permessi, ci siano le 45 attività, la Matrice RACI si colleghi alle persone
# e che rieseguirlo non cambi i dati già presenti.
import os,sys,json,subprocess,tempfile,re
QUI=os.path.dirname(os.path.abspath(__file__));DB=os.path.normpath(os.path.join(QUI,'..','database'))
PGLITE=os.environ.get('PGLITE','/tmp/node_modules/@electric-sql/pglite/dist/index.js')
if not os.path.exists(PGLITE): print('PGlite non disponibile: prova saltata');sys.exit(0)
F=os.path.join(DB,'00_installazione_completa.sql');testo=open(F,encoding='utf-8').read()
# i nomi delle persone si prendono dal file stesso: nessun dato nel test
nomi=sorted(set(re.findall(r"^  \('[^']*', '([^']+)', '[RACI]'\)",testo,re.M)))
ko=[]
def ok(c,m):
    print(' ','✓' if c else '✗',m)
    if not c: ko.append(m)
js=os.path.join(tempfile.mkdtemp(),'i.mjs')
open(js,'w').write(f"""import {{ PGlite }} from '{PGLITE}';import fs from 'fs';const db=new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin; create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{{}}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
create publication supabase_realtime; create table auth.users(id uuid primary key, email text, last_sign_in_at timestamptz, created_at timestamptz, email_confirmed_at timestamptz, confirmed_at timestamptz);`);
await db.exec(fs.readFileSync('{QUI}/storage_finto.sql','utf8'));
const F=fs.readFileSync('{F}','utf8');const q=async s=>(await db.query(s)).rows;const R={{}};
try{{await db.exec(F);await db.exec(F)}}catch(e){{console.log(JSON.stringify({{errore:e.message}}));process.exit(0)}}
R.tabelle=(await q("select count(*)::int n from pg_tables where schemaname='public'"))[0].n;
R.senza_rls=(await q("select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity")).map(r=>r.relname);
R.anon=(await q("select count(*)::int n from information_schema.role_table_grants where table_schema='public' and grantee='anon'"))[0].n;
R.svuota=(await q("select count(*)::int n from information_schema.role_table_grants where table_schema='public' and grantee='authenticated' and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER')"))[0].n;
R.categorie=(await q("select count(*)::int n from categorie"))[0].n;
R.realtime=(await q("select count(*)::int n from pg_publication_tables where pubname='supabase_realtime'"))[0].n;
R.spazio=(await q("select count(*)::int n from storage.buckets where id='allegati' and not public"))[0].n;
const nomi={json.dumps(nomi)};
await db.exec("insert into people(name,email,active) values "+nomi.map((n,i)=>`('${{n}}','persona${{i}}@esempio.it',true)`).join(','));
await db.exec(F);
R.raci=(await q("select count(*)::int n from raci"))[0].n;R.raci_a=(await q("select count(*)::int n from raci where lettera='A'"))[0].n;
await db.exec("delete from raci where lettera='I'");await db.exec(F);
R.raci_dopo=(await q("select count(*)::int n from raci"))[0].n;R.raci_i=(await q("select count(*)::int n from raci where lettera='I'"))[0].n;
await db.exec("update categorie set nome='Nome cambiato' where id='C01'; update impostazioni set valore='20'::jsonb where chiave='capacita_base'");
await db.exec(F);
R.nome=(await q("select nome from categorie where id='C01'"))[0].nome;R.cap=(await q("select valore::text v from impostazioni where chiave='capacita_base'"))[0].v;
console.log(JSON.stringify(R));""")
out=subprocess.run(['node',js],capture_output=True,text=True,timeout=300)
try: r=json.loads(out.stdout.strip().splitlines()[-1])
except Exception: r={'errore':(out.stdout+out.stderr)[-500:]}
print(' ',json.dumps(r,ensure_ascii=False)[:400])
ok('errore' not in r,'installazione eseguita due volte senza errori '+str(r.get('errore',''))[:200])
ok(r.get('tabelle')==16,f"16 tabelle ({r.get('tabelle')})")
ok(r.get('senza_rls')==[],f"regole di accesso attive su tutte le tabelle ({r.get('senza_rls')})")
ok(r.get('anon')==0,'chi non ha fatto l\'accesso non ha permessi sulle tabelle')
ok(r.get('svuota')==0,'gli utenti collegati non possono svuotare tabelle')
ok(r.get('categorie')==45,f"45 attività ({r.get('categorie')})")
ok(r.get('realtime')==4 and r.get('spazio')==1,'aggiornamenti in tempo reale e spazio file privato')
ok(len(nomi)==10 and r.get('raci')==193 and r.get('raci_a')==45,f"Matrice RACI collegata alle persone ({r.get('raci')} lettere, {r.get('raci_a')} referenti)")
ok(r.get('nome')=='Nome cambiato' and r.get('cap')=='20','rieseguire non cambia attività e impostazioni modificate')
ok(r.get('raci_i')==36 and r.get('raci_dopo')==193,'rieseguire rimette solo le lettere mancanti')
print('ERRORI',ko);sys.exit(1 if ko else 0)
