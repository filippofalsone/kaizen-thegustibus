/* Kaizen The Gustibus – v2.17 · Coinvolgimenti e Matrice RACI (solo amministratori)
   Per ogni sotto-task con un'attività della Matrice che ha R, C o I:
   - chi esegue o va consultato (R, A, C) dovrebbe essere tra le persone coinvolte;
   - chi va informato (I) dovrebbe essere coinvolto, così riceve le notifiche;
   - chi è coinvolto ma non compare nella riga della Matrice è "fuori matrice". */
/* persone della Matrice per un'attività (id categoria) e una lettera */
function raciDi(cid,l){return(S.raci||[]).filter(x=>x.categoria==cid&&x.lettera==l).map(x=>x.persona).sort((a,b)=>a.localeCompare(b,"it"))}
/* l'attività ha qualcosa oltre al referente? */
const rcPiena=cid=>(S.raci||[]).some(x=>x.categoria==cid&&x.lettera!="A");
function rcPer(){const rs=R(),nr=nextR(),lr=lastR(),p=V.rcp||"all";
  if(p=="cur")return{lab:"creati nel ciclo in corso",ok:d=>cyc(d)==nr};
  if(p=="last")return{lab:"creati nell'ultimo ciclo chiuso",ok:d=>cyc(d)==lr};
  if(p=="3"){const tre=rs.filter(r=>r<=nr).slice(-3);return{lab:"creati negli ultimi 3 cicli",ok:d=>tre.includes(cyc(d))}}
  return{lab:"tutto il periodo",ok:d=>true}}
/* confronto di un sotto-task con la sua riga della Matrice; null se non confrontabile */
function rcTask(t){const c=catDi(t.categoria);if(!c||!rcPiena(c.id))return null;
  const L={};(S.raci||[]).filter(x=>x.categoria==c.id).forEach(x=>{L[x.persona]=x.lettera});
  const inv=new Set([t.owner].concat(t.members||[]).filter(n=>n&&n!="Tutti"));
  /* v2.18: conta anche chi è nella storia (responsabile e persone) e, per le I, chi è tra le persone informate */
  const s=t.story?st(t.story):null,sto=new Set(s?[s.owner].concat(s.members||[]).filter(n=>n&&n!="Tutti"):[]),infm=new Set(t.informati||[]);
  const okC=p=>inv.has(p)||sto.has(p),okI=p=>okC(p)||infm.has(p),ok=p=>L[p]=="I"?okI(p):okC(p);
  const dev=Object.keys(L).filter(p=>L[p]!="I"),inf=Object.keys(L).filter(p=>L[p]=="I");
  return{t,c,L,inv,ok,mancaC:dev.filter(p=>!okC(p)),mancaI:inf.filter(p=>!okI(p)),fuori:[...inv].filter(p=>!(p in L)),dev,inf}}
function rcDati(){const P=rcPer();const X=S.tasks.filter(t=>t.status!="annullata"&&t.created_at&&P.ok(t.created_at)).map(rcTask).filter(Boolean);
  const per={},area={};const pp=n=>per[n]=per[n]||{dev:0,devOk:0,inf:0,infOk:0,fuori:0};
  X.forEach(x=>{x.dev.forEach(p=>{pp(p).dev++;if(x.ok(p))per[p].devOk++});x.inf.forEach(p=>{pp(p).inf++;if(x.ok(p))per[p].infOk++});x.fuori.forEach(p=>{pp(p).fuori++});
    const a=area[x.c.area]=area[x.c.area]||{n:0,ok:0};a.n++;if(!x.mancaC.length&&!x.mancaI.length)a.ok++});
  const ok=X.filter(x=>!x.mancaC.length&&!x.mancaI.length).length,sum=k=>Object.values(per).reduce((s,v)=>s+v[k],0);
  return{P,X,per,area,ok,dev:sum("dev"),devOk:sum("devOk"),inf:sum("inf"),infOk:sum("infOk"),fuori:sum("fuori")}}
