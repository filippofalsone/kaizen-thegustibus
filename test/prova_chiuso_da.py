# Prova: «chiusa da» (v2.27). Chi chiude un task o una storia al posto del responsabile
# deve scegliere un motivo; la scheda mostra «chiuso da Nome il gg/mm/aaaa ore hh.mm · motivo»;
# il responsabile lo trova nelle Novità; riaprendo si cancella; chi chiude il suo non vede niente di nuovo.
import os,sys,json
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
ko=[]
def ok(c,m):
    print(' ','✓' if c else '✗',m)
    if not c: ko.append(m)
def spunta(pg,tid):
    pg.evaluate(f"(()=>{{const b=document.createElement('button');b.type='button';b.dataset.done={json.dumps(tid)};document.getElementById('body').prepend(b)}})()")
    pg.click(f'[data-done="{tid}"] >> nth=0');pg.wait_for_timeout(250)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':1280,'height':900});err=[]
    pg.on('pageerror',lambda e:err.append(str(e)))
    pg.add_init_script('window.__T='+json.dumps(data))
    pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
    pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
    pg.evaluate("V.tab='plan';V.me=ME.name;draw()");pg.wait_for_timeout(200)
    altro=pg.evaluate("(S.tasks.find(t=>t.status=='aperta'&&t.owner&&t.owner!=ME.name&&t.owner!='Tutti')||{}).id")
    mio=pg.evaluate("(S.tasks.find(t=>t.status=='aperta'&&t.owner==ME.name)||{}).id")
    resp=pg.evaluate(f"S.tasks.find(t=>t.id=={json.dumps(altro)}).owner")
    # 1. task di un altro: motivo obbligatorio
    spunta(pg,altro)
    ok(pg.locator('#chmot').is_visible() and resp in pg.inner_text('#chmot'),'chiudendo il task di un altro compare «Stai chiudendo al posto di …: perché?»')
    pg.click('[data-qmv="30"]');pg.select_option('#qmig','NO');pg.click('#frm button.btn.p');pg.wait_for_timeout(200)
    ok(pg.evaluate("$('dlg').open") and pg.locator('#chmerr').is_visible(),'senza motivo non si chiude')
    pg.click('[data-chm=""]');ok(pg.locator('#chmv').is_visible(),'«Altro…» apre la riga da scrivere')
    pg.click('[data-chm="Non serve più"]');pg.click('#frm button.btn.p');pg.wait_for_timeout(400)
    t=pg.evaluate(f"S.tasks.find(t=>t.id=={json.dumps(altro)})")
    ok(t['status']=='fatta' and t['minuti']==30 and t['migliorabile']=='NO','chi chiude mette minuti e migliorabile')
    ok(t['chiuso_motivo']=='Non serve più' and t['chiuso_da']==pg.evaluate("ME.email.toLowerCase()") and t['chiuso_at'],'si salvano chi, quando e il motivo')
    tag=pg.evaluate(f"(()=>{{const x=document.createElement('div');x.innerHTML=chiusoTag(S.tasks.find(t=>t.id=={json.dumps(altro)}),'t');return x.innerText}})()")
    ok(tag.startswith('chiuso da '+pg.evaluate("ME.name")+' il ') and ' ore ' in tag and 'motivo: Non serve più' in tag,'sulla scheda: «chiuso da Nome il gg/mm/aaaa ore hh.mm · motivo» ('+tag+')')
    ok('/2026 ore ' in tag or '/20' in tag,'data con l\'anno intero')
    pg.evaluate("V.tab='plan';V.pf='tutte';draw()");pg.wait_for_timeout(150)
    db=pg.evaluate(f"(async()=>{{const r=await sb.from('tasks').select('*').range(0,99999);const x=(r.data||[]).find(t=>t.id=={json.dumps(altro)});return x&&{{m:x.chiuso_motivo,a:x.chiuso_at,d:x.chiuso_da}}}})()")
    ok(db and db['m']=='Non serve più' and db['a'],'inviato al database ('+json.dumps(db)+')')
    # 2. riaprire: si cancella
    spunta(pg,altro);pg.click('#riap');pg.wait_for_timeout(300)
    t=pg.evaluate(f"S.tasks.find(t=>t.id=={json.dumps(altro)})")
    ok(t['status']=='aperta' and not t['chiuso_da'] and not t['chiuso_motivo'],'riaprendo «chiuso da» e motivo si cancellano')
    # 3. il proprio task: nessun motivo, nessuna scritta
    spunta(pg,mio)
    ok(pg.locator('#chmot').count()==0,'chiudendo il proprio task non c\'è il motivo')
    pg.click('[data-qmv="15"]');pg.select_option('#qmig','SI');pg.click('#frm button.btn.p');pg.wait_for_timeout(300)
    ok(pg.evaluate(f"chiusoTag(S.tasks.find(t=>t.id=={json.dumps(mio)}),'t')")=='','chi chiude il suo: nessuna scritta in più')
    # 4. Novità del responsabile
    nv=pg.evaluate(f"""(()=>{{const t=S.tasks.find(t=>t.id=={json.dumps(mio)});t.chiuso_da='qualcuno@esempio.it';t.chiuso_at=new Date().toISOString();t.chiuso_motivo='Era un doppione';t.updated_by='qualcuno@esempio.it';t.updated_at=new Date().toISOString();
      return novita(ME).filter(o=>o.id==t.id).map(o=>o.txt)}})()""")
    ok(len(nv)==1 and 'ha chiuso il tuo task' in nv[0] and 'Motivo: Era un doppione' in nv[0] and ' ore ' in nv[0],'il responsabile lo trova nelle Novità, una volta sola, con il motivo')
    # 5. storia di un altro chiusa dal modulo
    sid=pg.evaluate("(()=>{const s=S.stories.find(s=>s.status=='attiva'&&s.phase!='Chiusa'&&s.owner&&s.owner!=ME.name&&s.owner!='Tutti');S.tasks.filter(t=>t.story==s.id&&t.status=='aperta').forEach(t=>t.status='fatta');return s.id})()")
    pg.evaluate(f"ME.is_admin=true;dsControlla=()=>true;storyForm(S.stories.find(s=>s.id=={json.dumps(sid)}))");pg.wait_for_timeout(250)
    ok(pg.locator('#chmot').count()==1 and not pg.locator('#chmot').is_visible(),'storia di un altro: il motivo compare solo scegliendo «Chiusa»')
    pg.select_option('#sp','Chiusa');pg.wait_for_timeout(100)
    ok(pg.locator('#chmot').is_visible(),'scelta la fase «Chiusa» compare il motivo')
    pg.click('#frm button.btn.p');pg.wait_for_timeout(200)
    ok(pg.evaluate("$('dlg').open"),'senza motivo la storia non si chiude')
    pg.click('[data-chm=""]');pg.fill('#chmv','Obiettivo raggiunto dal team');pg.fill('#ses','Che cosa abbiamo ottenuto: tutto\nChe cosa resta aperto: niente');pg.click('[data-esr="raggiunto"]');pg.click('#frm button.btn.p');pg.wait_for_timeout(300)
    s=pg.evaluate(f"S.stories.find(s=>s.id=={json.dumps(sid)})")
    ok(s['phase']=='Chiusa' and s['chiuso_motivo']=='Obiettivo raggiunto dal team','storia chiusa con il motivo scritto')
    pg.evaluate("V.tab='storie';V.sAmb='chiuse';draw()");pg.wait_for_timeout(200)
    ok('chiusa da '+pg.evaluate("ME.name") in pg.inner_text('#body'),'sulla scheda della storia: «chiusa da …»')
    ok(not err,'nessun errore '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
