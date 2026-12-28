/* Kaizen The Gustibus – v2.33 · Documento da pubblicare in Kaizen Docs
   Chiudendo una storia, il responsabile può allegare un PDF (procedura, scheda, poster…).
   Non viene pubblicato subito: va in Kaizen Docs › Gestione › «Da revisionare», dove un amministratore
   lo apre e lo valida e pubblica tra le schede, oppure lo rimanda indietro con una nota
   (al responsabile arriva un promemoria). Sulla scheda della storia si vede a che punto è.
   Funzioni del database: kd_proponi, kd_proposte_storie (script 12 di Kaizen Docs). */
let DOCPEND=null;
const DOC_STATO={"da revisionare":["⏳","in revisione"],"pubblicata":["✓","pubblicato in Kaizen Docs"],"rimandata":["↩","rimandato indietro"]};
/* campo nella chiusura della storia: solo per il responsabile */
function docBox(s){if(!ME||s.owner!=ME.name)return"";return`<div id="docbox" style="margin-top:12px"><label for="sdoc">📄 Documento da pubblicare in Kaizen Docs</label><input type="file" id="sdoc" accept="application/pdf,.pdf"><div id="docx" hidden><label for="sdoct" style="margin-top:6px">Titolo del documento</label><input id="sdoct" maxlength="120"><label for="sdocn" style="margin-top:6px">Nota per chi lo revisiona</label><textarea id="sdocn" rows="2" maxlength="1000" placeholder="Es. va appeso in cucina, sostituisce la check-list di novembre"></textarea></div><p class="note" style="margin:4px 0 0">Facoltativo, solo PDF (massimo 10 MB). Non viene pubblicato subito: un amministratore lo controlla e lo pubblica tra le schede di Kaizen Docs, oppure te lo rimanda con una nota.</p><p class="note" id="docerr" style="margin:4px 0 0;color:var(--red,#c0392b)" hidden></p></div>`}
function docBind(f){const i=f.querySelector("#sdoc");if(!i)return;i.onchange=()=>{const x=i.files[0],e=f.querySelector("#docerr");e.hidden=true;f.querySelector("#docx").hidden=!x;const t=f.querySelector("#sdoct");/* il titolo segue il nome del file finché non lo si scrive a mano */if(x&&(!t.value||t.dataset.auto==t.value)){t.value=x.name.replace(/\.[a-z0-9]+$/i,"").replace(/[_]+/g," ");t.dataset.auto=t.value}}}
/* alla conferma: controlla il file e lo tiene da parte fino a quando la storia è salvata; false = errore */
function docPrepara(s,f){DOCPEND=null;const i=f.querySelector("#sdoc");if(!i||!i.files[0])return true;const x=i.files[0],e=f.querySelector("#docerr"),no=m=>{e.textContent=m;e.hidden=false;i.focus();return false};
  if(!/\.pdf$/i.test(x.name))return no("Serve un file PDF. Per un documento Word o PowerPoint: File › Esporta › PDF.");
  if(x.size>10*1024*1024)return no("File troppo grande: massimo 10 MB.");
  const t=f.querySelector("#sdoct").value.trim();if(!t)return no("Scrivi il titolo del documento.");
  DOCPEND={storia:s.id,file:x,titolo:t,nota:f.querySelector("#sdocn").value.trim()};return true}
function docTake(){const p=DOCPEND;DOCPEND=null;return p}
async function docAfterSave(p,sv){try{await sv}catch(e){}
  try{const buf=new Uint8Array(await p.file.arrayBuffer());let bin="";for(let i=0;i<buf.length;i+=0x8000)bin+=String.fromCharCode.apply(null,buf.subarray(i,i+0x8000));
    const r=await sb.rpc("kd_proponi",{p_storia:p.storia,p_titolo:p.titolo,p_nota:p.nota,p_nome:p.file.name,p_dati:btoa(bin)});
    if(r.error)throw r.error;toast("📄 Documento inviato: un amministratore lo revisionerà in Kaizen Docs.");await docCarica()}
  catch(e){toast("Documento non inviato: "+(e.message||e)+". Riprova da Modifica della storia.")}}
/* stato dei documenti proposti (senza il file) */
async function docCarica(){try{const r=await sb.rpc("kd_proposte_storie");if(r.error)return;S.prop=r.data||[];if(typeof draw=="function")draw()}catch(e){}}
function docStato(s){const l=(S.prop||[]).filter(p=>p.storia==s.id);if(!l.length)return"";
  return`<div class="docst">${l.map(p=>{const[ic,tx]=DOC_STATO[p.stato]||["",p.stato];return`<div class="dst-${p.stato.replace(" ","-")}">📄 <b>${esc(p.titolo)}</b> · ${ic} ${tx}${p.deciso_da&&p.stato!="da revisionare"?" da "+esc(p.deciso_da)+(p.deciso_il?" il "+esc(it4(String(p.deciso_il).slice(0,10))):""):""}${p.stato=="rimandata"?`<small class="off" style="display:block">${p.esito_nota?esc(p.esito_nota)+" · ":""}promemoria per il responsabile in Andamento › I miei promemoria</small>`:""}</div>`}).join("")}</div>`}
