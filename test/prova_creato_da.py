# Prova: "creato da" (v2.24). Se chi inserisce un sotto-task o una storia non è il responsabile,
# l'app lo mostra a tutti (riga del Kaizen Plan, modulo, scheda Storie), così non si confondono.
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
    info=pg.evaluate("""(()=>{ME.super_user=false;ME.is_admin=false;
      const Y=S.people.find(p=>p.name!=ME.name&&p.email);
      const mie=S.tasks.filter(t=>t.owner==ME.name&&t.status=='aperta');const a=mie[0],c=mie[1];
      a.creato_da=Y.email;c.creato_da=ME.email;
      const s=S.stories.find(x=>x.owner==ME.name)||S.stories[0];s.creato_da=Y.email;s.owner=ME.name;
      V.tab='plan';V.me=ME.name;draw();return{Y:Y.name,a:a.id,c:c.id,s:s.id}})()""")
    pg.wait_for_timeout(300)
    def riga(tid): return pg.evaluate(f"(()=>{{const b=document.querySelector('[data-edit=\"{tid}\"]');const r=b&&(b.closest('.card,.row,li,article,div.it')||b.parentElement.parentElement);return r?r.innerText:''}})()")
    ra=riga(info['a']);rc=riga(info['c'])
    ok(f"creato da {info['Y']}" in ra,'sulla riga del sotto-task inserito da un collega c\'è "creato da"')
    ok('creato da' not in rc,'nessuna scritta se l\'ha creato il responsabile')
    pg.evaluate(f"taskForm(S.tasks.find(t=>t.id=={json.dumps(info['a'])}))");pg.wait_for_timeout(300)
    n=pg.inner_text('#foNota')
    ok(f"Creato da: {info['Y']}" in n,'nel modulo del sotto-task: "Creato da" ('+n+')')
    ok('chi lo fa e lo chiude' in pg.inner_text('#frm'),'etichetta chiara: Responsabile (chi lo fa e lo chiude)')
    ok(not pg.evaluate("$('fo').disabled"),'il responsabile attuale può cambiare il responsabile')
    pg.evaluate("$('dlg').close()");pg.evaluate("taskForm(null)");pg.wait_for_timeout(300)
    ok(pg.inner_text('#foNota').strip().startswith('Creato da: te') and 'Il responsabile sarà' not in pg.inner_text('#foNota'),'sotto-task nuovo per se stessi: solo "Creato da: te"')
    pg.select_option('#fo',info['Y']);pg.wait_for_timeout(150)
    n=pg.inner_text('#foNota')
    ok(f"Il responsabile sarà {info['Y']}" in n,'sotto-task nuovo assegnato a un collega: avviso chiaro su chi lo deve fare')
    pg.evaluate("$('dlg').close()")
    # sotto-task di altri: né creato né responsabile -> il responsabile non si può cambiare (non amministratore)
    alt=pg.evaluate("(()=>{const t=S.tasks.find(t=>t.owner!=ME.name&&t.status=='aperta');t.creato_da=S.people.find(p=>p.name==t.owner).email;return t.id})()")
    pg.evaluate(f"taskForm(S.tasks.find(t=>t.id=={json.dumps(alt)}))");pg.wait_for_timeout(300)
    ok(pg.evaluate("$('fo').disabled") and 'possono cambiare solo' in pg.inner_text('#foNota'),'chi non l\'ha creato e non è responsabile non può cambiare il responsabile')
    pg.evaluate("$('dlg').close();ME.is_admin=true")
    pg.evaluate(f"taskForm(S.tasks.find(t=>t.id=={json.dumps(alt)}))");pg.wait_for_timeout(300)
    ok(not pg.evaluate("$('fo').disabled"),'un amministratore può cambiarlo')
    pg.select_option('#fo',pg.evaluate("ME.name"));pg.wait_for_timeout(100)
    ok('Il nuovo responsabile sarà' in pg.inner_text('#foNota'),'cambiando il responsabile l\'app avvisa')
    pg.evaluate("$('dlg').close();ME.is_admin=false")
    # storia: stesso comportamento nel modulo
    pg.evaluate(f"storyForm(S.stories.find(s=>s.id=={json.dumps(info['s'])}))");pg.wait_for_timeout(300)
    ok(f"Creato da: {info['Y']}" in pg.inner_text('#soNota') and 'chi la segue e la chiude' in pg.inner_text('#frm'),'nel modulo della storia: "Creato da" ed etichetta chiara')
    pg.evaluate("$('dlg').close()")
    pg.evaluate("V.tab='storie';draw()");pg.wait_for_timeout(300)
    riga=pg.evaluate(f"(()=>{{const t=document.querySelector('[data-tog=\"{info['s']}\"]');return t?t.closest('.card').querySelector('.meta').innerText:''}})()")
    ok(f"da {info['Y']}" in riga and 'inserita' in riga,'scheda Storie: "inserita … da Nome" ('+riga+')')
    import re as _re
    ok(bool(_re.search(r'scadenza (\d\d/\d\d/\d{4}|non fissata)',riga)),'la scadenza ha l\'anno intero')
    ok(pg.evaluate("(()=>{const c={};document.querySelectorAll('[id]').forEach(e=>{c[e.id]=(c[e.id]||0)+1});return Object.keys(c).filter(k=>c[k]>1)})()")==[],'nessun id duplicato')
    ok(not err,'nessun errore '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
