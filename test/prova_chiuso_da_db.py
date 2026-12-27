# Prova: database, "chiusa da" (v2.27, script 30_chiuso_da.sql)
# Su un database vuoto (PGlite) con il file di installazione: chi chiude e quando li scrive il database,
# non si possono cambiare dopo, alla riapertura si cancellano; lo script 30 si riesegue e
# recupera chi e quando dallo storico senza cambiare "modificato il".
import os,sys,json,subprocess,tempfile
QUI=os.path.dirname(os.path.abspath(__file__));DB=os.path.normpath(os.path.join(QUI,'..','database'))
PGLITE=os.environ.get('PGLITE','/tmp/node_modules/@electric-sql/pglite/dist/index.js')
if not os.path.exists(PGLITE): print('PGlite non disponibile: prova saltata');sys.exit(0)
ko=[]
def ok(c,m):
    print(' ','✓' if c else '✗',m)
    if not c: ko.append(m)
js=os.path.join(tempfile.mkdtemp(),'c.mjs')
open(js,'w').write(f"""import {{ PGlite }} from '{PGLITE}';import fs from 'fs';const db=new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin; create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{{}}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
create publication supabase_realtime; create table auth.users(id uuid primary key, email text, last_sign_in_at timestamptz, created_at timestamptz, email_confirmed_at timestamptz, confirmed_at timestamptz);`);
await db.exec(fs.readFileSync('{QUI}/storage_finto.sql','utf8'));
const q=async s=>(await db.query(s)).rows;const R={{}};const io=e=>db.exec(`select set_config('request.jwt.claims','{{"email":"${{e}}"}}',false)`);
try{{
await db.exec(fs.readFileSync('{DB}/00_installazione_completa.sql','utf8'));
const S30=fs.readFileSync('{DB}/30_chiuso_da.sql','utf8');await db.exec(S30);
await io('marta@esempio.it');
await db.exec("insert into stories(id,title,owner) values('ST-01','Storia','Luca')");
await db.exec("insert into tasks(id,descr,story,owner) values('T1','Ordine','ST-01','Luca')");
await io('Marta@Esempio.it');
await db.exec("update tasks set status='fatta',done=current_date,chiuso_da='finto@x.it',chiuso_motivo='Non serve più' where id='T1'");
R.t1=(await q("select chiuso_da,chiuso_at is not null at,chiuso_motivo from tasks where id='T1'"))[0];
await io('luca@esempio.it');
await db.exec("update tasks set note='aggiunta',chiuso_da='luca@esempio.it',chiuso_motivo='altro' where id='T1'");
R.t1b=(await q("select chiuso_da,chiuso_motivo from tasks where id='T1'"))[0];
await db.exec("update tasks set status='aperta',done=null where id='T1'");
R.t1c=(await q("select chiuso_da,chiuso_at,chiuso_motivo from tasks where id='T1'"))[0];
await db.exec("update stories set phase='Chiusa' where id='ST-01'");
R.s1=(await q("select chiuso_da,chiuso_at is not null at from stories where id='ST-01'"))[0];
await db.exec("update stories set status='annullata' where id='ST-01'");
R.s1b=(await q("select chiuso_da from stories where id='ST-01'"))[0];
// recupero dallo storico: attività chiusa prima dello script, senza "chiuso da"
await db.exec("alter table tasks disable trigger user");
await db.exec("insert into tasks(id,descr,owner,status,done,updated_at) values('T2','Vecchio','Luca','fatta','2026-12-12','2026-12-12 10:00+00')");
await db.exec("alter table tasks enable trigger user");
await db.exec(`insert into storico(tabella,chiave,azione,chi,quando,prima,dopo) values
 ('tasks','T2','UPDATE','Anna@esempio.it','2026-12-11 09:00+00','{{"status":"aperta"}}','{{"status":"fatta"}}'),
 ('tasks','T2','UPDATE','anna@esempio.it','2026-12-11 12:00+00','{{"status":"fatta"}}','{{"status":"aperta"}}'),
 ('tasks','T2','UPDATE','paolo@esempio.it','2026-12-12 10:00+00','{{"status":"aperta"}}','{{"status":"fatta"}}')`);
const n0=(await q("select count(*)::int n from storico"))[0].n;
await db.exec(S30);await db.exec(S30);
R.t2=(await q("select chiuso_da,to_char(chiuso_at at time zone 'UTC','YYYY-MM-DD HH24:MI') at,to_char(updated_at at time zone 'UTC','YYYY-MM-DD HH24:MI') up from tasks where id='T2'"))[0];
R.storico_uguale=(await q("select count(*)::int n from storico"))[0].n==n0;
R.trigger=(await q("select count(*)::int n from pg_trigger where tgname='imposta_chiusura' and tgenabled='O'"))[0].n;
}}catch(e){{R.errore=e.message}}
console.log(JSON.stringify(R));process.exit(0)""")
out=subprocess.run(['node',js],capture_output=True,text=True,timeout=300).stdout.strip().splitlines()
R=json.loads(out[-1]) if out else {'errore':'nessuna risposta'}
ok('errore' not in R,'installazione e script 30 (due volte) senza errori '+str(R.get('errore','')))
if 'errore' not in R:
    ok(R['t1']['chiuso_da']=='marta@esempio.it' and R['t1']['at'],'alla chiusura il database scrive chi (dall\'accesso, non dall\'app) e quando')
    ok(R['t1']['chiuso_motivo']=='Non serve più','il motivo scritto da chi chiude resta')
    ok(R['t1b']=={'chiuso_da':'marta@esempio.it','chiuso_motivo':'Non serve più'},'chi, quando e motivo non si cambiano dopo la chiusura')
    ok(R['t1c']=={'chiuso_da':None,'chiuso_at':None,'chiuso_motivo':''},'riaprendo si cancellano')
    ok(R['s1']['chiuso_da']=='luca@esempio.it' and R['s1']['at'],'anche per le storie (fase «Chiusa»)')
    ok(R['s1b']['chiuso_da'] is None,'una storia annullata non risulta chiusa')
    ok(R['t2']['chiuso_da']=='paolo@esempio.it' and R['t2']['at']=='2026-12-12 10:00','dallo storico: l\'ultima chiusura, con chi e quando')
    ok(R['t2']['up']=='2026-12-12 10:00' and R['storico_uguale'],'il recupero non cambia «modificato il» e non scrive nello storico')
    ok(R['trigger']==2,'la regola è attiva su storie e sotto-task dopo il recupero')
print('ERRORI',ko);sys.exit(1 if ko else 0)
