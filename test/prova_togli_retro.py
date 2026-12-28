# Prova: togliere una retrospettiva chiede due conferme (v2.28).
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
    pg.evaluate("ME.is_admin=true;V.tab='retro';draw()");pg.wait_for_timeout(200)
    r=pg.evaluate("S.retros.slice().sort().filter(x=>x<TODAY).slice(-1)[0]");n0=pg.evaluate("S.retros.length")
    pg.click(f'[data-rdel="{r}"]');pg.wait_for_timeout(150)
    ok(pg.evaluate("$('dlg').open") and 'Togliere la retrospettiva' in pg.inner_text('#frm'),'primo passo: chiede se togliere e spiega cosa succede')
    pg.click('#cx');pg.wait_for_timeout(100)
    ok(pg.evaluate("S.retros.length")==n0,'«No, lasciala»: la retrospettiva resta')
    pg.click(f'[data-rdel="{r}"]');pg.wait_for_timeout(150);pg.click('#rdok1');pg.wait_for_timeout(200)
    ok(pg.evaluate("$('dlg').open") and 'Sei sicuro?' in pg.inner_text('#frm') and pg.evaluate("S.retros.length")==n0,'secondo passo: «Sei sicuro?», ancora niente tolto')
    pg.click('#cx');pg.wait_for_timeout(100)
    ok(pg.evaluate(f"S.retros.includes({json.dumps(r)})"),'annullando al secondo passo la retrospettiva resta')
    pg.click(f'[data-rdel="{r}"]');pg.wait_for_timeout(150);pg.click('#rdok1');pg.wait_for_timeout(200);pg.click('#rdok2');pg.wait_for_timeout(300)
    ok(not pg.evaluate(f"S.retros.includes({json.dumps(r)})") and pg.evaluate("S.retros.length")==n0-1,'solo con la seconda conferma viene tolta')
    pg.evaluate("ME.is_admin=false;ME.super_user=false;draw()");pg.wait_for_timeout(150)
    ok(pg.locator('[data-rdel]').count()==0,'chi non è amministratore non vede «Togli»')
    ok(not err,'nessun errore '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
