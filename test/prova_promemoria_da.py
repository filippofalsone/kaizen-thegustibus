# Prova: «→ Promemoria» (v2.30) – un task o una storia usati come calendario si annullano e diventano
# un promemoria per il responsabile; nel task/storia resta scritto.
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
    pg.evaluate("ME.is_admin=true;dsControlla=()=>true;draw()")
    # task
    t=pg.evaluate("(()=>{const t=S.tasks.find(t=>t.status=='aperta'&&t.owner&&t.owner!='Tutti'&&t.owner!=ME.name&&t.due);return{id:t.id,owner:t.owner,desc:t.desc,due:t.due}})()")
    n0=pg.evaluate("(S.pm||[]).length")
    pg.evaluate(f"taskForm(S.tasks.find(x=>x.id=={json.dumps(t['id'])}))");pg.wait_for_timeout(250)
    ok(pg.locator('#topm').count()==1,'nel task aperto c\'è «→ Promemoria»')
    pg.click('#topm');pg.wait_for_timeout(250)
    ok('Trasformare il task in promemoria?' in pg.inner_text('#frm') and t['owner'] in pg.inner_text('#frm'),'chiede conferma e dice per chi sarà il promemoria')
    pg.click('#cx');pg.wait_for_timeout(100)
    ok(pg.evaluate(f"S.tasks.find(x=>x.id=={json.dumps(t['id'])}).status")=='aperta','annullando non cambia niente')
    pg.evaluate(f"taskForm(S.tasks.find(x=>x.id=={json.dumps(t['id'])}))");pg.wait_for_timeout(250);pg.click('#topm');pg.wait_for_timeout(250);pg.click('#pmok');pg.wait_for_timeout(300)
    x=pg.evaluate(f"S.tasks.find(x=>x.id=={json.dumps(t['id'])})")
    pm=pg.evaluate("S.pm[S.pm.length-1]")
    ok(x['status']=='annullata' and 'trasformato in promemoria per '+t['owner'] in x['note'],'il task è annullato e nella nota c\'è scritto')
    ok(pg.evaluate("(S.pm||[]).length")==n0+1 and pm['owner']==t['owner'] and pm['desc']==t['desc'] and pm['due']==t['due'] and pm['tipo']=='Promemoria','nasce il promemoria per il responsabile, con la stessa data')
    ok(t['id'] in pm['note'],'il promemoria ricorda da quale task viene')
    pg.evaluate(f"V.tab='andamento';V.me={json.dumps(t['owner'])};draw()");pg.wait_for_timeout(250)
    ok(t['desc'] in pg.inner_text('.pmbox') and 'dal task '+t['id'] in pg.inner_text('.pmbox'),'il responsabile lo vede in «I miei promemoria»')
    # storia
    s=pg.evaluate("(()=>{const s=S.stories.find(s=>s.status=='attiva'&&s.phase!='Chiusa'&&S.tasks.some(t=>t.story==s.id&&t.status=='aperta')&&S.tasks.some(t=>t.story==s.id&&t.status=='fatta'));return s&&{id:s.id,owner:s.owner,ap:S.tasks.filter(t=>t.story==s.id&&t.status=='aperta').map(t=>t.id),fa:S.tasks.filter(t=>t.story==s.id&&t.status=='fatta').map(t=>t.id)}})()")
    if not s:
        s=pg.evaluate("(()=>{const s=S.stories.find(s=>s.status=='attiva'&&s.phase!='Chiusa'&&S.tasks.some(t=>t.story==s.id&&t.status=='aperta'));return{id:s.id,owner:s.owner,ap:S.tasks.filter(t=>t.story==s.id&&t.status=='aperta').map(t=>t.id),fa:S.tasks.filter(t=>t.story==s.id&&t.status=='fatta').map(t=>t.id)}})()")
    pg.evaluate(f"storyForm(S.stories.find(x=>x.id=={json.dumps(s['id'])}))");pg.wait_for_timeout(250)
    ok(pg.locator('#topm').count()==1,'nella storia c\'è «→ Promemoria»')
    pg.click('#topm');pg.wait_for_timeout(250)
    ok(f"{len(s['ap'])} task ancora aperti" in pg.inner_text('#frm'),'avvisa quanti task aperti verranno annullati')
    pg.click('#pmok');pg.wait_for_timeout(300)
    st=pg.evaluate(f"S.stories.find(x=>x.id=={json.dumps(s['id'])})")
    ok(st['status']=='annullata' and 'trasformata in promemoria' in st['goal'],'la storia è annullata e nella descrizione c\'è scritto')
    ap=pg.evaluate(f"{json.dumps(s['ap'])}.map(i=>S.tasks.find(t=>t.id==i)).map(t=>[t.status,t.note.includes('con la storia')])")
    ok(all(a==['annullata',True] for a in ap),'i task aperti della storia sono annullati, con la nota')
    fa=pg.evaluate(f"{json.dumps(s['fa'])}.map(i=>S.tasks.find(t=>t.id==i).status)")
    ok(all(x=='fatta' for x in fa),'i task già fatti restano fatti')
    pm=pg.evaluate("S.pm[S.pm.length-1]")
    ok(pm['desc'].startswith(s['id']) and 'dalla storia '+s['id'] in pm['note'],'nasce il promemoria della storia')
    # chi non può
    pg.evaluate("ME.is_admin=false;ME.super_user=false")
    tid=pg.evaluate("(S.tasks.find(t=>t.status=='aperta'&&t.owner!=ME.name&&!(t.creato_da&&chiCrea(t)==ME.name))||{}).id")
    pg.evaluate(f"taskForm(S.tasks.find(x=>x.id=={json.dumps(tid)}))");pg.wait_for_timeout(250)
    ok(pg.locator('#topm').count()==0,'chi non è responsabile, creatore o amministratore non vede il pulsante')
    ok(not err,'nessun errore '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
