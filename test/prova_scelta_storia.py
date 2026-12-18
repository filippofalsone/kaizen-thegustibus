# Prova: scelta della storia con ricerca, "Usate di recente" e "Le mie storie" (v2.18)
import os,sys,json
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
att=[s for s in data['stories'] if s['status']=='attiva' and s.get('phase')!='Chiusa' and not s.get('riservata') and not s.get('bozza')]
mia=[s for s in att if s['owner']=='Marta' or 'Marta' in (s.get('members') or [])]
altra=[s for s in att if s not in mia][0]
ko=[]
def ok(c,m):
    print(' ','✓' if c else '✗',m)
    if not c: ko.append(m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    for vw,vh,lab in [(1280,900,'pc'),(390,844,'tel')]:
        pg=b.new_page(viewport={'width':vw,'height':vh});errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.add_init_script('window.__T='+json.dumps(data))
        pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
        pg.goto(BASE+'index.html');pg.wait_for_timeout(1300);print(lab)
        pg.evaluate("taskForm(null)");pg.wait_for_timeout(200)
        ok(pg.evaluate("$('fs').hidden") and pg.is_visible('#fsbtn'),'al posto del menu c\'è il campo con la ricerca')
        pg.click('#fsbtn');pg.wait_for_timeout(150)
        ok(pg.is_visible('#fsq'),'si apre l\'elenco con il campo di ricerca')
        gr=pg.eval_on_selector_all('#fslist .catarea:not([hidden])','x=>x.map(e=>e.textContent)')
        ok('Le mie storie' in gr and 'Tutte le storie' in gr,f'gruppi in cima ({gr})')
        n=pg.eval_on_selector_all('#fslist .spopt[data-sg="m"]','x=>x.length')
        ok(n==len(mia),f'"Le mie storie" contiene le storie di Marta ({n} su {len(mia)})')
        cod=altra['id'].split('-')[-1]
        pg.fill('#fsq',cod);pg.wait_for_timeout(150)
        vis=pg.eval_on_selector_all('#fslist .spopt:not([hidden])','x=>x.map(e=>e.dataset.sv)')
        ok(altra['id'] in vis and len(set(vis))==len(vis),f'la ricerca per codice trova la storia ({cod} → {vis[:4]})')
        parola=[w for w in altra['title'].split() if len(w)>4][0][:5]
        pg.fill('#fsq',parola.lower());pg.wait_for_timeout(150)
        vis=pg.eval_on_selector_all('#fslist .spopt:not([hidden])','x=>x.map(e=>e.dataset.sv)')
        ok(altra['id'] in vis,f'la ricerca per parola del titolo trova la storia ("{parola}")')
        pg.click(f'#fslist .spopt[data-sv="{altra["id"]}"]:not([hidden])');pg.wait_for_timeout(150)
        ok(pg.evaluate("$('fs').value")==altra['id'] and altra['id'] in pg.inner_text('#fsbtn'),'scelta la storia, il modulo la usa')
        ok(pg.evaluate("$('fo').value")==altra['owner'],'come prima, il responsabile diventa quello della storia')
        pg.click('#fsbtn');pg.wait_for_timeout(100);pg.fill('#fsq','');pg.click('#fslist .spopt[data-sv="__new"]');pg.wait_for_timeout(150)
        ok(pg.evaluate("$('fs').value")=='__new' and pg.is_visible('#nsbox'),'"Crea una nuova storia" funziona ancora')
        pg.evaluate("$('dlg').close()")
        # usate di recente: dopo aver salvato un sotto-task in una storia
        pg.evaluate(f"S.tasks.push({{id:'tr1',desc:'r',story:'{altra['id']}',owner:ME.name,members:[],status:'aperta',created_at:'2099-01-01T00:00:00Z'}})")
        pg.evaluate("taskForm(null)");pg.wait_for_timeout(200)
        rec=pg.eval_on_selector_all('#fslist .spopt[data-sg="r"]','x=>x.map(e=>e.dataset.sv)')
        ok(rec[:1]==[altra['id']],f'"Usate di recente" mostra per prima l\'ultima storia usata ({rec})')
        pg.evaluate("$('dlg').close()")
        ok(not errs,'nessun errore nella pagina '+' '.join(errs))
        pg.close()
    b.close()
print('RISULTATO:','tutto ok ✅' if not ko else 'errori ❌ '+'; '.join(ko));sys.exit(1 if ko else 0)
