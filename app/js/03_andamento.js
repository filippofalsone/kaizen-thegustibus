/* Kaizen The Gustibus – Scheda Andamento */
function tipoSec(me,team,stat,nr,lr){const r=V.tc=="last"?lr:nr;const TP=["Pianificata","Ordinaria","Straordinaria","Imprevisto","In valutazione","Non indicato"];
const isImp=t=>t.tipo=="Imprevisto"||!t.story;const tipoOf=t=>isImp(t)?"Imprevisto":(TP.includes(t.tipo)?t.tipo:"Non indicato");
const done=p=>S.tasks.filter(t=>t.owner==p&&t.status=="fatta"&&t.done&&cyc(t.done)==r);
const prof=p=>{const d=done(p),tot=d.reduce((a,t)=>a+(+t.minuti||0),0),o={};TP.forEach(k=>{const x=d.filter(t=>tipoOf(t)==k);o[k]={n:x.length,min:x.reduce((a,t)=>a+(+t.minuti||0),0)}});o.tot=tot;o.n=d.length;return o};
const P=prof(me),others=team.filter(p=>p!=me).map(prof).filter(o=>o.n>0);const avgPct=k=>{const v=others.filter(o=>o.tot>0).map(o=>o[k].min/o.tot*100);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};const avgMin=k=>others.length?others.reduce((a,o)=>a+o[k].min,0)/others.length:null;
const pct=k=>P.tot?P[k].min/P.tot*100:null;
const rowsT=TP.filter(k=>P[k].n||avgMin(k)).map(k=>{const mp=pct(k),ap=avgPct(k);const mx=Math.max(mp||0,ap||0,1);const diff=mp==null||ap==null?null:mp-ap;
return`<tr><td>${k}</td><td class="n">${P[k].n}</td><td class="n">${fmtMin(P[k].min)}</td><td><div class="br"><span>Tu</span><i class="${k=="Imprevisto"&&diff>5?"ko":""}" style="width:${Math.round((mp||0)/mx*100)}%"></i><em>${mp==null?"—":Math.round(mp)+"%"}</em></div><div class="br"><span>Media</span><i class="avg" style="width:${Math.round((ap||0)/mx*100)}%"></i><em>${ap==null?"—":Math.round(ap)+"%"}</em></div></td><td class="n">${avgMin(k)==null?"—":fmtMin(avgMin(k))}</td></tr>`}).join("");
const imp=done(me).filter(isImp).sort((a,b)=>(+b.minuti||0)-(+a.minuti||0));const impTot=imp.reduce((a,t)=>a+(+t.minuti||0),0);const impAvg=avgMin("Imprevisto");const senzaMin=imp.filter(t=>t.minuti==null||t.minuti==="").length;
return`<h2 class="rh2">Il tuo tempo per tipo di attività</h2><div class="filters" style="padding:0 0 10px;border:0"><select id="tc" aria-label="Periodo"><option value="cur"${V.tc!="last"?" selected":""}>Ciclo in corso (fino al ${itY(nr)})</option><option value="last"${V.tc=="last"?" selected":""}>Ultimo ciclo chiuso (retro del ${itY(lr)})</option></select></div>${capBar(me,r)}
${P.n?`<div class="scroll"><table class="tptab"><thead><tr><th>Tipo</th><th style="text-align:right">Attività</th><th style="text-align:right">Tuo tempo</th><th style="width:40%">Quota del tuo tempo / quota media</th><th style="text-align:right">Tempo medio squadra</th></tr></thead><tbody>${rowsT}</tbody></table></div>
<p class="note" style="margin-top:4px">Le percentuali confrontano come è diviso il tempo registrato, non quanto si lavora: la tua quota per tipo contro la quota media dei colleghi. Imprevisti = tipo "Imprevisto" o attività senza storia.${P.tot?"":" Non hai ancora registrato minuti in questo periodo."}</p>`:`<p class="note">Nessuna attività chiusa in questo periodo.</p>`}
<h2 class="rh2">I tuoi imprevisti · totale ${fmtMin(impTot)}</h2>
${imp.length?`<p class="off" style="margin:0 0 6px">${imp.length} imprevisti chiusi nel periodo${impAvg!=null?` · media squadra ${fmtMin(impAvg)} a persona`:""}${senzaMin?` · ${senzaMin} senza minuti indicati`:""}</p><div class="scroll"><table><thead><tr><th>Imprevisto</th><th>Fatto il</th><th style="text-align:right">Tempo</th></tr></thead><tbody>${imp.map(t=>`<tr data-edit="${esc(t.id)}" style="cursor:pointer"><td>${esc(t.desc)}</td><td>${it(t.done)}</td><td class="n">${t.minuti==null||t.minuti===""?'<span class="off">—</span>':fmtMin(t.minuti)}</td></tr>`).join("")}<tr><td><b>Totale</b></td><td></td><td class="n"><b>${fmtMin(impTot)}</b></td></tr></tbody></table></div>`:`<p class="note">Nessun imprevisto chiuso in questo periodo.</p>`}`}
function andamento(){const rs=R(),nr=nextR(),lr=lastR(),me=V.me;$("add").textContent="";
const team=[...new Set(S.tasks.filter(t=>t.owner&&t.owner!="Tutti"&&t.status!="annullata").map(t=>t.owner))].filter(n=>active().includes(n));
const cycOf=r=>{const i=rs.indexOf(r);return{from:i>0?rs[i-1]:"",to:r}};
const stat=(p,r)=>{const own=S.tasks.filter(t=>t.owner==p&&t.status!="annullata");const done=own.filter(t=>t.status=="fatta"&&t.done&&cyc(t.done)==r);const due=own.filter(t=>t.due&&cyc(t.due)==r);
const ontime=done.filter(t=>t.due&&t.done<=t.due).length;const min=done.reduce((a,t)=>a+(+t.minuti||0),0);const wm=done.filter(t=>t.minuti!=null&&t.minuti!=="").length;
return{fatte:done.length,dovute:due.length,chiuseDovute:due.filter(t=>t.status=="fatta").length,puntuali:done.length?Math.round(ontime/done.length*100):null,min,conMin:done.length?Math.round(wm/done.length*100):null}};
const now=p=>{const own=S.tasks.filter(t=>t.owner==p&&t.status=="aperta");return{scadute:own.filter(t=>t.due&&t.due<TODAY).length,daFare:own.filter(t=>t.due&&t.due>=TODAY&&t.due<=nr).length}};
const avg=(f)=>{const v=team.map(f).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
const fmt=(v,u)=>v==null?"—":(u=="%"?Math.round(v)+"%":u=="min"?fmtMin(v):(Math.round(v*10)/10).toString().replace(".",","));
const meC=stat(me,nr),meL=stat(me,lr),meN=now(me);
const row=(lab,mv,av,u,better,hint)=>{const mx=Math.max(mv||0,av||0,1);const eq=mv!=null&&av!=null&&Math.abs(mv-av)<=Math.max(0.5,Math.abs(av)*0.05);const good=mv==null||av==null||eq?null:better=="high"?mv>av:mv<av;
return `<div class="cmp"><div class="cl"><b>${lab}</b>${hint?`<span class="off">${hint}</span>`:""}</div><div class="cb"><div class="br"><span>Tu</span><i class="${good===null?"":good?"ok":"ko"}" style="width:${mv==null?0:Math.max(2,Math.round(mv/mx*100))}%"></i><em>${fmt(mv,u)}</em></div><div class="br"><span>Media</span><i class="avg" style="width:${av==null?0:Math.max(2,Math.round(av/mx*100))}%"></i><em>${fmt(av,u)}</em></div></div><div class="cv ${good===null?"":good?"ok":"ko"}">${eq?"= in media":good===null?"":good?"▲ meglio":"▼ peggio"}</div></div>`};
const rank=(f)=>{const v=team.map(p=>({p,v:f(p)})).sort((a,b)=>b.v-a.v);const i=v.findIndex(x=>x.p==me);return i<0?"":`${i+1}° su ${v.length}`};
const avgFC=avg(p=>stat(p,nr).fatte),avgFL=avg(p=>stat(p,lr).fatte),avgSc=avg(p=>now(p).scadute);
const msgs=[];if(meN.scadute)msgs.push(`Hai <b>${meN.scadute} attività scadute</b>: chiudile o sposta la data prima della retro del ${itY(nr)}.`);
if(avgFC!=null&&meC.fatte>avgFC*1.2)msgs.push(`In questo ciclo hai già chiuso più attività della media della squadra (${meC.fatte} contro ${fmt(avgFC)}). Continua così.`);
else if(avgFC!=null&&meC.fatte<avgFC*0.8)msgs.push(`In questo ciclo sei sotto la media della squadra per attività chiuse (${meC.fatte} contro ${fmt(avgFC)}): mancano ${Math.max(1,Math.ceil(avgFC-meC.fatte))} attività per raggiungerla.`);
if(meN.daFare)msgs.push(`Entro la retro del ${itY(nr)} ti restano <b>${meN.daFare}</b> attività da fare.`);
if(meC.conMin!=null&&meC.conMin<60)msgs.push(`Hai registrato i minuti solo nel ${meC.conMin}% delle attività chiuse: segnarli rende il tuo lavoro visibile in retrospettiva.`);
// trend
const last=rs.filter(r=>r<=nr).slice(-7);const tm=last.map(r=>stat(me,r).fatte),ta=last.map(r=>avg(p=>stat(p,r).fatte)||0);
const dD=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5);const cTot=lr?dD(lr,nr):0,cEl=lr?Math.min(cTot,dD(lr,TODAY)+1):0;
const curI=last.indexOf(nr),proj=curI>0&&cTot>0&&cEl>0?Math.round(tm[curI]*cTot/cEl):null,prev=curI>0?tm[curI-1]:null;
const mxT=Math.max(1,...tm,...ta,proj||0);
const W=560,H=170,px=i=>40+i*((W-60)/Math.max(1,last.length-1)),py=v=>H-28-(v/mxT)*(H-50);
const line=(a,c,d)=>`<polyline fill="none" stroke="${c}" stroke-width="2.5" ${d?'stroke-dasharray="5 4"':""} points="${a.map((v,i)=>px(i)+","+py(v)).join(" ")}"/>`+a.map((v,i)=>`<circle cx="${px(i)}" cy="${py(v)}" r="3.5" fill="${c}"/>`).join("");
const svg=last.length>1?`<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Attività chiuse per ciclo: tu e media squadra">${[0,.5,1].map(f=>`<line x1="40" x2="${W-20}" y1="${py(mxT*f)}" y2="${py(mxT*f)}" stroke="currentColor" opacity=".12"/><text x="32" y="${py(mxT*f)+4}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">${Math.round(mxT*f)}</text>`).join("")}${line(ta,"#8a94a6",1)}${line(tm,"#2e75b6",0)}${proj!=null?`<line x1="${px(curI-1)}" y1="${py(prev)}" x2="${px(curI)}" y2="${py(proj)}" stroke="#d6312b" stroke-width="2.5" stroke-dasharray="6 4"/><line x1="${px(curI)}" y1="${py(tm[curI])}" x2="${px(curI)}" y2="${py(proj)}" stroke="#d6312b" stroke-width="1.2" stroke-dasharray="2 3" opacity=".6"/><circle cx="${px(curI)}" cy="${py(proj)}" r="5" fill="#fff" stroke="#d6312b" stroke-width="2.5"/><text x="${px(curI)-8}" y="${py(proj)-9}" text-anchor="end" font-size="11" font-weight="700" fill="#d6312b">stima ${proj}</text>`:""}${last.map((r,i)=>`<text x="${px(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">${it(r)}${r==nr?"*":""}</text>`).join("")}</svg><p class="legend"><span class="lg me"></span>Tu <span class="lg av"></span>Media squadra${proj!=null?' <span class="lg pj"></span>Stima a fine ciclo':""} · * ciclo in corso</p>${proj!=null?`<p class="pjtxt">Stima a fine ciclo (${itY(nr)}): <b>${proj} attività</b> contro <b>${prev}</b> del ciclo precedente${prev?` <b class="${proj>=prev?"okt":"late-t"}">(${proj>=prev?"+":""}${Math.round((proj-prev)/prev*100)}%)</b>`:""}. Calcolata sul tuo ritmo dei primi ${cEl} giorni su ${cTot}${cEl<4?": è ancora presto, la stima è poco affidabile":""}.</p>`:""}`:"";
$("flt").innerHTML="";
$("sub").textContent=(me==(ME&&ME.name)?"":"Stai guardando "+me+" · ")+"Confronto con la media di "+team.length+" persone della squadra · ciclo in corso fino al "+itY(nr);
const myPm=(S.pm||[]).filter(t=>t.owner==me&&t.status=="aperta").sort((a,b)=>{if(!!a.due!=!!b.due)return a.due?-1:1;if(a.due&&a.due!=b.due)return a.due<b.due?-1:1;return(a.created_at||"")<(b.created_at||"")?1:-1});
const pmAge=t=>t.created_at?Math.floor((Date.now()-new Date(t.created_at))/864e5):0;
const pmBox=`<div class="pmbox"><div class="pmh"><b>I miei promemoria</b><span class="off">Appunti veloci: non entrano nel Kaizen finché non li trasformi in sotto-task.</span></div>
${me==(ME&&ME.name)?`<div class="pmadd"><input id="pmT" placeholder="Scrivi un promemoria e premi Invio" autocomplete="off"><input id="pmD" type="date" aria-label="Entro (facoltativo)" title="Entro (facoltativo)"><button type="button" class="btn p" id="pmadd">Aggiungi</button></div>`:""}
${myPm.length?myPm.map(t=>{const od=t.due&&t.due<TODAY;return `<div class="pmrow${od?" od":""}"><div class="pmt">${esc(t.desc)}<small class="${od?"late-t":"off"}">${t.due?(od?" · scaduto il "+it(t.due):" · entro "+it(t.due)):""}</small><small class="off">${pmAge(t)>=14?' · <b class="late-t">da decidere</b>':""}</small></div><button type="button" class="btn p sm" data-pmconv="${t.id}">Trasforma in sotto-task</button><button type="button" class="edit" data-pmdel="${t.id}" title="Togli il promemoria (scritto per errore)">Togli</button></div>`}).join(""):'<p class="off" style="margin:6px 0 0">Nessun promemoria.</p>'}</div>`;
const nv=me==(ME&&ME.name)?novita():[];const nvBox=nv.length?`<div class="nvbox"><div class="pmh"><b>🔔 Novità per te (${nv.length})</b><span class="off">Storie e sotto-task tuoi assegnati o modificati da altri dall'ultima volta che hai segnato "Ho visto".</span></div>${nv.slice(0,15).map(n=>`<div class="nvrow" ${n.k=="s"?`data-sedit="${esc(n.id)}"`:`data-edit="${esc(n.id)}"`}><span>${n.txt}</span><small class="off">${new Date(n.when).toLocaleString("it-IT",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</small></div>`).join("")}${nv.length>15?`<p class="off" style="margin:6px 0 0">…e altre ${nv.length-15}.</p>`:""}<div class="xprow" style="margin-top:8px"><button type="button" class="btn sm" id="nvok">✓ Ho visto</button></div></div>`:"";
$("body").innerHTML=`<div class="dash">${nvBox}${pmBox}
${msgs.length?`<div class="pep">${msgs.map(m=>`<p>${m}</p>`).join("")}</div>`:""}
<div class="kpis">
<div class="kpi"><b>${meC.fatte}</b><span>attività chiuse nel ciclo in corso · media ${fmt(avgFC)}${team.includes(me)?" · "+rank(p=>stat(p,nr).fatte):""}</span></div>
<div class="kpi"><b>${meN.daFare}</b><span>da fare entro il ${itY(nr)}</span></div>
<div class="kpi${meN.scadute?" bad":""}"><b>${meN.scadute}</b><span>scadute ancora aperte · media ${fmt(avgSc)}</span></div>
<div class="kpi"><b>${fmtMin(meC.min)}</b><span>tempo registrato nel ciclo</span></div></div>
<h2 class="rh2">Tu e la squadra · ciclo in corso</h2>
${row("Attività chiuse",meC.fatte,avgFC,"n","high")}
${row("Puntualità",meC.puntuali,avg(p=>stat(p,nr).puntuali),"%","high","chiuse entro la scadenza")}
${row("Scadute aperte oggi",meN.scadute,avgSc,"n","low")}
${row("Minuti registrati",meC.conMin,avg(p=>stat(p,nr).conMin),"%","high","attività chiuse con i minuti indicati")}
<h2 class="rh2">Ultimo ciclo chiuso · retro del ${itY(lr)}</h2>
${row("Attività chiuse",meL.fatte,avgFL,"n","high")}
${row("Previste nel ciclo e chiuse",meL.dovute?Math.round(meL.chiuseDovute/meL.dovute*100):null,avg(p=>{const x=stat(p,lr);return x.dovute?Math.round(x.chiuseDovute/x.dovute*100):null}),"%","high","delle attività che scadevano in quel ciclo")}
${row("Puntualità",meL.puntuali,avg(p=>stat(p,lr).puntuali),"%","high","chiuse entro la scadenza")}
${tipoSec(me,team,stat,nr,lr)}<h2 class="rh2">Attività chiuse negli ultimi cicli</h2>${svg}
<p class="note">Contano le attività di cui sei responsabile (annullate escluse). La media è calcolata sulle ${team.length} persone attive che hanno attività assegnate. Le altre persone non sono nominate: vedi solo la tua posizione.</p>
</div>`}
