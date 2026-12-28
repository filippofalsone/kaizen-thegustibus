/* Kaizen The Gustibus – v2.25 · Scheda «Stand-up»: imprevisti per settore
   - Periodo: da un giorno scelto fino a oggi (v2.25 beta 2). Di base parte da ieri; il lunedì da venerdì,
     così il fine settimana entra nello stand-up. Non prima del 10/12/2026: il passato resta nello storico.
   - Gli imprevisti chiusi nel giorno scelto sono raggruppati per area della Matrice RACI
     (l'area dell'attività scelta come categoria). Nessun nome di persona: si guarda
     cosa è successo, non chi.
   - Mostra gli imprevisti della persona scelta in basso a sinistra («Stai guardando come»):
     responsabile o coinvolta. Gli amministratori possono scegliere «Tutto il team».
   - Per ogni settore: quanti imprevisti, quanto tempo, quanti migliorabili, e l'elenco
     con la descrizione scritta grande. */
ICON.standup='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
const SX_ALTRO="Senza attività della Matrice";
const sxIsImp=t=>t.tipo=="Imprevisto"||!t.story;
const SX_TUTTI="__tutti";
const sxTutti=()=>!!V.sxTutti&&isAdm();
const sxDi=(t,p)=>t.owner==p||(t.members||[]).includes(p);
const SX_MIN="2026-12-10";
const sxIso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
/* giorno di partenza proposto: ieri, oppure venerdì se oggi è lunedì */
function sxDalBase(oggi){const d=new Date((oggi||TODAY)+"T12:00:00");d.setDate(d.getDate()-(d.getDay()==1?3:1));const x=sxIso(d);return x<SX_MIN?SX_MIN:x}
function sxDal(){let x=V.sxDal||sxDalBase();if(x>TODAY)x=TODAY;if(x<SX_MIN)x=SX_MIN<TODAY?SX_MIN:TODAY;return x}
/* v2.29: fuori dallo stand-up i task riservati o in bozza e quelli di storie riservate o in bozza, in qualsiasi stato sia la storia */
function sxNascosto(t){if(t.riservata||isDraft(t))return true;const s=t.story&&S.stories.find(x=>x.id==t.story);return!!(s&&(s.riservata||isDraft(s)))}
/* giorno dell'imprevisto: chiusi = giorno di chiusura; v2.29: ancora da fare = inseriti o in scadenza nel periodo */
function sxGiornoDi(t){if(t.status=="fatta")return String(t.done||"").slice(0,10);const c=t.created_at?dayOf(t.created_at):"",d=t.due||"";return c&&c>=V.__sxdal&&c<=TODAY?c:d}
function sxImprevisti(dal){V.__sxdal=dal;return S.tasks.filter(t=>{if(!sxIsImp(t)||sxNascosto(t)||t.status=="annullata")return false;if(t.status=="fatta"&&!t.done)return false;const g=sxGiornoDi(t);return g>=dal&&g<=TODAY&&(sxTutti()||sxDi(t,V.me))})}
/* nel menu in basso a sinistra, solo in questa scheda e per gli amministratori: «Tutto il team» */
function sxMenu(){const m=$("me");if(!m||V.tab!="standup"||!isAdm())return;m.insertAdjacentHTML("afterbegin",`<option value="${SX_TUTTI}"${sxTutti()?" selected":""}>Tutto il team</option>`);if(sxTutti())m.value=SX_TUTTI}
function sxArea(t){const c=t.categoria&&typeof catDi=="function"?catDi(t.categoria):null;return c&&c.area?c.area:SX_ALTRO}
/* settori del giorno, dal più colpito; dentro ogni settore prima i più lunghi */
function sxSettori(L){const g={};L.forEach(t=>{const a=sxArea(t);(g[a]=g[a]||[]).push(t)});
  return Object.keys(g).map(a=>{const v=g[a].slice().sort((x,y)=>(x.status=="fatta")-(y.status=="fatta")||(+y.minuti||0)-(+x.minuti||0)||String(x.desc||"").localeCompare(String(y.desc||""),"it"));
    return{area:a,voci:v,min:v.reduce((s,t)=>s+(+t.minuti||0),0),mig:v.filter(t=>t.migliorabile=="SI").length,ch:v.filter(t=>t.status=="fatta").length,ap:v.filter(t=>t.status!="fatta").length}})
  .sort((x,y)=>y.voci.length-x.voci.length||y.min-x.min||x.area.localeCompare(y.area,"it"))}
function sxAree(){const o=[];(S.cat||[]).filter(c=>c.attiva!==false).forEach(c=>{if(c.area&&!o.includes(c.area))o.push(c.area)});return o}
/* v2.29: tocca il task o la storia per aprirne il dettaglio, come nelle altre schede */
function sxStoria(t){const s=t.story&&S.stories.find(x=>x.id==t.story);return s?`<div class="sxrow">${sxStato(s,"s")}<button type="button" class="sxlink sxst" data-sedit="${esc(s.id)}" title="Apri il dettaglio della storia">${esc(s.id)} – ${esc(s.title||"")}</button></div>`:""}
/* v2.29: stato a sinistra di task e storia */
function sxStato(x,k){let l,c;if(k=="s"){if(x.status=="annullata"){l="Annullata";c="an"}else if(x.phase=="Chiusa"){l="Chiusa";c="ok"}else if(x.phase=="In corso"){l="In corso";c="ic"}else{l="Da fare";c="df"}}
  else{if(x.status=="annullata"){l="Annullato";c="an"}else if(x.status=="fatta"){l="Fatto";c="ok"}else if(x.tipo=="In valutazione"){l="In valutazione";c="iv"}else if(x.due&&x.due<TODAY){l="Scaduto";c="sc"}else{l="Da fare";c="df"}}
  return`<span class="sxstato ${c}">${l}</span>`}
