/* Kaizen The Gustibus – Appuntamenti (v2.12): pulsante che apre Google Calendar già compilato,
   e appuntamento segnato nella storia / nel sotto-task con un bollino e gli invitati. */
let APP=null; /* modulo aperto: {tipo, rif, nuovo, base, x, pend:[appuntamenti da salvare con Salva]} */
async function getApp(){try{const out=[];for(let f=0;;f+=1000){const{data,error}=await sb.from("appuntamenti").select("*").range(f,f+999);if(error)return[];out.push(...data);if(data.length<1000)break}return out}catch(e){return[]}}
const apOf=(tipo,rif)=>(S.app||[]).filter(a=>a.tipo==tipo&&a.rif==rif).sort((a,b)=>a.inizio<b.inizio?-1:1);
const apP2=n=>String(n).padStart(2,"0");
const apLoc=iso=>{const d=new Date(iso);return{d:d.getFullYear()+"-"+apP2(d.getMonth()+1)+"-"+apP2(d.getDate()),h:apP2(d.getHours())+":"+apP2(d.getMinutes()),dt:d}};
const apQuando=a=>{const l=apLoc(a.inizio);return(GIORNI[l.dt.getDay()]||"").slice(0,3)+" "+it(l.d)+" ore "+l.h};
const apFut=a=>new Date(a.inizio).getTime()+(+a.durata||60)*60000>=Date.now();
const apMio=a=>isAdm()||(ME&&ME.email&&a.creato_da&&a.creato_da.toLowerCase()==String(ME.email).toLowerCase());
const apChi=a=>{const p=S.people.find(x=>(x.email||"").toLowerCase()==String(a.creato_da||"").toLowerCase());return p?p.name:(a.creato_da||"")};
const apDurLab=m=>m<60?m+" min":(m%60?Math.floor(m/60)+" h "+(m%60)+" min":(m/60)+(m==60?" ora":" ore"));

/* bollino: prossimo appuntamento; se sono tutti passati, quanti ce ne sono stati */
const apBadge=(tipo,rif)=>{if(!rif)return"";const L=apOf(tipo,rif);if(!L.length)return"";const nx=L.find(apFut);
  return`<button type="button" class="vtag a altap aptag${nx?"":" past"}" data-apv="${tipo}:${esc(rif)}" title="Vedi gli appuntamenti">📅 ${nx?esc(apQuando(nx)):L.length+(L.length==1?" passato":" passati")}${L.length>1&&nx?" +"+(L.length-1):""}</button>`};

/* link a Google Calendar già compilato: titolo, orario (fuso di Roma), descrizione, luogo, invitati */
function apGoogle(a){const s=new Date(a.inizio),e=new Date(s.getTime()+(+a.durata||60)*60000);
  const f=d=>d.getFullYear()+apP2(d.getMonth()+1)+apP2(d.getDate())+"T"+apP2(d.getHours())+apP2(d.getMinutes())+"00";
  const mails=(a.invitati||[]).map(n=>(S.people.find(p=>p.name==n)||{}).email).filter(Boolean);
  const x=a.tipo=="story"?st(a.rif):S.tasks.find(t=>t.id==a.rif);
  const det=[(a.tipo=="story"?"Storia ":"Sotto-task ")+(a.tipo=="story"?a.rif:(x&&x.story?x.story+" · ":"")+(x?x.desc:a.rif)),
    a.tipo=="story"&&x&&x.goal?"\n"+x.goal:"",a.tipo=="task"&&x&&x.note?"\n"+x.note:"","\n\nKaizen The Gustibus: "+location.origin+location.pathname.replace(/index\.html$/,"")].join("");
  const q=new URLSearchParams({action:"TEMPLATE",text:a.titolo,dates:f(s)+"/"+f(e),ctz:"Europe/Rome",details:det.slice(0,1500)});
  if(a.luogo)q.set("location",a.luogo);if(mails.length)q.set("add",mails.join(","));
  return"https://calendar.google.com/calendar/render?"+q.toString()}

