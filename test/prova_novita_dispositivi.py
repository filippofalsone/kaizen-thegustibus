import os,sys,json
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
# rendo "recenti" molte modifiche fatte da altri, così le novità dipendono davvero da "visto fino a qui"
from datetime import datetime,timedelta,timezone
now=datetime.now(timezone.utc);ME='utente9@esempio.it';me=[p for p in data['people'] if p['email']==ME][0]['name']
k=0
for t in data['tasks']:
    if t.get('owner')==me and k<40:
        t['updated_by']='utente1@esempio.it';t['updated_at']=(now-timedelta(days=8,hours=-k)).isoformat();k+=1
def apri(b,locale_visto,db_visto):
    d=dict(data);d['novita_viste']=[{'persona':ME,'visto_at':db_visto}] if db_visto else []
    pg=b.new_page(viewport={'width':390,'height':844});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    init='window.__T='+json.dumps(d)+';'
    if locale_visto: init+=f"try{{localStorage.setItem('kz-seen-{me}','{locale_visto}')}}catch(e){{}}"
    pg.add_init_script(init)
    pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
    pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
    return pg,errs
ko=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    vecchio=(now-timedelta(days=10)).isoformat().replace('+00:00','Z');recente=(now-timedelta(hours=1)).isoformat().replace('+00:00','Z')
    # 1) iPhone con il segno vecchio, database vuoto: molte novità, e il segno va nel database
    pg,e1=apri(b,vecchio,None);n_vecchio=pg.evaluate("novita().length");up=pg.evaluate("(window.__up||[]).filter(x=>x[0]=='novita_viste').map(x=>x[1][0].visto_at)")
    pg.evaluate("V.tab='andamento';draw()");pg.wait_for_timeout(200);prima=len(up)
    if pg.query_selector('#nvok'):
        pg.click('#nvok');pg.wait_for_timeout(200);sv=pg.evaluate("(window.__up||[]).filter(x=>x[0]=='novita_viste').length")
        print(' Segna tutte come viste salva nel database:',sv>prima,'| novità dopo:',pg.evaluate("novita().length"))
        if not sv>prima: ko.append('segna tutte non salva')
    else: ko.append('pulsante Segna tutte non trovato')
    pg.close()
    print(' iPhone, segno vecchio:',n_vecchio,'novità; salvato nel database:',bool(up))
    # 2) altro telefono dove ha toccato "Segna tutte come viste": segno recente
    pg,e2=apri(b,recente,vecchio);n_recente=pg.evaluate("novita().length");up2=pg.evaluate("(window.__up||[]).filter(x=>x[0]=='novita_viste').map(x=>x[1][0].visto_at)");pg.close()
    print(' altro telefono, segno recente:',n_recente,'novità; database aggiornato al più recente:',bool(up2))
    # 3) di nuovo l'iPhone: segno locale vecchio ma database recente -> stesse novità dell'altro telefono
    pg,e3=apri(b,vecchio,recente);n_dopo=pg.evaluate("novita().length")
    print(' iPhone dopo la correzione:',n_dopo,'novità (atteso',n_recente,')')
    pg.close();b.close()
    errs=e1+e2+e3;print(' ERRORI',errs)
if not(n_vecchio>n_recente and up and up2 and n_dopo==n_recente): ko.append('novità diverse tra dispositivi')
if ko: print(' ERRORE:',ko);sys.exit(1)
