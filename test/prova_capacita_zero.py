# Prova: capacità 0 = persona non valutata (v2.22)
# Nella tabella "Tempi, punti e capacità" delle Retrospettive la riga si svuota, senza rosso, e va in fondo;
# scrivendo 0 nella casella del prossimo ciclo la riga si aggiorna subito; nell'Andamento la barra diventa "non valutato".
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
    pg.evaluate("ME.is_admin=true")
    # una retrospettiva con attività fatte, e la successiva
    info=pg.evaluate("""(()=>{const rs=R();for(let i=0;i<rs.length-1;i++){const r=rs[i];const ps=active().filter(p=>tempiDi(p,r).n);if(ps.length>=2)return{r,nx:rs[i+1],ps}}return null})()""")
    ok(info is not None,"c'è un ciclo con almeno due persone che hanno chiuso attività")
    r,nx,ps=info['r'],info['nx'],info['ps'];chi=ps[0]
    html=lambda:pg.evaluate(f"(()=>{{const d=document.createElement('div');d.innerHTML=tempiBox({json.dumps(r)});document.body.appendChild(d);const rows=[...d.querySelectorAll('tbody tr')].map(tr=>[tr.cells[0].textContent,tr.textContent,tr.querySelectorAll('.late-t').length,tr.className]);d.remove();return rows}})()")
    prima=html();riga=[x for x in prima if x[0]==chi][0]
    ok('non valutato' not in riga[1],'con capacità normale la riga ha i valori')
    # capacità 0 nel ciclo mostrato
    pg.evaluate(f"S.cap=(S.cap||[]).concat([{{persona:{json.dumps(chi)},retro:{json.dumps(r)},ore:0}}])")
    dopo=html();riga=[x for x in dopo if x[0]==chi][0]
    ok('non valutato · capacità 0' in riga[1] and riga[2]==0,'con capacità 0 la riga è vuota, "non valutato", senza rosso')
    ok(dopo[-1][0]==chi,'la persona non valutata va in fondo alla tabella')
    # Andamento della persona
    bar=pg.evaluate(f"capBar({json.dumps(chi)},{json.dumps(r)})")
    ok('non valutato' in bar and 'class="bar"' not in bar,"nell'Andamento la barra diventa non valutato")
    # scrivere 0 nella casella del prossimo ciclo: la riga si aggiorna subito
    altro=ps[1]
    pg.evaluate(f"(()=>{{const d=document.createElement('div');d.id='tmpprova';d.innerHTML=tempiBox({json.dumps(r)});document.body.prepend(d)}})()")
    inp=pg.locator(f'#tmpprova input.capin[data-cap="{altro}"]')
    ok(inp.count()==1,"c'è la casella della capacità del prossimo ciclo")
    pg.evaluate(f"(()=>{{const i=document.querySelector('#tmpprova input.capin[data-cap=\"{altro}\"]');i.value='0';capSave(i)}})()");pg.wait_for_timeout(600)
    ok(pg.evaluate(f"capOf({json.dumps(altro)},{json.dumps(nx)})")==0,'capacità 0 salvata per il prossimo ciclo')
    ok('non verrà valutato' in (pg.evaluate("document.getElementById('toast').textContent") or ''),'messaggio "non verrà valutato"')
    riga=[x for x in html() if x[0]==altro][0]
    ok('non valutato' in riga[1],'la riga si svuota subito, senza ricaricare')
    ok(not err,'nessun errore '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