/* riquadro nel modulo della storia / del sotto-task */
function apBox(tipo,x,nuovo){APP={tipo,rif:x&&x.id||null,nuovo:!!nuovo,base:S.tasks.length,x:x||{},pend:[]};
  const n=APP.nuovo?0:apOf(tipo,APP.rif).length;
  return`<details class="w kz apb"${n?" open":""}><summary>📅 Appuntamenti${n?` (${n})`:""}</summary><ul class="allist" id="aplist">${apList()}</ul>
<button type="button" class="btn sm" id="apnew">+ Nuovo appuntamento</button>
<span class="note">Apre Google Calendar già compilato, con gli invitati: lì tocchi Salva e Google manda gli inviti. Qui resta segnato con il bollino 📅.</span></details>`}
function apList(){if(!APP)return"";const L=(APP.nuovo?[]:apOf(APP.tipo,APP.rif)).map(a=>({a,p:false})).concat(APP.pend.map((a,i)=>({a,p:true,i})));
  return L.map(({a,p,i})=>`<li class="${apFut(a)?"":"off"}"><b>${esc(apQuando(a))}</b> · ${esc(apDurLab(+a.durata||60))} · ${esc(a.titolo)}${a.luogo?` · ${esc(a.luogo)}`:""}<br><span class="off">Invitati: ${esc((a.invitati||[]).join(", ")||"nessuno")}${p?" · <b>si salva con Salva</b>":" · da "+esc(apChi(a))}</span>
${p?` <button type="button" class="edit" data-appx="${i}">Togli</button>`:apMio(a)?` <button type="button" class="edit" data-ape="${esc(a.id)}">Modifica</button> <button type="button" class="edit" data-apd="${esc(a.id)}">Togli</button>`:""}</li>`).join("")||'<li class="off">Nessun appuntamento.</li>'}
function apRefresh(){const b=document.querySelector(".apb");if(!b||!APP)return;$("aplist").innerHTML=apList();const n=(APP.nuovo?0:apOf(APP.tipo,APP.rif).length)+APP.pend.length;b.querySelector("summary").textContent="📅 Appuntamenti"+(n?` (${n})`:"")}

/* titolo e persone come sono ora nel modulo (anche se non ancora salvati) */
function apDaModulo(){if(!APP)return{tit:"",pers:[]};const x=APP.x||{};let tit="",pers=[];
  if(APP.tipo=="story"){const t=$("st");tit=(x.id?x.id+" – ":"")+((t&&t.value)||x.title||"")}else{const d=$("fd");tit=(d&&d.value)||x.desc||""}
  const own=document.querySelector("#frm #so,#frm #fo");const o=own&&own.value||x.owner;if(o)pers.push(o);
  const mem=document.querySelectorAll("#frm #mem button.on");(mem.length||document.querySelector("#frm #mem")?[...mem].map(b=>b.dataset.pk):(x.members||[])).forEach(m=>{if(m&&!pers.includes(m))pers.push(m)});
  return{tit:tit.trim(),pers:pers.filter(n=>active().includes(n))}}

