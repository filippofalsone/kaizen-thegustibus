# Prova: pulsante «📚 Manuali operativi (Kaizen Docs)» (v2.32) sotto il proprio nome, verso docs/ (stesso accesso).
import os,sys,json
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
ko=[]
def ok(c,m):
    print(' ','✓' if c else '✗',m)
    if not c: ko.append(m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844});err=[]
    pg.on('pageerror',lambda e:err.append(str(e)))
    pg.add_init_script('window.__T='+json.dumps(data))
    pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
    pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
    l=pg.locator('#todocs')
    ok(l.count()==1 and 'Kaizen Docs' in l.inner_text(),'sotto il nome c\'è il pulsante dei manuali operativi')
    ok(pg.evaluate("new URL(document.getElementById('todocs').href).pathname.endsWith('/app/docs/')"),'porta alla cartella docs/ accanto all\'app (prova e produzione)')
    ok(pg.evaluate("document.querySelectorAll('[id]').length===new Set([...document.querySelectorAll('[id]')].map(e=>e.id)).size"),'nessun id doppio')
    ok(not err,'nessun errore nella pagina '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
