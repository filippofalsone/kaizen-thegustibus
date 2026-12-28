# Prova: documento da pubblicare in Kaizen Docs alla chiusura della storia (v2.33).
# Solo il responsabile lo vede; solo PDF; dopo il salvataggio parte kd_proponi; sulla scheda lo stato.
import os,sys,json,base64
QUI=os.path.dirname(os.path.abspath(__file__))
BASE=os.environ.get('KAIZEN_URL','http://localhost:8765/app/')
from playwright.sync_api import sync_playwright
data=json.load(open(os.path.join(QUI,'dati_prova.json')));mock=open(os.path.join(QUI,'supabase_finto.js')).read()
PDF=b"%PDF-1.4\n% prova\n%%EOF\n"
ko=[]
def ok(c,m):
    print(' ','✓' if c else '✗',m)
    if not c: ko.append(m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844});err=[]
    pg.on('pageerror',lambda e:err.append(str(e)))
    pg.add_init_script('window.__T='+json.dumps(data))
    pg.route('**/lib/supabase-2.120.0.js',lambda r:r.fulfill(status=200,body=mock,headers={"content-type":"application/javascript"}))
    pg.goto(BASE+'index.html');pg.wait_for_timeout(1300)
    # rpc finte: registrano le proposte
    pg.evaluate("""window.__PROP=[];const r0=sb.rpc.bind(sb);sb.rpc=async(n,a)=>{if(n=='kd_proponi'){__PROP.push(a);return{data:__PROP.length,error:null}}
      if(n=='kd_proposte_storie')return{data:__PROP.map((x,i)=>({id:i+1,storia:x.p_storia,titolo:x.p_titolo,stato:i?'rimandata':'da revisionare',esito_nota:i?'Manca la data':null,deciso_da:i?'Filippo':null,deciso_il:i?'2026-12-28T20:00:00Z':null})),error:null};return r0(n,a)}""")
    s=pg.evaluate("(()=>{const s=S.stories.find(s=>s.status=='attiva'&&s.phase!='Chiusa'&&!isDraft(s)&&!S.tasks.some(t=>t.story==s.id&&t.status=='aperta'));s.owner=ME.name;draw();return s.id})()")
    pg.evaluate(f"storiaChiudi({json.dumps(s)})");pg.wait_for_timeout(250)
    ok(pg.locator('#sdoc').count()==1,'il responsabile vede «Documento da pubblicare in Kaizen Docs» nella chiusura')
    pg.locator('[data-esr="raggiunto"]').click();pg.fill('#ses','Che cosa abbiamo ottenuto: nuova check-list pronta e provata in cucina.')
    pg.set_input_files('#sdoc',files=[{'name':'lista.docx','mimeType':'application/msword','buffer':b'PK'}]);pg.click('#scok');pg.wait_for_timeout(200)
    ok(pg.evaluate("$('dlg').open") and 'PDF' in pg.inner_text('#docerr'),'un file non PDF viene rifiutato e la storia non si chiude')
    pg.set_input_files('#sdoc',files=[{'name':'check_list_chiusura.pdf','mimeType':'application/pdf','buffer':PDF}])
    ok(pg.input_value('#sdoct')=='check list chiusura','il titolo si propone dal nome del file')
    pg.fill('#sdocn','Da appendere in cucina');pg.click('#scok');pg.wait_for_timeout(1500)
    x=pg.evaluate("__PROP[0]")
    ok(x and x['p_storia']==s and x['p_titolo']=='check list chiusura' and x['p_nota']=='Da appendere in cucina' and base64.b64decode(x['p_dati'])==PDF,'dopo la chiusura il PDF parte verso Kaizen Docs con titolo e nota')
    ok(pg.evaluate(f"S.stories.find(x=>x.id=={json.dumps(s)}).phase")=='Chiusa','la storia è chiusa')
    ok('Documento inviato' in pg.inner_text('body'),'avviso «Documento inviato»')
    pg.evaluate(f"V.open[{json.dumps(s)}]=1;V.tab='storie';draw()");pg.wait_for_timeout(300)
    t=pg.evaluate(f"docStato(S.stories.find(x=>x.id=={json.dumps(s)}))")
    ok('in revisione' in t and 'check list chiusura' in t,'sulla scheda della storia: documento in revisione')
    # un'altra storia di cui non sono responsabile
    o=pg.evaluate("(()=>{const s=S.stories.find(s=>s.status=='attiva'&&s.phase!='Chiusa'&&!isDraft(s)&&s.owner!=ME.name&&!S.tasks.some(t=>t.story==s.id&&t.status=='aperta'));return s&&s.id})()")
    if o:
        pg.evaluate(f"ME.is_admin=true;storiaChiudi({json.dumps(o)})");pg.wait_for_timeout(250)
        ok(pg.locator('#sdoc').count()==0,'chi non è il responsabile non vede il campo del documento')
        pg.evaluate("$('dlg').close()")
    # promemoria creato dal database quando l'amministratore rimanda indietro: in Andamento con l'origine
    pg.evaluate("""S.pm.push(fromRow('tasks',{id:'t1',descr:'Sistemare il documento «x» della storia ST-1 e riproporlo',story:null,owner:ME.name,members:[],due:'2099-12-31',status:'aperta',prio:'Media',cad:'Una tantum',note:'[documento rimandato da Filippo il 28/12/2026] Manca la data',tipo:'Promemoria',created_at:new Date().toISOString(),riservata:false,bozza:false}));V.tab='andamento';V.me=ME.name;draw()""");pg.wait_for_timeout(300)
    ok('Sistemare il documento' in pg.inner_text('.pmbox') and 'documento rimandato da Filippo' in pg.inner_text('.pmbox'),'il promemoria del documento rimandato è in «I miei promemoria» con l\'origine')
    ok(pg.evaluate("document.querySelectorAll('[id]').length===new Set([...document.querySelectorAll('[id]')].map(e=>e.id)).size"),'nessun id doppio')
    ok(not err,'nessun errore nella pagina '+' | '.join(err[:2]))
    b.close()
print('ERRORI',ko);sys.exit(1 if ko else 0)
