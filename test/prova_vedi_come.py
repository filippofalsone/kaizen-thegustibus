# Prova: "vedi come" (v2.23). Un amministratore che sceglie un'altra persona in alto vede, nell'Andamento,
# le novità di quella persona (anche "Persone informate") e le proposte di Claude IA, in sola lettura.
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
    pg=b.new_page(viewport={'width':1280,'height':900});err=[]
    pg.on('pageerror',lambda e:err.append(str(e)))
    pg.add_init_script('window.__T='+json.dumps(data))
    pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
    pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
    info=pg.evaluate("""(()=>{ME.is_admin=true;ME.super_user=true;
      const X=S.people.find(p=>p.name!=ME.name&&p.email&&p.active!==false),Y=S.people.find(p=>p.name!=ME.name&&p!==X&&p.email);
      const now=new Date().toISOString();S.nvAll={};S.nvAll[X.email.toLowerCase()]=new Date(Date.now()-864e5).toISOString();
      const t1=S.tasks.find(t=>t.owner==X.name&&t.status=='aperta');t1.updated_by=Y.email;t1.updated_at=now;t1.riservata=false;
      const t2=S.tasks.find(t=>t.owner!=X.name&&!(t.members||[]).includes(X.name)&&t.status=='aperta'&&!t.riservata);t2.informati=[X.name];t2.updated_by=Y.email;t2.updated_at=now;
      S.pia=[{id:'pia1',tipo:'task',rif:t1.id,stato:'nuova',creata_at:now,testo:'Perché: prova'}];
      return{X:X.name,t1:t1.id,t2:t2.id}})()""")
    X=info['X']
    # 1) amministratore che guarda se stesso: come prima
    pg.evaluate("V.tab='andamento';V.me=ME.name;draw()");pg.wait_for_timeout(300)
    # 2) vedi come X
    pg.evaluate(f"window.__up=[];V.me={json.dumps(X)};draw()");pg.wait_for_timeout(400)
    testo=pg.inner_text('#body')
    ok(f'Novità di {X}' in testo,'in "vedi come" compaiono le novità della persona scelta')
    ok(pg.locator(f'.nvrow[data-edit="{info["t1"]}"]').count()==1,'c\'è la novità del suo sotto-task modificato da un collega')
    ok('Persone informate' in testo and pg.locator(f'.nvrow[data-edit="{info["t2"]}"]').count()==1,'c\'è la sezione "Persone informate" con il sotto-task in cui va informata')
    ok('Claude IA ha proposto' in testo,'c\'è il riquadro delle proposte di Claude IA che riguardano la persona')
    ok(pg.locator('.nvro .nvck').count()==0 and pg.locator('#nvok').count()==0,'sola lettura: nessun pulsante ✓ per segnare come viste')
    pg.click(f'.nvrow[data-edit="{info["t1"]}"]');pg.wait_for_timeout(400)
    ok(not any(x[0]=='letture' for x in pg.evaluate("window.__up||[]")),'aprire una novità in "vedi come" non la segna come vista')
    pg.evaluate("$('dlg').open&&$('dlg').close()")
    # 3) se la persona è informata ma il sotto-task è riservato, non lo vede
    pg.evaluate(f"S.tasks.find(t=>t.id=={json.dumps(info['t2'])}).riservata=true;draw()");pg.wait_for_timeout(300)
    ok(pg.locator(f'.nvrow[data-edit="{info["t2"]}"]').count()==0,'un sotto-task riservato non compare a chi non può vederlo')
    # 4) di nuovo se stesso: niente novità di X
    pg.evaluate("V.me=ME.name;draw()");pg.wait_for_timeout(300)
    ok(f'Novità di {X}' not in pg.inner_text('#body'),'tornando a se stessi si vedono le proprie novità')
    ok(not err,'nessun errore '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
