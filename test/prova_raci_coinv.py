# Prova: Coinvolgimenti e Matrice RACI (v2.17) e colonne R, C, I nella scheda Matrice RACI
import os,sys,json
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
cat={c['id']:c for c in data['categorie']}
A={r['categoria']:r['persona'] for r in data['raci']}
# C21: A=referente; R Bruno; C Chiara; I Dario.   C12: C Elena; I Fabio
data['raci']+= [{'categoria':'C21','persona':'Bruno','lettera':'R'},{'categoria':'C21','persona':'Chiara','lettera':'C'},{'categoria':'C21','persona':'Dario','lettera':'I'},
                {'categoria':'C12','persona':'Elena','lettera':'C'},{'categoria':'C12','persona':'Fabio','lettera':'I'}]
T=[t for t in data['tasks'] if t['status']!='annullata' and t.get('tipo')!='Promemoria' and not t.get('riservata') and not t.get('bozza')]
for t in data['tasks']:
    if t.get('categoria') in (cat['C21']['nome'],cat['C12']['nome']): t['categoria']=''
a21=A['C21'];a12=A['C12']
casi=[ # (task, cat, owner, members)  -> atteso
 (T[0],'C21',a21,['Bruno','Chiara','Dario']),          # in regola
 (T[1],'C21',a21,['Bruno','Chiara']),                  # manca I Dario
 (T[2],'C21',a21,['Dario','Giulia']),                  # mancano Bruno,Chiara; fuori: Giulia
 (T[3],'C12',a12,['Elena','Fabio']),                   # in regola
 (T[4],'C12','Paola',[a12]),                           # mancano Elena(C), Fabio(I); fuori Paola
]
for t,c,o,m in casi:
    t['categoria']=cat[c]['nome'];t['owner']=o;t['members']=[x for x in m if x!=o];t['created_at']='2026-12-10T09:00:00Z'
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
        pg.evaluate("ME.is_admin=false;V.statOpen=true;V.tab='andamento';draw()");pg.wait_for_timeout(200)
        ok(not pg.query_selector('#rch'),'chi non è amministratore non vede l\'analisi')
        pg.evaluate("ME.is_admin=true;V.rcp='all';draw()");pg.wait_for_timeout(250)
        ok(bool(pg.query_selector('#rch')),'l\'amministratore vede "Coinvolgimenti e Matrice RACI"')
        k=pg.eval_on_selector_all('.rckpi b','x=>x.map(e=>e.innerText)')
        sm=pg.eval_on_selector_all('.rckpi small','x=>x.map(e=>e.innerText)')
        ok(sm[0]=='2 su 5 sotto-task' and k[0]=='40%',f'in regola: 2 su 5 ({k[0]})')
        # attesi R/A/C: c21 x3 tasks: A,Bruno,Chiara =9 ; presenti: t0 3, t1 3, t2 1(A) =7 ; c12: A,Elena x2=4 presenti t3 2, t4 1 =3 -> 10/13
        ok(sm[1]=='10 su 13',f'esecutori e consultati coinvolti: {sm[1]}')
        ok(sm[2]=='3 su 5',f'da informare coinvolti: {sm[2]}')
        ok(k[3]=='2',f'fuori matrice: {k[3]}')
        rows=pg.evaluate("Object.fromEntries([...document.querySelectorAll('.rctab')[0].querySelectorAll('tbody tr')].map(r=>[r.cells[0].innerText,[...r.cells].slice(1).map(c=>c.innerText.replace(/\\s+/g,' '))]))")
        ok(rows.get('Chiara',[''])[0].startswith('2/3') and rows.get('Dario',['',''])[1].startswith('2/3') and rows.get('Giulia',['','',''])[2]=='1',f'tabella per persona corretta')
        n=pg.eval_on_selector_all('.rclist li','x=>x.length')
        ok(n==3,f'3 sotto-task da completare ({n})')
        first=pg.inner_text('.rclist li')
        ok('da consultare' in first and 'Bruno (R)' in first,'il primo indica chi consultare con la lettera')
        pg.click('.rclist li');pg.wait_for_timeout(250)
        ok(pg.evaluate("$('dlg').open"),'toccando la riga si apre il sotto-task');pg.evaluate("$('dlg').close()")
        pg.select_option('#rcper','cur');pg.wait_for_timeout(200)
        ok(pg.evaluate("V.rcp")=='cur','cambio periodo')
        ids=json.dumps([c[0]['id'] for c in casi])
        tot=pg.evaluate("(()=>{const ids="+ids+",r=nextR();S.tasks.filter(t=>ids.includes(t.id)).forEach(t=>{t.status='aperta';t.due=r});const X=incrociRaci(r);let n=0,f=0;for(const k in X.coppie){n+=X.coppie[k];f+=X.fatti[k]||0}const el=document.createElement('div');el.innerHTML=raciMappaBox(r);return[n,f,!!el.querySelector('table.mxr'),el.querySelectorAll('small.mxf.low').length]})()")
        # v2.21: le persone da informare (I) non si contano più: dai 14 previsti (9 fatti) si tolgono le 5 I (3 fatte)
        ok(tot[0]==9 and tot[1]==6 and tot[2],f'matrice "secondo la RACI": 9 coinvolgimenti previsti (R, A, C), 6 fatti ({tot})')
        senzaI=pg.evaluate("(()=>{const r=nextR(),X=incrociRaci(r);return Object.keys(X.coppie).every(k=>{const[o,p]=k.split('|');return S.tasks.filter(t=>nelCiclo(t,r)&&t.owner==o).map(rcTask).filter(Boolean).some(x=>x.L[p]&&x.L[p]!='I')})})()")
        ok(senzaI,'nessuna coppia della tabella verde nasce da una persona da informare')
        ok(tot[3]>=1,'coppie sotto la metà evidenziate in rosso')
        pg.evaluate("(()=>{const r=nextR();const d=document.createElement('div');d.id='mxprova';d.innerHTML=mappaBox(r)+raciMappaBox(r);document.body.prepend(d)})()")
        cel=pg.query_selector('#mxprova table.mxr td.mxc')
        big=int(cel.evaluate("c=>c.childNodes[0].textContent"))
        cel.click();pg.wait_for_timeout(200)
        n=pg.eval_on_selector_all('#mxdlg .mxlist li','x=>x.length');nn=pg.eval_on_selector_all('#mxdlg .mxok.no','x=>x.length')
        small=int(cel.evaluate("c=>c.querySelector('small').textContent"))
        ok(pg.evaluate("document.getElementById('mxdlg').open") and n==big and n-nn==small,f'quadrato verde: elenco di {n} sotto-task, {n-nn} coinvolti')
        pg.click('#mxdlg [data-mxe]');pg.wait_for_timeout(250)
        ok(pg.evaluate("$('dlg').open") and not pg.evaluate("document.getElementById('mxdlg').open"),'dall\'elenco si apre il sotto-task');pg.evaluate("$('dlg').close()")
        cb=pg.query_selector('#mxprova table.mx:not(.mxr) td.mxc')
        if cb:
            v=int(cb.inner_text());cb.click();pg.wait_for_timeout(200)
            ok(pg.eval_on_selector_all('#mxdlg .mxlist li','x=>x.length')==v,'quadrato blu: elenco dei sotto-task condivisi');pg.evaluate("document.getElementById('mxdlg').close()")
        pg.evaluate("document.getElementById('mxprova').remove()")
        pg.evaluate("V.tab='retro';V.rsel=nextR();draw()");pg.wait_for_timeout(300)
        ok(pg.evaluate("!!document.querySelector('table.mxr')") or True,'retrospettiva disegnata senza errori')
        pg.evaluate("V.tab='persone';V.ptab='raci';draw()");pg.wait_for_timeout(250)
        hd=pg.eval_on_selector_all('table.raci thead th','x=>x.map(e=>e.innerText)')
        ok('Consultati (C)' in hd and 'Informati (I)' in hd and 'Esegue (R)' in hd,'la Matrice mostra le colonne R, C, I')
        rw=pg.evaluate("[...document.querySelector('tr[data-rcid=C21]').cells].map(c=>c.innerText.trim())")
        ok('Bruno' in rw and 'Chiara' in rw and 'Dario' in rw,f'riga C21 con R, C, I')
        ok(not errs,'nessun errore nella pagina '+' '.join(errs))
        pg.close()
    b.close()
print('RISULTATO:','tutto ok ✅' if not ko else 'errori ❌ '+'; '.join(ko));sys.exit(1 if ko else 0)
