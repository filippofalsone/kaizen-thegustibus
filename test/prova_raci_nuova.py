# Prova: Matrice RACI (v2.29) – nuova attività in una finestra con la lettera A/R/C/I per ogni persona;
# un solo referente (A); la stessa griglia nella modifica.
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
    pg.evaluate("ME.is_admin=true;V.tab='persone';V.ptab='raci';draw()");pg.wait_for_timeout(250)
    P=pg.evaluate("active().filter(n=>n!='Tutti').slice(0,4)")
    pg.click('#rnGo');pg.wait_for_timeout(200)
    ok(pg.evaluate("$('dlg').open") and pg.locator('.rgr').count()>=4,'«+ Nuova attività» apre una finestra con una riga per persona')
    pg.fill('#rwN','Ordini del pane di prova')
    q=lambda n,l:f'.rgr[data-rgp="{n}"] .rgk[data-rgl="{l}"]'
    pg.click(q(P[0],'A'));pg.click(q(P[1],'A'))
    ok(pg.locator('.rgk.on[data-rgl="A"]').count()==1 and pg.locator(q(P[1],'A')+'.on').count()==1,'un solo referente: scegliendo un altro A il primo si toglie')
    pg.click(q(P[0],'R'));pg.click(q(P[2],'C'));pg.click(q(P[3],'I'));pg.click(q(P[3],'I'))
    ok(pg.locator(q(P[3],'I')+'.on').count()==0,'toccando di nuovo la lettera si toglie')
    pg.click(q(P[3],'C'));pg.click(q(P[3],'I'))
    ok(pg.locator(f'.rgr[data-rgp="{P[3]}"] .rgk.on').count()==1,'una sola lettera per persona')
    pg.evaluate("window.__up=[]");pg.click('#frm button.btn.p');pg.wait_for_timeout(400)
    c=pg.evaluate("(S.cat||[]).find(x=>x.nome=='Ordini del pane di prova')")
    ok(c is not None,'l\'attività è stata aggiunta')
    L=pg.evaluate(f"raciLettere({json.dumps(c['id'])})") if c else {}
    ok(L=={P[1]:'A',P[0]:'R',P[2]:'C',P[3]:'I'},'lettere salvate per ogni persona '+json.dumps(L))
    ins=pg.evaluate("(window.__up||[]).filter(x=>x[0]=='raci'&&x[2]=='insert').map(x=>x[1].length)")
    ok(ins==[4],'inviate al database in un solo inserimento')
    ok(pg.evaluate(f"refOf({json.dumps('Ordini del pane di prova')})")==P[1],'il referente risulta nella Matrice')
    # modifica: stessa griglia
    pg.evaluate(f"raciEdit({json.dumps(c['id'])})");pg.wait_for_timeout(200)
    ok(pg.locator(q(P[1],'A')+'.on').count()==1 and pg.locator(q(P[2],'C')+'.on').count()==1,'nella modifica la griglia mostra le lettere già scelte')
    pg.click(q(P[2],'R'));pg.click('#frm button.btn.p');pg.wait_for_timeout(400)
    ok(pg.evaluate(f"raciLettere({json.dumps(c['id'])})")[P[2]]=='R','dalla modifica si cambiano le lettere')
    # v2.33: A/R = referente che esegue anche; un solo referente tra A e A/R
    pg.evaluate(f"raciEdit({json.dumps(c['id'])})");pg.wait_for_timeout(200)
    ok(pg.locator(q(P[0],'AR')).inner_text()=='A/R','nella griglia c\'è il tasto A/R')
    pg.click(q(P[0],'AR'))
    ok(pg.locator('.rgk.on[data-rgl="A"],.rgk.on[data-rgl="AR"]').count()==1 and pg.locator(q(P[0],'AR')+'.on').count()==1,'scegliendo A/R il vecchio referente A si toglie')
    pg.click('#frm button.btn.p');pg.wait_for_timeout(400)
    L2=pg.evaluate(f"raciLettere({json.dumps(c['id'])})")
    ok(L2.get(P[0])=='AR' and P[1] not in L2,'salvato A/R '+json.dumps(L2))
    ok(pg.evaluate(f"refOf({json.dumps('Ordini del pane di prova')})")==P[0],'chi ha A/R è il referente')
    ok(P[0] in pg.evaluate(f"raciDi({json.dumps(c['id'])},'R')") and P[0] in pg.evaluate(f"raciDi({json.dumps(c['id'])},'A')"),'A/R conta sia come A sia come R')
    # dal menu «Referente» della tabella: chi aveva R diventa A/R, il vecchio A/R torna R
    pg.evaluate("V.tab='persone';V.ptab='raci';draw()");pg.wait_for_timeout(200)
    sel=f'tr[data-rcid="{c["id"]}"] select.raciR'
    if pg.locator(sel).count():
        pg.select_option(sel,P[2]);pg.wait_for_timeout(500)
        L3=pg.evaluate(f"raciLettere({json.dumps(c['id'])})")
        ok(L3.get(P[2])=='AR' and L3.get(P[0])=='R','dal menu Referente: '+json.dumps(L3))
    # PDF e ricerca con A/R
    pg.evaluate("V.raciQ='';V.raciRf='';draw()");pg.wait_for_timeout(150)
    # senza referente: chiede conferma
    pg.click('#rnGo');pg.wait_for_timeout(200);pg.fill('#rwN','Senza referente');pg.once('dialog',lambda d:d.dismiss());pg.click('#frm button.btn.p');pg.wait_for_timeout(200)
    ok(pg.evaluate("$('dlg').open") and not pg.evaluate("(S.cat||[]).some(x=>x.nome=='Senza referente')"),'senza referente chiede conferma prima di aggiungere')
    pg.evaluate("$('dlg').close()")
    # ricerca per nominativo: tutte le attività dove la persona ha una lettera qualsiasi
    pg.evaluate("V.raciQ='';V.raciRf='';draw()");pg.wait_for_timeout(150)
    ok('Tutti i nominativi' in pg.inner_text('#raciRf') and 'nominativo' in pg.get_attribute('#raciQ','placeholder'),'il filtro si chiama «nominativo»')
    pg.select_option('#raciRf',P[2]);pg.wait_for_timeout(150)
    vis=pg.evaluate("[...document.querySelectorAll('table.raci tr[data-rcid]')].filter(r=>!r.hidden).map(r=>r.dataset.rcid)")
    att=pg.evaluate(f"[...new Set((S.raci||[]).filter(x=>x.persona=={json.dumps(P[2])}).map(x=>x.categoria))]")
    ok(sorted(vis)==sorted(att) and c['id'] in vis,'scegliendo un nominativo si vedono le righe dove ha A, R, C o I ('+str(len(vis))+')')
    let=pg.evaluate(f"document.querySelector('tr[data-rcid=\"{c['id']}\"] .racilet').textContent")
    ok(let=='A/R','accanto all\'attività c\'è la sua lettera ('+let+')')
    ok(P[2]+':' in pg.inner_text('#raciN'),'in alto il conteggio per lettera: '+pg.inner_text('#raciN'))
    pg.select_option('#raciRf','');pg.fill('#raciQ',P[3]);pg.wait_for_timeout(150)
    vis2=pg.evaluate("[...document.querySelectorAll('table.raci tr[data-rcid]')].filter(r=>!r.hidden).map(r=>r.dataset.rcid)")
    ok(c['id'] in vis2,'anche scrivendo il nome si trovano le righe dove la persona è I (non solo referente)')
    pg.fill('#raciQ','');pg.wait_for_timeout(100)
    # PDF della Matrice
    pg.evaluate("window.__noprint=1");pg.click('#raciPdf');pg.wait_for_timeout(200)
    ok(pg.locator('input[name="rfmt"]').count()==2 and pg.locator('input[name="rfmt"][value="A4"]').is_checked(),'prima della stampa si sceglie il formato: A4 (proposto) o A3')
    pg.check('input[name="rfmt"][value="A3"]')
    with pg.expect_popup() as pop:
        pg.click('#rfok')
    w3=pop.value;w3.wait_for_load_state()
    ok('size:A3 landscape' in w3.content() and 'font-size:13pt' in w3.content(),'A3: foglio A3 orizzontale con caratteri più grandi')
    w3.close()
    pg.click('#raciPdf');pg.wait_for_timeout(200)
    ok(pg.locator('input[name="rfmt"][value="A3"]').is_checked(),'la scelta A3 resta per la volta dopo')
    pg.check('input[name="rfmt"][value="A4"]')
    with pg.expect_popup() as pop:
        pg.click('#rfok')
    w=pop.value;w.wait_for_load_state();txt=w.inner_text('body')
    ok('size:A4 landscape' in w.content(),'A4: foglio A4 orizzontale')
    ok('Matrice RACI – The Gustibus' in txt and 'Ordini del pane di prova' in txt and 'Per persona' in txt,'«Scarica PDF» apre la Matrice pronta da stampare, con la parte per persona')
    righe=w.evaluate("document.querySelectorAll('tbody tr:not(.ar)').length")
    ok(righe==pg.evaluate("(S.cat||[]).filter(c=>c.attiva).length"),'una riga per ogni attività attiva ('+str(righe)+')')
    w.pdf(path='/tmp/raci_prova.pdf',format='A4',landscape=True,print_background=True);w.close()
    ok(os.path.getsize('/tmp/raci_prova.pdf')>5000,'il PDF si crea')
    wide=pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1")
    ok(wide,'sul telefono la pagina non scorre di lato')
    ok(not err,'nessun errore '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
