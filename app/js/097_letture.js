/* Kaizen The Gustibus – Letture delle notifiche (v2.10)
   Ogni notifica si segna come vista una per una (o tutte insieme); la lettura è salvata
   nel database, vale su tutti i dispositivi e colora in verde il nome di chi ha visto
   l'ultima modifica della storia o del sotto-task. */
const letK=(tipo,rif,em)=>tipo+"|"+rif+"|"+String(em||"").toLowerCase();
let LETIDX=null,LETSRC=null;
function letIdx(){if(LETSRC!==S.let){LETIDX=new Map();(S.let||[]).forEach(r=>LETIDX.set(letK(r.tipo,r.rif,r.persona),r.letto_at));LETSRC=S.let}return LETIDX}
const letAt=(tipo,rif,em)=>letIdx().get(letK(tipo,rif,em))||"";
const tsN=x=>{const t=Date.parse(x||"");return isNaN(t)?0:t};
const emOf=name=>{const p=S.people.find(q=>q.name==name);return p&&p.email?String(p.email).toLowerCase():""};
/* la persona ha visto l'ultima modifica? (chi l'ha fatta l'ha vista per forza) */
function visto(tipo,x,name){if(!x||!name)return"";const em=emOf(name);if(!em)return"";
  if(String(x.updated_by||"").toLowerCase()==em)return x.updated_at||"mod";
  const a=letAt(tipo,x.id,em);return a&&tsN(a)>=tsN(x.updated_at)-1000?a:""}
function lt(tipo,x,name){const v=visto(tipo,x,name);if(!v)return{c:"",t:""};const autore=emOf(name)&&String(x.updated_by||"").toLowerCase()==emOf(name);
  const quando=v=="mod"||!tsN(v)?"":(()=>{const d=new Date(v);return" il "+GIORNI[d.getDay()]+" "+d.toLocaleString("it-IT",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})})();
  return{c:" lt",t:` title="${esc(name)} ${autore?"ha fatto l'ultima modifica":"ha visto l'ultima modifica"}${quando}"`}}
/* le mie letture: la notifica è già vista se l'ho letta dopo la modifica */
const lettoIo=(o,P)=>{P=P||ME;const a=letAt(o.k=="s"?"story":"task",o.id,P&&P.email);return!!a&&tsN(a)>=tsN(o.when)-1000};
async function letSegna(items){if(!ME||!ME.email||!items.length)return;const now=new Date().toISOString(),em=String(ME.email).toLowerCase();
  const rows=items.map(o=>({persona:em,tipo:o.k=="s"?"story":"task",rif:o.id}));
  S.let=(S.let||[]).filter(r=>!rows.some(x=>x.tipo==r.tipo&&x.rif==r.rif&&String(r.persona).toLowerCase()==em)).concat(rows.map(r=>Object.assign({letto_at:now},r)));
  try{const{error}=await sb.from("letture").upsert(rows,{onConflict:"persona,tipo,rif"});if(error)throw error}catch(e){toast("Lettura non salvata: "+(e&&e.message?e.message:"errore"))}}
async function getLet(){try{const out=[];for(let f=0;;f+=1000){const{data,error}=await sb.from("letture").select("persona,tipo,rif,letto_at").range(f,f+999);if(error)return[];out.push(...data);if(data.length<1000)break}return out}catch(e){return[]}}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-nvr]");
  if(b){e.preventDefault();e.stopPropagation();const[k,id]=[b.dataset.nvr.slice(0,1),b.dataset.nvr.slice(2)];const row=b.closest(".nvrow");if(row)row.classList.add("nvgone");letSegna([{k,id}]).then(()=>setTimeout(draw,250));return}
  const r=e.target.closest&&e.target.closest(".nvrow");if(r&&!r.closest(".nvro")){const id=r.dataset.sedit||r.dataset.edit;if(id)letSegna([{k:r.dataset.sedit?"s":"t",id}])}},true);

/* v2.13.2 – momento "novità viste fino a qui", salvato per persona nel database: uguale su tutti i dispositivi */
/* v2.23: per gli amministratori, il momento "novità viste" di tutti (serve a "vedi come") */
async function getNVAll(){try{const{data,error}=await sb.from("novita_viste").select("persona,visto_at");if(error||!data)return{};return Object.fromEntries(data.map(r=>[String(r.persona).toLowerCase(),r.visto_at]))}catch(e){return{}}}
async function getNV(){try{const{data,error}=await sb.from("novita_viste").select("persona,visto_at");if(error||!data)return null;let em=String(ME&&ME.email||"").toLowerCase();if(!em){try{const g=await sb.auth.getSession();em=String(g&&g.data&&g.data.session&&g.data.session.user&&g.data.session.user.email||"").toLowerCase()}catch(e){}}const r=data.find(x=>String(x.persona).toLowerCase()==em)||(data.length==1?data[0]:null);return r?r.visto_at:null}catch(e){return null}}
async function nvSalva(iso){if(!ME||!ME.email)return;try{const r=await sb.from("novita_viste").upsert({persona:String(ME.email).toLowerCase(),visto_at:iso},{onConflict:"persona"});if(r&&r.error)console.warn("novità viste non salvate",r.error.message)}catch(e){}}
