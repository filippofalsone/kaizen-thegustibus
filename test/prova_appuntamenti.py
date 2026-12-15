import os,sys
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=open(os.path.join(QUI,'dati_prova.json')).read();mock=open(os.path.join(QUI,'supabase_finto.js')).read()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    for vw,vh,lab in [(1280,900,'pc'),(390,844,'tel')]:
        ctx=b.new_context(viewport={'width':vw,'height':vh});pg=ctx.new_page();errs=[];pops=[]
        pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append('console:'+m.text))
        ctx.on('page',lambda np:(pops.append(np.url),np.close()))
        pg.add_init_script('window.__T='+data+';window.__T.appuntamenti=[];window.open=(u)=>{(window.__open=window.__open||[]).push(u);return {}}')
        pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
        pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
        print(lab,'S.app caricato:',pg.evaluate("Array.isArray(S.app)"))
        sid=pg.evaluate("S.stories.find(s=>s.status=='attiva'&&s.owner==V.me&&s.members.length).id")
        pg.evaluate(f"storyForm(st('{sid}'))");pg.wait_for_timeout(200)
        print(' riquadro appuntamenti:',bool(pg.query_selector('#dlg .apb')))
        pg.evaluate("document.querySelector('#dlg .apb').open=true");pg.click('#apnew');pg.wait_for_timeout(200)
        print(' titolo proposto:',pg.input_value('#apt'),'| invitati spuntati:',pg.eval_on_selector_all('.apppl input:checked','x=>x.map(e=>e.value)'))
        pg.fill('#apd','2026-12-19');pg.fill('#aph','10:30');pg.select_option('#apu','90');pg.fill('#apl','Ufficio')
        pg.click('#apgo');pg.wait_for_timeout(500)
        pops=pg.evaluate('window.__open||[]');print(' google aperto:',pops[-1][:70] if pops else None)
        from urllib.parse import urlparse,parse_qs
        q=parse_qs(urlparse(pops[-1]).query) if pops else {}
        print(' dates',q.get('dates'),'ctz',q.get('ctz'),'add',q.get('add'),'loc',q.get('location'))
        print(' segnato:',pg.evaluate("S.app.length"),'| bollino storie:',end=' ')
        pg.click('#dlg #cx');pg.wait_for_timeout(150);pg.evaluate("V.tab='storie';V.sAmb='tutte';draw()");pg.wait_for_timeout(200)
        print(pg.eval_on_selector_all('.aptag','x=>x.map(e=>e.innerText)')[:2])
        pg.click('.aptag');pg.wait_for_timeout(200);print(' vista:',pg.inner_text('#apview .allist')[:120].replace('\n',' | '))
        pg.click('#apview [data-ape]');pg.wait_for_timeout(200);pg.fill('#aph','11:00');pg.click('#apsv');pg.wait_for_timeout(300)
        print(' modificato:',pg.evaluate("apQuando(S.app[0])"),'aperture google:',len(pg.evaluate('window.__open||[]')))
        # nuovo sotto-task con appuntamento in sospeso
        pg.evaluate(f"V.tab='plan';draw();taskForm(null,'{sid}')");pg.wait_for_timeout(200)
        pg.fill('#fd','Prova appuntamento');pg.evaluate("$('fn').value='Perché: prova.\\nChe cosa fare: verificare gli appuntamenti nel sotto-task nuovo.\\nQuando è finito: quando il bollino compare.'");pg.evaluate("document.querySelector('#dlg .apb').open=true");pg.click('#apnew');pg.wait_for_timeout(150)
        print(' titolo task:',pg.input_value('#apt'));pg.click('#apgo');pg.wait_for_timeout(300)
        print(' in sospeso:',pg.inner_text('#aplist')[:90].replace('\n',' '))
        pg.evaluate("if($('fc'))$('fc').value=$('fc').options[0].value");
        pg.evaluate("const c=S.cat&&S.cat.find(c=>c.attiva);if(c&&typeof catPickSet=='function')catPickSet(c.nome);else if($('fcat'))$('fcat').value=$('fcat').options[1].value")
        pg.evaluate("const s=$('ftp');if(s)s.value='Pianificata';const p=$('fpt');if(p){p.value=p.options?p.options[p.options.length-1].value:'3'}")
        pg.click('#dlg button.btn.p');pg.wait_for_timeout(600)
        print(' dopo Salva:',pg.evaluate("S.app.map(a=>a.tipo+':'+a.rif)"),'toast:',pg.inner_text('#toast')[:80])
        # elimina
        pg.once('dialog',lambda d:d.accept());pg.evaluate("V.tab='storie';draw()");pg.wait_for_timeout(150);pg.click('.aptag');pg.wait_for_timeout(150);pg.click('#apview [data-apd]');pg.wait_for_timeout(300)
        print(' dopo togli:',pg.evaluate("S.app.length"))
        print(' ERRORI',errs);ctx.close()
    b.close()
