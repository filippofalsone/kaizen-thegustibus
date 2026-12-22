/* Kaizen The Gustibus – Proposte di Claude IA per le descrizioni (v2.15)
   Le proposte le scrive ogni notte un controllo pianificato (tabella proposte_ia).
   Qui: avviso in Andamento per chi è coinvolto, campo "Claude IA" nel modulo,
   confronto tra la descrizione scritta a mano e quella proposta, e decisione
   (usa · modifica e usa · tengo la mia). Dopo la decisione non si ripropone. */
async function getPIA(){try{const out=[];for(let f=0;;f+=1000){const{data,error}=await sb.from("proposte_ia").select("*").range(f,f+999);if(error)return[];out.push(...data);if(data.length<1000)break}return out}catch(e){return[]}}
const piaDi=(tipo,rif)=>(S.pia||[]).find(p=>p.tipo==tipo&&p.rif==rif);
const piaEl=p=>p.tipo=="story"?(S.stories||[]).find(s=>s.id==p.rif):(S.tasks||[]).find(t=>t.id==p.rif);
const piaTit=p=>{const x=piaEl(p);return x?(p.tipo=="story"?x.id+" – "+x.title:x.desc):p.rif};
const piaCoinv=(p,P)=>{P=P||ME;const x=piaEl(p);return!!x&&!!P&&(x.owner==P.name||(x.members||[]).includes(P.name))};
const piaPuo=p=>p.stato=="nuova"&&(isAdm()||piaCoinv(p));
/* proposte da decidere per me: solo dove sono coinvolto */
const piaMie=P=>(S.pia||[]).filter(p=>p.stato=="nuova"&&piaCoinv(p,P)&&piaEl(p)).sort((a,b)=>a.creata_at<b.creata_at?1:-1);
const PIA_STATO={usata:"proposta usata",modificata:"proposta modificata e usata",rifiutata:"tenuta la descrizione scritta a mano"};

