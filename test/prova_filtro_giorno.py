import os,sys
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=open(os.path.join(QUI,'dati_prova.json')).read();mock=open(os.path.join(QUI,'supabase_finto.js')).read()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    for vw,vh,lab in [(1280,900,'pc'),(390,844,'tel')]:
        pg=b.new_page(viewport={'width':vw,'height':vh});errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append('console:'+m.text))
        pg.add_init_script('window.__T='+data)
        pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
        pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
        pg.evaluate("ME.is_admin=true;V.amb='tutte';V.tab='plan';draw()");pg.wait_for_timeout(200)
        # giorno con più chiusure nei dati di prova
        D=pg.evaluate("(()=>{const c={};S.tasks.filter(t=>t.status=='fatta').forEach(t=>c[t.done]=(c[t.done]||0)+1);return Object.entries(c).sort((a,b)=>b[1]-a[1])[0][0]})()")
        pg.fill('#dayf',D);pg.dispatch_event('#dayf','change');pg.wait_for_timeout(250)
        print(lab,'giorno',D,'|',pg.inner_text('.daysum').replace('\n',' '))
        exp=pg.evaluate(f"S.tasks.filter(t=>(t.status=='fatta'&&dayIn(t.done,'{D}'))||dayIn(locDay(t.created_at),'{D}')||(t.status=='aperta'&&dayIn(t.due,'{D}'))).length")
        print(' righe attese',exp,'stato',pg.evaluate("V.sta"))
        pg.select_option('#tpf','Imprevisto');pg.wait_for_timeout(200);print(' solo imprevisti:',pg.inner_text('.daysum').replace('\n',' ')[:160])
        pg.click('[data-dayk="done"]');pg.wait_for_timeout(200);print(' chip chiuse on:',pg.eval_on_selector('[data-dayk="done"]','e=>e.className'))
        pg.click('#dayx');pg.wait_for_timeout(200);print(' tolto:',pg.query_selector('.daysum') is None,pg.evaluate("V.sta"))
        pg.select_option('#tpf','');pg.wait_for_timeout(100)
        d,m=D[8:],D[5:7]
        pg.fill('#q',f'{d}/{m}');pg.wait_for_timeout(500);print(' scritto nella ricerca:',pg.inner_text('.daysum').split('\n')[0])
        pg.fill('#q','ieri');pg.wait_for_timeout(500);print(' ieri:',pg.inner_text('.daysum').split('\n')[0])
        pg.click('#qx');pg.wait_for_timeout(200)
        pg.click('[data-dayq]');pg.wait_for_timeout(200);print(' chip Ieri:',pg.evaluate("V.day"),pg.eval_on_selector('[data-dayq]','e=>e.className'))
        print(' ERRORI',errs);pg.close()
    b.close()
