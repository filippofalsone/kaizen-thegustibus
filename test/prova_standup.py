# Prova: scheda «Stand-up» – imprevisti per settore (v2.25)
# Periodo dal giorno scelto fino a oggi (di base ieri, il lunedì da venerdì; mai prima del 10/12/2026); settori = aree della Matrice RACI; niente nomi; persona scelta in basso a sinistra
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
PREP="""(()=>{const g=q=>{const d=new Date(TODAY+'T12:00:00');if(q=='ieri')d.setDate(d.getDate()-1);if(q=='l'){const x=new Date(sxDalBase()+'T12:00:00');x.setDate(x.getDate()-1);return sxIso(x)}return sxIso(d)},c=S.cat.filter(x=>x.attiva!==false);const a1=c[0],a2=c.find(x=>x.area!=a1.area);
const ps=active().filter(p=>p!='Tutti').slice(0,2);const mk=(id,d,o,cat,min,mig,story)=>({id,desc:'Imprevisto '+id,story:story||null,owner:o,members:[],due:d,done:d,status:'fatta',prio:'Media',cad:'Una tantum',note:'',tipo:'Imprevisto',categoria:cat,minuti:String(min),migliorabile:mig,chi_poteva:'',sigla:''});
S.tasks.forEach(t=>{if(t.done>=g('l'))t.done='2000-01-01'});
S.tasks.push(mk('SXA',g('ieri'),ps[0],a1.nome,45,'SI'),mk('SXB',g('ieri'),ps[0],a1.nome,5,'NO'),mk('SXC',g('ieri'),ps[1],a2.nome,30,'SI'),mk('SXD',g('oggi'),ps[1],a1.nome,10,''),mk('SXE',g('ieri'),ps[0],'Categoria vecchia',15,'SI'));
S.tasks.push(mk('SXG',g('l'),ps[0],a1.nome,25,'SI'));const x=mk('SXF',g('ieri'),ps[0],a1.nome,20,'SI');x.status='annullata';S.tasks.push(x);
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
    pg.evaluate(f"V.me={json.dumps(I['p0'])};V.sxTutti=false;V.sxDal=''")
    pg.click('#tabs .tab[data-t=standup]');pg.wait_for_timeout(200)
    body=lambda:pg.inner_text('#body')
    t=body()
    ok('Imprevisto SXA' in t and 'Imprevisto SXB' in t and 'Imprevisto SXE' in t,'persona scelta: vede i suoi imprevisti di ieri')
    ok('Imprevisto SXC' not in t,'non vede quelli di un collega')
    ok('Imprevisto SXF' not in t,'gli annullati non contano')
    hid=pg.evaluate("""(()=>{const g=sxDal(),a=S.cat.find(x=>x.attiva!==false).nome,mk=(id,story,x)=>Object.assign({id,desc:'Imprevisto '+id,story,owner:V.me,members:[],due:g,done:g,status:'fatta',prio:'Media',cad:'Una tantum',note:'',tipo:'Imprevisto',categoria:a,minuti:'10',migliorabile:'SI',chi_poteva:'',sigla:''},x||{});
      S.stories.push({id:'ST-SXR',title:'Riservata',owner:V.me,members:[],status:'attiva',phase:'Chiusa',riservata:true,bozza:false},{id:'ST-SXB',title:'Bozza',owner:V.me,members:[],status:'annullata',phase:'Da fare',riservata:false,bozza:true,pubblica_dal:null});
      S.tasks.push(mk('SXH1','ST-SXR'),mk('SXH2','ST-SXB'),mk('SXH3',null,{riservata:true}),mk('SXH4',null,{bozza:true}));draw();return document.getElementById('body').innerText})()""")
    ok(not any('Imprevisto SXH'+k in hid for k in '1234'),'esclusi i task riservati o in bozza e quelli di storie riservate o in bozza, anche chiuse o annullate')
    pg.evaluate("S.tasks=S.tasks.filter(t=>!t.id.startsWith('SXH'));S.stories=S.stories.filter(s=>!s.id.startsWith('ST-SX'));draw()")
    ok('Imprevisto SXG' not in t,'di base il periodo parte da ieri (il lunedì da venerdì): il giorno prima non c\'è')
    ok(pg.evaluate("sxDalBase('2026-12-21')")=='2026-12-18','il lunedì il periodo parte da venerdì')
    ok(pg.evaluate("sxDalBase('2026-12-23')")=='2026-12-22','negli altri giorni parte da ieri')
    ok(pg.get_attribute('#sxdal','min')=='2026-12-10' and pg.get_attribute('#sxdal','max')==pg.evaluate('TODAY'),'si può scegliere dal 10/12/2026 fino a oggi')
    ok(f"Imprevisti di {I['p0']}" in t,'in alto si capisce di chi sono gli imprevisti')
    sec=pg.evaluate("[...document.querySelectorAll('.sxsec')].map(s=>[s.querySelector('h2').textContent,s.querySelectorAll('li').length,s.querySelector('.sxnum').innerText])")
    ok(sec and sec[0][0]==I['a1'] and sec[0][1]==2,'raggruppati per area della Matrice, il settore più colpito per primo')
    ok(any(s[0]=='Senza attività della Matrice' for s in sec),'una categoria fuori Matrice va in «Senza attività della Matrice»')
    ok('50 min' in sec[0][2] and '1 su 2' in sec[0][2],'numeri del settore: tempo e migliorabili')
    ok(pg.locator('.sxtag.si').count()>=1 and pg.locator('.sxtag.no').count()==1,'etichette migliorabile / non migliorabile')
    ok(pg.locator('#add').is_hidden() and pg.locator('#fab').is_hidden(),'nessun pulsante «Nuovo» nella scheda')
    ap=pg.evaluate("""(()=>{const a=S.cat.find(x=>x.attiva!==false).nome,dal=sxDal(),prima=(()=>{const x=new Date(dal+'T12:00:00');x.setDate(x.getDate()-5);return sxIso(x)})();
      const mk=(id,c,due)=>({id,desc:'Imprevisto '+id,story:null,owner:V.me,members:[],due,done:'',status:'aperta',tipo:'Imprevisto',categoria:a,minuti:null,migliorabile:'',created_at:c+'T09:00:00'});
      S.tasks.push(mk('SXO1',TODAY,TODAY),mk('SXO2',prima,TODAY),mk('SXO3',prima,prima));draw();
      const li=id=>{const b=document.querySelector('[data-edit='+id+']');return b?b.closest('li').innerText:''};return{o1:li('SXO1'),o2:li('SXO2'),o3:li('SXO3'),tot:document.querySelector('.sxtot').innerText}})()""")
    ok('Da fare' in ap['o1'] and 'migliorabile' not in ap['o1'],'un imprevisto ancora da fare inserito nel periodo c\'è, con lo stato «Da fare»')
    ok(ap['o2']!='','anche quello inserito prima ma in scadenza nel periodo')
    ok(ap['o3']=='','quello vecchio, fuori dal periodo, no')
    ok('ancora da fare' in ap['tot'],'in alto si vede quanti sono ancora da fare')
    pg.evaluate("S.tasks=S.tasks.filter(t=>!t.id.startsWith('SXO'));draw()")
    pg.click('.sxd >> text=Imprevisto SXA');pg.wait_for_timeout(250)
    ok(pg.evaluate("$('dlg').open") and pg.input_value('#fd')=='Imprevisto SXA','toccando il task si apre il suo dettaglio')
    pg.evaluate("$('dlg').close()")
    sid=pg.evaluate("(()=>{const s=S.stories.find(s=>s.status=='attiva'&&!s.riservata&&!isDraft(s));S.tasks.find(t=>t.id=='SXA').story=s.id;draw();return s.id})()");pg.wait_for_timeout(150)
    ok(pg.locator(f'.sxst[data-sedit="{sid}"]').count()==1,'sotto il task c\'è la sua storia')
    st=pg.evaluate(f"(()=>{{const s=S.stories.find(x=>x.id=={json.dumps(sid)});const r=document.querySelector('.sxst[data-sedit=\"{sid}\"]').parentElement;return [r.querySelector('.sxstato').textContent,s.phase,document.querySelector('[data-edit=SXA]').parentElement.querySelector('.sxstato').textContent]}})()")
    ok(st[2]=='Fatto' and st[0]==({'Chiusa':'Chiusa','In corso':'In corso'}.get(st[1],'Da fare')),'a sinistra di task e storia c\'è lo stato ('+str(st)+')')
    ok(pg.evaluate("[sxStato({status:'aperta',tipo:'In valutazione'},'t'),sxStato({status:'aperta',due:'2000-01-01'},'t'),sxStato({status:'annullata',phase:'In corso'},'s')].join('|')").count('In valutazione')==1 and 'Scaduto' in pg.evaluate("sxStato({status:'aperta',due:'2000-01-01'},'t')") and 'Annullata' in pg.evaluate("sxStato({status:'annullata',phase:'In corso'},'s')"),'stati: in valutazione, scaduto, annullata')
    pg.click(f'.sxst[data-sedit="{sid}"]');pg.wait_for_timeout(250)
    ok(pg.evaluate("$('dlg').open") and sid in pg.inner_text('#frm'),'toccando la storia si apre il dettaglio della storia')
    pg.evaluate("$('dlg').close();S.tasks.find(t=>t.id=='SXA').story=null;draw()")
    # Tutto il team
    ok(pg.locator('#me option[value=__tutti]').count()==1,'l\'amministratore trova «Tutto il team» nel menu in basso a sinistra')
    pg.select_option('#me','__tutti');pg.wait_for_timeout(200);t=body()
    ok('Imprevisto SXC' in t and 'Imprevisto SXA' in t,'«Tutto il team»: vede gli imprevisti di tutti')
    ok(I['p0'] not in t.replace('Imprevisti di','') and I['p1'] not in t,'nessun nome di persona nella pagina')
    ok(pg.evaluate("V.me")==I['p0'],'la persona scelta resta la stessa per le altre schede')
    ok('Imprevisto SXD' in t,'il periodo arriva fino a oggi')
    g3=pg.evaluate("(()=>{const d=new Date(sxDalBase()+'T12:00:00');d.setDate(d.getDate()-1);return sxIso(d)})()")
    pg.fill('#sxdal',g3);pg.dispatch_event('#sxdal','change');pg.wait_for_timeout(150);t=body()
    ok('Imprevisto SXG' in t and 'Imprevisto SXA' in t and 'Da ' in t,'scegliendo un giorno di partenza si vedono tutti i giorni fino a oggi')
    pg.fill('#sxdal','2026-12-01');pg.dispatch_event('#sxdal','change');pg.wait_for_timeout(150)
    ok(pg.evaluate("sxDal()")=='2026-12-10','prima del 10/12 non si può andare')
    pg.click('[data-sxdal="'+pg.evaluate('TODAY')+'"]');pg.wait_for_timeout(150);t=body()
    ok('Imprevisto SXD' in t and 'Imprevisto SXA' not in t,'«Oggi» mostra solo gli imprevisti di oggi')
    ok('migliorabile non indicato' in t,'se il migliorabile manca si vede')
    pg.click('#tabs .tab[data-t=plan]');pg.wait_for_timeout(150)
    ok(pg.locator('#me option[value=__tutti]').count()==0,'nelle altre schede «Tutto il team» non c\'è')
    # giorno vuoto
    pg.evaluate("S.tasks.forEach(t=>{if(t.id.startsWith('SX'))t.done='2000-01-01'});V.tab='standup';draw()");pg.wait_for_timeout(100)
    ok('Nessun imprevisto ' in body() and pg.locator('.sxsec').count()==0,'giorno senza imprevisti: messaggio chiaro')
    # telefono: la barra in basso ci sta
    pg.set_viewport_size({'width':390,'height':844});pg.evaluate(PREP);pg.evaluate("V.sxDal='';draw()");pg.wait_for_timeout(200)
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
