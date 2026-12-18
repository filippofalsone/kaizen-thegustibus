# Prova: il backup scaricato dall'app si ripristina senza errori (v2.17)
# Scarica il backup con dati anonimi (con impostazioni, allegati, appuntamenti e proposte),
# lo esegue su un database nuovo e poi di nuovo sopra se stesso (PGlite), e controlla i numeri.
import os,sys,json,subprocess,tempfile,zipfile,shutil
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
PGLITE=os.environ.get('PGLITE','/tmp/node_modules/@electric-sql/pglite/dist/index.js')
if not os.path.exists(PGLITE): print('PGlite non disponibile: prova saltata');sys.exit(0)
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
t0=data['tasks'][0]['id'];s0=data['stories'][0]['id']
data['impostazioni']=[{'chiave':'capacita_base','valore':15},{'chiave':'chiusura_retro','valore':'17:30'},{'chiave':'notifiche_admin','valore':True},{'chiave':'tipo_obbligatorio','valore':True}]
data['allegati']=[{'id':'00000000-0000-4000-8000-000000000001','tipo':'task','rif':t0,'nome':'doc.pdf','path':'x/doc.pdf','mime':'application/pdf','size':10,'caricato_da':'utente9@esempio.it','created_at':'2026-12-10T10:00:00Z'}]
data['appuntamenti']=[{'id':'00000000-0000-4000-8000-000000000002','tipo':'story','rif':s0,'inizio':'2026-12-20T10:00:00Z','durata':60,'titolo':'Riunione','luogo':'','invitati':['Anna'],'creato_da':'utente9@esempio.it','created_at':'2026-12-10T10:00:00Z'}]
data['proposte_ia']=[{'id':'00000000-0000-4000-8000-000000000003','tipo':'task','rif':t0,'testo_originale':'x','testo_proposto':'Perché: a\nChe cosa fare: Fare b\nQuando è finito: c','problemi':'breve','stato':'nuova','creata_at':'2026-12-10T10:00:00Z','deciso_at':None,'deciso_da':None}]
data['storico']=[{'id':i+1,'tabella':'tasks','chiave':t['id'],'azione':'INSERT','chi':None,'quando':'2026-12-02T10:00:00Z','prima':None,'dopo':{'id':t['id']}} for i,t in enumerate(data['tasks'][:5])]
ko=[]
def ok(c,m):
    print(' ','✓' if c else '✗',m)
    if not c: ko.append(m)
tmp=tempfile.mkdtemp()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':1280,'height':900},accept_downloads=True)
    pg.add_init_script('window.__T='+json.dumps(data))
    pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
    pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
    pg.evaluate("ME.is_admin=true")
    with pg.expect_download() as d: pg.evaluate("backup(document.createElement('button'))")
    f=os.path.join(tmp,d.value.suggested_filename);d.value.save_as(f)
    b.close()
parti=[f]
if f.endswith('.zip'):
    z=zipfile.ZipFile(f);parti=[]
    for n in sorted(z.namelist()):
        if n.endswith('.sql'):z.extract(n,tmp);parti.append(os.path.join(tmp,n))
testo=''.join(open(x,encoding='utf-8').read() for x in parti)
ok("'::jsonb" in testo.split('-- impostazioni')[1].split('\n--')[0] if '-- impostazioni' in testo else False,'impostazioni scritte come JSON')
ok('alter table public.allegati disable trigger user' in testo and 'alter table public.proposte_ia disable trigger user' in testo,'registri sospesi anche per allegati e proposte')
js=os.path.join(tmp,'r.mjs');DB=os.path.normpath(os.path.join(QUI,'..','database'))
open(js,'w').write(f"""import {{ PGlite }} from '{PGLITE}';import fs from 'fs';const db=new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin; create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{{}}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
create publication supabase_realtime; create table auth.users(id uuid primary key, email text, last_sign_in_at timestamptz, created_at timestamptz, email_confirmed_at timestamptz, confirmed_at timestamptz);
grant usage on schema auth to anon, authenticated;`);
await db.exec(fs.readFileSync('/tmp/storage_stub.sql','utf8'));await db.exec(fs.readFileSync('{DB}/00_installazione_completa.sql','utf8'));
const P={json.dumps(parti)};
for(let g=0;g<2;g++)for(const f of P){{try{{await db.exec(fs.readFileSync(f,'utf8'))}}catch(e){{console.log('ERRORE',f,e.message);process.exit(1)}}}}
const r=(await db.query("select (select count(*) from storico) st,(select max(id) from storico) mx,(select count(*) from impostazioni) i,(select count(*) from allegati) a,(select count(*) from proposte_ia) p,(select count(*) from tasks) t")).rows[0];console.log(JSON.stringify(r));""")
if not os.path.exists('/tmp/storage_stub.sql'): print('stub storage mancante: prova saltata');sys.exit(0)
out=subprocess.run(['node',js],capture_output=True,text=True)
print(' ',out.stdout.strip()[:300],out.stderr.strip()[:300])
try: r=json.loads(out.stdout.strip().splitlines()[-1])
except Exception: r={}
ok(bool(r) and 'ERRORE' not in out.stdout,'ripristino eseguito due volte senza errori')
ok(r.get('st')==5 and r.get('mx')==5,f"storico identico al backup, nessuna riga in più ({r.get('st')}, ultima {r.get('mx')})")
ok(r.get('i')==4 and r.get('a')==1 and r.get('p')==1 and r.get('t')==len(data['tasks']),'impostazioni, allegati, proposte e sotto-task ripristinati')
shutil.rmtree(tmp,ignore_errors=True)
print('RISULTATO:','tutto ok ✅' if not ko else 'errori ❌ '+'; '.join(ko));sys.exit(1 if ko else 0)
