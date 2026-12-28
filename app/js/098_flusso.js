/* Kaizen The Gustibus – Analisi del flusso (solo amministratori): Pareto 80/20, legge di Little, carta di controllo */
const FL_TP=["Pianificata","Ordinaria","Straordinaria","Imprevisto","In valutazione"];
const flImp=t=>t.tipo=="Imprevisto"||!t.story;
const flDay=s=>new Date(String(s).slice(0,10)+"T12:00:00");
const flGg=(a,b)=>Math.round((flDay(b)-flDay(a))/864e5);
const flNum=v=>(Math.round(v*10)/10).toString().replace(".",",");
/* periodo scelto: ciclo in corso, ultimo ciclo chiuso, ultimi 3 cicli, tutto */
function flPer(){const rs=R(),nr=nextR(),lr=lastR(),p=V.fp||"3";
  if(p=="cur")return{lab:"ciclo in corso (fino al "+itY(nr)+")",ok:d=>cyc(d)==nr};
  if(p=="last")return{lab:"ultimo ciclo chiuso (retro del "+itY(lr)+")",ok:d=>cyc(d)==lr};
  if(p=="all")return{lab:"tutto il periodo",ok:d=>true};
  const tre=rs.filter(r=>r<=nr).slice(-3);return{lab:"ultimi 3 cicli",ok:d=>tre.includes(cyc(d))}}
const flDone=()=>{const P=flPer();return S.tasks.filter(t=>t.status=="fatta"&&t.done&&P.ok(t.done))};
const flLead=t=>t.created_at&&t.done?flGg(t.created_at,t.done):null;

/* ---------- 1. Pareto ---------- */
const FL_M={imp:{lab:"Imprevisti",u:"n",f:t=>flImp(t),v:t=>1,cosa:"degli imprevisti"},
  min:{lab:"Tempo registrato",u:"min",f:t=>+t.minuti>0,v:t=>+t.minuti||0,cosa:"del tempo registrato"},
  mg:{lab:"Attività migliorabili",u:"n",f:t=>t.migliorabile=="SI",v:t=>1,cosa:"delle attività migliorabili"}};
function flPareto(){const M=FL_M[V.fm||"imp"],L=flDone().filter(M.f),g={};
  const perArea=V.fg=="area";const kOf=t=>{if(!t.categoria)return"Senza categoria";if(!perArea)return t.categoria;const c=typeof catDi=="function"?catDi(t.categoria):null;return c&&c.area?c.area:"Area non indicata ("+t.categoria+")"};
  L.forEach(t=>{const k=kOf(t);(g[k]=g[k]||{k,v:0,ids:[]}).v+=M.v(t);g[k].ids.push(t.id)});
  const arr=Object.values(g).sort((a,b)=>b.v-a.v),tot=arr.reduce((a,x)=>a+x.v,0);let cum=0,nV=0;
  arr.forEach(x=>{const prima=cum;cum+=x.v;x.cum=tot?cum/tot*100:0;x.vit=prima/tot*100<80;if(x.vit)nV++});
  window.FL_G=arr;const mx=arr.length?arr[0].v:1,fv=v=>M.u=="min"?fmtMin(v):v;
  const sel=`<select id="flm" aria-label="Cosa analizzare">${Object.entries(FL_M).map(([k,o])=>`<option value="${k}"${(V.fm||"imp")==k?" selected":""}>${o.lab}</option>`).join("")}</select> <select id="flg" aria-label="Raggruppa per"><option value="cat"${V.fg!="area"?" selected":""}>per categoria</option><option value="area"${V.fg=="area"?" selected":""}>per area (matrice RACI)</option></select>`;
  if(!arr.length)return`<div class="flhd">${sel}</div><p class="note">Nessun dato nel periodo scelto.</p>`;
  const pc=Math.round(nV/arr.length*100);
  return`<div class="flhd">${sel}</div>
<p class="flmsg"><b>${nV} ${perArea?(nV==1?"area":"aree"):(nV==1?"categoria":"categorie")} su ${arr.length}</b> (${pc}%) ${nV==1?"fa":"fanno"} circa l'80% ${M.cosa}: ${M.u=="min"?fmtMin(tot):tot} in tutto. È lì che conviene intervenire per prime.</p>
<div class="paret">${arr.map((x,i)=>`<button type="button" class="prow${x.vit?" vit":""}" data-flg="${i}" title="Vedi l'elenco"><span class="pk">${esc(x.k)}</span><span class="pb"><i style="width:${Math.max(2,Math.round(x.v/mx*100))}%"></i></span><span class="pv">${fv(x.v)}</span><span class="pc">${Math.round(x.cum)}%</span></button>`).join("")}</div>
<p class="note" style="margin-top:4px">Le barre sono ordinate dalla più grande. La percentuale a destra è il cumulato: le righe evidenziate sono le poche ${perArea?"aree":"categorie"} che insieme arrivano all'80%. Tocca una riga per vedere i task.${perArea&&arr.some(x=>x.k.startsWith("Area non indicata"))?" Le righe \"Area non indicata\" sono categorie vecchie che non fanno parte dell'elenco della matrice RACI: si sistemano assegnando loro un'area.":""}</p>`}
function flLista(i){const x=(window.FL_G||[])[+i];if(!x)return;const M=FL_M[V.fm||"imp"];
  let d=document.getElementById("fldlg");if(!d){d=document.createElement("dialog");d.id="fldlg";d.className="aldlg";document.body.appendChild(d);d.addEventListener("click",e=>{if(e.target===d)d.close()})}
  const L=x.ids.map(id=>S.tasks.find(t=>t.id==id)).filter(Boolean).sort((a,b)=>a.done<b.done?1:-1);
  d.innerHTML=`<h3>${esc(x.k)}</h3><p class="off" style="margin:0 0 6px">${M.lab} · ${flPer().lab} · ${L.length} task</p>
<ul class="fllist">${L.map(t=>`<li><button type="button" class="allink" data-fle="${esc(t.id)}">${esc(t.desc)}</button><span class="off"> · ${esc(t.owner||"")} · ${itW(t.done)}${+t.minuti>0?" · "+fmtMin(t.minuti):""}</span></li>`).join("")}</ul>
<div class="acts"><button type="button" class="btn p" id="flx">Chiudi</button></div>`;
  d.querySelector("#flx").onclick=()=>d.close();d.showModal()}