const rcPct=(a,b)=>b?Math.round(a/b*100)+"%":"—";
const rcCel=(a,b)=>b?`${a}/${b} <span class="off">· ${rcPct(a,b)}</span>`:'<span class="off">—</span>';
function raciCoinvSec(){if(!isAdm()||!(S.raci||[]).some(x=>x.lettera!="A"))return"";const D=rcDati(),p=V.rcp||"all";
  const sel=`<div class="filters" style="padding:0 0 8px;border:0"><select id="rcper" aria-label="Periodo dei coinvolgimenti">${[["all","Tutto il periodo"],["cur","Ciclo in corso"],["last","Ultimo ciclo chiuso"],["3","Ultimi 3 cicli"]].map(o=>`<option value="${o[0]}"${p==o[0]?" selected":""}>${o[1]}</option>`).join("")}</select><span class="off" style="align-self:center">solo amministratori · sotto-task ${esc(D.P.lab)}</span></div>`;
  const head=`<h2 class="rh2" id="rch">Coinvolgimenti e Matrice RACI</h2><p class="note" style="margin-top:0">Per ogni sotto-task con un'attività della Matrice RACI si confrontano le persone coinvolte con la riga della Matrice: chi esegue (R) o va consultato prima (C) dovrebbe essere coinvolto nel sotto-task o nella sua storia; chi va informato dopo (I) dovrebbe essere tra le persone informate, tra le coinvolte o nella storia. Contano solo le attività della Matrice che hanno R, C o I.</p>`;
  if(!D.X.length)return head+sel+`<p class="note">Nessun sotto-task con un'attività della Matrice in questo periodo.</p>`;
  const kpi=`<div class="rckpi"><div><b>${rcPct(D.ok,D.X.length)}</b><span>in regola</span><small>${D.ok} su ${D.X.length} sotto-task</small></div><div><b>${rcPct(D.devOk,D.dev)}</b><span>esecutori e consultati coinvolti</span><small>${D.devOk} su ${D.dev}</small></div><div><b>${rcPct(D.infOk,D.inf)}</b><span>da informare coinvolti</span><small>${D.infOk} su ${D.inf}</small></div><div><b>${D.fuori}</b><span>coinvolgimenti fuori matrice</span><small>persone non previste nella riga</small></div></div>`;
  const pr=Object.entries(D.per).sort((a,b)=>(b[1].dev-b[1].devOk+b[1].inf-b[1].infOk)-(a[1].dev-a[1].devOk+a[1].inf-a[1].infOk)||b[1].fuori-a[1].fuori||a[0].localeCompare(b[0],"it"));
  const tp=`<h3 class="flh3">Per persona</h3><div class="scroll"><table class="tmp rctab"><thead><tr><th>Persona</th><th style="text-align:right">Esegue o consultata (R, C): coinvolta</th><th style="text-align:right">Da informare (I): coinvolta</th><th style="text-align:right">Fuori matrice</th></tr></thead><tbody>${pr.map(([n,v])=>`<tr><td>${esc(n)}</td><td class="n">${rcCel(v.devOk,v.dev)}</td><td class="n">${rcCel(v.infOk,v.inf)}</td><td class="n">${v.fuori||'<span class="off">·</span>'}</td></tr>`).join("")}</tbody></table></div>`;
  const ar=Object.entries(D.area).sort((a,b)=>b[1].n-a[1].n);
  const ta=`<h3 class="flh3">Per area della Matrice</h3><div class="scroll"><table class="tmp rctab"><thead><tr><th>Area</th><th style="text-align:right">Sotto-task</th><th style="text-align:right">In regola</th></tr></thead><tbody>${ar.map(([a,v])=>`<tr><td>${esc(a)}</td><td class="n">${v.n}</td><td class="n">${v.ok} <span class="off">· ${rcPct(v.ok,v.n)}</span></td></tr>`).join("")}</tbody></table></div>`;
  const ko=D.X.filter(x=>x.mancaC.length||x.mancaI.length).sort((a,b)=>(b.mancaC.length*2+b.mancaI.length)-(a.mancaC.length*2+a.mancaI.length)||(b.t.created_at||"").localeCompare(a.t.created_at||""));
  const lim=V.rcAll?ko.length:Math.min(ko.length,12);
  const tk=ko.length?`<h3 class="flh3">Sotto-task da completare <span class="off" style="font-weight:400">· ${ko.length}</span></h3><ul class="rl rclist">${ko.slice(0,lim).map(x=>`<li data-edit="${esc(x.t.id)}"><b>${esc(x.t.desc)}</b> <span class="off">· ${esc(x.t.owner||"")} · ${esc(x.c.nome)}</span><br>${x.mancaC.length?`<span class="rcm">da consultare: ${x.mancaC.map(p=>esc(p)+" ("+x.L[p]+")").join(", ")}</span>`:""}${x.mancaC.length&&x.mancaI.length?" · ":""}${x.mancaI.length?`<span class="rci">da informare: ${x.mancaI.map(esc).join(", ")}</span>`:""}</li>`).join("")}</ul>${ko.length>lim?`<button type="button" class="btn sm" id="rcmore">Mostra tutti (${ko.length})</button>`:""}`:`<p class="note">Tutti i sotto-task del periodo sono in regola.</p>`;
  return head+sel+kpi+tp+ta+tk+`<p class="note">Il dato serve a migliorare il modo di lavorare insieme, non a giudicare le persone: la Matrice completa (R, C, I) c'è da dicembre 2026, quindi i sotto-task precedenti mostrano il punto di partenza.</p>`}
