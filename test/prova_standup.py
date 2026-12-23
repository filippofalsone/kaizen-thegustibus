# Prova: scheda «Stand-up» – imprevisti per settore (v2.25)
# Solo ieri e oggi; settori = aree della Matrice RACI; niente nomi; persona scelta in basso a sinistra
# oppure «Tutto il team» (solo amministratori, solo in questa scheda).
import os,sys,json
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
ko=[]
def ok(c,m):
    print(' ','✓' if c else '✗',m)
    if not c: ko.append(m)
PREP="""(()=>{const g=q=>sxGiorno(q),c=S.cat.filter(x=>x.attiva!==false);const a1=c[0],a2=c.find(x=>x.area!=a1.area);
const ps=active().filter(p=>p!='Tutti').slice(0,2);const mk=(id,d,o,cat,min,mig,story)=>({id,desc:'Imprevisto '+id,story:story||null,owner:o,members:[],due:d,done:d,status:'fatta',prio:'Media',cad:'Una tantum',note:'',tipo:'Imprevisto',categoria:cat,minuti:String(min),migliorabile:mig,chi_poteva:'',sigla:''});
S.tasks.forEach(t=>{if(t.done==g('ieri')||t.done==g('oggi'))t.done='2000-01-01'});
S.tasks.push(mk('SXA',g('ieri'),ps[0],a1.nome,45,'SI'),mk('SXB',g('ieri'),ps[0],a1.nome,5,'NO'),mk('SXC',g('ieri'),ps[1],a2.nome,30,'SI'),mk('SXD',g('oggi'),ps[1],a1.nome,10,''),mk('SXE',g('ieri'),ps[0],'Categoria vecchia',15,'SI'));
const x=mk('SXF',g('ieri'),ps[0],a1.nome,20,'SI');x.status='annullata';S.tasks.push(x);
return{p0:ps[0],p1:ps[1],a1:a1.area,a2:a2.area}})()"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':1280,'height':900});err=[]
    pg.on('pageerror',lambda e:err.append(str(e)))
    pg.add_init_script('window.__T='+json.dumps(data))
    pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
    pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
    pg.evaluate("ME.is_admin=true")
    I=pg.evaluate(PREP)
    tabs=pg.evaluate("[...document.querySelectorAll('#tabs .tab')].map(b=>b.dataset.t)")
    ok('standup' in tabs and tabs.index('standup')==tabs.index('gantt')-1,'la voce Stand-up è nel menu subito prima del Gantt')
    pg.evaluate(f"V.me={json.dumps(I['p0'])};V.sxTutti=false;V.sxg='ieri'")
    pg.click('#tabs .tab[data-t=standup]');pg.wait_for_timeout(200)
    body=lambda:pg.inner_text('#body')
    t=body()
    ok('Imprevisto SXA' in t and 'Imprevisto SXB' in t and 'Imprevisto SXE' in t,'persona scelta: vede i suoi imprevisti di ieri')
    ok('Imprevisto SXC' not in t and 'Imprevisto SXD' not in t,'non vede quelli di un collega né quelli di oggi')
    ok('Imprevisto SXF' not in t,'gli annullati non contano')
    ok(f"Imprevisti di {I['p0']}" in t,'in alto si capisce di chi sono gli imprevisti')
    sec=pg.evaluate("[...document.querySelectorAll('.sxsec')].map(s=>[s.querySelector('h2').textContent,s.querySelectorAll('li').length,s.querySelector('.sxnum').innerText])")
    ok(sec and sec[0][0]==I['a1'] and sec[0][1]==2,'raggruppati per area della Matrice, il settore più colpito per primo')
    ok(any(s[0]=='Senza attività della Matrice' for s in sec),'una categoria fuori Matrice va in «Senza attività della Matrice»')
    ok('50 min' in sec[0][2] and '1 su 2' in sec[0][2],'numeri del settore: tempo e migliorabili')
    ok(pg.locator('.sxtag.si').count()>=1 and pg.locator('.sxtag.no').count()==1,'etichette migliorabile / non migliorabile')
    ok(pg.locator('#add').is_hidden() and pg.locator('#fab').is_hidden(),'nessun pulsante «Nuovo» nella scheda')
    # Tutto il team
    ok(pg.locator('#me option[value=__tutti]').count()==1,'l\'amministratore trova «Tutto il team» nel menu in basso a sinistra')
    pg.select_option('#me','__tutti');pg.wait_for_timeout(200);t=body()
    ok('Imprevisto SXC' in t and 'Imprevisto SXA' in t,'«Tutto il team»: vede gli imprevisti di tutti')
    ok(I['p0'] not in t.replace('Imprevisti di','') and I['p1'] not in t,'nessun nome di persona nella pagina')
    ok(pg.evaluate("V.me")==I['p0'],'la persona scelta resta la stessa per le altre schede')
    pg.click('[data-sxg=oggi]');pg.wait_for_timeout(150);t=body()
    ok('Imprevisto SXD' in t and 'Imprevisto SXA' not in t,'«Oggi» mostra solo gli imprevisti di oggi')
    ok('migliorabile non indicato' in t,'se il migliorabile manca si vede')
    pg.click('#tabs .tab[data-t=plan]');pg.wait_for_timeout(150)
    ok(pg.locator('#me option[value=__tutti]').count()==0,'nelle altre schede «Tutto il team» non c\'è')
    # giorno vuoto
    pg.evaluate("S.tasks.forEach(t=>{if(t.id.startsWith('SX'))t.done='2000-01-01'});V.tab='standup';draw()");pg.wait_for_timeout(100)
    ok('Nessun imprevisto chiuso' in body(),'giorno senza imprevisti: messaggio chiaro')
    # telefono: la barra in basso ci sta
    pg.set_viewport_size({'width':390,'height':844});pg.evaluate(PREP);pg.evaluate("V.sxg='ieri';draw()");pg.wait_for_timeout(200)
    ov=pg.evaluate("(()=>{const n=document.getElementById('tabs');return [...n.children].some(b=>b.scrollWidth>b.clientWidth+1)||n.scrollWidth>n.clientWidth+1})()")
    ok(not ov,'sul telefono le voci del menu in basso non escono dallo spazio')
    wide=pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1")
    ok(wide,'sul telefono la pagina non scorre di lato')
    pg.screenshot(path='/tmp/standup_tel.png',full_page=True)
    # utente normale: solo i suoi, niente «Tutto il team»
    pg.set_viewport_size({'width':1280,'height':900})
    pg.evaluate("ME.is_admin=false;ME.super_user=false;V.sxTutti=true;draw()");pg.wait_for_timeout(150)
    ok(pg.locator('#me option[value=__tutti]').count()==0,'chi non è amministratore non può scegliere «Tutto il team»')
    pg.screenshot(path='/tmp/standup_pc.png',full_page=True)
    ok(not err,'nessun errore '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
