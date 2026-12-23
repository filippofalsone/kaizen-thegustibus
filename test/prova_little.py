# Prova: legge di Little nelle Statistiche (v2.26) – numero in evidenza, riga di spiegazione, dettaglio «Come si calcola?»
# e messaggi per i casi particolari (nessuna chiusura, aperte in aumento, attività ferme).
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
    # dati controllati: 10 aperte, 28 chiuse nelle ultime 4 settimane -> 1 al giorno -> 10 giorni
    pg.evaluate("""(()=>{const d=n=>{const x=new Date(TODAY+'T12:00:00');x.setDate(x.getDate()-n);return sxIso(x)};
      S.tasks=[];for(let i=0;i<10;i++)S.tasks.push({id:'A'+i,desc:'a',status:'aperta',owner:'Marta',members:[],created_at:d(i==0?40:2)+'T09:00:00Z',due:null,done:''});
      for(let i=0;i<28;i++)S.tasks.push({id:'C'+i,desc:'c',status:'fatta',owner:'Marta',members:[],created_at:d(35)+'T09:00:00Z',done:d(i%27),due:null})})()""")
    D=pg.evaluate("flLittleDati()")
    ok(abs(D['thr']-1)<1e-9 and abs(D['tempo']-10)<1e-9,'10 aperte ÷ 1 chiusa al giorno = 10 giorni (28 chiuse ÷ 28 giorni di calendario)')
    ok(D['soglia']==30 and D['ferme']==1,'attività ferme: oltre il triplo del tempo medio (30 giorni), qui 1')
    h=pg.evaluate("(()=>{const x=document.createElement('div');x.innerHTML=flLittle();return x.innerText})()")
    ok('Tempo medio di attraversamento' in h and '10 giorni' in h.replace('\n',' '),'numero in evidenza in giorni (non lavorativi)')
    ok('10 attività aperte ÷ 1 chiuse al giorno' in h and 'media delle ultime 4 settimane' in h,'riga di spiegazione con il periodo')
    ok('Parti dalla prima' in h,'suggerimento per accorciarlo')
    ok("Che cos'è e come si calcola?" in h and 'fila alla cassa' in h,'dettaglio da aprire con la spiegazione e l\'esempio')
    ok('1 attività è aperta da più di 30 giorni' in h,'messaggio sulle attività ferme')
    ok('stanno aumentando' not in h,'nessun avviso quando le chiusure superano le aperture')
    # aperture superiori alle chiusure
    pg.evaluate("for(let i=0;i<30;i++)S.tasks.push({id:'N'+i,desc:'n',status:'aperta',owner:'Marta',members:[],created_at:TODAY+'T08:00:00Z',done:'',due:null})")
    h=pg.evaluate("(()=>{const x=document.createElement('div');x.innerHTML=flLittle();return x.innerText})()")
    ok('Le attività aperte stanno aumentando' in h,'avviso quando le aperture superano le chiusure')
    # importate già chiuse: non contano come aperte nel periodo
    pg.evaluate("S.tasks.push({id:'I1',desc:'i',status:'fatta',owner:'Marta',members:[],created_at:TODAY+'T08:00:00Z',done:'2026-11-01',due:null})")
    ok(pg.evaluate("flLittleDati().nuove")==D['nuove']+30,'le attività importate già chiuse non contano come aperte')
    # nessuna chiusura
    pg.evaluate("S.tasks=S.tasks.filter(t=>t.status!='fatta')")
    h=pg.evaluate("(()=>{const x=document.createElement('div');x.innerHTML=flLittle();return x.innerText})()")
    ok('Dato non disponibile: nessuna attività chiusa nel periodo' in h,'nessuna chiusura: niente divisione per zero')
    ok(not err,'nessun errore '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
