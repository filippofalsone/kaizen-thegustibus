# Prova (v2.36): mentre si scrive un promemoria, gli aggiornamenti che arrivano dai colleghi
# non cancellano il testo; dopo l'aggiunta il campo si svuota.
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
    pg.evaluate("V.tab='andamento';V.me=ME.name;draw()");pg.wait_for_timeout(200)
    ok(pg.locator('#pmT').count()==1,'in Andamento c\'è il campo «Scrivi un promemoria»')
    pg.click('#pmT');pg.keyboard.type('Chiamare il fornitore del pane')
    # arriva un aggiornamento da un collega mentre si scrive
    pg.evaluate("remote()");pg.wait_for_timeout(1200)
    ok(pg.input_value('#pmT')=='Chiamare il fornitore del pane','arriva un aggiornamento mentre scrivo: il testo resta')
    pg.keyboard.type(' entro giovedì')
    ok(pg.input_value('#pmT')=='Chiamare il fornitore del pane entro giovedì','posso continuare a scrivere dove ero')
    # anche un ridisegno qualunque non lo cancella
    pg.evaluate("draw()");pg.wait_for_timeout(100)
    ok(pg.input_value('#pmT')=='Chiamare il fornitore del pane entro giovedì' and pg.evaluate("document.activeElement.id")=='pmT','anche se la pagina si ridisegna il testo e il cursore restano')
    # uscendo dal campo l'aggiornamento rimandato arriva
    n0=pg.evaluate("window.__loads||0")
    pg.fill('#pmD','2099-01-15')
    pg.keyboard.press('Enter') if False else None
    pg.focus('#pmT');pg.keyboard.press('Enter');pg.wait_for_timeout(300)
    ok(pg.input_value('#pmT')=='' and pg.input_value('#pmD')=='','dopo Invio il promemoria è aggiunto e i campi si svuotano')
    ok(pg.evaluate("S.pm.some(t=>t.desc=='Chiamare il fornitore del pane entro giovedì'&&t.due=='2099-01-15')"),'il promemoria è salvato con la data')
    pg.evaluate("remote()");pg.wait_for_timeout(1200)
    ok('Chiamare il fornitore del pane entro giovedì' in pg.inner_text('.pmbox'),'dopo l\'aggiornamento il promemoria è nell\'elenco')
    ok(not err,'nessun errore nella pagina '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