/* finestra per creare o modificare un appuntamento */
function apDlg(a){const nuovo=!a;const m=apDaModulo();const dom=new Date(Date.now()+864e5);
  const l=a?apLoc(a.inizio):{d:dom.getFullYear()+"-"+apP2(dom.getMonth()+1)+"-"+apP2(dom.getDate()),h:"10:00"};
  const inv=a?(a.invitati||[]):m.pers;const dur=a?+a.durata||60:60;
  let d=document.getElementById("apdlg");if(!d){d=document.createElement("dialog");d.id="apdlg";d.className="aldlg";document.body.appendChild(d)}
  d.innerHTML=`<h3>📅 ${nuovo?"Nuovo appuntamento":"Modifica appuntamento"}</h3>
<div class="apf"><label>Titolo<input id="apt" maxlength="200" value="${esc(a?a.titolo:m.tit)}"></label>
<div class="aprow"><label>Giorno<input id="apd" type="date" value="${l.d}"></label><label>Ora<input id="aph" type="time" step="300" value="${l.h}"></label>
<label>Durata<select id="apu">${[15,30,45,60,90,120,180,240,480].map(x=>`<option value="${x}"${x==dur?" selected":""}>${apDurLab(x)}</option>`).join("")}</select></label></div>
<label>Luogo (facoltativo)<input id="apl" maxlength="200" value="${esc(a&&a.luogo||"")}" placeholder="es. Ufficio, Sala grande, Google Meet"></label>
<div class="apinv"><b>Invitati</b> <span class="off">ricevono l'invito da Google all'email del Team</span><div class="apppl">${active().map(n=>{const p=S.people.find(x=>x.name==n)||{};return`<label class="chk"><input type="checkbox" value="${esc(n)}"${inv.includes(n)?" checked":""}${p.email?"":" disabled"}> ${esc(n)}${p.email?"":' <span class="off">(senza email)</span>'}</label>`}).join("")}</div></div></div>
${nuovo?`<p class="note">Si apre Google Calendar già compilato: controlla e tocca <b>Salva</b>, così Google manda gli inviti.</p>`:`<p class="note">Qui cambi solo quanto è segnato nell'app. Se l'evento è già in Google Calendar, spostalo anche lì: l'app non può farlo da sola.</p>`}
<div class="acts"><button type="button" class="btn" id="apno">Annulla</button>${nuovo?`<button type="button" class="btn p" id="apgo">Apri Google Calendar</button>`:`<button type="button" class="btn p" id="apsv">Salva</button>`}</div>`;
  const leggi=()=>{const t=$("apt").value.trim(),gd=$("apd").value,h=$("aph").value;if(!t){toast("Scrivi il titolo dell'appuntamento.");return null}if(!gd||!h){toast("Indica giorno e ora.");return null}
    const dt=new Date(gd+"T"+h+":00");if(isNaN(dt)){toast("Data o ora non valida.");return null}
    return{tipo:APP?APP.tipo:a.tipo,rif:APP?APP.rif:a.rif,titolo:t.slice(0,200),inizio:dt.toISOString(),durata:+$("apu").value,luogo:$("apl").value.trim()||null,invitati:[...d.querySelectorAll(".apppl input:checked")].map(c=>c.value)}};
  d.querySelector("#apno").onclick=()=>d.close();
  const salva=async(o,apri)=>{let w=null;if(apri)w=window.open(apGoogle(o),"_blank","noopener");
    if(nuovo){if(APP&&APP.nuovo){APP.pend.push(o);d.close();apRefresh();toast("Appuntamento pronto: si segna con Salva.");return}
      const r=await sb.from("appuntamenti").insert(o).select().single();if(r.error){toast("Appuntamento non segnato: "+r.error.message);return}(S.app=S.app||[]).push(r.data)}
    else{const r=await sb.from("appuntamenti").update({titolo:o.titolo,inizio:o.inizio,durata:o.durata,luogo:o.luogo,invitati:o.invitati}).eq("id",a.id).select().single();
      if(r.error||!r.data){toast("Modifica non salvata"+(r.error?": "+r.error.message:""));return}Object.assign(a,r.data)}
    d.close();apRefresh();draw();toast(apri?"Appuntamento segnato. In Google Calendar controlla e tocca Salva.":"Appuntamento aggiornato.")};
  const go=d.querySelector("#apgo");if(go)go.onclick=()=>{const o=leggi();if(o)salva(o,true)};
  const sv=d.querySelector("#apsv");if(sv)sv.onclick=()=>{const o=leggi();if(o)salva(o,false)};
  d.showModal()}

async function apDel(id){const a=(S.app||[]).find(x=>x.id==id);if(!a)return;if(!confirm(`Togliere l'appuntamento "${a.titolo}" di ${apQuando(a)}?\nIn Google Calendar va cancellato a parte.`))return;
  const r=await sb.from("appuntamenti").delete().eq("id",id).select();if(r.error||!r.data||!r.data.length){toast("Non è stato possibile toglierlo.");return}
  S.app=S.app.filter(x=>x.id!=id);apRefresh();const v=document.getElementById("apview");if(v&&v.open)v.close();draw();toast("Appuntamento tolto.")}

