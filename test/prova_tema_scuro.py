import os,sys,re
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
from playwright.sync_api import sync_playwright
# 1) niente istruzioni che i Safari di iOS prima della 17.5 non capiscono
css=open(os.path.join(QUI,'..','app','index.html'),encoding='utf-8').read()
if 'light-dark(' in css: print(' ERRORE: index.html usa light-dark(), che iOS < 17.5 non capisce');sys.exit(1)
print('css senza light-dark(): ok')
data=open(os.path.join(QUI,'dati_prova.json')).read();mock=open(os.path.join(QUI,'supabase_finto.js')).read()
def lum(c):
    v=[int(x) for x in re.findall(r'[\d.]+',c)[:3]];f=lambda x:(x/255)/12.92 if x/255<=0.03928 else (((x/255)+0.055)/1.055)**2.4
    r,g,b=[f(x) for x in v];return 0.2126*r+0.7152*g+0.0722*b
def contrasto(a,b):
    la,lb=sorted([lum(a),lum(b)],reverse=True);return (la+0.05)/(lb+0.05)
ko=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    for schema in ['dark','light']:
        pg=b.new_page(viewport={'width':390,'height':844},color_scheme=schema);errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.add_init_script('window.__T='+data)
        pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
        pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
        pg.evaluate("V.amb='tutte';V.tab='plan';V.su=true;V.day='2026-12-05';V.sta='tutte';draw()");pg.wait_for_timeout(250)
        pg.evaluate("taskForm(S.tasks.find(t=>t.status=='aperta'))");pg.wait_for_timeout(250)
        for sel in ['#dlg','#body .sudesc','.daysum','#dlg input#fd']:
            st=pg.evaluate(f"""(()=>{{const e=document.querySelector('{sel}');if(!e)return null;let n=e,bg='rgba(0, 0, 0, 0)';while(n&&n.nodeType==1){{const c=getComputedStyle(n).backgroundColor;const m=c.match(/rgba\\([^)]*,\\s*([\\d.]+)\\)/);if(!/transparent/.test(c)&&!(m&&+m[1]<0.5)){{bg=c;break}}n=n.parentElement}}if(bg=='rgba(0, 0, 0, 0)')bg='{'rgb(15, 21, 32)' if schema=='dark' else 'rgb(255, 255, 255)'}';return[getComputedStyle(e).color,bg]}})()""")
            if not st: continue
            c=contrasto(*st);print(f' {schema} {sel}: testo {st[0]} su {st[1]} contrasto {c:.1f}')
            if c<4.5: ko.append(f'{schema} {sel} contrasto {c:.1f}')
        print(' ERRORI',errs);pg.close()
    b.close()
if ko: print(' ERRORE: testo poco leggibile:',ko);sys.exit(1)