const sxBreve=g=>{const d=new Date(g+"T12:00:00");return d.toLocaleDateString("it-IT",{weekday:"short"})+" "+it(g)};
const sxNomeG=g=>{const d=new Date(g+"T12:00:00");const s=d.toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"});return s.charAt(0).toUpperCase()+s.slice(1)};
function sxMigTag(t){return t.migliorabile=="SI"?'<span class="sxtag si">migliorabile</span>':t.migliorabile=="NO"?'<span class="sxtag no">non migliorabile</span>':'<span class="sxtag nd">migliorabile non indicato</span>'}
function standup(){const dal=sxDal(),L=sxImprevisti(dal),ST=sxSettori(L),unG=dal==TODAY;
  const minT=L.reduce((s,t)=>s+(+t.minuti||0),0),migT=L.filter(t=>t.migliorabile=="SI").length,apT=L.filter(t=>t.status!="fatta").length;
  sxMenu();const chi=sxTutti()?"tutto il team":V.me;
  $("sub").textContent="Gli imprevisti divisi per settore · si guarda cosa è successo, non chi";
  const ieri=(()=>{const d=new Date(TODAY+"T12:00:00");d.setDate(d.getDate()-1);return sxIso(d)})();
  const bt=(k,lab,d)=>`<button type="button" class="sxday${dal==d?" on":""}" data-sxdal="${d}" aria-pressed="${dal==d}">${lab} <small>${it(d)}</small></button>`;
  const fine=sxDalBase()!=ieri&&sxDalBase()!=TODAY?bt("we","Fine settimana",sxDalBase()):"";
  const head=`<div class="sxbar"><label for="sxdal">Dal giorno</label><input type="date" id="sxdal" min="${SX_MIN}" max="${TODAY}" value="${dal}"><span class="off">a oggi</span><div class="sxdays" role="group" aria-label="Scelte rapide">${fine}${ieri>=SX_MIN?bt("ieri","Ieri",ieri):""}${bt("oggi","Oggi",TODAY)}</div></div>`;
  const per=unG?sxNomeG(TODAY):"Da "+sxNomeG(dal).toLowerCase()+" a oggi";
  const tot=`<div class="sxtot"><b class="sxg">${esc(per)}</b><span class="sxchi">${sxTutti()?"Tutto il team":"Imprevisti di "+esc(chi)}</span><span><b>${L.length}</b> ${L.length==1?"imprevisto":"imprevisti"}${apT?` <span class="off">(${apT} ancora da fare)</span>`:""}</span>${L.length?`<span><b>${fmtMin(minT)}</b> di tempo</span><span><b>${migT}</b> ${migT==1?"migliorabile":"migliorabili"}</span>`:""}</div>`;
  const quando=unG?"oggi":"in questo periodo";
  if(!L.length){$("body").innerHTML=head+tot+`<p class="sxvuoto">Nessun imprevisto ${quando}${sxTutti()?"":" per "+esc(chi)}.</p>`;return}
  const card=s=>`<section class="sxsec"><h2>${esc(s.area)}</h2><div class="sxnum"><div><b>${s.voci.length}</b><small>${s.voci.length==1?"imprevisto":"imprevisti"}</small></div><div><b>${s.min?fmtMin(s.min):"—"}</b><small>di tempo</small></div><div class="m"><b>${s.mig} su ${s.ch}</b><small>migliorabili${s.ap?" tra i chiusi":""}</small></div></div>${s.ap?`<p class="sxap">${s.ap} ${s.ap==1?"ancora da fare":"ancora da fare"}</p>`:""}
<ul class="sxlist">${s.voci.map(t=>`<li><div class="sxt"><div class="sxrow">${sxStato(t,"t")}<button type="button" class="sxd sxlink" data-edit="${esc(t.id)}" title="Apri il dettaglio del task">${esc(t.desc||"(senza descrizione)")}</button></div>${sxStoria(t)}${t.categoria||!unG?`<small>${[unG?"":sxBreve(sxGiornoDi(t)),esc(t.categoria||"")].filter(Boolean).join(" · ")}</small>`:""}</div><div class="sxr"><span class="sxm">${t.minuti!=null&&t.minuti!==""?fmtMin(t.minuti):"—"}</span>${t.status=="fatta"?sxMigTag(t):""}</div></li>`).join("")}</ul></section>`;
  const zero=sxAree().filter(a=>!ST.some(s=>s.area==a));
  $("body").innerHTML=head+tot+`<div class="sxgrid">${ST.map(card).join("")}</div>${zero.length?`<p class="sxpiede">Nessun imprevisto ${quando} in: ${zero.map(esc).join(" · ")}.</p>`:""}`}
document.addEventListener("click",e=>{const b=e.target.closest("[data-sxdal]");if(!b)return;V.sxDal=b.dataset.sxdal;draw()});
document.addEventListener("change",e=>{if(e.target.id!="sxdal")return;const v=e.target.value;if(!v){V.sxDal="";draw();return}
  if(v<SX_MIN){toast("Lo stand-up parte dal 10/12/2026: prima c'è solo lo storico.")}else if(v>TODAY){toast("Scegli un giorno fino a oggi.")}V.sxDal=v<SX_MIN?SX_MIN:v>TODAY?TODAY:v;draw()});