document.addEventListener("change",e=>{if(e.target.id=="rcper"){V.rcp=e.target.value;V.rcAll=false;draw()}});
document.addEventListener("click",e=>{if(e.target.id=="rcmore"){V.rcAll=true;draw()}});

/* ---------- Chi avrebbe dovuto coinvolgere chi, secondo la Matrice RACI (Retrospettive, accanto a "Chi ha coinvolto chi") ----------
   Per ogni sotto-task del ciclo con un'attività della Matrice che ha R, C o I:
   il responsabile avrebbe dovuto coinvolgere tutte le persone della riga (R, A, C, I) diverse da lui. */
function incrociRaci(r){const c={},fatti={},da={},a={};
  S.tasks.filter(t=>nelCiclo(t,r)).map(rcTask).filter(Boolean).forEach(x=>{const o=x.t.owner;if(!o||o=="Tutti")return;
    Object.keys(x.L).forEach(p=>{if(p==o||x.L[p]=="I")return;/* v2.21: chi va solo informato non si conta (riceve un avviso, non va coinvolto) */const k=o+"|"+p;c[k]=(c[k]||0)+1;if(x.ok(p))fatti[k]=(fatti[k]||0)+1;da[o]=(da[o]||0)+1;a[p]=(a[p]||0)+1})});
  return{coppie:c,fatti,da,a}}
function raciMappaBox(r){if(!isAdm()||!(S.raci||[]).some(x=>x.lettera!="A"))return"";const X=incrociRaci(r),H=incroci(r);
  const tot=Object.values(X.coppie).reduce((s,n)=>s+n,0);const h3=`<h3 class="rh">Chi avrebbe dovuto coinvolgere chi, secondo la Matrice RACI <span class="off" style="font-weight:400;font-size:13px">· solo amministratori</span></h3>`;
  if(!tot)return h3+`<p class="note">Nessun sotto-task del ciclo ha un'attività della Matrice con persone da coinvolgere (R, A o C).</p>`;
  /* stesso ordine della mappa reale, così le due tabelle si confrontano a colpo d'occhio */
  const ord=(o,b)=>[...new Set(Object.keys(o).sort((x,y)=>o[y]-o[x]).concat(Object.keys(b).sort((x,y)=>b[y]-b[x])))].filter(n=>b[n]);
  const R0=ord(H.da,X.da),C0=ord(H.a,X.a);const mx=Math.max(...Object.values(X.coppie));const ab=n=>n.split(" ").map((w,i)=>i?w[0]+".":w).join(" ");
  const fattiTot=Object.values(X.fatti).reduce((s,n)=>s+n,0);
  return h3+`<p class="note" style="margin-top:0">Stessa lettura di «Chi ha coinvolto chi», ma con le regole della Matrice RACI approvata: righe = responsabile del sotto-task, colonne = chi avrebbe dovuto coinvolgere: chi esegue (R), il referente (A) e chi va consultato (C). Le persone da informare (I) non sono contate: ricevono un avviso nelle Novità, non vanno coinvolte. Il numero piccolo dice in quanti lo ha fatto davvero; in rosso le coppie in cui è successo meno della metà delle volte.</p>
<div class="scroll"><table class="mx mxr"><thead><tr><th class="mr">doveva coinvolgere ↓</th>${C0.map(c=>`<th class="mc" title="${esc(c)}"><span>${esc(ab(c))}</span></th>`).join("")}<th class="mc"><span>totale</span></th></tr></thead><tbody>
${R0.map(rw=>`<tr><th class="mr">${esc(rw)}</th>${C0.map(c=>{const k=rw+"|"+c,n=X.coppie[k]||0,f=X.fatti[k]||0;if(rw==c)return'<td class="me"></td>';if(!n)return'<td class="z">·</td>';const al=0.14+0.86*n/mx;return`<td class="mxc" data-mx="g" data-mxr="${esc(r)}" data-mxa="${esc(rw)}" data-mxb="${esc(c)}" title="Secondo la Matrice ${esc(rw)} doveva coinvolgere ${esc(c)} in ${n} sotto-task; lo ha fatto in ${f} · tocca per vederli" style="background:rgba(22,163,74,${al.toFixed(2)});color:${al>0.55?"#fff":"var(--ink)"}">${n}<small class="mxf${f*2<n?" low":""}">${f}</small></td>`}).join("")}<td class="tt">${X.da[rw]}</td></tr>`).join("")}
<tr><th class="mr off">da coinvolgere in</th>${C0.map(c=>`<td class="tt">${X.a[c]}</td>`).join("")}<td class="tt">${tot}</td></tr></tbody></table></div>
<p class="note">Coinvolgimenti previsti dalla Matrice: ${tot}; fatti davvero: ${fattiTot} (${rcPct(fattiTot,tot)}).</p>`}