/* ---------- 2. Legge di Little (v2.26: un numero in evidenza, una riga di spiegazione, un dettaglio da aprire) ----------
   Le chiusure al giorno sono la media delle ultime 4 settimane divisa per i giorni di calendario (28), non lavorativi:
   per questo il tempo è in "giorni". */
const FL_GG=28;
function flLittleDati(){const GG=FL_GG,dal=new Date(flDay(TODAY)-GG*864e5).toISOString().slice(0,10);
  const aperte=S.tasks.filter(t=>t.status=="aperta");
  const chiuse=S.tasks.filter(t=>t.status=="fatta"&&t.done&&t.done>dal&&t.done<=TODAY);
  /* aperte nel periodo; non conta le attività importate già chiuse (data di apertura dopo la chiusura) */
  const nuove=S.tasks.filter(t=>{if(t.status=="annullata"||!t.created_at)return false;const c=String(t.created_at).slice(0,10);return c>dal&&c<=TODAY&&!(t.done&&t.done<c)}).length;
  const thr=chiuse.length/GG,tempo=thr>0?aperte.length/thr:null;
  const lv=chiuse.map(flLead).filter(v=>v!=null&&v>=0),real=lv.length?lv.reduce((x,y)=>x+y,0)/lv.length:null;
  const soglia=tempo==null?null:Math.max(1,Math.round(tempo*3));
  const ferme=soglia==null?0:aperte.filter(t=>t.created_at&&flGg(t.created_at,TODAY)>soglia).length;
  return{aperte:aperte.length,chiuse:chiuse.length,thr,tempo,nuove,real,soglia,ferme,scad:aperte.filter(t=>t.due&&t.due<TODAY).length}}
