/* Kaizen The Gustibus – controllo della descrizione al salvataggio (v2.14)
   Quando si salva un sotto-task o una storia, l'app controlla la descrizione:
   lunghezza, presenza delle tre parti della traccia e, per i sotto-task, che
   "Che cosa fare" inizi con un verbo. Se qualcosa manca compare un avviso con
   "Completa con la traccia" oppure "Salva comunque". Nessun dato esce dall'app. */
const DSC_MIN=60;
const DSC_PARTI={
  task:[{nome:"Perché",re:/perch[eé]\s*(?:\?\s*:?|:)/i},{nome:"Che cosa fare",re:/che\s+cosa\s+fare\s*(?:\?\s*:?|:)|cosa\s+fare\s*(?:\?\s*:?|:)/i},{nome:"Quando è finito",re:/quando\s+[eè]\s+finit[oa]\s*(?:\?\s*:?|:)|[eè]\s+finit[oa]\s+quando\s*(?:\?\s*:?|:)/i}],
  story:[{nome:"Perché",re:/perch[eé]\s*(?:\?\s*:?|:)/i},{nome:"Che cosa vogliamo ottenere",re:/che\s+cosa\s+vogliamo\s+ottenere\s*(?:\?\s*:?|:)|cosa\s+vogliamo\s+ottenere\s*(?:\?\s*:?|:)/i},{nome:"Che cosa sarà diverso",re:/sar[aà]\s+diverso\s+perch[eé]\s*(?:\?\s*:?|:)|che\s+cosa\s+sar[aà]\s+diverso\s*(?:\?\s*:?|:)|cosa\s+sar[aà]\s+diverso\s*(?:\?\s*:?|:)/i}]};
/* testo scritto davvero, senza le etichette della traccia */
function dscTesto(t,tipo){let r=String(t||"");DSC_PARTI[tipo].forEach(p=>{r=r.replace(new RegExp(p.re.source,"gi"),"")});Object.values(DS_Q).flat().forEach(q=>{r=r.split(q.trim()).join("")});return r.replace(/\s+/g," ").trim()}
/* risposta scritta dopo un'etichetta, fino alla riga successiva */
function dscRisposta(t,re){const txt=String(t||""),m=txt.match(new RegExp("(?:"+re.source+")([^\\n]*)","i"));if(!m)return null;let r=(m[1]||"").trim();
  /* risposta a capo: la riga successiva, se non è un'altra domanda */
  if(!r.replace(/[\s:?]/g,"")){const dopo=txt.slice(m.index+m[0].length).split("\n").map(x=>x.trim()).filter(Boolean)[0]||"";const etich=Object.values(DSC_PARTI).flat().some(p=>p.re.test(dopo));r=etich?"":dopo}
  return r}
/* infinito (anche con pronome: farlo, sentirli) o "far" seguito da verbo */
function dscVerbo(r){const w=(String(r||"").trim().split(/[\s,.;:]+/)[0]||"").toLowerCase().replace(/[^a-zàèéìòù']/g,"");
  return /^(far|fare|dire|porre|trarre|condurre|produrre|tradurre|ridurre|introdurre|comporre|proporre|disporre|predisporre)$/.test(w)||(/(are|ere|ire|rre)$/.test(w)||/(ar|er|ir|rr)(lo|la|li|le|ne|ci|si|gli|glielo|gliela|selo|sela)$/.test(w))&&w.length>3}
function dscProblemi(t,tipo){const out=[],testo=dscTesto(t,tipo),raw=String(t||"").trim();
  if(!raw||!testo){out.push("la descrizione è vuota");return out}
  if(testo.length<DSC_MIN)out.push(`è troppo breve (${testo.length} caratteri: ne servono almeno ${DSC_MIN} per far capire l'attività a chi la legge)`);
  const manca=DSC_PARTI[tipo].filter(p=>!p.re.test(raw)).map(p=>"«"+p.nome+"»");
  if(manca.length)out.push((manca.length==1?"manca la parte ":"mancano le parti ")+manca.join(", ").replace(/, ([^,]*)$/," e $1"));
  DSC_PARTI[tipo].forEach(p=>{if(p.re.test(raw)){const r=dscRisposta(raw,p.re);if(r!==null&&!r.replace(/[\s:?]/g,""))out.push(`la parte «${p.nome}» è senza risposta`)}});
  if(tipo=="task"&&DSC_PARTI.task[1].re.test(raw)){const r=dscRisposta(raw,DSC_PARTI.task[1].re);if(r&&r.replace(/[\s:?]/g,"")&&!dscVerbo(r))out.push("«Che cosa fare» non inizia con un verbo all'infinito: scrivi cosa c'è da fare, per esempio Preparare, Verificare, Chiamare")}
  return out}
/* chiamata dal modulo al salvataggio: true = si può salvare */
function dsControlla(testo,tipo,campo){const f=$("frm");const chiave=tipo+"|"+String(testo||"");
  if(f&&f.dataset.dscok===chiave)return true;
  const pr=dscProblemi(testo,tipo);if(!pr.length)return true;
  let d=document.getElementById("dscdlg");if(!d){d=document.createElement("dialog");d.id="dscdlg";d.className="aldlg";document.body.appendChild(d)}
  const q=tipo=="story"?["Perché?","Che cosa vogliamo ottenere?","Che cosa sarà diverso?"]:["Perché?","Che cosa fare? (inizia con un verbo)","Quando è finito?"];
  d.innerHTML=`<h3>✍️ La descrizione si può migliorare</h3>
<p style="margin:0 0 6px">${tipo=="story"?"Chi leggerà questa storia tra qualche settimana deve capire perché è nata, cosa vogliamo ottenere e che cosa cambierà.":"Chi leggerà questo sotto-task tra qualche settimana deve capire perché è nato, cosa si fa e quando è concluso."} Ora:</p>
<ul class="dsclist">${pr.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
<p class="off" style="margin:6px 0 10px">Le tre domande: <b>${q.join("</b> · <b>")}</b></p>
<div class="acts"><button type="button" class="btn" id="dscsv">Salva comunque</button><button type="button" class="btn p" id="dscgo">Completa con la traccia</button></div>`;
  d.querySelector("#dscgo").onclick=()=>{d.close();const ta=$(campo);if(!ta)return;const b=document.querySelector(`[data-dsins="${campo}"]`);
    const parti=DS_Q[tipo]||DS_Q.task,v=ta.value.trim(),ha=parti.every(x=>v.toLowerCase().includes(x.trim().toLowerCase().replace(/:$/,"")));
    if(b&&!ha)b.click();else ta.focus();
    /* il cursore va sulla prima parte senza risposta */
    const righe=ta.value.split("\n");let pos=0;for(const r of righe){const m=r.match(/^([^:]{3,40}:)\s*$/);if(m){pos+=r.length;break}pos+=r.length+1}
    try{ta.setSelectionRange(Math.min(pos,ta.value.length),Math.min(pos,ta.value.length))}catch(e){}ta.scrollIntoView({block:"center"})};
  d.querySelector("#dscsv").onclick=()=>{d.close();if(f){f.dataset.dscok=chiave;if(f.requestSubmit)f.requestSubmit();else f.querySelector("button.btn.p:not([type=button])").click()}};
  d.showModal();return false}
