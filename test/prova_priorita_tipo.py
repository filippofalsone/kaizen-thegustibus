import os,sys
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
import sys
from playwright.sync_api import sync_playwright
data=open(os.path.join(QUI,'dati_prova.json')).read();mock=open(os.path.join(QUI,'supabase_finto.js')).read()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    for path in ['app']:
        pg=b.new_page(viewport={'width':1280,'height':900});errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.add_init_script('window.__T='+data)
        pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
        pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
        pg.evaluate("ME.is_admin=true;V.statOpen=true;V.tab='andamento';V.fp='3';draw()");pg.wait_for_timeout(200)
        tid=pg.evaluate("S.tasks.find(t=>t.status=='aperta'&&t.story&&t.tipo=='Pianificata'&&t.prio!='Alta'&&t.categoria).id")
        pg.evaluate(f"taskForm(S.tasks.find(x=>x.id=='{tid}'))");pg.wait_for_timeout(200)
        pg.select_option('#dlg #fp','Alta');pg.evaluate('''$("fn").value="Perché: verificare che priorità e tipo si salvino bene.\\nChe cosa fare: Salvare il sotto-task dalla scheda Andamento.\\nÈ finito quando: priorità e tipo restano quelli scelti."''');pg.wait_for_timeout(300)
        print(path,'dialog ancora aperto:',pg.evaluate("$('dlg').open"),'V.fp:',pg.evaluate("V.fp"))
        pg.click('#dlg button.btn.p');pg.wait_for_timeout(400)
        r=pg.evaluate(f"(t=>[t.prio,t.tipo])(S.tasks.find(x=>x.id=='{tid}'))");print(' salvato:',r,'(atteso Alta, Pianificata)');print(' ERRORI',errs)
        if r!=['Alta','Pianificata']: print(' ERRORE: priorità o tipo non salvati come atteso');sys.exit(1)
        pg.close()
    b.close()
