import os,sys
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
data=open(os.path.join(QUI,'dati_prova.json')).read();mock=open(os.path.join(QUI,'supabase_finto.js')).read()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    for vw,vh,lab in [(1280,900,'pc'),(390,844,'tel')]:
        pg=b.new_page(viewport={'width':vw,'height':vh},accept_downloads=True);errs=[];dlg=[]
        pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append('console:'+m.text))
        pg.on('dialog',lambda d:(dlg.append(d.message),d.accept()))
        pg.add_init_script('window.__T='+data)
        pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
        pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
        for role in ['standard','admin']:
            if role=='admin': pg.evaluate("ME.is_admin=true;draw()")
            for t in ['andamento','plan','storie','gantt','retro','persone']:
                pg.click(f'[data-t="{t}"]');pg.wait_for_timeout(150)
                assert pg.inner_text('#body').strip()!='' or t=='gantt', t
            print(lab,role,'schede ok; pulsante chiusura:',bool(pg.query_selector('[data-t="plan"]') and (pg.click('[data-t="plan"]') or pg.query_selector('#csgo'))),'| bozze box:',bool(pg.click('[data-t="storie"]') or pg.query_selector('.bzbox')))
        # chiusura con minuti obbligatori
        pg.click('[data-t="plan"]');pg.click('#csgo');pg.wait_for_timeout(200)
        g=pg.evaluate("csData(V.csR).filter(g=>g.aperti.length).flatMap(g=>g.aperti.map(t=>t.id)).slice(0,3)")
        pg.check(f'[data-csa="chiudi:{g[0]}"]');pg.wait_for_timeout(150)
        print(' campi richiesti evidenziati:',pg.eval_on_selector_all('select.need','x=>x.length'))
        pg.click('[data-csok="1"]');pg.wait_for_timeout(200);print(' avviso:',dlg[-1][:70] if dlg else None)
        pg.select_option(f'[data-csm="{g[0]}"]','30');pg.select_option(f'[data-csg="{g[0]}"]','NO')
        pg.check(f'[data-csa="riporta:{g[1]}"]');pg.wait_for_timeout(150)
        pg.click('[data-csok="1"]');pg.wait_for_timeout(300)
        print(' chiuso:',pg.evaluate(f"(t=>[t.status,t.minuti,t.migliorabile])(S.tasks.find(x=>x.id=='{g[0]}'))"),'riportato:',pg.evaluate(f"(t=>[t.due,t.riporti])(S.tasks.find(x=>x.id=='{g[1]}'))"))
        pg.click('#csx');pg.click('[data-t="storie"]');pg.wait_for_timeout(150)
        sid=pg.evaluate(f"S.tasks.find(x=>x.id=='{g[1]}').story")
        pg.evaluate(f"V.sAmb='tutte';V.open['{sid}']=true;draw()");pg.wait_for_timeout(200)
        print(' bollino in Storie:',pg.eval_on_selector_all('#body .vtag.r','x=>x.map(e=>e.innerText)')[:2])
        pg.click('[data-t="persone"]');pg.wait_for_timeout(150);pg.evaluate("V.ptab='admin';draw()");pg.wait_for_timeout(150)
        with pg.expect_download() as d: pg.click('#bkgo')
        print(' backup:',d.value.suggested_filename)
        print(' ERRORI',errs);pg.close()
    b.close()
