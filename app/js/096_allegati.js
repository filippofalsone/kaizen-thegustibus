/* Kaizen The Gustibus – Allegati a storie e sotto-task (v2.8) */
const AL_MAX=10*1024*1024;
const AL_EXT={pdf:"application/pdf",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",gif:"image/gif",webp:"image/webp",heic:"image/heic",heif:"image/heif",txt:"text/plain",csv:"text/csv",
doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",odt:"application/vnd.oasis.opendocument.text",ods:"application/vnd.oasis.opendocument.spreadsheet"};
const AL_ACCEPT=Object.keys(AL_EXT).map(e=>"."+e).join(",")+",image/*";
const alOf=(tipo,rif)=>(S.all||[]).filter(a=>a.tipo==tipo&&a.rif==rif).sort((a,b)=>(a.created_at||"")<(b.created_at||"")?-1:1);
const alBadge=(tipo,rif)=>{const n=rif?alOf(tipo,rif).length:0;return n?`<button type="button" class="vtag a altap" data-alv="${tipo}:${esc(rif)}" title="Vedi gli allegati" aria-label="Vedi ${n} allegat${n==1?"o":"i"}">📎 ${n}</button>`:""};
const alSize=b=>{const f=x=>x.toLocaleString("it-IT",{maximumFractionDigits:1});return!b?"0 KB":b>=1073741824?f(b/1073741824)+" GB":b>=1048576?f(b/1048576)+" MB":Math.max(1,Math.round(b/1024))+" KB"};
const alCanDel=a=>isAdm()||(ME&&ME.email&&String(a.caricato_da||"").toLowerCase()==String(ME.email).toLowerCase());
const alWho=a=>{const p=S.people.find(x=>(x.email||"").toLowerCase()==String(a.caricato_da||"").toLowerCase());return p?p.name:(a.caricato_da||"")};
const alIcon=m=>/^image\//.test(m||"")?"🖼️":/pdf/.test(m||"")?"📕":/sheet|excel|csv/.test(m||"")?"📗":/presentation|powerpoint/.test(m||"")?"📙":/word|text/.test(m||"")?"📘":"📄";
let ALP=null; /* allegati scelti nel modulo aperto, da caricare quando si salva */
function alRows(tipo,rif){const L=rif?alOf(tipo,rif):[];return L.map(a=>`<li><button type="button" class="allink" data-alo="${esc(a.id)}">${alIcon(a.mime)} ${esc(a.nome)}</button><span class="off"> · ${alSize(a.size||0)} · ${esc(alWho(a))}${a.created_at?" · "+it(String(a.created_at).slice(0,10)):""}</span>${alCanDel(a)?` <button type="button" class="alx" data-ald="${esc(a.id)}" aria-label="Togli ${esc(a.nome)}">Togli</button>`:""}</li>`)}
function alList(){if(!ALP)return"";const r=alRows(ALP.tipo,ALP.nuovo?null:ALP.rif).concat(ALP.files.map((f,k)=>`<li class="alpend"><span>${alIcon(f.mime)} ${esc(f.file.name)}</span><span class="off"> · ${alSize(f.file.size)} · si salva con <b>Salva</b></span> <button type="button" class="alx" data-alp="${k}" aria-label="Togli ${esc(f.file.name)} dalla lista">Togli</button></li>`));
  return r.join("")||'<li class="off">Nessun allegato.</li>'}
function allBox(tipo,x,nuovo){ALP={tipo,rif:x&&x.id||null,nuovo:!!nuovo,base:S.tasks.length,files:[]};
  const n=ALP.nuovo?0:alOf(tipo,ALP.rif).length;
  return`<details class="w kz alb"${n?" open":""}><summary>📎 Allegati${n?` (${n})`:""}</summary>
<ul class="allist" id="allist">${alList()}</ul>
<label class="btn sm alup"><input type="file" id="alfile" multiple accept="${AL_ACCEPT}" hidden>+ Aggiungi documento</label>
<span class="note" id="alst">PDF, Word, Excel, PowerPoint, immagini, testo · max 10 MB per file. I documenti scelti si salvano con <b>Salva</b>.</span></details>`}
function alRefresh(){const b=document.querySelector(".alb");if(!b||!ALP)return;const n=(ALP.nuovo?0:alOf(ALP.tipo,ALP.rif).length)+ALP.files.length;
  $("allist").innerHTML=alList();b.querySelector("summary").textContent="📎 Allegati"+(n?` (${n})`:"")}
const alSafe=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^\w.\-]+/g,"_").replace(/_+/g,"_").slice(-80)||"documento";
const alUid=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)).replace(/-/g,"").slice(0,12);
const alMime=f=>{const ext=(f.name.split(".").pop()||"").toLowerCase();return(f.type&&f.type!="application/octet-stream")?f.type:(AL_EXT[ext]||"")};
function alPick(files){if(!ALP)return;const err=[];for(const f of files){const mime=alMime(f);
    if(f.size>AL_MAX){err.push(`${f.name}: supera 10 MB`);continue}
    if(!mime||!Object.values(AL_EXT).includes(mime)){err.push(`${f.name}: tipo di file non ammesso`);continue}
    ALP.files.push({file:f,mime})}
  alRefresh();const st=$("alst");if(st)st.innerHTML=err.length?"Non aggiunti: "+esc(err.join(" · ")):`Pronti da salvare: ${ALP.files.length}. Tocca <b>Salva</b> per caricarli.`}
