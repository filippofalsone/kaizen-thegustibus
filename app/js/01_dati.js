/* Kaizen The Gustibus – Collegamento al database: caricamento e salvataggio */
const COL=["#FDE2E2","#FCE8D5","#FFF4CC","#E8F5D0","#D5F0E3","#D3EEF2","#DCE7FA","#E6DEF7","#F5DDF0","#F0E6DA","#FBD9CF","#E0F2C6","#CDEBF5","#FFE9B3","#D9F2D9","#E3E3F7","#F7E1E9","#E9EEF1","#F2EBD3","#D8EAD8","#EDEDED"];
const d0=new Date();const KEY="kaizen-db-v1";
/* ---------- Collegamento al database (Supabase) ---------- */
const CFG=window.KAIZEN_CONFIG||{};
const sb=(window.supabase&&CFG.url&&CFG.anonKey&&!/INSERISCI/.test(CFG.url+CFG.anonKey))?window.supabase.createClient(CFG.url,CFG.anonKey):null;
let S={people:[],stories:[],tasks:[],retros:[],pm:[]};let ME=null;
const TBL=["people","stories","tasks","retros"],KF={people:"name",stories:"id",tasks:"id",retros:"day"},DT={stories:["due","start","pubblica_dal","chiuso_at","verifica_il"],tasks:["due","done","pubblica_dal","riportata_da","chiuso_at"]};
let SNAP={people:{},stories:{},tasks:{},retros:{}};
const J=r=>JSON.stringify(Object.keys(r).sort().reduce((a,k)=>(a[k]=r[k],a),{}));
function toRow(tb,o){if(tb=="retros")return{day:o};const r=Object.assign({},o);if(tb=="tasks"){r.descr=r.desc;delete r.desc;if(!r.story)r.story=null}(DT[tb]||[]).forEach(k=>{if(!r[k])r[k]=null});["updated_at","updated_by","created_at"].forEach(k=>delete r[k]);if(tb=="people")r.email=(r.email||"").trim().toLowerCase()||null;return r}
function fromRow(tb,r){if(tb=="retros")return r.day;const o=Object.assign({},r);if(tb=="tasks"){o.desc=o.descr;delete o.descr;if(o.story==null)o.story=""}(DT[tb]||[]).forEach(k=>{if(o[k]==null)o[k]=""});if("members"in o&&!o.members)o.members=[];["note","goal","role","owner","prio","cad"].forEach(k=>{if(k in o&&o[k]==null)o[k]=""});return o}
async function fetchAll(tb){let out=[];for(let f=0;;f+=1000){let q=sb.from(tb).select("*").range(f,f+999);q=tb=="stories"?q.order("created_at").order("id"):q.order(KF[tb]);const{data,error}=await q;if(error)throw error;out=out.concat(data);if(data.length<1000)return out}}
let STMAX=0;async function getCap(){try{const r=await sb.from("capacita").select("*");return r&&!r.error&&r.data?r.data.map(c=>({persona:c.persona,retro:String(c.retro).slice(0,10),ore:+c.ore})):[]}catch(e){return[]}}
async function getRaci(){try{const[c,r]=await Promise.all([sb.from("categorie").select("*"),sb.from("raci").select("*")]);return{cat:c&&!c.error&&c.data?c.data.sort((a,b)=>a.ordine-b.ordine):[],raci:r&&!r.error&&r.data?r.data:[]}}catch(e){return{cat:[],raci:[]}}}
async function getImp(){try{const{data,error}=await sb.from("impostazioni").select("chiave,valore,updated_at,updated_by");if(error||!data)return{};const o={};data.forEach(r=>{o[r.chiave]=r.valore});o.__righe=data;return o}catch(e){return{}}}
async function load(okUso){const capP=getCap(),raciP=getRaci(),allP=typeof getAll=="function"?getAll():Promise.resolve([]),impP=getImp(),letP=typeof getLet=="function"?getLet():Promise.resolve([]);const apP=typeof getApp=="function"?getApp():Promise.resolve([]);const nvAllP=typeof getNVAll=="function"?getNVAll():Promise.resolve({});/* chi non è amministratore riceve solo la propria riga */const nvP=typeof getNV=="function"?getNV():Promise.resolve(null);const piaP=typeof getPIA=="function"?getPIA():Promise.resolve([]);const res=await Promise.all(TBL.map(fetchAll));try{const m=await sb.rpc("max_story_num");if(m&&!m.error&&m.data!=null)STMAX=+m.data||0}catch(e){}const N={};TBL.forEach((tb,i)=>{N[tb]=res[i].map(r=>fromRow(tb,r));SNAP[tb]={};N[tb].forEach(o=>{const r=toRow(tb,o);SNAP[tb][r[KF[tb]]]=J(r)})});
N.pm=N.tasks.filter(t=>t.tipo=="Promemoria");N.tasks=N.tasks.filter(t=>t.tipo!="Promemoria");impTs=null;simpTs=null;N.people.sort((a,b)=>a.name.localeCompare(b.name,"it"));N.cap=await capP;Object.assign(N,await raciP);N.all=await allP;N.imp=await impP;N.let=await letP;N.app=await apP;N.nv=await nvP;N.nvAll=await nvAllP;N.pia=await piaP;N.rst=Object.fromEntries((res[3]||[]).map(r=>[r.day,r.stato||"auto"]));
/* v2.20: se nel frattempo è stata aperta una finestra o salvata una modifica, questi dati sono vecchi: non si usano */
if(okUso&&!okUso())return false;S=N;snapDa();
S.stories.forEach(s=>{if(!s.start){const ds=S.tasks.filter(t=>t.story==s.id).map(t=>t.due).filter(Boolean).sort();s.start=ds[0]||TODAY}if(!s.phase)s.phase="In corso"});
if(ME)ME=S.people.find(p=>p.name==ME.name)||ME}
let busy=Promise.resolve(),SAVESEQ=0;
function save(){SAVESEQ++;busy=busy.then(sync,sync);return busy}
/* v2.20: dopo ogni caricamento la "fotografia" è quella del database: al salvataggio si mandano solo le modifiche fatte qui,
   mai righe vecchie lette prima (che potrebbero cancellare il lavoro di un collega o riaprire un task chiuso) */