/* chiamata dal modulo quando si tocca Salva: appuntamenti preparati su un elemento nuovo */
function apTake(){const P=APP;APP=null;if(!P||!P.pend.length)return null;if(P.tipo=="task"&&P.nuovo){const t=S.tasks[P.base];P.rif=t&&t.id}return P.rif?P:null}
async function apAfterSave(P,saving){if(!P)return;try{await saving}catch(e){}const err=[];
  for(const o of P.pend){o.rif=P.rif;const r=await sb.from("appuntamenti").insert(o).select().single();if(r.error)err.push(r.error.message);else(S.app=S.app||[]).push(r.data)}
  draw();toast(err.length?"Appuntamento non segnato: "+err.join(" · "):P.pend.length==1?"Appuntamento segnato.":P.pend.length+" appuntamenti segnati.")}

/* elenco in sola lettura, dal bollino */
function apView(key){const i=key.indexOf(":"),tipo=key.slice(0,i),rif=key.slice(i+1);const x=tipo=="story"?st(rif):S.tasks.find(t=>t.id==rif);
  let d=document.getElementById("apview");if(!d){d=document.createElement("dialog");d.id="apview";d.className="aldlg";document.body.appendChild(d);d.addEventListener("click",e=>{if(e.target===d)d.close()})}
  const L=apOf(tipo,rif);
  d.innerHTML=`<h3>📅 Appuntamenti</h3><p class="off" style="margin:0 0 6px">${tipo=="story"?"Storia":"Sotto-task"} ${esc(tipo=="story"?(x?x.id+" – "+x.title:rif):(x?x.desc:rif))}</p>
<ul class="allist">${L.map(a=>`<li class="${apFut(a)?"":"off"}"><b>${esc(apQuando(a))}</b> · ${esc(apDurLab(+a.durata||60))} · ${esc(a.titolo)}${a.luogo?" · "+esc(a.luogo):""}<br><span class="off">Invitati: ${esc((a.invitati||[]).join(", ")||"nessuno")} · da ${esc(apChi(a))}</span>${apMio(a)?` <button type="button" class="edit" data-ape="${esc(a.id)}">Modifica</button> <button type="button" class="edit" data-apd="${esc(a.id)}">Togli</button>`:""}</li>`).join("")||'<li class="off">Nessun appuntamento.</li>'}</ul>
<p class="note" style="margin:6px 0 10px">L'evento vero è in Google Calendar degli invitati. Per aggiungerne uno nuovo apri ${tipo=="story"?"la storia":"il sotto-task"}.</p><div class="acts"><button type="button" class="btn p" id="apvx">Chiudi</button></div>`;
  d.querySelector("#apvx").onclick=()=>d.close();d.showModal()}

document.addEventListener("click",e=>{const b=e.target.closest("#apnew,[data-apv],[data-ape],[data-apd],[data-appx]");if(!b)return;e.preventDefault();e.stopPropagation();
  if(b.id=="apnew")apDlg(null);else if(b.dataset.apv)apView(b.dataset.apv);
  else if(b.dataset.ape){const a=(S.app||[]).find(x=>x.id==b.dataset.ape);const v=document.getElementById("apview");if(v&&v.open)v.close();if(a)apDlg(a)}
  else if(b.dataset.apd)apDel(b.dataset.apd);else if(b.dataset.appx!=null&&APP){APP.pend.splice(+b.dataset.appx,1);apRefresh()}},true);
(()=>{const hook=()=>{const d=$("dlg");if(!d)return;d.addEventListener("close",()=>{if(APP&&APP.pend.length)toast("L'appuntamento preparato non è stato segnato: il modulo è stato chiuso senza Salva. Se l'hai già salvato in Google Calendar, resta lì.");APP=null})};if(document.readyState=="loading")document.addEventListener("DOMContentLoaded",hook);else hook()})();