/* riquadro in Andamento */
function piaDash(P){const L=piaMie(P);if(!L.length)return"";
  return`<div class="nvbox piabox"><div class="pmh"><b>✨ Claude IA ha proposto ${L.length==1?"una descrizione":L.length+" descrizioni"}</b><span class="off">Ogni notte Claude IA legge le descrizioni che non seguono la traccia (Perché · Che cosa fare · Quando è finito) e propone come scriverle. Tocca una riga per confrontare e scegliere.</span></div>
${L.slice(0,15).map(p=>`<div class="nvrow piarow" data-piav="${esc(p.id)}"><small class="off piadt">${new Date(p.creata_at).toLocaleString("it-IT",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</small><span class="piatx">✨ Proposta per ${p.tipo=="story"?"la storia":"il sotto-task"} <b>${esc(piaTit(p))}</b></span><span class="piago">Confronta ›</span></div>`).join("")}${L.length>15?`<p class="off" style="margin:6px 0 0">…e altre ${L.length-15}.</p>`:""}</div>`}

/* campo "Claude IA" nel modulo */
function piaCampo(tipo,x){if(!x||!x.id)return"";const p=piaDi(tipo,x.id);if(!p)return"";
  if(p.stato=="nuova")return`<div class="piacampo"><b>✨ Claude IA</b> ha proposto una descrizione secondo la traccia. <button type="button" class="dsbtn" data-piav="${esc(p.id)}">Confronta</button></div>`;
  const chi=(S.people||[]).find(q=>String(q.email||"").toLowerCase()==String(p.deciso_da||"").toLowerCase());
  return`<div class="piacampo fatto"><b>✨ Claude IA</b>: ${PIA_STATO[p.stato]||p.stato}${chi?" da "+esc(chi.name):""}${p.deciso_at?" il "+it(String(p.deciso_at).slice(0,10)):""}. <button type="button" class="dsbtn" data-piav="${esc(p.id)}">Vedi</button></div>`}

/* confronto e decisione */
function piaApri(id){const p=(S.pia||[]).find(q=>q.id==id);if(!p)return;const x=piaEl(p);
  let d=document.getElementById("piadlg");if(!d){d=document.createElement("dialog");d.id="piadlg";d.className="aldlg piadlg";document.body.appendChild(d);d.addEventListener("click",e=>{if(e.target===d)d.close()})}
  const attuale=x?(p.tipo=="story"?x.goal:x.note)||"":"",puo=piaPuo(p);
  d.innerHTML=`<h3>✨ Claude IA · ${p.tipo=="story"?"storia":"sotto-task"}</h3><p class="off" style="margin:0 0 8px"><b>${esc(piaTit(p))}</b></p>
${p.problemi?`<p class="note" style="margin:0 0 8px">Cosa non seguiva la traccia: ${esc(p.problemi)}</p>`:""}
<div class="piacmp"><div><div class="piah">✍️ Scritta a mano${attuale.trim()!=String(p.testo_originale||"").trim()?' <span class="off">(come è ora)</span>':""}</div><div class="piat">${esc(attuale)||'<span class="off">(vuota)</span>'}</div></div>
<div><div class="piah">✨ Proposta di Claude IA</div><div class="piat piap">${esc(p.testo_proposto)}</div></div></div>
${puo?`<p class="note" style="margin:8px 0">Le parti tra parentesi quadre [ ] vanno completate da chi conosce l'attività.</p>
<div class="acts"><button type="button" class="btn" id="piano">Tengo la mia</button><button type="button" class="btn" id="piamod">Modifica e usa</button><button type="button" class="btn p" id="piaok">Usa la proposta</button></div>`
:`<p class="note" style="margin:8px 0">${p.stato=="nuova"?"Possono decidere il responsabile, le persone coinvolte e gli amministratori.":esc(PIA_STATO[p.stato]||p.stato)+"."}</p><div class="acts"><button type="button" class="btn p" id="piax">Chiudi</button></div>`}`;
  const ch=d.querySelector("#piax");if(ch)ch.onclick=()=>d.close();
  const ok=d.querySelector("#piaok");if(ok)ok.onclick=async()=>{if(!x)return;const dlg=$("dlg");if(dlg&&dlg.open)dlg.close();
    if(p.tipo=="story")x.goal=p.testo_proposto;else x.note=p.testo_proposto;save();await piaDecidi(p,"usata");d.close();draw();toast("Descrizione aggiornata con la proposta di Claude IA.")};
  const mo=d.querySelector("#piamod");if(mo)mo.onclick=()=>{if(!x)return;d.close();const dlg=$("dlg");if(dlg&&dlg.open)dlg.close();
    if(p.tipo=="story")storyForm(x);else taskForm(x);const ta=$(p.tipo=="story"?"sg":"fn");if(ta){ta.value=p.testo_proposto;ta.focus();ta.rows=Math.max(ta.rows,6)}
    toast("Correggi la proposta e premi Salva.");
    /* la decisione si registra solo se il modulo viene salvato con una descrizione nuova */
    const prima=attuale;$("dlg").addEventListener("close",function h(){if($("dlg").open)return;$("dlg").removeEventListener("close",h);setTimeout(()=>{const ora=(p.tipo=="story"?x.goal:x.note)||"";if(ora.trim()!=prima.trim())piaDecidi(p,"modificata").then(draw)},50)})};
  const no=d.querySelector("#piano");if(no)no.onclick=async()=>{await piaDecidi(p,"rifiutata");d.close();draw();toast("Tenuta la tua descrizione: Claude IA non la riproporrà.")};
  d.showModal()}
async function piaDecidi(p,stato){try{const r=await sb.from("proposte_ia").update({stato}).eq("id",p.id).select().single();if(r.error){toast("Scelta non salvata: "+r.error.message);return}Object.assign(p,r.data||{stato,deciso_at:new Date().toISOString()})}catch(e){toast("Scelta non salvata.")}}

document.addEventListener("click",e=>{const b=e.target.closest("[data-piav]");if(!b)return;e.preventDefault();e.stopPropagation();piaApri(b.dataset.piav)},true);
