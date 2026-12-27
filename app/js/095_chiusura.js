/* Kaizen The Gustibus – Chiusura sprint (solo amministratori) */
const csSprints=()=>R().filter(r=>r<=TODAY);
const csDefault=()=>{const a=csSprints();return a.includes(TODAY)?TODAY:a[a.length-1]||""};
const csNext=r=>R().find(x=>x>r)||"";
function csData(r){
  const sp=S.tasks.filter(t=>t.status!="annullata"&&t.due&&(t.status=="fatta"?cyc(t.due)==r:t.status=="aperta"&&t.due<=r));
  const ids=[...new Set(sp.map(t=>t.story||""))];
  const ord=S.stories.map(s=>s.id);
  ids.sort((a,b)=>(a?ord.indexOf(a):1e9)-(b?ord.indexOf(b):1e9));
  return ids.map(id=>{const ts=sp.filter(t=>(t.story||"")==id);return{id,s:st(id),fatti:ts.filter(t=>t.status=="fatta").sort((a,b)=>(a.done||"")<(b.done||"")?-1:1),aperti:ts.filter(t=>t.status=="aperta").sort((a,b)=>a.due<b.due?-1:1)}})
}
function chiusura(){
  if(!isAdm()){V.cs=false;return plan()}
  const sps=csSprints();if(!V.csR||!sps.includes(V.csR))V.csR=csDefault();const r=V.csR,nr=csNext(r);
  V.csSel=V.csSel&&V.csSel.r==r?V.csSel:{r,t:{},k:{},d:{},m:{},g:{}};const SEL=V.csSel;
  $("ttl").textContent="Chiusura sprint";
  $("flt").innerHTML=`<div class="drillbar"><button type="button" class="btn p" id="csx">← Kaizen Plan</button><span>Chiusura sprint · solo amministratori</span></div>
<select id="csr" aria-label="Sprint">${sps.slice().reverse().map(x=>`<option value="${x}"${x==r?" selected":""}>Sprint della retro del ${itF(x)}</option>`).join("")}</select>`;
  if(!r){$("sub").textContent="";$("body").innerHTML='<div class="empty">Non ci sono ancora retrospettive concluse.</div>';return}
  const G=csData(r);const nA=G.reduce((a,g)=>a+g.aperti.length,0),nF=G.reduce((a,g)=>a+g.fatti.length,0);
  $("sub").textContent=`${nF} sotto-task fatti · ${nA} non fatti da decidere · prossima retrospettiva: ${nr?itF(nr):"non ancora in calendario"}`;
  const who=t=>`<span class="off">${esc(t.owner||"")}</span>`;
  const rowF=t=>`<div class="csr ok"><span class="csi">✓</span><div><div>${esc(t.desc)}</div><div class="meta">${who(t)} · Fatto ${itW(t.done)}/${t.done?t.done.slice(0,4):""}${riportTag(t)}${alBadge("task",t.id)}</div></div></div>`;
  const rowA=t=>{const v=SEL.t[t.id]||"";return`<div class="csr ko${v?" set":""}"><span class="csi">!</span><div style="flex:1"><div>${esc(t.desc)}</div><div class="meta">${who(t)} · <span class="csl">Scaduto allo sprint del ${itF(cyc(t.due)=="oltre"?r:cyc(t.due))}</span>${riportTag(t)}${alBadge("task",t.id)}</div>
<div class="csck"><label><input type="checkbox" data-csa="chiudi:${esc(t.id)}"${v=="chiudi"?" checked":""}> Chiudi</label>${v=="chiudi"?`<select data-csk="${esc(t.id)}" aria-label="Come chiuderlo"><option value="fatta"${SEL.k[t.id]!="annullata"?" selected":""}>finito</option><option value="annullata"${SEL.k[t.id]=="annullata"?" selected":""}>non più necessario</option></select>${SEL.k[t.id]!="annullata"?`<select data-csm="${esc(t.id)}" aria-label="Minuti impiegati"${(SEL.m[t.id]??t.minuti)?"":' class="need"'}><option value="">Minuti? *</option>${SCALA_MIN.map(m=>`<option value="${m}"${+(SEL.m[t.id]??t.minuti)==m?" selected":""}>${m} min</option>`).join("")}${(SEL.m[t.id]??t.minuti)&&!SCALA_MIN.includes(+(SEL.m[t.id]??t.minuti))?`<option value="${+(SEL.m[t.id]??t.minuti)}" selected>${+(SEL.m[t.id]??t.minuti)} min</option>`:""}</select><select data-csg="${esc(t.id)}" aria-label="Migliorabile"${(SEL.g[t.id]??t.migliorabile)?"":' class="need"'}><option value="">Migliorabile? *</option><option value="SI"${(SEL.g[t.id]??t.migliorabile)=="SI"?" selected":""}>Migliorabile: Sì</option><option value="NO"${(SEL.g[t.id]??t.migliorabile)=="NO"?" selected":""}>Migliorabile: No</option></select>`:""}`:""}<label${nr?"":' class="dis"'}><input type="checkbox" data-csa="riporta:${esc(t.id)}"${v=="riporta"?" checked":""}${nr?"":" disabled"}> Riporta${nr?` al ${itF(nr)}`:""}</label></div></div></div>`};
  const grp=g=>{const s=g.s;const misto=s&&g.fatti.length&&g.aperti.length;const dv=s&&SEL.d[s.id];
    return`<div class="csg"><div class="csh">${s?`<b>${esc(s.id)} – ${esc(s.title)}</b> ${alBadge("story",s.id)}`:"<b>Senza storia</b>"} <span class="off">${g.fatti.length} fatti · ${g.aperti.length} non fatti</span>${s&&s.phase=="Chiusa"?' <span class="vtag">Storia chiusa</span>':""}</div>
${misto?`<label class="csdiv"><input type="checkbox" data-csd="${esc(s.id)}"${dv?" checked":""}${nr?"":" disabled"}> <span><b>Dividi</b>: chiudi questa storia con la parte fatta e crea una nuova storia per i sotto-task riportati</span></label>`:""}
${g.fatti.length?`<details class="csfd"${g.aperti.length?" open":""}><summary>Fatti (${g.fatti.length})</summary>${g.fatti.map(rowF).join("")}</details>`:""}${g.aperti.map(rowA).join("")}</div>`};
  const GA=G.filter(g=>g.aperti.length),GF=G.filter(g=>!g.aperti.length);
  const body=(GA.length?`<h2 class="rh2">Da decidere</h2>`+GA.map(grp).join(""):"")+(GF.length?`<h2 class="rh2">Completate in questo sprint (${GF.length})</h2>`+GF.map(grp).join(""):"")||'<div class="empty">Nessun sotto-task in questo sprint.</div>';
  const fb=document.getElementById("fab");if(fb)fb.style.display="none";const ad=document.getElementById("add");if(ad)ad.style.display="none";const dec=Object.values(SEL.t).filter(Boolean).length;
  const okDis=dec||Object.values(SEL.d).some(Boolean)?"":" disabled";
  const foot=k=>`<div class="csfoot"><span>${dec} di ${nA} decisi${nA-dec?` · ${nA-dec} restano come sono`:""}</span><button type="button" class="btn p" data-csok="${k}"${okDis}>Conferma chiusura sprint</button></div>`;
  $("body").innerHTML=nA?`<div class="csbar"><button type="button" class="btn sm" id="csall"${nr?"":" disabled"}>Riporta tutti i non fatti</button><button type="button" class="btn sm" id="csclr">Togli tutte le spunte</button></div>${foot(1)}${body}${foot(2)}`:`<div class="csfoot"><span>Nessun sotto-task da decidere in questo sprint: non c'è niente da confermare.</span></div>${body}`;
}
function csApply(){
  const SEL=V.csSel,r=SEL.r,nr=csNext(r),G=csData(r);
  for(const g of G){if(g.s&&SEL.d[g.s.id]){const nd=g.aperti.filter(t=>!SEL.t[t.id]);if(nd.length){alert(`Per dividere ${g.s.id} devi decidere tutti i suoi sotto-task non fatti (Chiudi o Riporta). Ne mancano ${nd.length}.`);return}if(!g.aperti.some(t=>SEL.t[t.id]=="riporta")){alert(`Per dividere ${g.s.id} almeno un sotto-task va riportato: è quello che passa nella nuova storia.`);return}}}
  const manca=G.flatMap(g=>g.aperti).filter(t=>SEL.t[t.id]=="chiudi"&&SEL.k[t.id]!="annullata"&&(!(+(SEL.m[t.id]??t.minuti)>0)||!(SEL.g[t.id]??t.migliorabile)));
  if(manca.length){alert(`Per ${manca.length==1?"il sotto-task chiuso come finito":"i "+manca.length+" sotto-task chiusi come finiti"} indica i minuti impiegati e se è migliorabile (le caselle evidenziate).`);return}
  const ids=Object.keys(SEL.t).filter(k=>SEL.t[k]);const nC=ids.filter(k=>SEL.t[k]=="chiudi").length,nR=ids.length-nC,nD=Object.values(SEL.d).filter(Boolean).length;
  const nA=G.reduce((a,g)=>a+g.aperti.length,0);
  if(!confirm(`Confermi la chiusura dello sprint del ${itF(r)}?\n\n• Chiusi: ${nC}\n• Riportati alla retrospettiva del ${itF(nr)}: ${nR}${nD?`\n• Storie divise: ${nD}`:""}${nA-ids.length?`\n• Non decisi, restano come sono: ${nA-ids.length}`:""}`))return;
  const now=new Date().toISOString();let c=0;
  for(const g of G){const s=g.s;let nuova=null;
    if(s&&SEL.d[s.id]){const id=nextStoryId();nuova=Object.assign({},s,{id,title:s.title+" (seguito)",phase:"In corso",start:TODAY,due:s.due&&s.due>nr?s.due:nr,bozza:false,pubblica_dal:"",created_at:now});["updated_at","updated_by","creato_da"].forEach(k=>delete nuova[k]);nuova.members=(s.members||[]).slice();S.stories.push(nuova)}
    for(const t of g.aperti){const v=SEL.t[t.id];if(!v)continue;c++;
      if(v=="chiudi"){if(SEL.k[t.id]=="annullata")t.status="annullata";else{t.status="fatta";t.done=r<TODAY?r:TODAY;chiusoSet(t,chAlPosto(t)?"Chiuso in retrospettiva":"");t.minuti=+(SEL.m[t.id]??t.minuti);t.migliorabile=SEL.g[t.id]??t.migliorabile}}
      else{t.riportata_da=t.riportata_da||r;t.riporti=(+t.riporti||0)+1;t.due=nr;if(nuova)t.story=nuova.id;else if(s&&s.phase!="Chiusa"&&s.due&&s.due<nr)s.due=nr}}
    if(nuova&&s.phase!="Chiusa"){s.phase="Chiusa";chiusoSet(s,chAlPosto(s)?"Chiusa in retrospettiva":"")}}
  V.csSel=null;save();draw();toast(`Sprint del ${itF(r)} chiuso: ${nC} chiusi, ${nR} riportati${nD?`, ${nD} storie divise`:""}.`)
}
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
  if(b.dataset.t&&V.cs){V.cs=false;return}
  if(b.id=="csgo"){V.cs=true;V.csSel=null;draw();window.scrollTo(0,0)}
  else if(b.id=="csx"){V.cs=false;draw()}
  else if(b.dataset.csok)csApply();
  else if(b.id=="csall"){const G=csData(V.csSel.r);G.forEach(g=>g.aperti.forEach(t=>V.csSel.t[t.id]="riporta"));draw()}
  else if(b.id=="csclr"){V.csSel={r:V.csSel.r,t:{},k:{},d:{},m:{},g:{}};draw()}
},true);
document.addEventListener("change",e=>{const x=e.target,d=x.dataset;if(!V.cs)return;
  if(x.id=="csr"){V.csR=x.value;V.csSel=null;draw();return}
  if(d.csa){const[a,id]=[d.csa.split(":")[0],d.csa.slice(d.csa.indexOf(":")+1)];V.csSel.t[id]=x.checked?a:"";draw()}
  else if(d.csk){V.csSel.k[d.csk]=x.value;draw()}
  else if(d.csm){V.csSel.m[d.csm]=x.value;x.classList.toggle("need",!x.value)}
  else if(d.csg){V.csSel.g[d.csg]=x.value;x.classList.toggle("need",!x.value)}
  else if(d.csd){const id=d.csd;V.csSel.d[id]=x.checked;if(x.checked){const g=csData(V.csSel.r).find(g=>g.id==id);if(g)g.aperti.forEach(t=>{if(!V.csSel.t[t.id])V.csSel.t[t.id]="riporta"})}draw()}
});
