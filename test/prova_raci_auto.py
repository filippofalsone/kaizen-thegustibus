# Prova: coinvolgimento automatico dalla Matrice RACI (v2.18)
# R, A, C entrano da soli tra le persone coinvolte con il lucchetto; le I tra le persone informate;
# chi non è previsto è in arancione; cambiando categoria si ricalcola; i sotto-task chiusi non cambiano;
# le persone informate ricevono l'avviso sotto "Persone informate" e il sotto-task non è tra i loro.
import os,sys,json
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
cat={c['id']:c['nome'] for c in data['categorie']}
data['raci']+=[{'categoria':'C21','persona':'Bruno','lettera':'R'},{'categoria':'C21','persona':'Chiara','lettera':'C'},{'categoria':'C21','persona':'Dario','lettera':'I'},
               {'categoria':'C12','persona':'Elena','lettera':'C'},{'categoria':'C12','persona':'Fabio','lettera':'I'}]
# un sotto-task di altri in cui Marta (l'utente di prova) va informata
altro=[t for t in data['tasks'] if t['owner']!='Marta' and 'Marta' not in (t.get('members') or []) and t['status']=='aperta' and not t.get('riservata') and not t.get('bozza')][0]
altro['informati']=['Marta'];altro['updated_by']='utente2@esempio.it';altro['updated_at']='2099-01-01T10:00:00Z'
chiuso=[t for t in data['tasks'] if t['status']=='fatta' and t['owner']=='Marta'][0]
chiuso['categoria']=cat['C21'];chiuso['members']=[]
ko=[]
def ok(c,m):
    print(' ','✓' if c else '✗',m)
    if not c: ko.append(m)
on=lambda pg,box:sorted(pg.evaluate(f"[...document.querySelectorAll('#frm #{box} button.on')].map(b=>b.dataset.pk)"))
lk=lambda pg,box:sorted(pg.evaluate(f"[...document.querySelectorAll('#frm #{box} button.lk')].map(b=>b.dataset.pk)"))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    for vw,vh,lab in [(1280,900,'pc'),(390,844,'tel')]:
        pg=b.new_page(viewport={'width':vw,'height':vh});errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.add_init_script('window.__T='+json.dumps(data))
        pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
        pg.goto(BASE+'index.html');pg.wait_for_timeout(1300);print(lab)
        pg.evaluate("taskForm(null)");pg.wait_for_timeout(200)
        ok(bool(pg.query_selector('#frm #inf')),'il modulo ha "Persone informate"')
        pg.evaluate(f"catPickSet({json.dumps(cat['C21'])})");pg.wait_for_timeout(150)
        ok(on(pg,'mem')==['Bruno','Chiara'] and lk(pg,'mem')==['Bruno','Chiara'],f"R e C coinvolti con il lucchetto ({on(pg,'mem')})")
        ok(on(pg,'inf')==['Dario'] and lk(pg,'inf')==['Dario'],f"I tra le persone informate ({on(pg,'inf')})")
        pg.click('#frm #mem [data-pk="Bruno"]');pg.wait_for_timeout(150)
        ok('Bruno' in on(pg,'mem'),'un coinvolto dalla Matrice non si toglie a mano')
        pg.click('#frm #mem [data-pk="Giulia"]');pg.wait_for_timeout(150)
        ok(pg.evaluate("document.querySelector('#frm #mem [data-pk=Giulia]').classList.contains('fm')"),'chi non è previsto è in arancione (fuori Matrice)')
        ok(not pg.evaluate("document.querySelector('#frm #mem [data-pk=Bruno]').classList.contains('fm')"),'chi è previsto non è in arancione')
        pg.evaluate(f"catPickSet({json.dumps(cat['C12'])})");pg.wait_for_timeout(150)
        m=on(pg,'mem')
        ok('Bruno' not in m and 'Chiara' not in m and 'Nicola' in m and 'Elena' in m and 'Giulia' in m,f'cambiando categoria si ricalcola, chi è aggiunto a mano resta ({m})')
        ok(on(pg,'inf')==['Fabio'],f"informati ricalcolati ({on(pg,'inf')})")
        pg.fill('#frm #fd','Prova coinvolgimento automatico')
        pg.select_option('#frm #fpt','1')
        pg.evaluate('''$("fn").value="Perché: provare la Matrice.\\nChe cosa fare: Salvare il sotto-task.\\nQuando è finito: quando le persone sono quelle giuste.";if($("ftp")&&!$("ftp").value)$("ftp").value="Pianificata"''')
        pg.click('#dlg button.btn.p');pg.wait_for_timeout(400)
        if pg.evaluate("$('dlg').open"):
            pg.evaluate("document.querySelector('#dscsv')&&document.querySelector('#dscsv').click()");pg.wait_for_timeout(300)
        t=pg.evaluate("S.tasks.find(x=>x.desc=='Prova coinvolgimento automatico')")
        ok(t and sorted(t['members'])==['Elena','Giulia','Nicola'] and t.get('informati')==['Fabio'],f"salvato: coinvolti {t and sorted(t['members'])}, informati {t and t.get('informati')}")
        pg.evaluate("V.tab='plan';V.q='Prova coinvolgimento';V.amb='tutte';V.per='all';V.sta='tutte';draw()");pg.wait_for_timeout(250)
        card=pg.query_selector('#body .card')
        ok(card and card.query_selector('.meta.ppl span.fm') and 'Fabio' in card.inner_text(),'sulla scheda: arancione per chi è fuori Matrice e l\'informato')
        # sotto-task chiuso: nessun cambio
        pg.evaluate(f"taskForm(S.tasks.find(x=>x.id=='{chiuso['id']}'))");pg.wait_for_timeout(200)
        ok(on(pg,'mem')==[] and on(pg,'inf')==[],'su un sotto-task chiuso la Matrice non cambia le persone')
        pg.evaluate("$('dlg').close()")
        # avvisi per le persone informate
        nv=pg.evaluate("novita().filter(n=>n.inf).map(n=>n.id)")
        ok(altro['id'] in nv,'la persona informata riceve l\'avviso')
        pg.evaluate("V.tab='andamento';V.me=ME.name;draw()");pg.wait_for_timeout(250)
        ok(bool(pg.query_selector('#nvinfh')),'gli avvisi hanno la sezione "Persone informate"')
        mie=pg.evaluate(f"S.tasks.filter(t=>t.owner==ME.name||(t.members||[]).includes(ME.name)).some(t=>t.id=='{altro['id']}')")
        ok(not mie,'il sotto-task non è tra i suoi')
        ok(not errs,'nessun errore nella pagina '+' '.join(errs))
        pg.close()
    b.close()
print('RISULTATO:','tutto ok ✅' if not ko else 'errori ❌ '+'; '.join(ko));sys.exit(1 if ko else 0)