function flLittle(){const D=flLittleDati();
  if(D.tempo==null)return`<div class="fll"><div class="fllt">Tempo medio di attraversamento</div><div class="flln">—</div><p class="flmsg">Dato non disponibile: nessuna attività chiusa nel periodo (ultime 4 settimane).</p></div>`;
  const avvisi=[];
  if(D.nuove>D.chiuse)avvisi.push(`Le attività aperte stanno aumentando (${D.nuove} aperte e ${D.chiuse} chiuse nelle ultime 4 settimane): il tempo reale potrebbe essere più lungo di quello stimato.`);
  if(D.ferme)avvisi.push(`${D.ferme} ${D.ferme==1?"attività è aperta":"attività sono aperte"} da più di ${D.soglia} giorni.`);
  return`<div class="fll"><div class="fllt">Tempo medio di attraversamento</div>
<div class="flln">${flNum(D.tempo)} <small>giorni</small></div>
<div class="flls">${D.aperte} attività aperte ÷ ${flNum(D.thr)} chiuse al giorno <span class="off">· media delle ultime 4 settimane</span></div>
<p class="fllh">Per accorciarlo, tieni meno attività aperte insieme o chiudine di più ogni giorno. Parti dalla prima.</p>
${avvisi.map(x=>`<p class="flmsg fllw">${x}</p>`).join("")}
<details class="flld"><summary>Che cos'è e come si calcola?</summary>
<p><b>Che cos'è.</b> Il tempo di attraversamento è quanto passa, in media, da quando un'attività viene aperta a quando viene chiusa, attesa compresa: non solo il tempo in cui qualcuno ci lavora. Un task inserito lunedì e chiuso giovedì ha un tempo di attraversamento di 3 giorni, anche se il lavoro vero è durato mezz'ora: gli altri giorni è rimasto in attesa dietro ad altre attività.</p>
<p><b>Un esempio.</b> È come la fila alla cassa: se davanti a te ci sono 20 persone e la cassiera ne serve 5 al minuto, aspetti circa 4 minuti. Allo stesso modo, più attività sono aperte insieme e più ognuna aspetta prima di essere chiusa.</p>
<p><b>Come si calcola.</b> È la legge di Little: attività aperte ÷ attività chiuse al giorno. Indica quanto impiega in media un'attività dall'apertura alla chiusura. È una stima affidabile quando aperture e chiusure si equivalgono.</p>
<p>Le chiusure al giorno sono la media delle ultime 4 settimane: ${D.chiuse} attività chiuse ÷ ${FL_GG} giorni di calendario (sabati e domeniche compresi). Nello stesso periodo ne sono state aperte ${D.nuove}.</p>
${D.real!=null?`<p>Tempo medio osservato sulle attività chiuse nel periodo, dall'apertura alla chiusura: ${flNum(D.real)} giorni.</p>`:""}
<p>Attività ferme: aperte da più del triplo del tempo medio (oggi ${D.soglia} giorni).${D.scad?` Delle ${D.aperte} aperte, ${D.scad} sono già scadute.`:""}</p>
</details></div>`}

/* ---------- 3. Carta di controllo (XmR sui giorni dall'apertura alla chiusura) ---------- */
function flCarta(){const tp=V.ftp||"";
  const all=flDone().filter(t=>!tp||(tp=="Imprevisto"?flImp(t):t.tipo==tp&&!!t.story));
  const pts=all.map(t=>({t,v:flLead(t)})).filter(p=>p.v!=null&&p.v>=0).sort((a,b)=>a.t.done<b.t.done?-1:a.t.done>b.t.done?1:0);
  const esc_=all.length-pts.length;
  const sel=`<select id="fltp" aria-label="Tipo di attività"><option value="">Tutti i tipi</option>${FL_TP.map(x=>`<option${tp==x?" selected":""}>${x}</option>`).join("")}</select>`;
  const nota=esc_?` ${esc_} task non sono contati perché importati senza la data di apertura vera.`:"";
  if(pts.length<5)return`<div class="flhd">${sel}</div><p class="note">Servono almeno 5 task chiusi nel periodo per disegnare la carta.${nota}</p>`;
  const v=pts.map(p=>p.v),n=v.length,m=v.reduce((a,b)=>a+b,0)/n;let mr=0;for(let i=1;i<n;i++)mr+=Math.abs(v[i]-v[i-1]);mr/=n-1;
  const ucl=m+2.66*mr,lcl=Math.max(0,m-2.66*mr);const fuori=pts.filter(p=>p.v>ucl);
  const W=600,H=220,L=40,Rr=W-14,T=14,B=H-30,mx=Math.max(ucl*1.1,...v,1);
  const px=i=>L+(n==1?0:i*(Rr-L)/(n-1)),py=y=>B-(y/mx)*(B-T);
  const hl=(y,c,lab,d)=>`<line x1="${L}" x2="${Rr}" y1="${py(y)}" y2="${py(y)}" stroke="${c}" stroke-width="1.5"${d?' stroke-dasharray="6 4"':""}/><text x="${Rr}" y="${py(y)-4}" text-anchor="end" font-size="11" fill="${c}">${lab} ${flNum(y)} gg</text>`;
  const lab0=pts[0].t.done,lab1=pts[n-1].t.done;
  const svg=`<svg class="trend flc" viewBox="0 0 ${W} ${H}" role="img" aria-label="Carta di controllo dei giorni dall'apertura alla chiusura">
${[0,.5,1].map(f=>`<text x="${L-6}" y="${py(mx*f)+4}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">${Math.round(mx*f)}</text>`).join("")}
${hl(ucl,"#d6312b","limite alto",1)}${lcl>0?hl(lcl,"#d6312b","limite basso",1):""}${hl(m,"#2e75b6","media",0)}
<polyline fill="none" stroke="#8a94a6" stroke-width="1" opacity=".6" points="${pts.map((p,i)=>px(i)+","+py(p.v)).join(" ")}"/>
${pts.map((p,i)=>{const o=p.v>ucl;return`<circle cx="${px(i)}" cy="${py(p.v)}" r="${o?5:3}" fill="${o?"#d6312b":"#2e75b6"}"${o?` data-edit="${esc(p.t.id)}" style="cursor:pointer"`:""}><title>${esc(p.t.desc)} · ${p.v} gg · ${it(p.t.done)}</title></circle>`}).join("")}
<text x="${L}" y="${H-10}" font-size="11" fill="currentColor" opacity=".6">${itY(lab0)}</text><text x="${Rr}" y="${H-10}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">${itY(lab1)}</text></svg>`;
  return`<div class="flhd">${sel}</div>
<p class="flmsg">${n} task chiusi: in media <b>${flNum(m)} giorni</b> dall'apertura alla chiusura. ${fuori.length?`<b class="late-t">${fuori.length} fuori dal limite alto</b> (oltre ${flNum(ucl)} giorni): sono casi speciali da capire in retrospettiva.`:"Nessuno è fuori dai limiti: la variazione è quella normale del processo."}</p>
${svg}
${fuori.length?`<div class="scroll"><table><thead><tr><th>Fuori limite</th><th>Responsabile</th><th>Chiusa</th><th style="text-align:right">Giorni</th></tr></thead><tbody>${fuori.sort((a,b)=>b.v-a.v).slice(0,15).map(p=>`<tr data-edit="${esc(p.t.id)}" style="cursor:pointer"><td>${esc(p.t.desc)}</td><td>${esc(p.t.owner||"")}</td><td>${itW(p.t.done)}</td><td class="n">${p.v}</td></tr>`).join("")}</tbody></table></div>`:""}
<p class="note" style="margin-top:4px">Ogni punto è un task chiuso, in ordine di chiusura. La linea blu è la media; le linee rosse sono i limiti di controllo (media ± 2,66 volte la differenza media tra due punti vicini). I punti dentro i limiti sono variazione normale: non si inseguono uno per uno. I punti rossi sono cause speciali: toccali per aprirli.${nota}</p>`}

/* ---------- sezione completa, nelle Statistiche ---------- */
function flussoSec(){if(!isAdm())return"";const p=V.fp||"3";
  return`<h2 class="rh2" id="flh">Analisi del flusso della squadra</h2>
<div class="filters" style="padding:0 0 8px;border:0"><select id="flper" aria-label="Periodo dell'analisi">${[["cur","Ciclo in corso"],["last","Ultimo ciclo chiuso"],["3","Ultimi 3 cicli"],["all","Tutto il periodo"]].map(o=>`<option value="${o[0]}"${p==o[0]?" selected":""}>${o[1]}</option>`).join("")}</select><span class="off" style="align-self:center">solo amministratori · riguarda le attività, non le persone</span></div>
<h3 class="flh3">1 · Pareto 80/20</h3>${flPareto()}
<h3 class="flh3">2 · Legge di Little</h3>${flLittle()}
<h3 class="flh3">3 · Carta di controllo</h3>${flCarta()}
<h3 class="flh3">4 · Esito delle storie chiuse</h3>${flEsiti()}`}

document.addEventListener("change",e=>{const id=e.target.id;if(id=="flper"){V.fp=e.target.value}else if(id=="flm"){V.fm=e.target.value}else if(id=="fltp"){V.ftp=e.target.value}else if(id=="flg"){V.fg=e.target.value}else return;draw();const h=$("flh");if(h)h.scrollIntoView({block:"start"})});
document.addEventListener("click",e=>{const b=e.target.closest("[data-flg],[data-fle]");if(!b)return;e.preventDefault();e.stopPropagation();
  if(b.dataset.flg!=null)flLista(b.dataset.flg);else{const d=document.getElementById("fldlg");if(d)d.close();taskForm(S.tasks.find(x=>x.id==b.dataset.fle))}},true);

/* ---------- 4. Esito delle storie chiuse (v2.31): obiettivo raggiunto, in parte, non raggiunto, nel periodo scelto ---------- */
function flEsiti(){const P=flPer(),L=S.stories.filter(s=>s.status=="attiva"&&s.phase=="Chiusa"&&s.chiuso_at&&P.ok(dayOf(s.chiuso_at)));
  if(!L.length)return`<p class="flmsg">Nessuna storia chiusa nel periodo (${esc(P.lab)}).</p>`;
  const K=[["raggiunto","Raggiunto","var(--ok)"],["in parte","In parte","#b36b00"],["non raggiunto","Non raggiunto","var(--late)"],["","Senza esito","var(--mut)"]];
  const tot={};K.forEach(([k])=>tot[k]=L.filter(s=>(s.esito_ris||"")==k).length);const conE=L.length-tot[""];
  const pc=n=>conE?Math.round(n*100/conE)+"%":"—";
  const bar=`<div class="esbar" role="img" aria-label="${K.map(([k,l])=>l+" "+tot[k]).join(", ")}">${K.filter(([k])=>tot[k]).map(([k,l,c])=>`<i style="flex:${tot[k]};background:${c}" title="${l}: ${tot[k]}"></i>`).join("")}</div>`;
  const per={};L.forEach(s=>{const o=s.owner||"—";per[o]=per[o]||{n:0};per[o].n++;per[o][s.esito_ris||""]=(per[o][s.esito_ris||""]||0)+1});
  const righe=Object.keys(per).sort((a,b)=>per[b].n-per[a].n||a.localeCompare(b,"it")).map(n=>`<tr><td>${esc(n)}</td><td style="text-align:right">${per[n].n}</td>${K.map(([k])=>`<td style="text-align:right">${per[n][k]||""}</td>`).join("")}</tr>`).join("");
  const nr=L.filter(s=>s.esito_ris=="non raggiunto"||s.esito_ris=="in parte").sort((a,b)=>(b.chiuso_at||"").localeCompare(a.chiuso_at||"")).slice(0,8);
  return`<div class="fll"><div class="fllt">Obiettivo raggiunto</div><div class="flln">${pc(tot.raggiunto)} <small>delle storie chiuse con l'esito</small></div>
<div class="flls">${L.length} ${L.length==1?"storia chiusa":"storie chiuse"} · ${tot.raggiunto} raggiunto · ${tot["in parte"]} in parte · ${tot["non raggiunto"]} non raggiunto${tot[""]?` · ${tot[""]} senza esito`:""} <span class="off">· ${esc(P.lab)}</span></div>${bar}
${tot[""]?`<p class="note" style="margin:8px 0 0">Le storie chiuse prima della versione 2.31, o dalla chiusura dello sprint, non hanno l'esito: si può aggiungere con Modifica.</p>`:""}</div>
<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Responsabile</th><th style="text-align:right">Chiuse</th>${K.map(([,l])=>`<th style="text-align:right">${l}</th>`).join("")}</tr></thead><tbody>${righe}</tbody></table></div>
${nr.length?`<p class="note" style="margin:10px 0 4px"><b>Da guardare in retrospettiva</b> (obiettivo in parte o non raggiunto):</p><ul class="eslist">${nr.map(s=>`<li><button type="button" class="sxlink" data-sedit="${esc(s.id)}">${esc(s.id)} – ${esc(s.title)}</button> <span class="off">· ${esc(s.esito_ris)} · ${esc(s.owner||"")}</span>${s.esito?`<div class="off" style="white-space:pre-line">${esc(s.esito)}</div>`:""}</li>`).join("")}</ul>`:""}`}
