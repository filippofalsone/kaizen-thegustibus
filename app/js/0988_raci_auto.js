/* Kaizen The Gustibus – v2.18 · Coinvolgimento automatico dalla Matrice RACI
   - Scegliendo la categoria (attività della Matrice) del sotto-task, chi esegue (R), il referente (A)
     e chi va consultato (C) entrano da soli tra le persone coinvolte, con il lucchetto 🔒:
     non si possono togliere a mano; per toglierli si cambia la categoria.
   - Chi va informato (I) entra tra le "Persone informate": riceve gli avvisi, ma il sotto-task
     non entra nei suoi elenchi né nelle sue statistiche.
   - Le persone coinvolte che la Matrice non prevede per quell'attività sono in arancione ("fuori Matrice").
   - Vale per i sotto-task nuovi e per quelli aperti che si modificano; quelli chiusi o annullati non cambiano. */
const RCA_LET={A:"referente (A)",R:"esegue (R)",C:"da consultare (C)",I:"da informare (I)"};
/* riga della Matrice per il nome di un'attività: {persona: lettera}, solo persone attive */
function rcaRiga(nome){const c=typeof catDi=="function"?catDi(nome):null;if(!c)return{};const att=new Set(active());const L={};
  (S.raci||[]).filter(x=>x.categoria==c.id&&att.has(x.persona)).forEach(x=>{L[x.persona]=x.lettera});return L}
/* la riga ha qualcosa oltre al referente? solo allora ha senso parlare di "fuori Matrice" */
const rcaPiena=L=>Object.values(L).some(l=>l!="A");
/* blocco "Persone informate" del modulo */
function rcaInfBox(t,nw){const sel=t.informati||[];
  return`<div class="w" id="rcainfw"><label>Persone informate <span class="off" style="font-weight:400">· ricevono gli avvisi, ma il sotto-task non entra nei loro elenchi</span></label><div class="pick" id="inf">${active().map(n=>`<button type="button" data-pk="${esc(n)}" class="${sel.includes(n)?"on":""}">${esc(n)}</button>`).join("")}</div>
<p class="note" id="rcanote" style="margin:4px 0 0"></p></div>`}
const rcaInfPicked=()=>[...document.querySelectorAll("#frm #inf button.on")].map(b=>b.dataset.pk);
/* allinea le scelte del modulo alla riga della Matrice */
function rcaSync(f){const fc=f.querySelector("#fcat"),fo=f.querySelector("#fo");if(!fc||!fo)return;
  const chiuso=f.dataset.rcaChiuso=="1",own=fo.value,L=rcaRiga(fc.value),piena=rcaPiena(L);
  const rac=Object.keys(L).filter(p=>L[p]!="I"&&p!=own),inf=Object.keys(L).filter(p=>L[p]=="I"&&p!=own);
  const prima=(f.dataset.rcaRac||"").split("|").filter(Boolean),primaI=(f.dataset.rcaInf||"").split("|").filter(Boolean);
  const btn=(box,n)=>f.querySelector(`#${box} [data-pk="${CSS.escape(n)}"]`);
  f.querySelectorAll("#mem button.lk,#inf button.lk").forEach(b=>{b.classList.remove("lk");b.removeAttribute("title")});
  if(!chiuso){
    prima.filter(p=>!rac.includes(p)).forEach(p=>{const b=btn("mem",p);if(b)b.classList.remove("on")});
    primaI.filter(p=>!inf.includes(p)).forEach(p=>{const b=btn("inf",p);if(b)b.classList.remove("on")});
    rac.forEach(p=>{const b=btn("mem",p);if(b){b.classList.add("on","lk");b.title="Richiesto dalla Matrice RACI: "+RCA_LET[L[p]]}});
    inf.forEach(p=>{const b=btn("inf",p);if(b&&!(btn("mem",p)||{}).classList?.contains("on")){b.classList.add("on","lk");b.title="Da informare secondo la Matrice RACI"}});
    f.dataset.rcaRac=rac.join("|");f.dataset.rcaInf=inf.join("|")}
  /* chi è coinvolto non serve anche tra gli informati; il responsabile non è mai un informato */
  f.querySelectorAll("#inf button").forEach(b=>{const n=b.dataset.pk,m=btn("mem",n);b.hidden=n==own;if(n==own||(m&&m.classList.contains("on")))b.classList.remove("on","lk")});
  f.querySelectorAll("#mem button").forEach(b=>{const fm=piena&&b.classList.contains("on")&&!(b.dataset.pk in L);b.classList.toggle("fm",fm);if(fm)b.title="Fuori Matrice: la Matrice RACI non prevede questa persona per questa attività";else if(!b.classList.contains("lk"))b.removeAttribute("title")});
  const nt=f.querySelector("#rcanote");if(nt)nt.innerHTML=chiuso?'<span class="off">Sotto-task chiuso: le persone non vengono cambiate dalla Matrice.</span>':Object.keys(L).length?'🔒 = richiesto dalla Matrice RACI, si toglie solo cambiando categoria · <span class="fmleg">arancione</span> = fuori Matrice':'<span class="off">Scegli la categoria: la Matrice RACI indica chi coinvolgere e chi informare.</span>'}
function rcaBind(f,t){f.dataset.rcaChiuso=t&&(t.status=="fatta"||t.status=="annullata")?"1":"";
  /* al primo giro il lucchetto parte da chi la Matrice prevede già: niente da togliere */
  rcaSync(f);const fc=f.querySelector("#fcat"),fo=f.querySelector("#fo");
  if(fc)fc.addEventListener("change",()=>rcaSync(f));if(fo)fo.addEventListener("change",()=>rcaSync(f));
  f.addEventListener("click",e=>{if(e.target.closest("#mem button,#inf button"))setTimeout(()=>rcaSync(f),0)})}
/* scheda del sotto-task: arancione per chi è fuori Matrice, informati in chiaro */
function rcaFuori(t,n){if(!t||!t.categoria)return false;const L=rcaRiga(t.categoria);return rcaPiena(L)&&!(n in L)}
