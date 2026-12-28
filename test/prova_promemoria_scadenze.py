# Prova: promemoria scaduti in rosso e in scadenza entro 24 ore (oggi o domani) evidenziati (v2.30).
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
    for tema in ['light','dark']:
        pg=b.new_page(viewport={'width':390,'height':844},color_scheme=tema);err=[]
        pg.on('pageerror',lambda e:err.append(str(e)))
        pg.add_init_script('window.__T='+json.dumps(data))
        pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
        pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
        pg.evaluate("""(()=>{const g=n=>{const d=new Date(TODAY+'T12:00:00');d.setDate(d.getDate()+n);return sxIso(d)};S.pm=(S.pm||[]).filter(t=>t.owner!=ME.name);
          [['P-ieri',-1],['P-oggi',0],['P-domani',1],['P-dopodomani',2],['P-senza',null]].forEach(([d,n])=>S.pm.push({id:d,desc:d,owner:ME.name,members:[],due:n==null?'':g(n),done:'',status:'aperta',tipo:'Promemoria',note:'',created_at:new Date().toISOString()}));
          V.tab='andamento';V.me=ME.name;draw()})()""");pg.wait_for_timeout(250)
        cls=pg.evaluate("Object.fromEntries([...document.querySelectorAll('.pmrow')].map(r=>[r.querySelector('.pmt').innerText.replace(/^(Scaduto|Scade oggi|Scade domani)/,'').split(' · ')[0].trim(),r.className]))")
        ok('od' in cls.get('P-ieri',''),f'[{tema}] scaduto: riga rossa')
        ok('soon' in cls.get('P-oggi','') and 'soon' in cls.get('P-domani',''),f'[{tema}] oggi e domani: riga evidenziata')
        ok('soon' not in cls.get('P-dopodomani','x') and 'od' not in cls.get('P-dopodomani','x') and cls.get('P-senza','x')=='pmrow',f'[{tema}] dopodomani e senza data: normali')
        txt=pg.inner_text('.pmbox')
        ok('Scade oggi' in txt and 'Scade domani' in txt and 'Scaduto' in txt,f'[{tema}] etichette «Scaduto», «Scade oggi», «Scade domani»')
        ok('1 scaduto' in txt and '2 in scadenza' in txt,f'[{tema}] in alto il conteggio')
        col=pg.evaluate("(()=>{const r=document.querySelector('.pmrow.soon'),c=getComputedStyle(r);return [c.backgroundColor,getComputedStyle(r.querySelector('.pmt')).color]})()")
        ok(col[0]!=col[1],f'[{tema}] testo leggibile sullo sfondo ({col})')
        pg.locator('.pmbox').screenshot(path=f'/tmp/pm_{tema}.png')
        ok(not err,f'[{tema}] nessun errore '+' | '.join(err[:2]))
        pg.close()
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
