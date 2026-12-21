# Prova: un sotto-task chiuso con "Segna come fatto" (minuti + migliorabile) resta chiuso
# anche se nello stesso momento arriva un aggiornamento da un collega (v2.20).
# Prima il ricaricamento dei dati poteva sostituire l'elenco mentre la finestra era aperta:
# la chiusura finiva su una copia vecchia e andava persa ("a volte il task non si chiude").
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
    for caso in ['finestra aperta durante il ricaricamento','ricaricamento mentre si sceglie il migliorabile']:
        pg=b.new_page(viewport={'width':390,'height':844});err=[]
        pg.on('pageerror',lambda e:err.append(str(e)))
        pg.add_init_script('window.__T='+json.dumps(data))
        pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
        pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
        pg.evaluate("V.tab='plan';V.me=ME.name;draw()");pg.wait_for_timeout(200)
        tid=pg.evaluate("(S.tasks.find(t=>t.owner==ME.name&&t.status=='aperta'&&document.querySelector('[data-done=\"'+t.id+'\"]'))||{}).id")
        # rete lenta: la risposta del database (letta subito) arriva dopo 1,5 secondi, come su un telefono
        pg.evaluate("const of=fetchAll;window.fetchAll=fetchAll=async(...a)=>{const x=JSON.parse(JSON.stringify(await of(...a)));await new Promise(r=>setTimeout(r,1500));return x}")
        if caso.startswith('finestra'):
            pg.evaluate("remote()");pg.wait_for_timeout(700)      # il ricaricamento è partito
            pg.click(f'[data-done="{tid}"]');pg.wait_for_timeout(100)
        else:
            pg.click(f'[data-done="{tid}"]');pg.wait_for_timeout(100)
            pg.evaluate("remote()")                               # arriva una modifica di un collega
        pg.click('[data-qmv="30"]');pg.select_option('#qmig','SI');pg.wait_for_timeout(300)
        pg.click('#frm button.btn.p');pg.wait_for_timeout(6000)
        st=pg.evaluate(f"(S.tasks.find(t=>t.id=={json.dumps(tid)})||{{}}).status")
        db=pg.evaluate(f"(async()=>{{const r=await sb.from('tasks').select('*').range(0,99999);const x=(r.data||[]).find(t=>t.id=={json.dumps(tid)});return x&&{{status:x.status,minuti:x.minuti,migliorabile:x.migliorabile}}}})()")
        print(caso)
        ok(st=='fatta','il sotto-task risulta fatto nell\'app ('+str(st)+')')
        ok(db and db.get('status')=='fatta' and db.get('migliorabile')=='SI' and db.get('minuti')==30,'ed è salvato fatto, migliorabile, 30 minuti nel database ('+json.dumps(db)+')')
        # un'altra modifica qualsiasi subito dopo: non deve riaprire il sotto-task nel database
        pg.evaluate(f"(()=>{{const o=S.tasks.find(t=>t.id!={json.dumps(tid)}&&t.owner==ME.name&&t.status=='aperta');o.note='altra modifica';save()}})()");pg.wait_for_timeout(800)
        db2=pg.evaluate(f"(async()=>{{const r=await sb.from('tasks').select('*').range(0,99999);const x=(r.data||[]).find(t=>t.id=={json.dumps(tid)});return x&&x.status}})()")
        ok(db2=='fatta','dopo un\'altra modifica resta fatto nel database ('+str(db2)+')')
        ok(not err,'nessun errore '+' | '.join(err[:2]))
        if caso.startswith('ricaricamento'):
            # riaprire un sotto-task fatto chiede conferma
            # la spunta del sotto-task (come nella scheda del Kaizen Plan con il filtro "Fatte")
            pg.evaluate(f"(()=>{{const b=document.createElement('button');b.type='button';b.className='ck';b.dataset.done={json.dumps(tid)};b.textContent='✓';document.getElementById('body').prepend(b)}})()")
            vis=pg.locator(f'[data-done="{tid}"]').count()>0
            if vis:
                pg.click(f'[data-done="{tid}"] >> nth=0');pg.wait_for_timeout(300)
                ok(pg.evaluate("$('dlg').open") and 'Riaprire il sotto-task?' in pg.inner_text('#frm'),'cliccando la spunta di un sotto-task fatto l\'app chiede conferma')
                pg.click('#cx');pg.wait_for_timeout(400)
                ok(pg.evaluate(f"S.tasks.find(t=>t.id=={json.dumps(tid)}).status")=='fatta','"No, resta fatto": il sotto-task resta fatto')
                pg.evaluate(f"(()=>{{const b=document.createElement('button');b.type='button';b.dataset.done={json.dumps(tid)};document.getElementById('body').prepend(b)}})()")
                pg.click(f'[data-done="{tid}"] >> nth=0');pg.wait_for_timeout(300);pg.click('#riap');pg.wait_for_timeout(600)
                ok(pg.evaluate(f"S.tasks.find(t=>t.id=={json.dumps(tid)}).status")=='aperta','"Riapri": il sotto-task torna da fare')
            else: ok(False,'spunta del sotto-task fatto non visibile nella lista')
        pg.close()
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
