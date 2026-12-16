# Prova: filtro "Solo con allegati" nel Kaizen Plan (v2.16)
import os,sys,json
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
ok_t=[t for t in data['tasks'] if t.get('tipo')!='Promemoria' and not t.get('riservata') and not t.get('bozza')]
con=[ok_t[0],ok_t[5],ok_t[9]]
data['allegati']=[{'id':f'a{i}','tipo':'task','rif':t['id'],'nome':f'doc{i}.pdf','path':'x','mime':'application/pdf','size':1000,'created_at':'2026-12-16T10:00:00Z','caricato_da':'x'} for i,t in enumerate(con)]
ids=sorted(t['id'] for t in con)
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
        pg.evaluate("V.tab='plan';V.q='';V.day='';V.amb='tutte';V.per='next';V.sta='aperta';draw()");pg.wait_for_timeout(200)
        ok(bool(pg.query_selector('#alf')),'casella "Solo con allegati" presente')
        prima=pg.eval_on_selector_all('#body .card','x=>x.length')
        pg.check('#alf');pg.wait_for_timeout(250)
        vis=sorted(pg.evaluate("[...document.querySelectorAll('#body .card .t')].map(e=>e.dataset.edit)"))
        ok(vis==ids,f'si vedono solo i sotto-task con allegati ({len(vis)} su {prima})')
        ok(pg.eval_on_selector_all('#body .card','x=>x.every(c=>c.querySelector(".altap"))'),'ogni riga ha la graffetta')
        ok(pg.evaluate("$('per').disabled") and pg.evaluate("V.sta")=='tutte','periodo ignorato e stato su Tutte')
        ok('on' in pg.get_attribute('.alfl','class'),'filtro evidenziato quando è attivo')
        pg.click('#body .altap');pg.wait_for_timeout(200)
        ok(pg.evaluate("document.getElementById('aldlg').open"),'la graffetta apre gli allegati')
        pg.evaluate("document.getElementById('aldlg').close()")
        pg.uncheck('#alf');pg.wait_for_timeout(250)
        ok(pg.eval_on_selector_all('#body .card','x=>x.length')>len(ids),'togliendo la spunta tornano tutti')
        ok(not errs,'nessun errore nella pagina '+' '.join(errs))
        pg.close()
    b.close()
print('RISULTATO:','tutto ok ✅' if not ko else 'errori ❌ '+'; '.join(ko));sys.exit(1 if ko else 0)
