import os,sys,json
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
ME='utente9@esempio.it';me=[p for p in data['people'] if p['email']==ME][0]['name']
mie=[t for t in data['tasks'] if t.get('owner')==me and t['status']=='aperta' and t.get('tipo')!='Promemoria' and t.get('story')][:3]
altri=[t for t in data['tasks'] if t.get('owner')!=me and me not in (t.get('members') or []) and not t.get('riservata') and t.get('tipo')!='Promemoria' and not t.get('bozza')][:1]
P="Perché: serve verificare che le proposte di Claude IA funzionino.\nChe cosa fare: Preparare la prova delle proposte.\nQuando è finito: quando la prova è fatta e registrata."
data['proposte_ia']=[{'id':f'p{i}','tipo':'task','rif':t['id'],'testo_originale':t.get('note') or '','testo_proposto':P,'problemi':'è troppo breve','stato':'nuova','creata_at':'2026-12-16T02:00:00Z','deciso_da':None,'deciso_at':None} for i,t in enumerate(mie+altri)]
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
        pg.evaluate("V.tab='andamento';V.me=ME.name;draw()");pg.wait_for_timeout(200)
        ok(pg.eval_on_selector_all('.piabox [data-piav]','x=>x.length')==3,'Andamento: 3 proposte mie (non quella di un altro)')
        al=pg.evaluate("""[...document.querySelectorAll('.piabox .piarow')].map(r=>{const d=r.querySelector('.piadt').getBoundingClientRect(),t=r.querySelector('.piatx').getBoundingClientRect(),g=r.querySelector('.piago').getBoundingClientRect();return[Math.round(d.left),Math.round(t.left),Math.round(g.right),d.right<=t.left+1]})""")
        ok(len(al)==3 and len({a[0] for a in al})==1 and len({a[1] for a in al})==1 and len({a[2] for a in al})==1 and all(a[3] for a in al),'righe allineate: data a sinistra, titolo e Confronta in colonna')
        ok('✨' in pg.inner_text('#tabs') or pg.evaluate("piaMie().length")==3,'conteggio nel menu')
        # usa la proposta
        pg.click('.piabox [data-piav]');pg.wait_for_timeout(200)
        ok(pg.evaluate("document.getElementById('piadlg').open") and 'Proposta di Claude IA' in pg.inner_text('#piadlg'),'confronto aperto')
        pid=pg.evaluate("piaMie()[0].id");rif=pg.evaluate(f"S.pia.find(p=>p.id=='{pid}').rif")
        pg.click('#piaok');pg.wait_for_timeout(300)
        ok(pg.evaluate(f"S.tasks.find(t=>t.id=='{rif}').note")==P,'Usa la proposta: descrizione aggiornata')
        ok(pg.evaluate(f"S.pia.find(p=>p.id=='{pid}').stato")=='usata' and pg.evaluate("piaMie().length")==2,'la proposta non viene più riproposta')
        # tengo la mia
        pg.click('.piabox [data-piav]');pg.wait_for_timeout(200);pg.click('#piano');pg.wait_for_timeout(300)
        ok(pg.evaluate("piaMie().length")==1,'Tengo la mia: proposta chiusa')
        # modifica e usa: dal campo nel modulo
        p3=pg.evaluate("piaMie()[0]");pg.evaluate(f"taskForm(S.tasks.find(t=>t.id=='{p3['rif']}'))");pg.wait_for_timeout(200)
        ok(bool(pg.query_selector('#dlg .piacampo [data-piav]')),'campo Claude IA nel modulo')
        pg.click('#dlg .piacampo [data-piav]');pg.wait_for_timeout(200);pg.click('#piamod');pg.wait_for_timeout(300)
        ok(pg.input_value('#fn')==P and pg.evaluate("$('dlg').open"),'Modifica e usa: proposta nel campo, modulo aperto')
        pg.fill('#fn',P.replace('Preparare la prova','Preparare la prova con il team'));pg.click('#dlg button.btn.p:not([type=button])');pg.wait_for_timeout(400)
        ok(pg.evaluate(f"S.pia.find(p=>p.id=='{p3['id']}').stato")=='modificata','salvato: registrato come modificata')
        # proposta di un altro: si vede ma non si decide
        oth=pg.evaluate("S.pia.find(p=>!piaCoinv(p))")
        if oth:
            pg.evaluate("ME.is_admin=false;S.people.forEach(p=>{if(p.email==ME.email)p.is_admin=false})")
            pg.evaluate(f"piaApri('{oth['id']}')");pg.wait_for_timeout(200)
            ok(not pg.query_selector('#piaok') and 'Possono decidere' in pg.inner_text('#piadlg'),'non coinvolto: vede ma non decide')
            pg.click('#piax')
        if lab=='tel':
            pg.evaluate("S.pia.push({id:'px',tipo:'task',rif:'"+mie[0]['id']+"x',testo_originale:'',testo_proposto:'x',stato:'nuova',creata_at:'2026-12-16T02:00:00Z'})")
            pg.evaluate(f"S.pia.find(p=>p.id=='p3').stato='nuova';piaApri(S.pia[0].id)");pg.wait_for_timeout(200);pg.screenshot(path='/tmp/pia_tel.png')
        print('  ERRORI',errs);pg.close()
    b.close()
if ko: print(' ERRORE:',ko);sys.exit(1)