function snapDa(){TBL.forEach(tb=>{const cur={};(tb=="tasks"?S.tasks.concat(S.pm||[]):S[tb]).forEach(o=>{const r=toRow(tb,o);cur[r[KF[tb]]]=J(r)});SNAP[tb]=cur})}
async function sync(){if(!sb)return;setSync("Salvataggio…",1);try{for(const tb of TBL){const cur={};(tb=="tasks"?S.tasks.concat(S.pm||[]):S[tb]).forEach(o=>{const r=toRow(tb,o);cur[r[KF[tb]]]=J(r)});
const up=Object.keys(cur).filter(k=>SNAP[tb][k]!==cur[k]).map(k=>JSON.parse(cur[k]));const del=Object.keys(SNAP[tb]).filter(k=>!(k in cur));
if(up.length){const{error}=await sb.from(tb).upsert(up,{defaultToNull:false});if(error)throw error}
if(del.length){const{error}=await sb.from(tb).delete().in(KF[tb],del);if(error)throw error}
SNAP[tb]=cur}setSync("Salvato",1)}catch(e){setSync("Non salvato",0);toast("Modifica non salvata ("+(e.message||e)+"). Ricarico i dati dal database.");try{await load()}catch(x){}draw()}}
function setSync(t,ok){const e=document.getElementById("sync");if(e){e.textContent=t;e.className=ok?"ok":"ko"}}
let tT;function toast(t){const e=document.getElementById("toast");e.textContent=t;e.hidden=false;clearTimeout(tT);tT=setTimeout(()=>e.hidden=true,6000)}