async function alPut(tipo,rif,f,mime){const path=`${tipo}/${rif}/${alUid()}_${alSafe(f.name)}`;
  const u=await sb.storage.from("allegati").upload(path,f,{contentType:mime,upsert:false});if(u.error)throw u.error;
  const r=await sb.from("allegati").insert({tipo,rif,nome:f.name.slice(0,200),path,mime,size:f.size}).select().single();
  if(r.error){try{await sb.storage.from("allegati").remove([path])}catch(e){}throw r.error}
  (S.all=S.all||[]).push(r.data);return r.data}
/* chiamata dal modulo quando si tocca Salva: prende gli allegati scelti e ricava il codice dell'elemento */
function alTake(){const P=ALP;ALP=null;if(!P||!P.files.length)return null;
  if(P.tipo=="task"&&P.nuovo){const t=S.tasks[P.base];P.rif=t&&t.id}return P.rif?P:null}
async function alAfterSave(P,saving){if(!P)return;toast(`Salvataggio di ${P.files.length==1?"1 allegato":P.files.length+" allegati"}…`);
  try{await saving}catch(e){}let ok=0;const err=[];
  for(const x of P.files){try{await alPut(P.tipo,P.rif,x.file,x.mime);ok++}catch(e){err.push(`${x.file.name}: ${e&&e.message?e.message:"errore"}`)}}
  spzAgg(true);draw();if(err.length)toast(`Allegati non salvati: ${err.join(" · ")}`);else toast(ok==1?"Allegato salvato.":`${ok} allegati salvati.`)}
