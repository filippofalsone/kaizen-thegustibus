# Prova: giro completo dell'app (v2.19)
# Per amministratore e utente normale, su pc e telefono, tema chiaro e scuro:
# apre ogni scheda (anche Team > Amministrazione e Matrice RACI, Statistiche aperte)
# e ogni modulo (sotto-task nuovo ed esistente, storia nuova ed esistente, persona,
# retrospettiva, appuntamento) e controlla che non ci siano errori nella pagina,
# id duplicati (le schede e il modulo convivono nella stessa pagina) o pagine più larghe dello schermo.
import os,sys,json
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
ko=[]
def ok(c,m):
    print(' ','✓' if c else '✗',m)
    if not c: ko.append(m)
DUP="(()=>{const c={};document.querySelectorAll('[id]').forEach(e=>{c[e.id]=(c[e.id]||0)+1});return Object.keys(c).filter(k=>c[k]>1)})()"
LARGO="document.documentElement.scrollWidth>window.innerWidth+2"
# testi su una riga sola schiacciati dal resto della riga (es. data e ora delle Novità sotto il pulsante ✓)
SCHIACCIATI="[...document.querySelectorAll('small,span,b')].filter(e=>e.offsetParent&&getComputedStyle(e).whiteSpace=='nowrap'&&getComputedStyle(e).display!='inline'&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow=='visible').map(e=>(e.className||e.tagName)+': '+e.textContent.trim().slice(0,30))"
SCHEDE=[('andamento',"V.statOpen=true"),('plan',''),('storie',''),('gantt',''),('retro',''),('persone',"V.ptab=''"),('persone',"V.ptab='admin'"),('persone',"V.ptab='raci'")]
t0=[t for t in data['tasks'] if t['owner']=='Marta'][0]['id'];s0=data['stories'][0]['id']
MODULI=[('sotto-task nuovo','taskForm(null)'),('sotto-task esistente',f"taskForm(S.tasks.find(t=>t.id=={json.dumps(t0)}))"),('storia nuova','storyForm(null)'),
        ('storia esistente',f"storyForm(S.stories.find(s=>s.id=={json.dumps(s0)}))"),('persona','personForm(0)'),('retrospettiva','retroForm()'),('appuntamento','typeof apDlg=="function"&&apDlg(null)')]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    for vw,vh,disp in [(1280,900,'pc'),(390,844,'telefono')]:
      for tema in ['light','dark']:
        for adm in [True,False]:
            lab=f"{disp} · {'scuro' if tema=='dark' else 'chiaro'} · {'amministratore' if adm else 'utente'}"
            pg=b.new_page(viewport={'width':vw,'height':vh},color_scheme=tema);errs=[]
            pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            pg.add_init_script('window.__T='+json.dumps(data))
            pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
            pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
            pg.evaluate(f"ME.is_admin={'true' if adm else 'false'};ME.super_user={'true' if adm else 'false'}")
            dup=set();largo=[];mod_ko=[];sch=set()
            for tab,pre in SCHEDE:
                pg.evaluate(f"{pre};V.tab='{tab}';V.me=ME.name;draw()");pg.wait_for_timeout(150)
                dup|=set(pg.evaluate(DUP))
                if pg.evaluate(LARGO): largo.append(tab+(' '+pre if pre else ''))
                sch|={tab+' › '+x for x in pg.evaluate(SCHIACCIATI)}
            pg.evaluate("V.tab='plan';V.ptab='';draw()");pg.wait_for_timeout(100)
            for nome,js in MODULI:
                try:
                    pg.evaluate(js);pg.wait_for_timeout(200)
                    d=pg.evaluate(DUP)
                    if d: dup|={nome+': '+x for x in d}
                    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())");pg.wait_for_timeout(50)
                except Exception as e: mod_ko.append(nome+': '+str(e)[:120])
            print(lab)
            ok(not errs,'nessun errore nella pagina '+' | '.join(errs[:3]))
            ok(not dup,'nessun id duplicato '+', '.join(sorted(dup))[:300])
            ok(not mod_ko,'tutti i moduli si aprono '+' | '.join(mod_ko))
            ok(not largo,'nessuna scheda più larga dello schermo '+', '.join(largo))
            ok(not sch,'nessun testo schiacciato '+' | '.join(sorted(sch))[:300])
            pg.close()
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
