import os,sys
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=open(os.path.join(QUI,'dati_prova.json')).read();mock=open(os.path.join(QUI,'supabase_finto.js')).read()
ko=[]
def ok(c,msg):
    print(' ','✓' if c else '✗',msg)
    if not c: ko.append(msg)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    for vw,vh,lab in [(1280,900,'pc'),(390,844,'tel')]:
        pg=b.new_page(viewport={'width':vw,'height':vh});errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.add_init_script('window.__T='+data)
        pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
        pg.goto(BASE+'index.html');pg.wait_for_timeout(1300);print(lab)
        pg.evaluate("V.tab='plan';V.amb='tutte';draw()")
        tid=pg.evaluate("S.tasks.find(t=>t.status=='aperta'&&t.story&&t.tipo&&t.categoria).id")
        # 1) descrizione corta -> avviso, il modulo resta aperto
        pg.evaluate(f"taskForm(S.tasks.find(x=>x.id=='{tid}'))");pg.wait_for_timeout(200)
        pg.fill('#fn','Comunicata a tutti.');pg.click('#dlg button.btn.p:not([type=button])');pg.wait_for_timeout(300)
        ok(pg.evaluate("!!document.getElementById('dscdlg')&&document.getElementById('dscdlg').open"),'avviso mostrato con descrizione corta')
        ok(pg.evaluate("$('dlg').open"),'il modulo resta aperto')
        ok('troppo breve' in pg.inner_text('#dscdlg') and 'mancano le parti' in pg.inner_text('#dscdlg'),'avviso spiega cosa manca')
        # 2) Completa con la traccia -> traccia inserita, testo originale conservato
        pg.click('#dscgo');pg.wait_for_timeout(200);v=pg.input_value('#fn')
        ok('Perché:' in v and 'Che cosa fare:' in v and 'Comunicata a tutti.' in v,'traccia inserita e testo conservato')
        # 3) traccia completata bene -> salva senza avviso
        pg.fill('#fn',"Perché: i referenti devono conoscere la matrice RACI aggiornata.\nChe cosa fare: Inviare la RACI approvata a tutti i referenti.\nÈ finito quando: tutti hanno confermato la ricezione.")
        pg.click('#dlg button.btn.p:not([type=button])');pg.wait_for_timeout(300)
        ok(not pg.evaluate("$('dlg').open"),'descrizione completa: salvato senza avviso')
        # 4) Salva comunque
        pg.evaluate(f"taskForm(S.tasks.find(x=>x.id=='{tid}'))");pg.wait_for_timeout(200)
        pg.fill('#fn','Fatto.');pg.click('#dlg button.btn.p:not([type=button])');pg.wait_for_timeout(300)
        pg.click('#dscsv');pg.wait_for_timeout(300)
        ok(not pg.evaluate("$('dlg').open") and pg.evaluate(f"S.tasks.find(x=>x.id=='{tid}').note")=='Fatto.','"Salva comunque" salva il testo così com\'è')
        # 5) storia: avviso con le domande della storia
        sid=pg.evaluate("S.stories.find(s=>s.status=='attiva').id")
        pg.evaluate(f"V.tab='storie';draw();storyForm(st('{sid}'))");pg.wait_for_timeout(200)
        pg.fill('#sg','Fare meglio.');pg.click('#dlg button.btn.p:not([type=button])');pg.wait_for_timeout(300)
        ok('Che cosa vogliamo ottenere' in pg.inner_text('#dscdlg'),'storia: avviso con le domande della storia')
        if lab=='tel': pg.screenshot(path='/tmp/dsc_tel.png')
        pg.click('#dscsv');pg.wait_for_timeout(300);ok(not pg.evaluate("$('dlg').open"),'storia: salva comunque')
        print('  ERRORI',errs);pg.close()
    b.close()
if ko: print(' ERRORE:',ko);sys.exit(1)