/* anteprima: il file viene scaricato in memoria (stesso canale sicuro di Supabase) e mostrato qui; "Scarica" lo salva sul dispositivo */
let AL_URL=null;
async function alOpen(id){const a=(S.all||[]).find(x=>x.id==id);if(!a)return;
  let d=document.getElementById("alprev");if(!d){d=document.createElement("dialog");d.id="alprev";d.className="aldlg alprev";document.body.appendChild(d);
    d.addEventListener("close",()=>{if(AL_URL){URL.revokeObjectURL(AL_URL);AL_URL=null}d.innerHTML=""});d.addEventListener("click",e=>{if(e.target===d)d.close()})}
  d.innerHTML=`<div class="aph"><h3>${alIcon(a.mime)} ${esc(a.nome)}</h3><span class="off">${alSize(a.size||0)} · ${esc(alWho(a))}${a.created_at?" · "+it(String(a.created_at).slice(0,10)):""}</span></div><div class="apbody"><p class="off">Caricamento dell'anteprima…</p></div>
<div class="acts"><button type="button" class="btn" id="apx">Chiudi</button><button type="button" class="btn p" id="apdl" disabled>⬇ Scarica</button></div>`;
  d.querySelector("#apx").onclick=()=>d.close();if(!d.open)d.showModal();
  try{const r=await sb.storage.from("allegati").download(a.path);if(r.error||!r.data)throw r.error||new Error("documento non disponibile");
    const blob=r.data.type?r.data:new Blob([r.data],{type:a.mime||""});if(AL_URL)URL.revokeObjectURL(AL_URL);AL_URL=URL.createObjectURL(blob);
    const m=a.mime||blob.type||"",box=d.querySelector(".apbody");
    if(/^image\/(jpeg|png|gif|webp|heic|heif)$/.test(m)){box.innerHTML=`<img src="${AL_URL}" alt="${esc(a.nome)}">`;box.querySelector("img").onerror=()=>{box.innerHTML=`<div class="apnone">🖼️<p><b>Anteprima non disponibile</b> su questo dispositivo per questo formato di foto.<br>Tocca <b>Scarica</b> per aprirla.</p></div>`}}
    else if(m=="application/pdf")box.innerHTML=`<iframe src="${AL_URL}" title="${esc(a.nome)}"></iframe><p class="note" style="margin:6px 0 0">Se l'anteprima non scorre tutte le pagine, tocca Scarica.</p>`;
    else if(/^text\//.test(m)){const t=await blob.text();box.innerHTML=`<pre>${esc(t.slice(0,200000))}${t.length>200000?"\n…":""}</pre>`}
    else box.innerHTML=`<div class="apnone">${alIcon(m)}<p><b>Anteprima non disponibile</b> per questo tipo di file (${esc((a.nome.split(".").pop()||"").toUpperCase())}).<br>Tocca <b>Scarica</b> per aprirlo con Word, Excel o l'app adatta.</p></div>`;
    const dl=d.querySelector("#apdl");dl.disabled=false;dl.onclick=()=>{const l=document.createElement("a");l.href=AL_URL;l.download=a.nome;document.body.appendChild(l);l.click();setTimeout(()=>l.remove(),500)}}
  catch(e){const box=d.querySelector(".apbody");if(box)box.innerHTML=`<p>Non riesco ad aprire il documento: ${esc(e&&e.message?e.message:"errore")}</p>`}}
async function alDel(id){const a=(S.all||[]).find(x=>x.id==id);if(!a||!alCanDel(a))return;if(!confirm(`Togliere l'allegato "${a.nome}"?\nIl documento verrà cancellato.`))return;
  const r=await sb.from("allegati").delete().eq("id",id);if(r&&r.error){toast("Non riesco a togliere l'allegato: "+r.error.message);return}
  try{await sb.storage.from("allegati").remove([a.path])}catch(e){}
  S.all=(S.all||[]).filter(x=>x.id!=id);alRefresh();spzAgg(true);draw();toast("Allegato tolto.")}
async function getAll(){try{const out=[];for(let f=0;;f+=1000){const{data,error}=await sb.from("allegati").select("*").order("created_at").range(f,f+999);if(error)return[];out.push(...data);if(data.length<1000)break}return out}catch(e){return[]}}
/* finestrella di sola lettura, aperta toccando 📎 sulle schede */
function alView(key){const i=key.indexOf(":"),tipo=key.slice(0,i),rif=key.slice(i+1);const x=tipo=="story"?S.stories.find(s=>s.id==rif):S.tasks.find(t=>t.id==rif);
  let d=document.getElementById("aldlg");if(!d){d=document.createElement("dialog");d.id="aldlg";d.className="aldlg";document.body.appendChild(d);d.addEventListener("click",e=>{if(e.target===d)d.close()})}
  const L=alOf(tipo,rif);d.innerHTML=`<h3>📎 Allegati</h3><p class="off" style="margin:0 0 6px">${tipo=="story"?"Storia":"Sotto-task"} ${esc(tipo=="story"?(x?x.id+" – "+x.title:rif):(x?x.desc:rif))}</p>
<ul class="allist">${L.map(a=>`<li><button type="button" class="allink" data-alo="${esc(a.id)}">${alIcon(a.mime)} ${esc(a.nome)}</button><span class="off"> · ${alSize(a.size||0)} · ${esc(alWho(a))}${a.created_at?" · "+it(String(a.created_at).slice(0,10)):""}</span></li>`).join("")||'<li class="off">Nessun allegato.</li>'}</ul>
<p class="note" style="margin:6px 0 10px">Tocca il nome per vedere l'anteprima e, se serve, scaricarlo. Per aggiungere o togliere allegati apri ${tipo=="story"?"la storia":"il sotto-task"}.</p><div class="acts"><button type="button" class="btn p" id="alvx">Chiudi</button></div>`;
  d.querySelector("#alvx").onclick=()=>d.close();d.showModal()}
document.addEventListener("click",e=>{const b=e.target.closest("[data-alo],[data-ald],[data-alv],[data-alp]");if(!b)return;e.preventDefault();e.stopPropagation();if(b.dataset.alv)alView(b.dataset.alv);else if(b.dataset.alo)alOpen(b.dataset.alo);else if(b.dataset.alp){if(ALP){ALP.files.splice(+b.dataset.alp,1);alRefresh()}}else alDel(b.dataset.ald)},true);
document.addEventListener("change",e=>{if(e.target.id!="alfile")return;const fs=[...e.target.files];e.target.value="";if(fs.length)alPick(fs)});
/* modulo chiuso senza salvare: gli allegati scelti non vengono caricati */
(()=>{const hook=()=>{const d=$("dlg");if(!d)return;d.addEventListener("close",()=>{if(ALP&&ALP.files.length)toast("Gli allegati scelti non sono stati salvati: il modulo è stato chiuso senza Salva.");ALP=null})};if(document.readyState=="loading")document.addEventListener("DOMContentLoaded",hook);else hook()})();
const AL_QUOTA=1024*1024*1024;
const alUsed=()=>SPZ&&SPZ.file!=null?+SPZ.file:(S.all||[]).reduce((x,a)=>x+(+a.size||0),0);
/* spazio occupato (database e file), solo amministratori: indicatore in basso a sinistra */
let SPZ=null,SPZ_T=0;
const spzPct=(u,m)=>m?Math.round(u/m*100):0;
function spzRiga(lab,u,m){const p=spzPct(u,m),al=p>=80;return`<div class="spr${al?" al":""}"><div class="spl"><span>${al?"⚠️ ":""}${lab}</span><b>${p}%</b></div><div class="spb"><i style="width:${Math.min(100,Math.max(2,p))}%"></i></div><div class="spn">${alSize(u)} su ${alSize(m)}</div></div>`}
function spzDraw(){const el=$("spazio");if(!el)return;if(!isAdm()||!SPZ){el.hidden=true;el.innerHTML="";return}
  const pd=spzPct(SPZ.db,SPZ.db_max),pf=spzPct(SPZ.file,SPZ.file_max),al=Math.max(pd,pf)>=80;
  el.hidden=false;el.classList.toggle("alarm",al);
  el.innerHTML=`<div class="spt">Spazio occupato${al?' <b class="spw">oltre l\'80%</b>':""}</div>${spzRiga("Database",SPZ.db,SPZ.db_max)}${spzRiga("Allegati",SPZ.file,SPZ.file_max)}<div class="spm">⚠️ Spazio ${Math.max(pd,pf)}%</div>`}
async function spzAgg(forza){if(!sb||!isAdm()){SPZ=null;spzDraw();return}if(!forza&&SPZ&&Date.now()-SPZ_T<10*60*1000){spzDraw();return}
  try{const r=await sb.rpc("spazio_occupato");if(r&&!r.error&&r.data){SPZ=typeof r.data=="string"?JSON.parse(r.data):r.data;SPZ_T=Date.now();if(V.tab=="andamento"&&!document.querySelector("dialog[open]"))draw()}}catch(e){}spzDraw()}
/* avviso agli amministratori quando lo spazio allegati supera l'80% del gigabyte gratuito */
function alAvviso(){if(!isAdm())return"";const u=alUsed(),p=Math.round(u/AL_QUOTA*100);const pd=SPZ?spzPct(SPZ.db,SPZ.db_max):0;
  if(pd>=80&&pd>=p)return`<div class="alwarn">⚠️ Il database è al <b>${pd}%</b> (${alSize(SPZ.db)} su ${alSize(SPZ.db_max)} del piano gratuito). Valutate una pulizia dello storico o il passaggio a un piano Supabase con più spazio.</div>`;
  if(p<80)return"";
  return`<div class="alwarn">⚠️ Lo spazio per gli allegati è al <b>${p}%</b> (${alSize(u)} su 1 GB gratuito). Valutate cosa archiviare su Drive, oppure il passaggio a un piano Supabase con più spazio.</div>`}
