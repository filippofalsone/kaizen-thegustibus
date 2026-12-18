/* Kaizen The Gustibus – v2.18 · Scelta della Storia nel modulo del sotto-task
   Al posto del menu a tendina: un campo con ricerca (titolo o codice ST) e, in cima,
   "Usate di recente" (le ultime 3 storie dei tuoi sotto-task) e "Le mie storie"
   (responsabile o coinvolto). Il menu originale (#fs) resta nascosto e continua a fare tutto il resto. */
const spNorm=s=>(typeof raciNormC=="function"?raciNormC(s):String(s||"").toLowerCase());
function spOpts(){const sel=$("fs");return sel?[...sel.options].map(o=>({v:o.value,l:o.textContent})):[]}
function spLabel(v){const o=spOpts().find(x=>x.v==v);return o?o.l:"Nessuna storia (imprevisto)"}
function spBuild(f){const sel=f.querySelector("#fs");if(!sel||f.querySelector("#fsbtn"))return;
  const O=spOpts(),ids=new Set(O.map(o=>o.v)),me=ME&&ME.name;
  const rec=[];S.tasks.filter(t=>t.story&&ids.has(t.story)&&(t.owner==me||(t.members||[]).includes(me))).sort((a,b)=>(b.created_at||"").localeCompare(a.created_at||"")).forEach(t=>{if(!rec.includes(t.story)&&rec.length<3)rec.push(t.story)});
  const mie=O.filter(o=>{const s=st(o.v);return s&&(s.owner==me||(s.members||[]).includes(me))}).map(o=>o.v);
  const btn=(o,g)=>`<button type="button" class="catopt spopt${o.v==sel.value?" on":""}" data-sv="${esc(o.v)}" data-ss="${esc(spNorm(o.l+" "+o.v))}" data-sg="${g}">${esc(o.l)}</button>`;
  const by=v=>O.find(o=>o.v==v);
  const gruppo=(tit,g,L)=>L.length?`<div class="catarea" data-sg="${g}">${tit}</div>`+L.map(o=>btn(o,g)).join(""):"";
  const spec=O.filter(o=>o.v==""||o.v=="__new"),tutte=O.filter(o=>o.v&&o.v!="__new");
  sel.hidden=true;sel.setAttribute("aria-hidden","true");
  sel.insertAdjacentHTML("afterend",`<button type="button" class="catbtn" id="fsbtn" aria-haspopup="listbox" aria-expanded="false">${esc(spLabel(sel.value))}</button>
<div class="catpick" id="fspick" hidden><input id="fsq" type="search" placeholder="Cerca titolo o codice (es. 93)…" autocomplete="off" aria-label="Cerca la storia">
<div class="catlist" id="fslist" role="listbox">${spec.map(o=>btn(o,"x")).join("")}${gruppo("Usate di recente","r",rec.map(by).filter(Boolean))}${gruppo("Le mie storie","m",mie.map(by).filter(Boolean))}${gruppo("Tutte le storie","t",tutte)}<div class="catnone off" hidden>Nessuna storia trovata.</div></div></div>`);
  const lab=f.querySelector('label[for="fs"]');if(lab)lab.setAttribute("for","fsbtn")}
function spToggle(open){const p=$("fspick"),b=$("fsbtn");if(!p||!b)return;const o=open===undefined?p.hidden:open;p.hidden=!o;b.setAttribute("aria-expanded",o?"true":"false");
  if(o){const q=$("fsq");q.value="";spFilter("");setTimeout(()=>{q.focus()},20)}}
function spFilter(q){const w=spNorm(q).trim().split(/\s+/).filter(Boolean),vis={};let n=0;
  document.querySelectorAll("#fslist .spopt").forEach(o=>{const ok=w.every(x=>o.dataset.ss.includes(x))&&(!w.length||o.dataset.sg=="t"||o.dataset.sg=="x");o.hidden=!ok;if(ok){n++;vis[o.dataset.sg]=1}});
  document.querySelectorAll("#fslist .catarea").forEach(a=>a.hidden=!vis[a.dataset.sg]);const no=document.querySelector("#fslist .catnone");if(no)no.hidden=!!n}
function spSet(v){const sel=$("fs");if(!sel)return;sel.value=v;sel.dispatchEvent(new Event("change",{bubbles:true}));
  $("fsbtn").textContent=spLabel(v);document.querySelectorAll("#fslist .spopt").forEach(o=>o.classList.toggle("on",o.dataset.sv==v));spToggle(false);$("fsbtn").focus()}
document.addEventListener("click",e=>{const t=e.target;if(!t.closest)return;
  if(t.closest("#fsbtn")){e.preventDefault();spToggle();return}
  const o=t.closest("#fslist .spopt");if(o){e.preventDefault();spSet(o.dataset.sv);return}
  const p=$("fspick");if(p&&!p.hidden&&!t.closest("#fspick"))spToggle(false)});
document.addEventListener("input",e=>{if(e.target&&e.target.id=="fsq")spFilter(e.target.value)});
document.addEventListener("keydown",e=>{const p=$("fspick");if(!p||p.hidden)return;
  if(e.key=="Escape"){e.preventDefault();e.stopPropagation();spToggle(false);$("fsbtn").focus();return}
  const L=[...p.querySelectorAll(".spopt:not([hidden])")];if(!L.length)return;const i=L.indexOf(document.activeElement);
  if(e.key=="ArrowDown"){e.preventDefault();(L[i+1]||L[0]).focus()}else if(e.key=="ArrowUp"){e.preventDefault();(i<=0?$("fsq"):L[i-1]).focus()}
  else if(e.key=="Enter"&&document.activeElement&&document.activeElement.id=="fsq"){e.preventDefault();const r=L.find(o=>o.dataset.sg=="t")||L[0];spSet(r.dataset.sv)}},true);