/* ---------- v2.17 · toccando un quadrato delle due tabelle si vedono i sotto-task ---------- */
const RC_LET={A:"referente (A)",R:"esegue (R)",C:"da consultare (C)",I:"da informare (I)"};
function mxLista(kind,r,a,b){let d=document.getElementById("mxdlg");if(!d){d=document.createElement("dialog");d.id="mxdlg";d.className="aldlg";document.body.appendChild(d);d.addEventListener("click",e=>{if(e.target===d)d.close()})}
  const T=S.tasks.filter(t=>nelCiclo(t,r)&&t.owner==a);let L,tit,sub;
  if(kind=="b"){L=T.filter(t=>(t.members||[]).includes(b)).map(t=>({t,ok:true}));tit=`${a} ha coinvolto ${b}`;sub=`${L.length} sotto-task del ciclo della retro del ${itY(r)}`}
  else{L=T.map(rcTask).filter(x=>x&&b in x.L&&x.L[b]!="I").map(x=>({t:x.t,ok:x.ok(b),l:x.L[b],c:x.c}));const f=L.filter(x=>x.ok).length;
    tit=`${a} doveva coinvolgere ${b}`;sub=`Secondo la Matrice RACI · ${L.length} sotto-task del ciclo della retro del ${itY(r)} · coinvolto in ${f}`;
    L.sort((x,y)=>(x.ok?1:0)-(y.ok?1:0)||(y.t.created_at||"").localeCompare(x.t.created_at||""))}
  d.innerHTML=`<h3>${esc(tit)}</h3><p class="off" style="margin:0 0 6px">${esc(sub)}</p>
<ul class="fllist mxlist">${L.map(x=>`<li>${kind=="g"?`<span class="mxok${x.ok?"":" no"}" title="${x.ok?"coinvolto":"non coinvolto"}">${x.ok?"✓":"✗"}</span> `:""}<button type="button" class="allink" data-mxe="${esc(x.t.id)}">${esc(x.t.desc)}</button><span class="off"> · ${esc(x.t.status=="fatta"?"fatta "+itW(x.t.done):x.t.due?"entro "+it(x.t.due):"aperta")}${kind=="g"?" · "+esc(x.c.nome)+" · "+esc(b)+" "+RC_LET[x.l]:""}</span></li>`).join("")||'<li class="off">Nessun sotto-task.</li>'}</ul>
<div class="acts"><button type="button" class="btn p" id="mxx">Chiudi</button></div>`;
  d.showModal();$("mxx").onclick=()=>d.close()}
document.addEventListener("click",e=>{const c=e.target.closest("td[data-mx]");if(c){mxLista(c.dataset.mx,c.dataset.mxr,c.dataset.mxa,c.dataset.mxb);return}
  const b=e.target.closest("[data-mxe]");if(!b)return;e.preventDefault();e.stopPropagation();const d=document.getElementById("mxdlg");if(d)d.close();const t=S.tasks.find(x=>x.id==b.dataset.mxe);if(t)taskForm(t)},true);
