/* Kaizen The Gustibus – Funzioni comuni: date, filtri, schede, visibilità, novità */
const TODAY=d0.getFullYear()+"-"+String(d0.getMonth()+1).padStart(2,"0")+"-"+String(d0.getDate()).padStart(2,"0");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const it=x=>x?x.slice(8,10)+"/"+x.slice(5,7):"";
const itY=x=>x?it(x)+"/"+x.slice(2,4):"";const it4=x=>x?it(x)+"/"+x.slice(0,4):"";/* v2.24: data con l'anno intero (es. 22/12/2026) */
const R=()=>S.retros.slice().sort();
/* Una retrospettiva è chiusa: se è passata; oppure oggi dalle 17:30 (CHIUSURA), o prima se un amministratore l'ha chiusa; "aperta" la tiene aperta fino a fine giornata */
/* impostazioni dell'app (tabella impostazioni, modificabili dal super utente) con i valori di base */
const IMP_DEF={tipo_obbligatorio:true,notifiche_admin:true,chiusura_retro:"17:30",capacita_base:15};
const imp=k=>{const v=(S.imp||{})[k];return v===undefined||v===null?IMP_DEF[k]:v};
const chiusuraOra=()=>{const v=String(imp("chiusura_retro")||"17:30");return /^\d{2}:\d{2}$/.test(v)?v:"17:30"};
const capBase=()=>{const v=+imp("capacita_base");return v>0&&v<=200?v:15};
const GIORNI=["domenica","lunedì","martedì","mercoledì","giovedì","venerdì","sabato"];
const itW=x=>x?GIORNI[new Date(x.slice(0,10)+"T12:00:00").getDay()]+" "+it(x):"";
const oraRoma=()=>{try{return new Date().toLocaleTimeString("it-IT",{timeZone:"Europe/Rome",hour:"2-digit",minute:"2-digit",hour12:false})}catch(e){const d=new Date();return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")}};
function closedR(r){if(r<TODAY)return true;if(r>TODAY)return false;const st=(S.rst||{})[r]||"auto";if(st=="chiusa")return true;if(st=="aperta")return false;return oraRoma()>=chiusuraOra()}
const nextR=()=>R().find(r=>r>=TODAY&&!closedR(r))||"";
const lastR=()=>R().filter(r=>r<=TODAY&&closedR(r)).pop()||"";
const cyc=d=>R().find(r=>r>=d)||"oltre";
const st=id=>S.stories.find(s=>s.id==id);
const active=()=>S.people.filter(p=>p.active).map(p=>p.name);
const ICON={andamento:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/></svg>',plan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',storie:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18"/></svg>',retro:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12a8 8 0 1 1-3-6.2M20 4v5h-5"/></svg>',gantt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 4v16h18"/><path d="M7 8h7M10 12h8M7 16h5"/></svg>',persone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.8.7 3 2.4 3.5 5.2"/></svg>'};
const V={tab:"plan",me:"Manuel",amb:"mie",per:"next",sta:"aperta",sAmb:"mie",open:{},gPh:"tutte",gEnd:"",gWho:"tutte"};
try{Object.assign(V,JSON.parse(localStorage.getItem(KEY+"-view"))||{})}catch(e){}
const keepV=()=>{try{localStorage.setItem(KEY+"-view",JSON.stringify({tab:V.tab,me:V.me,amb:V.amb,per:V.per,sta:V.sta,sAmb:V.sAmb,gPh:V.gPh,gEnd:V.gEnd,gWho:V.gWho,ptab:V.ptab,su:V.su}))}catch(e){}};
const $=id=>document.getElementById(id);
function tabs(){$("tabs").innerHTML=[["andamento","Andamento"+(()=>{const n=novita().length+(typeof piaMie=="function"?piaMie().length:0);return n?` <span class="nvb">${n}</span>`:""})()],["plan",'<span class="tlf">Kaizen Plan</span><span class="tls">Plan</span>'],["storie","Storie"],["standup","Stand-up"],["gantt","Gantt"],["retro",'<span class="tlf">Retrospettive</span><span class="tls">Retro</span>'],["persone","Team"]].map(t=>`<button type="button" class="tab${V.tab==t[0]?" on":""}" data-t="${t[0]}">${ICON[t[0]]}${t[1]}</button>`).join("");
$("me").innerHTML=active().map(n=>`<option${n==V.me?" selected":""}>${esc(n)}</option>`).join("");if(!active().includes(V.me)){V.me=active()[0]||""}
const adm=isAdm(),lab=document.querySelector(".who span");if(!adm&&ME){V.me=ME.name;$("me").innerHTML=`<option selected>${esc(ME.name)}</option>`}$("me").disabled=!adm;$("me").title=adm?"Solo per gli amministratori: vedi l'app come un'altra persona":"";if(lab)lab.textContent=adm?"Stai guardando come":"Utente"}
const itF=x=>x?x.slice(8,10)+"/"+x.slice(5,7)+"/"+x.slice(0,4):"";
function riportTag(t){if(!t||!(+t.riporti>0))return"";return`<span class="vtag r">↻ Riportata da sprint del ${itF(t.riportata_da)}${+t.riporti>1?" · "+t.riporti+" volte":""}</span>`}
const isAdm=()=>!!(ME&&(ME.is_admin||ME.super_user));
const inMg=t=>!V.mg||(t.migliorabile=="SI"&&t.status!="annullata"&&(V.mg=="team"&&isAdm()||t.owner==V.me));
const inAmb=t=>V.mg?true:V.amb=="tutte"||(V.amb=="mie"?t.owner==V.me:(t.owner!=V.me&&t.members.includes(V.me))||(t.owner==V.me&&t.members.length>0));
const inPer=t=>{if(V.per=="all")return true;if(V.per.startsWith("upto:")){const D=V.per.slice(5);if(t.status=="fatta")return t.done>=lastR();return !!t.due&&t.due<=D}if(V.per=="next"){if(t.status=="fatta")return t.done>=lastR();return t.due<=nextR()}return cyc(t.due)==V.per};
const inSta=(t,s)=>s=="tutte"||(s=="scadute"?t.status=="aperta"&&t.due<TODAY:t.status==s);
function seg(name,opts){return `<div class="seg">${opts.map(o=>`<button type="button" data-${name}="${o[0]}" class="${V[name]==o[0]?"on":""}">${o[1]}</button>`).join("")}</div>`}
function tag(id){const s=st(id);return s?`<span class="tag" style="background:${s.color}">${esc(s.id)} · ${esc(s.title)}</span>`:`<span class="tag" style="background:#eceff3">Senza storia</span>`}
function ppl(t,tipo){const L=n=>typeof lt=="function"?lt(tipo||"task",t,n):{c:"",t:""};return `<div class="meta ppl">${(l=>`<span class="r${t.owner==V.me?" me":""}${l.c}"${l.t}>${esc(t.owner)}</span>`)(L(t.owner))}${t.members.map(n=>{const l=L(n),fm=(tipo||"task")=="task"&&typeof rcaFuori=="function"&&rcaFuori(t,n);return`<span class="${n==V.me?"me":""}${l.c}${fm?" fm":""}"${fm&&!l.t?' title="Fuori Matrice RACI"':l.t}>${esc(n)}</span>`}).join("")}${(tipo||"task")=="task"?(t.informati||[]).map(n=>`<span class="inf${n==V.me?" me":""}" title="Persona informata">ℹ︎ ${esc(n)}</span>`).join(""):""}</div>`}
const TIPI=["Pianificata","Ordinaria","Straordinaria","Imprevisto","In valutazione"];
const uniq=k=>[...new Set(S.tasks.map(t=>(t[k]||"").trim()).filter(v=>v&&v!="---"))].sort((a,b)=>a.localeCompare(b,"it"));
const fmtMin=m=>{m=Math.round(+m||0);return m>=60?(Math.floor(m/60)+" h"+(m%60?" "+Math.round(m%60)+" min":"")):Math.round(m)+" min"};
/* Elenco a tendina con la voce "Altro…" che apre un campo libero (funziona anche su iPhone, dove i suggerimenti non compaiono) */
const SCALA_MIN=[1,5,10,15,30,45,60,90,120],PUNTI=[1,2,3,5,8,13];
/* capacità in ore della persona per il ciclo che si chiude con la retro r: valore del ciclo, altrimenti l'ultimo fissato prima, altrimenti 15 */
function capOf(p,r){const a=(S.cap||[]).filter(c=>c.persona==p&&c.retro<=r).sort((x,y)=>y.retro.localeCompare(x.retro));return a.length?+a[0].ore:capBase()}
/* Matrice RACI: referente (lettera A) di una categoria, per nome */
function catDi(nome){return(S.cat||[]).find(c=>c.nome==nome)}
/* v2.33: lettera "AR" = referente che esegue anche (vale sia come A sia come R) */
const raciHa=(let,l)=>let==l||(let=="AR"&&(l=="A"||l=="R"));
function refOf(nome){const c=catDi(nome);if(!c)return"";const r=(S.raci||[]).find(x=>x.categoria==c.id&&raciHa(x.lettera,"A"));return r?r.persona:""}
const raciNormC=x=>String(x||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
function catSelect(val,req){const cs=(S.cat||[]).filter(c=>c.attiva||c.nome==val);const aree=[...new Set(cs.map(c=>c.area))];const old=val&&!catDi(val);
const lab=val?(esc(val)+(refOf(val)?` <span class="off">— ${esc(refOf(val))}</span>`:"")+(old?' <span class="off">(categoria precedente)</span>':"")):'<span class="off">— scegli l\'attività della Matrice RACI —</span>';
return`<button type="button" class="catbtn" id="fcatbtn" aria-haspopup="listbox" aria-expanded="false">${lab}</button><div class="catpick" id="fcatpick" hidden><input type="search" id="fcatq" placeholder="🔍 Cerca attività, area o referente" autocomplete="off" aria-label="Cerca l'attività"><div class="catlist" id="fcatlist" role="listbox">${aree.map(a=>`<div class="catarea" data-ca="${esc(a)}">${esc(a)}</div>`+cs.filter(c=>c.area==a).map(c=>{const r=refOf(c.nome);return`<button type="button" class="catopt${c.nome==val?" on":""}" role="option" data-cv="${esc(c.nome)}" data-ca="${esc(a)}" data-cs="${esc(raciNormC(c.nome+" "+a+" "+(r||"")))}">${esc(c.nome)}${r?` <span class="off">— ${esc(r)}</span>`:""}</button>`}).join("")).join("")}<div class="off catnone" hidden>Nessuna attività trovata.</div></div></div><select id="fcat" class="catsel" tabindex="-1" aria-hidden="true"${req?" required":""}><option value="">— scegli l'attività della Matrice RACI —</option>${old?`<option value="${esc(val)}" selected>${esc(val)} (categoria precedente)</option>`:""}${aree.map(a=>`<optgroup label="${esc(a)}">${cs.filter(c=>c.area==a).map(c=>{const r=refOf(c.nome);return`<option value="${esc(c.nome)}"${c.nome==val?" selected":""}>${esc(c.nome)}${r?" — "+esc(r):""}</option>`}).join("")}</optgroup>`).join("")}</select><p class="note" id="fcatref" style="margin:4px 0 0">${refOf(val)?"Referente: <b>"+esc(refOf(val))+"</b>":""}</p>`}
function scelta(id,arr,val,ph,alt){const L=arr.slice();if(val&&!L.includes(val))L.unshift(val);
return `<select id="${id}S" data-alt="${id}"><option value="">—</option>${L.map(v=>`<option value="${esc(v)}"${v==val?" selected":""}>${esc(v)}</option>`).join("")}<option value="__alt">➕ ${esc(alt)}</option></select><input id="${id}" value="${esc(val)}" placeholder="${esc(ph)}" hidden style="margin-top:6px">`}
document.addEventListener("change",e=>{const sel=e.target;if(!sel.dataset||!sel.dataset.alt)return;const inp=document.getElementById(sel.dataset.alt);if(!inp)return;if(sel.value=="__alt"){inp.hidden=false;inp.value="";inp.focus()}else{inp.hidden=true;inp.value=sel.value}});
const dl=(id,arr)=>`<datalist id="${id}">${arr.map(v=>`<option value="${esc(v)}">`).join("")}</datalist>`;
let simpTs=null;const sIsImp=x=>{if(simpTs===null){const c={};S.stories.forEach(y=>{if(y.created_at)c[y.created_at]=(c[y.created_at]||0)+1});const k=Object.keys(c).sort((a,b)=>c[b]-c[a])[0];simpTs=k&&c[k]>3?k:""}return !!simpTs&&x.created_at==simpTs};
const dayOf=x=>{const d=x?new Date(x):null;return d&&!isNaN(d)?d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"):""};
const hhmm=x=>{const d=new Date(x);return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")};
function sSec(x){const d=dayOf(x.created_at);if(!d)return"Data di inserimento non disponibile";const y=new Date(Date.now()-864e5);const ys=y.getFullYear()+"-"+String(y.getMonth()+1).padStart(2,"0")+"-"+String(y.getDate()).padStart(2,"0");return(d==TODAY?"Inserite oggi":d==ys?"Inserite ieri":"Inserite il "+itY(d))+(sIsImp(x)?" · importate dal foglio Kaizen":"")}
let impTs=null;const isImp=t=>{if(impTs===null){const c={};S.tasks.forEach(x=>{if(x.origin&&x.created_at)c[x.created_at]=(c[x.created_at]||0)+1});impTs=Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||""}return !!impTs&&t.created_at==impTs};
const loc=x=>{const d=new Date(x);return isNaN(d)?null:d};
const insDay=t=>{const d=t.created_at?loc(t.created_at):null;return d?d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"):""};
function insSec(t){const d=insDay(t);if(!d)return"Data di inserimento non disponibile";const y=new Date(Date.now()-864e5);const ys=y.getFullYear()+"-"+String(y.getMonth()+1).padStart(2,"0")+"-"+String(y.getDate()).padStart(2,"0");
return(d==TODAY?"Inseriti oggi":d==ys?"Inseriti ieri":"Inseriti il "+itY(d))+(isImp(t)?" · importati dal foglio Kaizen":"")}
const insTime=t=>{const d=t.created_at&&!isImp(t)?loc(t.created_at):null;return d?String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"):""};
function isDraft(x){return !!x.bozza&&(!x.pubblica_dal||x.pubblica_dal>TODAY)}
function visTag(x){if(!x)return"";let h="";if(x.riservata)h+=`<span class="vtag">🔒 Riservata</span>`;if(isDraft(x))h+=`<span class="vtag b">📝 Bozza${x.pubblica_dal?" · si pubblica il "+it(x.pubblica_dal):" · non pubblicata"}</span>`;return h}
function canPub(x){return !!(ME&&(ME.super_user||isAdm()&&(!x.creato_da||String(x.creato_da).toLowerCase()==String(ME.email||"").toLowerCase())))}
/* v2.24: chi ha inserito storia o task (può essere diverso dal responsabile) */
function chiCrea(x){const p=S.people.find(q=>String(q.email||"").toLowerCase()==String(x.creato_da||"").toLowerCase());return p?p.name:(x.creato_da||"")}
function pubBtn(x,k){return isDraft(x)&&canPub(x)?`<button type="button" class="btn sm pubbtn" data-pub="${k}:${esc(x.id)}">Pubblica ora</button>`:""}
function visBox(x){if(!(isAdm()))return"";const d=isDraft(x),lock=d&&!canPub(x);return `<details class="w kz vis"${x.riservata||d?" open":""}><summary>Visibilità <small>riservata, bozza, pubblicazione · solo amministratori</small></summary><div class="f">
<label class="chk w"><input type="checkbox" id="vbR"${x.riservata?" checked":""}><span><b>Riservata</b>: la vedono solo gli amministratori, il responsabile e le persone coinvolte.</span></label>
${lock?`<p class="note w" style="margin:0">Questa bozza l'ha preparata <b>${esc(chiCrea(x))}</b>: solo chi l'ha creata può pubblicarla o cambiarne la data.</p>`:""}<label class="chk w"><input type="checkbox" id="vbB"${d?" checked":""}${lock?" disabled":""}><span><b>Bozza</b>: la vedono solo gli amministratori finché non è pubblicata. Togli la spunta per pubblicarla subito.</span></label>
<div class="w" id="vbDw"${d?"":" hidden"}><label for="vbD">Pubblica automaticamente dal (facoltativo)</label><input id="vbD" type="date" value="${d?x.pubblica_dal||"":""}"${lock?" disabled":""}><p class="note" style="margin:4px 0 0">Vuoto: resta in bozza finché non togli la spunta.</p></div></div></details>`}
function visBind(f){const b=f.querySelector("#vbB"),w=f.querySelector("#vbDw");if(b&&w)b.addEventListener("change",()=>{w.hidden=!b.checked})}
function visRead(x){if(!(isAdm())||!$("vbR"))return{};const was=isDraft(x),b=$("vbB").checked,o={riservata:$("vbR").checked};
if(b){o.bozza=true;o.pubblica_dal=$("vbD").value}else if(was){o.bozza=false;o.pubblica_dal=TODAY}else{o.bozza=false;if(x.pubblica_dal===undefined)o.pubblica_dal=""}return o}
function card(t){const late=t.status=="aperta"&&t.due<TODAY;const when=t.status=="fatta"?"Fatta "+itW(t.done):t.status=="annullata"?"Annullata":(late?"Scaduta il ":"Entro ")+it(t.due);
return `<div class="card ${t.status}${late?" late":""}"><button type="button" class="ck" data-done="${t.id}" aria-label="Segna come fatta"${t.status=="annullata"?" disabled":""}>${t.status=="fatta"?"✓":""}</button><div style="flex:1"><div class="t" data-edit="${t.id}">${esc(t.desc)}</div>${V.tab=="plan"&&window.SU_D?`<div class="sudesc" data-edit="${t.id}"><span class="suwho">${esc(t.owner||"")}${(t.members||[]).length?" · con "+esc(t.members.join(", ")):""}</span>${t.note&&t.note.trim()?esc(t.note):'<span class="off">Nessuna descrizione: aprila e usa la traccia.</span>'}</div>`:""}<div class="meta">${tag(t.story)}${visTag(t)}${riportTag(t)}${alBadge("task",t.id)}${typeof apBadge=="function"?apBadge("task",t.id):""}${visTag(st(t.story))}${pubBtn(t,"t")}<span class="${late?"late-t":""}">${when}</span>${(()=>{/* v2.24: "inserito alle 14:25 da Nome", come nelle storie */const ora=V.tab=="plan"&&V.ord=="rec"&&insTime(t)?insTime(t):"",cr=t.creato_da?chiCrea(t):"";if(ora)return`<span class="off cr"${cr?` title="Chi ha inserito il task; il responsabile è ${esc(t.owner)}"`:""}>inserito alle ${ora}${cr?" da "+esc(cr):""}</span>`;return cr&&cr!=t.owner?`<span class="off cr" title="Chi ha inserito il task (il responsabile è ${esc(t.owner)})">creato da ${esc(cr)}</span>`:""})()}${typeof chiusoTag=="function"?chiusoTag(t,"t"):""}${t.prio=="Alta"?'<span class="late-t">Alta</span>':""}${t.tipo?`<span>${esc(t.tipo)}</span>`:""}${t.minuti!=null&&t.minuti!==""?`<span>${fmtMin(t.minuti)}</span>`:""}${t.migliorabile=="SI"?`<span class="kzm">Migliorabile</span>`:""}${t.cad!="Una tantum"?`<span>${esc(t.cad)}</span>`:""}</div>${ppl(t)}</div><button type="button" class="edit" data-edit="${t.id}">Modifica</button></div>`}
const norm=x=>(x||"").toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const hit=(t,q)=>{const st=S.stories.find(x=>x.id==t.story);const h=norm([t.desc,t.note,t.story,st&&st.title,t.sigla,t.categoria,t.owner,(t.members||[]).join(" "),t.origin].join(" "));return norm(q).split(/\s+/).filter(Boolean).every(w=>h.includes(w))};
const SEENK=()=>"kz-seen-"+(ME?ME.name:"");
/* da quando contare le novità: il più recente tra questo dispositivo e il database (v2.13.2), così è uguale su iPhone, Android e computer */
const isoN=x=>{try{const d=new Date(x);return isNaN(d)?null:d.toISOString()}catch(e){return null}};
/* v2.23: "vedi come" — un amministratore che sceglie un'altra persona vede ciò che vede lei (in sola lettura) */
function vistaCome(){return!!(ME&&V&&V.me&&V.me!=ME.name&&isAdm())}
function chiVedo(){if(!vistaCome())return ME;const p=S.people.find(q=>q.name==V.me);return p||ME}
const admDi=P=>P===ME?isAdm():!!(P&&(P.is_admin||P.super_user));
function seenAt(P){if(P&&P!==ME){const v=S&&S.nvAll?isoN(S.nvAll[String(P.email||"").toLowerCase()]):null;return v||new Date(Date.now()-3*864e5).toISOString()}
  let loc=null;try{loc=isoN(localStorage.getItem(SEENK()))}catch(e){}const db=S&&S.nv?isoN(S.nv):null;
  let v=[loc,db].filter(Boolean).sort().pop()||new Date(Date.now()-3*864e5).toISOString();
  try{localStorage.setItem(SEENK(),v)}catch(e){}
  if(S&&ME&&ME.email&&!S._nvSync&&(!db||db<v)){S._nvSync=1;S.nv=v;if(typeof nvSalva=="function")nvSalva(v)}
  return v}
function novita(P){P=P||ME;if(!P)return[];const ADM=admDi(P),since=seenAt(P),em=(P.email||"").toLowerCase(),who=x=>{const p=S.people.find(p=>(p.email||"").toLowerCase()==(x||"").toLowerCase());return p?p.name:(x||"").split("@")[0]};
const mine=x=>x.owner==P.name||(x.members||[]).includes(P.name);const by=x=>x.updated_by&&x.updated_by.toLowerCase()!=em&&x.updated_at&&x.updated_at>since;
const out=[],sd=since.slice(0,10),meEm=String(P.email||"").toLowerCase(),pubAltri=x=>ADM&&x.creato_da&&String(x.creato_da).toLowerCase()==meEm&&!x.bozza&&x.pubblica_dal&&nuovo(x)&&x.updated_by&&String(x.updated_by).toLowerCase()!=meEm,nuovo=x=>x.pubblica_dal>sd||(x.pubblica_dal==sd&&!!x.updated_at&&x.updated_at>since),pub=x=>!ADM&&x.pubblica_dal&&x.pubblica_dal<=TODAY&&nuovo(x)&&!isDraft(x);
S.stories.filter(pubAltri).forEach(x=>{const pp=S.people.find(q=>String(q.email||"").toLowerCase()==String(x.updated_by).toLowerCase());out.push({k:"s",id:x.id,when:x.pubblica_dal+"T23:59",txt:`La tua bozza <b>${esc(x.id)} – ${esc(x.title)}</b> è stata pubblicata da ${esc(pp?pp.name:x.updated_by)}`})});
S.tasks.filter(pubAltri).forEach(t=>{const pp=S.people.find(q=>String(q.email||"").toLowerCase()==String(t.updated_by).toLowerCase());out.push({k:"t",id:t.id,when:t.pubblica_dal+"T23:59",txt:`Il tuo task in bozza <b>${esc(t.desc)}</b> è stato pubblicato da ${esc(pp?pp.name:t.updated_by)}`})});
S.stories.filter(x=>mine(x)&&pub(x)).forEach(x=>out.push({k:"s",id:x.id,when:x.pubblica_dal+"T23:59",txt:`È stata pubblicata la storia <b>${esc(x.id)} – ${esc(x.title)}</b>${x.owner==P.name?" (sei il responsabile)":""}`}));
S.tasks.filter(t=>mine(t)&&pub(t)).forEach(t=>out.push({k:"t",id:t.id,when:t.pubblica_dal+"T23:59",txt:`È stato pubblicato il task <b>${esc(t.desc)}</b>${t.story?" · "+esc(t.story):""}${t.due&&t.status=="aperta"?" · entro "+it(t.due):""}`}));
S.stories.filter(x=>mine(x)&&by(x)&&!pub(x)).forEach(x=>{const nuova=x.created_at&&x.created_at>since;out.push({k:"s",id:x.id,when:x.updated_at,txt:`<b>${esc(who(x.updated_by))}</b> ${nuova?"ti ha assegnato la storia":x.status=="annullata"?"ha annullato la storia":x.phase=="Chiusa"?"ha chiuso la storia":"ha modificato la storia"} <b>${esc(x.id)} – ${esc(x.title)}</b>${x.owner==P.name?" (sei il responsabile)":""}`})});
S.tasks.filter(t=>!mine(t)&&(t.informati||[]).includes(P.name)&&(!t.riservata||ADM)&&(by(t)||pub(t))).forEach(t=>{const nuovo=t.created_at&&t.created_at>since;out.push({k:"t",id:t.id,inf:true,when:pub(t)&&!by(t)?t.pubblica_dal+"T23:59":t.updated_at,txt:`<b>${esc(who(t.updated_by||t.creato_da))}</b> ${nuovo?"ha creato":t.status=="fatta"?"ha segnato fatto":t.status=="annullata"?"ha annullato":"ha modificato"} il task <b>${esc(t.desc)}</b>${t.story?" · "+esc(t.story):""}${t.categoria?" · "+esc(t.categoria):""}`})});
S.tasks.filter(t=>mine(t)&&by(t)&&!pub(t)).forEach(t=>{const nuovo=t.created_at&&t.created_at>since;out.push({k:"t",id:t.id,when:t.updated_at,txt:`<b>${esc(who(t.updated_by))}</b> ${nuovo?"ti ha assegnato il task":t.status=="fatta"?"ha segnato fatto":t.status=="annullata"?"ha annullato":"ha modificato"} <b>${esc(t.desc)}</b>${t.story?" · "+esc(t.story):""}${t.due&&t.status=="aperta"?" · entro "+it(t.due):""}`})});
/* amministratori e super utente: modifiche fatte dagli utenti standard su storie e task, aperti o chiusi (impostazione notifiche_admin) */
if(ADM&&imp("notifiche_admin")){const std=x=>{const p=S.people.find(q=>String(q.email||"").toLowerCase()==String(x||"").toLowerCase());return !!p&&!p.is_admin&&!p.super_user};
  const gia=new Set(out.map(o=>o.k+":"+o.id));
  S.stories.filter(x=>by(x)&&std(x.updated_by)&&!gia.has("s:"+x.id)).forEach(x=>{const nuova=x.created_at&&x.created_at>since;out.push({k:"s",id:x.id,when:x.updated_at,txt:`<b>${esc(who(x.updated_by))}</b> ${nuova?"ha creato la storia":x.status=="annullata"?"ha annullato la storia":x.phase=="Chiusa"?"ha chiuso la storia":"ha modificato la storia"} <b>${esc(x.id)} – ${esc(x.title)}</b>${x.phase=="Chiusa"?" · chiusa":""} <span class="nvu">modifica di un utente</span>`})});
  S.tasks.filter(t=>by(t)&&std(t.updated_by)&&!gia.has("t:"+t.id)).forEach(t=>{const nuovo=t.created_at&&t.created_at>since;out.push({k:"t",id:t.id,when:t.updated_at,txt:`<b>${esc(who(t.updated_by))}</b> ${nuovo?"ha creato il task":t.status=="fatta"?"ha segnato fatto":t.status=="annullata"?"ha annullato":"ha modificato"} <b>${esc(t.desc)}</b>${t.story?" · "+esc(t.story):""}${t.owner&&t.owner!=who(t.updated_by)?" · responsabile "+esc(t.owner):""}${t.status=="fatta"?" · chiuso":t.status=="aperta"?" · aperto":""} <span class="nvu">modifica di un utente</span>`})})}
/* v2.27: chiusa da un altro al posto del responsabile (sostituisce la riga generica) */
const ch=typeof chNovita=="function"?chNovita(P,since):[],chk=new Set(ch.map(o=>o.k+":"+o.id));
return out.filter(o=>!chk.has(o.k+":"+o.id)).concat(ch).filter(o=>!(typeof lettoIo=="function"&&lettoIo(o,P))).sort((a,b)=>a.when<b.when?1:-1)}
let accT=0;function touchAcc(force){if(!sb||!ME)return;if(!force&&Date.now()-accT<30*60e3)return;accT=Date.now();try{sb.rpc("touch_access").then(()=>{},()=>{})}catch(e){}}

/* v2.9 · scelta della Categoria con elenco leggibile (aree in evidenza) e ricerca */
function catPickToggle(open){const p=$("fcatpick"),b=$("fcatbtn");if(!p||!b)return;const o=open===undefined?p.hidden:open;p.hidden=!o;b.setAttribute("aria-expanded",o?"true":"false");
  if(o){const q=$("fcatq");q.value="";catPickFilter("");setTimeout(()=>{q.focus();const on=p.querySelector(".catopt.on");if(on)on.scrollIntoView({block:"center"})},20)}}
function catPickFilter(q){const w=raciNormC(q).trim().split(/\s+/).filter(Boolean),vis={};let n=0;
  document.querySelectorAll("#fcatlist .catopt").forEach(o=>{const ok=w.every(x=>o.dataset.cs.includes(x));o.hidden=!ok;if(ok){n++;vis[o.dataset.ca]=1}});
  document.querySelectorAll("#fcatlist .catarea").forEach(a=>a.hidden=!vis[a.dataset.ca]);const no=document.querySelector("#fcatlist .catnone");if(no)no.hidden=!!n}
function catPickSet(v){const sel=$("fcat");if(!sel)return;sel.value=v;sel.dispatchEvent(new Event("change",{bubbles:true}));const r=refOf(v);
  $("fcatbtn").innerHTML=esc(v)+(r?` <span class="off">— ${esc(r)}</span>`:"");document.querySelectorAll("#fcatlist .catopt").forEach(o=>o.classList.toggle("on",o.dataset.cv==v));
  catPickToggle(false);$("fcatbtn").focus()}
document.addEventListener("click",e=>{const t=e.target;if(!t.closest)return;
  if(t.closest("#fcatbtn")){e.preventDefault();catPickToggle();return}
  const o=t.closest("#fcatlist .catopt");if(o){e.preventDefault();catPickSet(o.dataset.cv);return}
  const p=$("fcatpick");if(p&&!p.hidden&&!t.closest("#fcatpick"))catPickToggle(false)});
document.addEventListener("input",e=>{if(e.target&&e.target.id=="fcatq")catPickFilter(e.target.value)});
document.addEventListener("keydown",e=>{const p=$("fcatpick");if(!p||p.hidden)return;
  if(e.key=="Escape"){e.preventDefault();e.stopPropagation();catPickToggle(false);$("fcatbtn").focus();return}
  const L=[...p.querySelectorAll(".catopt:not([hidden])")];if(!L.length)return;const i=L.indexOf(document.activeElement);
  if(e.key=="ArrowDown"){e.preventDefault();(L[i+1]||L[0]).focus()}else if(e.key=="ArrowUp"){e.preventDefault();(i<=0?$("fcatq"):L[i-1]).focus()}
  else if(e.key=="Enter"&&document.activeElement&&document.activeElement.id=="fcatq"){e.preventDefault();if(L.length)catPickSet(L[0].dataset.cv)}},true);
