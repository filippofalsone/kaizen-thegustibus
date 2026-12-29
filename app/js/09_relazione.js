/* Kaizen The Gustibus – Relazione dello sprint (Word), incroci tra le persone, capacità e Matrice RACI (gestione, ricerca per nominativo, PDF) */

/* ---------- Dati del ciclo ---------- */
function cicloDi(r){const rs=R(),i=rs.indexOf(r);return{r,from:i>0?rs[i-1]:""}}
/* task che appartengono al ciclo che si chiude con la retro r */
function nelCiclo(t,r){if(t.status=="annullata")return false;return t.status=="fatta"?!!(t.done&&cyc(t.done)==r):!!(t.due&&cyc(t.due)==r)}
/* chi ha coinvolto chi: {coppie:{"A|B":n}, da:{A:n}, a:{B:n}} */
function incroci(r){const c={},da={},a={};S.tasks.filter(t=>nelCiclo(t,r)).forEach(t=>{(t.members||[]).forEach(m=>{if(!m||m==t.owner||m=="Tutti"||t.owner=="Tutti")return;const k=t.owner+"|"+m;c[k]=(c[k]||0)+1;da[t.owner]=(da[t.owner]||0)+1;a[m]=(a[m]||0)+1})});return{coppie:c,da,a}}

function relDati(r,who){const{from}=cicloDi(r);const mine=S.tasks.filter(t=>t.owner==who);
const fatte=mine.filter(t=>t.status=="fatta"&&t.done&&cyc(t.done)==r).sort((a,b)=>(a.done||"").localeCompare(b.done||""));
const aperte=mine.filter(t=>t.status=="aperta"&&t.due&&t.due<=r).sort((a,b)=>a.due.localeCompare(b.due));
const dopo=mine.filter(t=>t.status=="aperta"&&(!t.due||t.due>r)).length;
const isImp=t=>t.tipo=="Imprevisto"||!t.story;const imp=fatte.filter(isImp);
const min=a=>a.reduce((s,t)=>s+(+t.minuti||0),0);
const puntuali=fatte.filter(t=>t.due&&t.done<=t.due).length,conScad=fatte.filter(t=>t.due).length;
const tipi={};fatte.forEach(t=>{const k=t.tipo||(t.story?"Non indicato":"Imprevisto");tipi[k]=tipi[k]||{n:0,min:0};tipi[k].n++;tipi[k].min+=+t.minuti||0});
const storie={};fatte.filter(t=>!isImp(t)).forEach(t=>{(storie[t.story]=storie[t.story]||[]).push(t)});
const X=incroci(r),hoC=[],daC=[];Object.entries(X.coppie).forEach(([k,n])=>{const[o,m]=k.split("|");if(o==who)hoC.push([m,n]);if(m==who)daC.push([o,n])});
hoC.sort((a,b)=>b[1]-a[1]);daC.sort((a,b)=>b[1]-a[1]);
const part=S.tasks.filter(t=>t.owner!=who&&(t.members||[]).includes(who)&&t.status=="fatta"&&t.done&&cyc(t.done)==r).length;
const chiuse=S.stories.filter(s=>s.owner==who&&s.status=="attiva"&&s.phase=="Chiusa"&&s.chiuso_at&&cyc(dayOf(s.chiuso_at))==r);
return{who,r,from,fatte,aperte,chiuse,dopo,imp,min,puntuali,conScad,tipi,storie,hoC,daC,part,
 mig:fatte.filter(t=>t.migliorabile=="SI"),del:fatte.filter(t=>(t.chi_poteva||"").trim()&&t.chi_poteva.trim()!=who)}}

/* ---------- Scrittura del file Word (.docx) senza librerie esterne ---------- */
const xe=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function wRun(t,o={}){return`<w:r>${o.b||o.c||o.sz||o.i?`<w:rPr>${o.b?"<w:b/>":""}${o.i?"<w:i/>":""}${o.c?`<w:color w:val="${o.c}"/>`:""}${o.sz?`<w:sz w:val="${o.sz}"/>`:""}</w:rPr>`:""}<w:t xml:space="preserve">${xe(t)}</w:t></w:r>`}
function wP(parts,st,o={}){if(!Array.isArray(parts))parts=[[parts]];return`<w:p>${st||o.after!=null||o.num?`<w:pPr>${st?`<w:pStyle w:val="${st}"/>`:""}${o.num?'<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>':""}${o.after!=null?`<w:spacing w:after="${o.after}"/>`:""}</w:pPr>`:""}${parts.map(p=>wRun(p[0],p[1]||{})).join("")}</w:p>`}
const wLi=(parts)=>wP(parts,"ListBullet",{num:1});
function wTab(head,rows,w){const tot=9638;w=w||head.map(()=>Math.floor(tot/head.length));const cell=(t,j,h)=>`<w:tc><w:tcPr><w:tcW w:w="${w[j]}" w:type="dxa"/>${h?'<w:shd w:val="clear" w:color="auto" w:fill="DCE7FA"/>':""}</w:tcPr><w:p><w:pPr><w:spacing w:after="0"/>${j>0&&!h&&/^[\d.,% hmin]+$/.test(String(t))?'<w:jc w:val="right"/>':""}</w:pPr>${wRun(t,h?{b:1}:{})}</w:p></w:tc>`;
const b='<w:top w:val="single" w:sz="4" w:color="BFBFBF"/><w:left w:val="single" w:sz="4" w:color="BFBFBF"/><w:bottom w:val="single" w:sz="4" w:color="BFBFBF"/><w:right w:val="single" w:sz="4" w:color="BFBFBF"/><w:insideH w:val="single" w:sz="4" w:color="BFBFBF"/><w:insideV w:val="single" w:sz="4" w:color="BFBFBF"/>';
return`<w:tbl><w:tblPr><w:tblW w:w="${tot}" w:type="dxa"/><w:tblBorders>${b}</w:tblBorders><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${w.map(x=>`<w:gridCol w:w="${x}"/>`).join("")}</w:tblGrid><w:tr><w:trPr><w:tblHeader/></w:trPr>${head.map((h,j)=>cell(h,j,1)).join("")}</w:tr>${rows.map(r=>`<w:tr>${r.map((c,j)=>cell(c,j,0)).join("")}</w:tr>`).join("")}</w:tbl>${wP("","",{after:0})}`}
const WSTY=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="it-IT"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="60"/></w:pPr><w:rPr><w:b/><w:color w:val="1F3864"/><w:sz w:val="40"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="320" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="1F3864"/><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="40"/><w:ind w:left="360" w:hanging="360"/></w:pPr></w:style></w:styles>`;
const WNUM=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
function docx(body){const W='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const files=[["[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`],
["_rels/.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
["word/_rels/document.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`],
["word/styles.xml",WSTY],["word/numbering.xml",WNUM],
["word/document.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`]];
return zipStore(files)}
/* archivio ZIP senza compressione (formato richiesto dal .docx) */
const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRCT[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function zipStore(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;const d=new Date(),dt=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate(),tm=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1);
const h=(n,len)=>{const b=new Uint8Array(len);return{b,v:new DataView(b.buffer)}};
files.forEach(([name,txt])=>{const nb=enc.encode(name),data=enc.encode(txt),crc=crc32(data);
const L=h(0,30+nb.length);L.v.setUint32(0,0x04034b50,true);L.v.setUint16(4,20,true);L.v.setUint16(6,0x0800,true);L.v.setUint16(8,0,true);L.v.setUint16(10,tm,true);L.v.setUint16(12,dt,true);L.v.setUint32(14,crc,true);L.v.setUint32(18,data.length,true);L.v.setUint32(22,data.length,true);L.v.setUint16(26,nb.length,true);L.v.setUint16(28,0,true);L.b.set(nb,30);
const C=h(0,46+nb.length);C.v.setUint32(0,0x02014b50,true);C.v.setUint16(4,20,true);C.v.setUint16(6,20,true);C.v.setUint16(8,0x0800,true);C.v.setUint16(10,0,true);C.v.setUint16(12,tm,true);C.v.setUint16(14,dt,true);C.v.setUint32(16,crc,true);C.v.setUint32(20,data.length,true);C.v.setUint32(24,data.length,true);C.v.setUint16(28,nb.length,true);C.v.setUint32(42,off,true);C.b.set(nb,46);
parts.push(L.b,data);cen.push(C.b);off+=L.b.length+data.length});
const csz=cen.reduce((s,b)=>s+b.length,0);const E=h(0,22);E.v.setUint32(0,0x06054b50,true);E.v.setUint16(8,files.length,true);E.v.setUint16(10,files.length,true);E.v.setUint32(12,csz,true);E.v.setUint32(16,off,true);
return new Blob([...parts,...cen,E.b],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"})}

/* ---------- Relazione dello sprint ---------- */
function relBody(D){const p=S.people.find(x=>x.name==D.who)||{};const o=[];const H1=t=>o.push(wP(t,"Heading1")),H2=t=>o.push(wP(t,"Heading2")),T=(t,op)=>o.push(wP(Array.isArray(t)?t:[[t,op]]));
const st=id=>S.stories.find(x=>x.id==id)||{};const mm=t=>+t.minuti>0?fmtMin(t.minuti):"";
o.push(wP("Relazione dello sprint","Title"));
T([[D.who,{b:1,sz:28}],[p.role?"  ·  "+p.role:"",{c:"595959",sz:24}]]);
T(`Ciclo ${D.from?"dal "+d4(D.from)+" ":""}alla retrospettiva del ${d4(D.r)} · preparata il ${d4(TODAY)} con l'app Kaizen The Gustibus`,{c:"7F7F7F",sz:18,i:1});
H1("1. In sintesi");
const tMin=D.min(D.fatte),iMin=D.min(D.imp);
o.push(wTab(["Indicatore","Valore"],[["Attività fatte come responsabile",D.fatte.length],["Tempo registrato",fmtMin(tMin)],["Fatte entro la scadenza",D.conScad?Math.round(D.puntuali/D.conScad*100)+"% ("+D.puntuali+" su "+D.conScad+")":"—"],["Imprevisti",D.imp.length+(iMin?" · "+fmtMin(iMin):"")],["Attività di colleghi a cui hai partecipato",D.part],["Ancora aperte del ciclo",D.aperte.length],["Già in programma per i cicli successivi",D.dopo]],[6400,3238]));
const sm=D.fatte.filter(t=>t.minuti==null||t.minuti==="").length;if(sm)T(`Per ${sm} attività su ${D.fatte.length} non sono stati indicati i minuti: il tempo reale è più alto.`,{i:1,c:"7F7F7F",sz:20});
H1("2. Attività svolte per storia");
const ks=Object.keys(D.storie).sort((a,b)=>D.storie[b].length-D.storie[a].length);
if(!ks.length)T("Nessuna attività di storia chiusa in questo ciclo.",{i:1});
ks.forEach(k=>{const s=st(k),a=D.storie[k];H2(`${k} – ${s.title||""}  (${a.length} ${a.length==1?"attività":"attività"}${D.min(a)?", "+fmtMin(D.min(a)):""})`);a.forEach(t=>o.push(wLi([[t.desc,{b:1}],[`  ·  fatta il ${d4(t.done)}${mm(t)?" · "+mm(t):""}${t.migliorabile=="SI"?" · migliorabile":""}`,{c:"595959"}]])))});
if(D.chiuse&&D.chiuse.length){H2("Storie chiuse in questo ciclo");D.chiuse.forEach(s=>{T([[s.id+" – "+s.title,{b:1}],[s.esito_ris?"  ·  obiettivo "+s.esito_ris:"",{c:s.esito_ris=="raggiunto"?"2E7D32":s.esito_ris=="non raggiunto"?"C62828":"B36B00",b:1}]]);String(s.esito||"Esito non scritto.").split("\n").forEach(l=>{if(l.trim())T(l.trim(),s.esito?{}:{i:1,c:"7F7F7F"})})})}
H1("3. Imprevisti");
if(!D.imp.length)T("Nessun imprevisto registrato in questo ciclo.",{i:1});else{T(`${D.imp.length} imprevisti${iMin?", per un totale di "+fmtMin(iMin):""}.`);o.push(wTab(["Imprevisto","Fatto il","Tempo"],D.imp.map(t=>[t.desc,d4(t.done),mm(t)||"—"]),[6638,1500,1500]))}
H1("4. Tempo per tipo di attività");
const tp=Object.entries(D.tipi).sort((a,b)=>b[1].min-a[1].min||b[1].n-a[1].n);
if(!tp.length)T("Nessuna attività fatta in questo ciclo.",{i:1});else o.push(wTab(["Tipo","Attività","Tempo","Quota del tempo"],tp.map(([k,v])=>[k,v.n,fmtMin(v.min),tMin?Math.round(v.min/tMin*100)+"%":"—"]),[3838,1600,2000,2200]));
H1("5. Collaborazione con i colleghi");
T("Task del ciclo in cui hai coinvolto altre persone, e quelli in cui ti hanno coinvolto.");
o.push(wTab(["Ho coinvolto","Task"],D.hoC.length?D.hoC:[["Nessuno","—"]],[6400,3238]));
o.push(wTab(["Sono stato coinvolto da","Task"],D.daC.length?D.daC:[["Nessuno","—"]],[6400,3238]));
H1("6. Migliorabili e delegabili");
if(!D.mig.length&&!D.del.length)T("Nessuna attività segnata come migliorabile o delegabile.",{i:1});
D.mig.forEach(t=>o.push(wLi([["Migliorabile: ",{b:1}],[t.desc+(mm(t)?" ("+mm(t)+")":"")]])));
D.del.filter(t=>t.migliorabile!="SI").forEach(t=>o.push(wLi([["Delegabile: ",{b:1}],[t.desc]])));
D.mig.filter(t=>(t.chi_poteva||"").trim()&&t.chi_poteva.trim()!=D.who).forEach(t=>o.push(wLi([["Poteva farlo: ",{b:1}],[t.chi_poteva+" – "+t.desc]])));
H1("7. Ancora aperte");
if(!D.aperte.length)T("Tutte le attività previste nel ciclo sono state chiuse.",{i:1});else o.push(wTab(["Attività","Storia","Scadenza"],D.aperte.map(t=>[t.desc,t.story||"Imprevisto",d4(t.due)+(t.due<TODAY?" (scaduta)":"")]),[5638,1800,2200]));
H1("8. Le mie riflessioni");
[["Cosa è andato bene"],["Cosa migliorare"],["Cosa mi serve dagli altri"]].forEach(([q])=>{H2(q);T("Scrivi qui…",{c:"A6A6A6",i:1});T("");});
return o.join("")}
function relDownload(r,who){if(!ME)return;if(!(isAdm())&&who!=ME.name){toast("Solo gli amministratori possono scaricare la relazione di altre persone.");return}
const D=relDati(r,who);if(!D.fatte.length&&!D.aperte.length&&!D.hoC.length&&!D.daC.length){toast("Nessuna attività di "+who+" in questo ciclo.");return}
const blob=docx(relBody(D));const name=("Relazione_sprint_"+r+"_"+who).replace(/[^A-Za-z0-9_-]+/g,"_")+".docx";
const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);toast("Relazione scaricata: "+name)}
function relBox(r){if(!ME)return"";const opts=isAdm()?active():[ME.name];
return`<div class="xpbox"><b>Relazione dello sprint (Word)</b><span class="off">Prepara il documento Word con le attività del ciclo: in sintesi, per storia, imprevisti, tempo per tipo, collaborazione con i colleghi, migliorabili e ancora aperte. In fondo ci sono le tre domande da completare a mano.</span><div class="xprow"><select id="rlw" aria-label="Persona">${opts.map(n=>`<option value="${esc(n)}"${n==ME.name?" selected":""}>${n==ME.name?"La mia relazione ("+esc(n)+")":esc(n)}</option>`).join("")}</select><button type="button" class="btn p" id="rlgo">Scarica la relazione</button></div></div>`}

/* ---------- Mappa degli incroci (solo amministratori) ---------- */
function mappaBox(r){if(!(isAdm()))return"";const X=incroci(r);const R0=Object.keys(X.da).sort((a,b)=>X.da[b]-X.da[a]),C0=Object.keys(X.a).sort((a,b)=>X.a[b]-X.a[a]);
const tot=Object.values(X.coppie).reduce((s,n)=>s+n,0);if(!tot)return`<h3 class="rh">Chi ha coinvolto chi</h3><p class="note">Nessun task condiviso in questo ciclo.</p>`;
const mx=Math.max(...Object.values(X.coppie));const ab=n=>n.split(" ").map((w,i)=>i?w[0]+".":w).join(" ");
const silenti=active().filter(n=>!X.da[n]&&X.a[n]);
return`<h3 class="rh">Chi ha coinvolto chi <span class="off" style="font-weight:400;font-size:13px">· solo amministratori</span></h3><p class="note" style="margin-top:0">Righe: chi ha creato il task e ha coinvolto altri. Colonne: chi è stato coinvolto. Il numero è quanti task del ciclo hanno in comune.</p>
<div class="scroll"><table class="mx"><thead><tr><th class="mr">ha coinvolto ↓</th>${C0.map(c=>`<th class="mc" title="${esc(c)}"><span>${esc(ab(c))}</span></th>`).join("")}<th class="mc"><span>totale</span></th></tr></thead><tbody>
${R0.map(rw=>`<tr><th class="mr">${esc(rw)}</th>${C0.map(c=>{const n=X.coppie[rw+"|"+c]||0;if(rw==c)return'<td class="me"></td>';if(!n)return'<td class="z">·</td>';const a=0.14+0.86*n/mx;return`<td class="mxc" data-mx="b" data-mxr="${esc(r)}" data-mxa="${esc(rw)}" data-mxb="${esc(c)}" title="${esc(rw)} ha coinvolto ${esc(c)} in ${n} task · tocca per vederli" style="background:rgba(37,125,224,${a.toFixed(2)});color:${a>0.55?"#fff":"var(--ink)"}">${n}</td>`}).join("")}<td class="tt">${X.da[rw]}</td></tr>`).join("")}
<tr><th class="mr off">coinvolto in</th>${C0.map(c=>`<td class="tt">${X.a[c]}</td>`).join("")}<td class="tt">${tot}</td></tr></tbody></table></div>
${silenti.length?`<p class="note">Coinvolti ma non hanno mai coinvolto altri: ${silenti.map(esc).join(", ")}.</p>`:""}`}

/* ---------- Tempi, punti e capacità ---------- */
function tempiDi(p,r){const d=S.tasks.filter(t=>t.owner==p&&t.status=="fatta"&&t.done&&cyc(t.done)==r);const cm=d.filter(t=>+t.minuti>0);
const min=cm.reduce((a,t)=>a+(+t.minuti),0);const fr={};cm.forEach(t=>{fr[+t.minuti]=(fr[+t.minuti]||0)+1});const top=Object.entries(fr).sort((a,b)=>b[1]-a[1])[0];
const pp=d.filter(t=>+t.punti>0&&+t.minuti>0);const pt=pp.reduce((a,t)=>a+(+t.punti),0),ptm=pp.reduce((a,t)=>a+(+t.minuti),0);
return{n:d.length,conT:cm.length,min,ore:min/60,cap:capOf(p,r),topV:top?+top[0]:null,topN:top?top[1]:0,punti:d.reduce((a,t)=>a+(+t.punti||0),0),mpp:pt?ptm/pt:null}}
/* barra del tempo registrato rispetto alla capacità (scheda Andamento) */
function capBar(p,r){if(!p||!r)return"";const T=tempiDi(p,r),pc=T.cap?Math.round(T.ore/T.cap*100):0;
if(T.cap===0)return`<div class="capbar"><div class="caprow"><b>Tempo registrato nel ciclo</b><span>${fmtMin(T.min)} · non valutato (capacità 0)</span></div></div>`;
return`<div class="capbar"><div class="caprow"><b>Tempo registrato nel ciclo</b><span>${fmtMin(T.min)} su ${String(T.cap).replace(".",",")} h di capacità · ${pc}%</span></div><div class="bar"><i class="${pc>110?"ko":""}" style="width:${Math.min(100,pc)}%"></i></div>${T.n>T.conT?`<p class="note" style="margin:4px 0 0">${T.n-T.conT} attività fatte senza tempo.</p>`:""}</div>`}
/* tabella per gli amministratori nelle Retrospettive */
function tempiBox(r){if(!(isAdm()))return"";const rs=R(),nx=rs[rs.indexOf(r)+1]||"";
const nv0=p=>capOf(p,r)===0||(nx&&capOf(p,nx)===0);const rows=active().map(p=>[p,tempiDi(p,r)]).filter(([p,T])=>T.n).sort((a,b)=>(nv0(a[0])?1:0)-(nv0(b[0])?1:0));if(!rows.length)return"";
const pct=(a,b)=>b?Math.round(a/b*100)+"%":"—";
return`<h3 class="rh">Tempi, punti e capacità <span class="off" style="font-weight:400;font-size:13px">· solo amministratori</span></h3><p class="note" style="margin-top:0">Ore registrate rispetto alla capacità del ciclo, affidabilità dei tempi e minuti per punto di stima.${nx?" Nell'ultima colonna fissate la capacità del ciclo che si chiude il "+itY(nx)+".":""}</p>
<div class="scroll"><table class="tmp"><thead><tr><th>Persona</th><th style="text-align:right">Fatte</th><th style="text-align:right">Con tempo</th><th style="text-align:right">Valore più usato</th><th style="text-align:right">Ore / capacità</th><th style="text-align:right">Punti</th><th style="text-align:right">Min. per punto</th>${nx?'<th style="text-align:right">Capacità prossimo ciclo (h)</th>':""}</tr></thead><tbody>
${rows.map(([p,T])=>{const inp=nx?`<td class="n"><input type="number" class="capin" data-cap="${esc(p)}" data-capr="${nx}" min="0" max="200" step="0.5" value="${capOf(p,nx)}" style="width:70px;text-align:right"></td>`:"";
/* v2.22: capacità 0 (in questo ciclo o dal prossimo) = la persona non viene valutata: riga vuota, niente rosso */
if(T.cap===0||(nx&&capOf(p,nx)===0))return`<tr class="nv0"><td>${esc(p)}</td><td class="n off" colspan="6" style="text-align:center">non valutato · capacità 0</td>${inp}</tr>`;
const same=T.conT>=4&&T.topN/T.conT>=0.6;const sat=T.cap?T.ore/T.cap:0;return`<tr><td>${esc(p)}</td><td class="n">${T.n}</td><td class="n${T.conT<T.n?" late-t":""}">${pct(T.conT,T.n)}</td><td class="n${same?" late-t":""}" title="${same?"Quasi sempre lo stesso valore: i tempi potrebbero non essere reali":""}">${T.topV!=null?fmtMin(T.topV)+" · "+pct(T.topN,T.conT):"—"}</td><td class="n${sat>1.1||sat<0.5?" late-t":""}">${String(Math.round(T.ore*10)/10).replace(".",",")} / ${String(T.cap).replace(".",",")} h</td><td class="n">${T.punti||"—"}</td><td class="n">${T.mpp?Math.round(T.mpp):"—"}</td>${inp}</tr>`}).join("")}</tbody></table></div>
<p class="note">In rosso: meno tempi del numero di attività, lo stesso valore usato in più del 60% dei casi, ore oltre il 110% o sotto il 50% della capacità. Con capacità 0 la persona non viene valutata: la sua riga resta vuota. Alzate o abbassate la capacità solo dopo averne parlato in retrospettiva.</p>`}
async function capSave(inp){const p=inp.dataset.cap,r=inp.dataset.capr,v=Math.round(+String(inp.value).replace(",",".")*2)/2;if(!(v>=0&&v<=200)){toast("Capacità non valida (da 0 a 200 ore).");return}
const row={persona:p,retro:r,ore:v,updated_by:ME&&ME.email||null};try{const res=await sb.from("capacita").upsert(row);if(res&&res.error)throw res.error;S.cap=(S.cap||[]).filter(c=>!(c.persona==p&&c.retro==r)).concat([{persona:p,retro:r,ore:v}]);toast(v===0?`${p} non verrà valutato dal ciclo del ${itY(r)} (capacità 0)`:`Capacità di ${p} per il ciclo del ${itY(r)}: ${String(v).replace(".",",")} h`);draw()}catch(e){toast("Capacità non salvata: "+(e.message||e))}}

/* ---------- Matrice RACI: categorie e referenti (scheda Persone) ---------- */
function raciBox(){const cs=S.cat||[];if(!cs.length&&!(isAdm()))return"";const adm=isAdm(),rcOn=typeof raciDi=="function"&&(S.raci||[]).some(x=>x.lettera!="A");const aree=[...new Set(cs.map(c=>c.area))];
return`<h3 class="rh" id="raci">Matrice RACI: attività e referenti</h3><p class="note" style="margin-top:0">Le attività sono le categorie dei task. Il referente (A) viene aggiunto tra le persone coinvolte quando si sceglie l'attività.${rcOn?" Per ogni attività sono indicati anche chi esegue (R), chi va consultato prima (C) e chi va informato dopo (I): R, C e I si aggiornano dal file della Matrice.":""}${adm?" Le modifiche si salvano subito.":" La modificano gli amministratori."}</p>
<div class="racisrch"><input type="search" id="raciQ" placeholder="🔍 Cerca attività o nominativo" value="${esc(V.raciQ||"")}" aria-label="Cerca nella Matrice RACI"><select id="raciRf" aria-label="Filtra per nominativo"><option value="">Tutti i nominativi</option>${[...new Set((S.raci||[]).map(x=>x.persona))].sort((a,b)=>a.localeCompare(b,"it")).map(n=>`<option${V.raciRf==n?" selected":""}>${esc(n)}</option>`).join("")}<option value="__none"${V.raciRf=="__none"?" selected":""}>Senza referente</option></select><button type="button" class="btn sm" id="raciPdf" title="Sceglie il formato (A4 o A3) e apre la Matrice pronta da stampare o salvare in PDF">📄 Stampa / PDF</button><span class="off" id="raciN"></span></div>
<div class="scroll"><table class="raci"><thead><tr><th>Attività</th><th>Referente (A)</th>${rcOn?"<th>Esegue (R)</th><th>Consultati (C)</th><th>Informati (I)</th>":""}${adm?"<th>Attiva</th>":""}</tr></thead><tbody>
${aree.map(a=>`<tr class="sec" data-rarea="${esc(a)}"><td colspan="${(adm?3:2)+(rcOn?3:0)}"><b>${esc(a)}</b></td></tr>`+cs.filter(c=>c.area==a).map(c=>{const r=refOf(c.nome);return`<tr data-rcid="${esc(c.id)}" data-rarea="${esc(a)}"${c.attiva?"":' class="off"'}><td><span class="racilet" hidden></span>${adm?`<input class="raciN" data-cid="${esc(c.id)}" value="${esc(c.nome)}" aria-label="Nome dell'attività">`:esc(c.nome)}</td><td>${adm?`<select class="raciR" data-cid="${esc(c.id)}" aria-label="Referente"><option value="">—</option>${active().map(n=>`<option${n==r?" selected":""}>${esc(n)}</option>`).join("")}</select>`:esc(r||"—")}</td>${rcOn?["R","C","I"].map(l=>`<td class="rcx">${raciDi(c.id,l).map(esc).join(", ")||"·"}</td>`).join(""):""}${adm?`<td class="raciact"><input type="checkbox" class="raciA" data-cid="${esc(c.id)}"${c.attiva?" checked":""} aria-label="Attiva"> <button type="button" class="alx" data-raed="${esc(c.id)}" aria-label="Modifica ${esc(c.nome)}">✏️ Modifica</button></td>`:""}</tr>`}).join("")).join("")}
</tbody></table></div>
${adm?`<div class="xpbox"><button type="button" class="btn p" id="rnGo">+ Nuova attività</button> <span class="off">Area, nome e chi fa cosa (A/R/C/I) in un solo passaggio.</span></div>`:""}`}
async function raciSave(el){if(!(isAdm()))return;const id=el.dataset.cid,c=(S.cat||[]).find(x=>x.id==id);if(!c)return;const by=ME.email||null;
try{if(el.classList.contains("raciR")){const v=el.value;const L=raciLettere(id);Object.keys(L).forEach(n=>{if(L[n]=="A")delete L[n];else if(L[n]=="AR")L[n]="R"});if(v)L[v]=raciHa(L[v],"R")?"AR":"A";await raciScrivi(id,L);toast(v?`Referente di “${c.nome}”: ${v}`:`“${c.nome}” è senza referente`)}
else if(el.classList.contains("raciA")){const r=await sb.from("categorie").update({attiva:el.checked,updated_by:by}).eq("id",id);if(r&&r.error)throw r.error;c.attiva=el.checked;toast(`“${c.nome}” ${c.attiva?"attiva":"disattivata: non compare più nella tendina"}`)}
else if(el.classList.contains("raciN")){const v=el.value.trim();if(!v||v==c.nome){el.value=c.nome;return}if((S.cat||[]).some(x=>x!==c&&x.nome.toLowerCase()==v.toLowerCase())){toast("Esiste già un'attività con questo nome.");el.value=c.nome;return}const r=await sb.from("categorie").update({nome:v,updated_by:by}).eq("id",id);if(r&&r.error)throw r.error;const old=c.nome;c.nome=v;S.tasks.forEach(t=>{if(t.categoria==old)t.categoria=v});save();toast(`Attività rinominata: “${v}”`)}}
catch(e){toast("Modifica non salvata: "+(e.message||e));draw()}}
async function raciAdd(){raciNew()}
/* v2.29 · Nuova attività della Matrice in una finestra: area, nome e, per ogni persona, la lettera A/R/C/I */
function raciNew(){if(!isAdm())return;const aree=[...new Set((S.cat||[]).map(x=>x.area))];
  openDlg(`<h3>Nuova attività della Matrice RACI</h3><div class="f">
<div><label for="rwA">Area</label><select id="rwA">${aree.map(a=>`<option${a==V.raciNewArea?" selected":""}>${esc(a)}</option>`).join("")}<option value="__new">➕ Nuova area…</option></select><input id="rwAn" placeholder="Nome della nuova area" hidden style="margin-top:6px"></div>
<div><label for="rwN">Attività</label><input id="rwN" required placeholder="Es. Ordini al fornitore del pane"></div>
${raciGrid(null)}
<div><label class="chk"><input type="checkbox" id="rwOn" checked> Attiva (compare nella tendina dei task)</label></div>
</div><div class="acts"><button type="button" class="btn" id="cx">Annulla</button><button class="btn p">Aggiungi</button></div>`,
  ()=>{const area=$("rwA").value=="__new"?$("rwAn").value.trim():$("rwA").value,nome=$("rwN").value.trim(),lett=raciGridRead(document),on=$("rwOn").checked;
    if(!area||!nome){toast("Scrivi area e nome dell'attività.");return false}
    if((S.cat||[]).some(x=>x.nome.toLowerCase()==nome.toLowerCase())){toast("Esiste già un'attività con questo nome.");return false}
    if(!raciGridA(lett)&&!confirm("Non hai indicato il referente (A). Aggiungere lo stesso l'attività?"))return false;
    V.raciNewArea=area;raciNewSave({area,nome,lett,on})},
  f=>{$("cx").onclick=()=>$("dlg").close();raciGridBind(f);$("rwA").onchange=()=>{$("rwAn").hidden=$("rwA").value!="__new";if(!$("rwAn").hidden)$("rwAn").focus()};setTimeout(()=>$("rwN").focus(),50)})}
async function raciNewSave(v){const n=Math.max(0,...(S.cat||[]).map(c=>+String(c.id).replace(/\D/g,"")||0))+1,id="C"+String(n).padStart(2,"0");
  const row={id,area:v.area,nome:v.nome,ordine:Math.max(...(S.cat||[]).filter(c=>c.area==v.area).map(c=>c.ordine),0)+1,attiva:v.on,updated_by:ME.email||null};
  try{const r=await sb.from("categorie").insert(row);if(r&&r.error)throw r.error;(S.cat=S.cat||[]).push(row);S.cat.sort((a,b)=>a.area==b.area?a.ordine-b.ordine:0);
    await raciScrivi(id,v.lett);const k=Object.keys(v.lett).length;toast(`Aggiunta “${v.nome}”`+(k?` con ${k} ${k==1?"persona":"persone"} nella Matrice`:""));draw()}
  catch(e){toast("Attività non aggiunta: "+(e.message||e));draw()}}
/* griglia persone × lettere: una lettera per persona, un solo referente (A) */
const RACI_L=[["A","Referente: decide e risponde"],["AR","Referente che esegue anche (A e R)"],["R","Esegue"],["C","Va consultato prima"],["I","Va informato"]];
function raciLettere(cid){const o={};(S.raci||[]).filter(x=>x.categoria==cid).forEach(x=>o[x.persona]=x.lettera);return o}
function raciGrid(cid){const L=cid?raciLettere(cid):{},P=active().filter(n=>n!="Tutti");Object.keys(L).forEach(n=>{if(!P.includes(n))P.push(n)});
  return`<div class="w rgrid"><label>Chi fa cosa per questa attività</label><p class="note" style="margin:0 0 6px">Tocca una lettera per ogni persona; tocca di nuovo per toglierla. <b>A</b> referente (uno solo) · <b>A/R</b> referente che esegue anche · <b>R</b> esegue · <b>C</b> consultato · <b>I</b> informato.</p><div class="rgl">${P.map(n=>`<div class="rgr" data-rgp="${esc(n)}"><span class="rgn">${esc(n)}</span><span class="rgb" role="group" aria-label="Lettera per ${esc(n)}">${RACI_L.map(([l,t])=>`<button type="button" class="rgk${L[n]==l?" on":""}" data-rgl="${l}" title="${esc(t)}" aria-pressed="${L[n]==l}" aria-label="${l=="AR"?"A/R":l} – ${esc(t)} per ${esc(n)}">${l=="AR"?"A/R":l}</button>`).join("")}</span></div>`).join("")}</div></div>`}
function raciGridBind(f){f.querySelectorAll(".rgk").forEach(b=>b.onclick=()=>{const riga=b.closest(".rgr"),on=!b.classList.contains("on");
  riga.querySelectorAll(".rgk").forEach(x=>{x.classList.remove("on");x.setAttribute("aria-pressed","false")});
  if(on){if(b.dataset.rgl=="A"||b.dataset.rgl=="AR")f.querySelectorAll('.rgk.on[data-rgl="A"],.rgk.on[data-rgl="AR"]').forEach(x=>{x.classList.remove("on");x.setAttribute("aria-pressed","false")});b.classList.add("on");b.setAttribute("aria-pressed","true")}})}
function raciGridRead(f){const o={};f.querySelectorAll(".rgr").forEach(r=>{const b=r.querySelector(".rgk.on");if(b)o[r.dataset.rgp]=b.dataset.rgl});return o}
const raciGridA=L=>Object.keys(L).find(n=>raciHa(L[n],"A"))||"";
function raciGridDiv(cid,L){const o=raciLettere(cid),k=new Set(Object.keys(o).concat(Object.keys(L)));return[...k].some(n=>o[n]!=L[n])}
async function raciScrivi(cid,L){let r=await sb.from("raci").delete().eq("categoria",cid);if(r&&r.error)throw r.error;
  const rows=Object.keys(L).map(n=>({categoria:cid,persona:n,lettera:L[n]}));if(rows.length){r=await sb.from("raci").insert(rows);if(r&&r.error)throw r.error}
  S.raci=(S.raci||[]).filter(x=>x.categoria!=cid).concat(rows)}
/* tempo per area della RACI nel ciclo (Retrospettive, amministratori) */
function areaBox(r){if(!(isAdm())||!(S.cat||[]).length)return"";const d=S.tasks.filter(t=>t.status=="fatta"&&t.done&&cyc(t.done)==r);const A={};
d.forEach(t=>{const c=catDi(t.categoria),k=c?c.area:"Senza attività della Matrice";A[k]=A[k]||{n:0,min:0,ref:{}};A[k].n++;A[k].min+=+t.minuti||0});
const rows=Object.entries(A).sort((a,b)=>b[1].min-a[1].min||b[1].n-a[1].n);if(!rows.length)return"";const tot=rows.reduce((s,[k,v])=>s+v.min,0);
return`<h3 class="rh">Tempo per area della Matrice RACI <span class="off" style="font-weight:400;font-size:13px">· solo amministratori</span></h3><div class="scroll"><table class="tmp"><thead><tr><th>Area</th><th style="text-align:right">Attività fatte</th><th style="text-align:right">Tempo</th><th style="text-align:right">Quota</th></tr></thead><tbody>${rows.map(([k,v])=>`<tr><td>${esc(k)}</td><td class="n">${v.n}</td><td class="n">${fmtMin(v.min)}</td><td class="n">${tot?Math.round(v.min/tot*100)+"%":"—"}</td></tr>`).join("")}</tbody></table></div>`}

/* v2.9 · modifica completa di una riga della Matrice RACI: area, nome, referente, attiva; eliminazione se non usata */
function raciEdit(id){if(!isAdm())return;const c=(S.cat||[]).find(x=>x.id==id);if(!c)return;const aree=[...new Set((S.cat||[]).map(x=>x.area))],r=refOf(c.nome)||"";
  const usi=S.tasks.filter(t=>t.categoria==c.nome).length;
  let L=raciOrd().filter(raciMatch);if(!L.some(x=>x.id==c.id))L=[c];const pos=L.findIndex(x=>x.id==c.id),prev=L[pos-1],next=L[pos+1];
  openDlg(`<h3>Modifica attività della Matrice RACI</h3>${L.length>1?`<div class="ranav"><button type="button" class="btn sm" id="raPrev"${prev?"":" disabled"} title="${prev?esc(prev.nome):""}" aria-label="Attività precedente">▲</button><span class="off">${pos+1} di ${L.length}${raciFiltro()?" trovate":""} · ${esc(c.area)}</span><button type="button" class="btn sm" id="raNext"${next?"":" disabled"} title="${next?esc(next.nome):""}" aria-label="Attività successiva">▼</button></div>`:""}<div class="f">
<div><label for="reA">Area</label><select id="reA">${aree.map(a=>`<option${a==c.area?" selected":""}>${esc(a)}</option>`).join("")}<option value="__new">➕ Nuova area…</option></select><input id="reAn" placeholder="Nome della nuova area" hidden style="margin-top:6px"></div>
<div><label for="reN">Attività</label><input id="reN" value="${esc(c.nome)}" required></div>
${raciGrid(c.id)}
<div><label class="chk"><input type="checkbox" id="reOn"${c.attiva?" checked":""}> Attiva (compare nella tendina dei task)</label></div>
<p class="note" style="margin:0">Usata da ${usi} task. ${usi?"Cambiando il nome si aggiornano anche quelli.":"Non è usata: si può eliminare."}</p>
</div><div class="acts">${usi?"":'<button type="button" class="btn" id="reDel" style="margin-right:auto;color:#c0392b">Elimina</button>'}<button type="button" class="btn" id="cx">Annulla</button><button class="btn p">Salva</button></div>`,
  ()=>{const area=$("reA").value=="__new"?$("reAn").value.trim():$("reA").value,nome=$("reN").value.trim(),lett=raciGridRead(document),ref=raciGridA(lett),on=$("reOn").checked;
    if(!area||!nome){toast("Scrivi area e nome dell'attività.");return false}
    if((S.cat||[]).some(x=>x!==c&&x.nome.toLowerCase()==nome.toLowerCase())){toast("Esiste già un'attività con questo nome.");return false}
    raciEditSave(c,{area,nome,ref,on,lett});},
  f=>{$("cx").onclick=()=>$("dlg").close();raciGridBind(f);
    const vai=async x=>{if(!x)return;const area=$("reA").value=="__new"?$("reAn").value.trim():$("reA").value,nome=$("reN").value.trim(),lett=raciGridRead(document),ref=raciGridA(lett),on=$("reOn").checked;
      const cambiato=area!=c.area||nome!=c.nome||raciGridDiv(c.id,lett)||on!=c.attiva;
      if(cambiato){if(!area||!nome){toast("Scrivi area e nome dell'attività.");return}if((S.cat||[]).some(y=>y!==c&&y.nome.toLowerCase()==nome.toLowerCase())){toast("Esiste già un'attività con questo nome.");return}await raciEditSave(c,{area,nome,ref,on,lett})}
      raciEdit(x.id)};
    if($("raPrev")){$("raPrev").onclick=()=>vai(prev);$("raNext").onclick=()=>vai(next)}$("reA").onchange=()=>{$("reAn").hidden=$("reA").value!="__new";if(!$("reAn").hidden)$("reAn").focus()};
    const d=$("reDel");if(d)d.onclick=()=>raciDel(c)})}
async function raciEditSave(c,v){const by=ME.email||null,old=c.nome,oldRef=refOf(old)||"";
  try{const ch={};if(v.area!=c.area){ch.area=v.area;ch.ordine=Math.max(0,...(S.cat||[]).filter(x=>x.area==v.area).map(x=>x.ordine||0))+1}if(v.nome!=c.nome)ch.nome=v.nome;if(v.on!=c.attiva)ch.attiva=v.on;
    if(Object.keys(ch).length){const r=await sb.from("categorie").update(Object.assign({updated_by:by},ch)).eq("id",c.id);if(r&&r.error)throw r.error;Object.assign(c,ch)}
    if(v.nome!=old){S.tasks.forEach(t=>{if(t.categoria==old)t.categoria=v.nome});save()}
    if(v.lett?raciGridDiv(c.id,v.lett):v.ref!=oldRef)await raciScrivi(c.id,v.lett||Object.assign(raciLettere(c.id),{}));
    S.cat.sort((a,b)=>a.area==b.area?(a.ordine||0)-(b.ordine||0):0);toast(`Attività “${v.nome}” aggiornata.`);draw()}
  catch(e){toast("Modifica non salvata: "+(e.message||e));draw()}}
async function raciDel(c){if(S.tasks.some(t=>t.categoria==c.nome)){toast("È usata da alcuni task: disattivala invece di eliminarla.");return}
  if(!confirm(`Eliminare l'attività “${c.nome}” dalla Matrice RACI?\nNon è usata da nessun task.`))return;
  try{const r=await sb.from("categorie").delete().eq("id",c.id);if(r&&r.error)throw r.error;S.cat=S.cat.filter(x=>x.id!=c.id);S.raci=(S.raci||[]).filter(x=>x.categoria!=c.id);$("dlg").close();toast(`Attività “${c.nome}” eliminata.`);draw()}
  catch(e){toast("Attività non eliminata: "+(e.message||e))}}
document.addEventListener("click",e=>{const b=e.target.closest("[data-raed]");if(b){e.preventDefault();raciEdit(b.dataset.raed)}});
/* ordine di visualizzazione della Matrice (per area, come in tabella) */
function raciOrd(){const cs=S.cat||[],aree=[...new Set(cs.map(c=>c.area))];return aree.flatMap(a=>cs.filter(c=>c.area==a))}
/* ricerca nella Matrice RACI: parte del nome dell'attività o di una persona, e/o un nominativo scelto */
const raciNorm=x=>String(x||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const raciFiltro=()=>!!((V.raciQ||"").trim()||V.raciRf);
/* v2.29: il nominativo scelto trova le attività dove la persona ha una lettera qualsiasi (A, R, C o I); la ricerca a parole guarda anche tutte le persone della riga */
const raciLetDi=(c,n)=>((S.raci||[]).find(x=>x.categoria==c.id&&x.persona==n)||{}).lettera||"";
function raciMatch(c){const q=raciNorm((V.raciQ||"").trim()),r=refOf(c.nome)||"",pers=(S.raci||[]).filter(x=>x.categoria==c.id).map(x=>x.persona);
  if(V.raciRf=="__none"&&r)return false;if(V.raciRf&&V.raciRf!="__none"&&!raciLetDi(c,V.raciRf))return false;
  if(!q)return true;return q.split(/\s+/).every(w=>raciNorm(c.nome).includes(w)||raciNorm(c.area).includes(w)||pers.some(n=>raciNorm(n).includes(w)))}
function raciApply(){const rows=[...document.querySelectorAll("table.raci tr[data-rcid]")];if(!rows.length)return;let n=0;const vis={};
  const P=V.raciRf&&V.raciRf!="__none"?V.raciRf:"",cnt={};
  rows.forEach(tr=>{const c=(S.cat||[]).find(x=>x.id==tr.dataset.rcid);const ok=c&&raciMatch(c);tr.hidden=!ok;if(ok){n++;vis[tr.dataset.rarea]=1}
    const sp=tr.querySelector(".racilet");if(sp){const l=ok&&P?raciLetDi(c,P):"";sp.textContent=l=="AR"?"A/R":l;sp.hidden=!l;sp.title=l?P+": "+({A:"referente",AR:"referente che esegue anche",R:"esegue",C:"va consultato",I:"va informato"})[l]:"";if(l)cnt[l]=(cnt[l]||0)+1}});
  document.querySelectorAll("table.raci tr.sec").forEach(tr=>tr.hidden=!vis[tr.dataset.rarea]);
  const el=$("raciN");if(el)el.textContent=raciFiltro()?(n?`${n} ${n==1?"attività trovata":"attività trovate"}${P?" · "+P+": "+["A","AR","R","C","I"].filter(l=>cnt[l]).map(l=>cnt[l]+" "+(l=="AR"?"A/R":l)).join(", "):""}${n>1&&isAdm()?" · apri ✏️ Modifica e scorri con ▲ ▼":""}`:"Nessuna attività trovata"):""}
document.addEventListener("input",e=>{if(e.target&&e.target.id=="raciQ"){V.raciQ=e.target.value;raciApply()}});
document.addEventListener("change",e=>{if(e.target&&e.target.id=="raciRf"){V.raciRf=e.target.value;raciApply()}});

/* v2.29 · Matrice RACI in PDF: si apre una pagina pronta da stampare; "Salva come PDF" (computer) o Condividi › Stampa › PDF (telefono) */
function raciPdfHtml(fmt){fmt=fmt=="A3"?"A3":"A4";const cs=(S.cat||[]).filter(c=>c.attiva),aree=[...new Set(cs.map(c=>c.area))],L=(c,l)=>raciDi(c.id,l).join(", ");
  const oggi=it4(TODAY),per={};(S.raci||[]).forEach(x=>{const c=cs.find(y=>y.id==x.categoria);if(c)(per[x.persona]=per[x.persona]||[]).push([x.lettera,c])});
  const tab=aree.map(a=>`<tr class="ar"><td colspan="5">${esc(a)}</td></tr>`+cs.filter(c=>c.area==a).map(c=>`<tr><td>${esc(c.nome)}</td><td class="a">${esc(L(c,"A"))||"—"}</td><td>${esc(L(c,"R"))}</td><td>${esc(L(c,"C"))}</td><td>${esc(L(c,"I"))}</td></tr>`).join("")).join("");
  const ord={A:0,AR:0,R:1,C:2,I:3},nomi={A:"Referente",AR:"Referente che esegue",R:"Esegue",C:"Consultato",I:"Informato"};
  const pp=Object.keys(per).sort((a,b)=>a.localeCompare(b,"it")).map(n=>`<div class="pp"><h3>${esc(n)}</h3><ul>${per[n].sort((x,y)=>ord[x[0]]-ord[y[0]]||x[1].nome.localeCompare(y[1].nome,"it")).map(([l,c])=>`<li><b class="l">${l=="AR"?"A/R":l}</b> ${esc(c.nome)} <span class="g">· ${esc(c.area)} · ${nomi[l]}</span></li>`).join("")}</ul></div>`).join("");
  return`<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Matrice RACI The Gustibus – ${oggi}</title><style>
@page{size:${fmt} landscape;margin:${fmt=="A3"?"15mm":"12mm"}}body{font-family:Arial,Helvetica,sans-serif;font-size:${fmt=="A3"?"13pt":"10.5pt"};color:#14202f;margin:0}
h1{font-size:${fmt=="A3"?"22pt":"17pt"};margin:0 0 2px}h2{font-size:${fmt=="A3"?"16pt":"13pt"};margin:18px 0 6px;color:#1f3864}.sub{color:#5b6676;margin:0 0 8px}
.leg{margin:0 0 10px;font-size:10pt}.leg b{display:inline-block;width:18px;text-align:center;background:#1f3864;color:#fff;border-radius:3px;margin:0 3px 0 10px}
table{width:100%;border-collapse:collapse}th,td{border:1px solid #c9d1dc;padding:4px 6px;vertical-align:top;text-align:left}th{background:#1f3864;color:#fff;font-size:10pt}
thead{display:table-header-group}tr{page-break-inside:avoid}tr.ar td{background:#e8eef7;font-weight:bold;color:#1f3864}td.a{font-weight:bold}
.per{column-count:3;column-gap:18px}.pp{break-inside:avoid;margin:0 0 10px}.pp h3{font-size:11pt;margin:0 0 3px;border-bottom:1px solid #c9d1dc}.pp ul{margin:0;padding:0;list-style:none}.pp li{margin:2px 0}.l{display:inline-block;width:16px;text-align:center;background:#2e75b6;color:#fff;border-radius:3px;font-size:9pt}.g{color:#5b6676;font-size:9pt}
.np{page-break-before:always}.btn{font:inherit;padding:8px 14px;margin:0 0 10px;border-radius:8px;border:1px solid #2e75b6;background:#2e75b6;color:#fff}@media print{.btn{display:none}}
</style></head><body><button class="btn" onclick="print()">Stampa o salva in PDF</button>
<h1>Matrice RACI – The Gustibus</h1><p class="sub">Versione in uso al ${oggi} · ${cs.length} attività in ${aree.length} aree</p>
<p class="leg"><b>A</b>Referente: decide e risponde (uno per attività)<b>R</b>Esegue<b>C</b>Va consultato prima<b>I</b>Va informato</p>
<table><thead><tr><th style="width:30%">Attività</th><th>A – Referente</th><th>R – Esegue</th><th>C – Consultati</th><th>I – Informati</th></tr></thead><tbody>${tab}</tbody></table>
<h2 class="np">Per persona</h2><div class="per">${pp}</div></body></html>`}
/* v2.35: prima si sceglie il formato del foglio (A4 o A3, orizzontale); la scelta resta per le volte successive */
const RACI_FMT=[["A4","A4 orizzontale","foglio normale, per consegnarla o tenerla in ufficio"],["A3","A3 orizzontale","foglio doppio, caratteri più grandi: per appenderla in bacheca"]];
function raciPdf(){if(!(S.cat||[]).length){toast("La Matrice RACI non è ancora stata caricata.");return}
  let f="A4";try{f=localStorage.getItem("kz-raci-fmt")||"A4"}catch(e){}
  openDlg(`<h3>Stampa o salva la Matrice RACI</h3><p class="note" style="margin:0 0 10px">Scegli il formato del foglio. Nella finestra di stampa scegli la stampante oppure «Salva come PDF».</p><div class="rfmt">${RACI_FMT.map(([v,t,d])=>`<label class="chk" style="display:block;margin:8px 0"><input type="radio" name="rfmt" value="${v}"${v==f?" checked":""}> <b>${t}</b> <span class="off">– ${d}</span></label>`).join("")}</div><div class="acts"><button type="button" class="btn" id="cx">Chiudi</button><button class="btn p" id="rfok">Apri e stampa</button></div>`,
    ()=>{const v=(document.querySelector('input[name="rfmt"]:checked')||{}).value||"A4";try{localStorage.setItem("kz-raci-fmt",v)}catch(e){}raciPdfApri(v)},f=>{f.querySelector("#cx").onclick=()=>$("dlg").close()})}
function raciPdfApri(fmt){const h=raciPdfHtml(fmt);
  const w=window.open("","_blank");if(!w){toast("Il browser ha bloccato la nuova finestra: consenti i popup per questo sito e riprova.");return}
  w.document.open();w.document.write(h);w.document.close();setTimeout(()=>{try{w.focus();w.print()}catch(e){}},400)}
document.addEventListener("click",e=>{if(e.target.closest("#raciPdf"))raciPdf()});

/* v2.31 · Storie chiuse nel ciclo: quante hanno raggiunto l'obiettivo, per persona */
function esitiBox(r){const L=S.stories.filter(s=>s.status=="attiva"&&s.phase=="Chiusa"&&s.chiuso_at&&cyc(dayOf(s.chiuso_at))==r&&!s.riservata&&!isDraft(s));if(!L.length)return"";
  const K=["raggiunto","in parte","non raggiunto",""],per={};L.forEach(s=>{const o=s.owner||"—";(per[o]=per[o]||{raggiunto:0,"in parte":0,"non raggiunto":0,"":0,n:0});per[o][s.esito_ris||""]++;per[o].n++});
  const tot={raggiunto:0,"in parte":0,"non raggiunto":0,"":0};L.forEach(s=>tot[s.esito_ris||""]++);
  const riga=(n,x)=>`<tr><td>${esc(n)}</td><td style="text-align:right">${x.n}</td>${K.map(k=>`<td style="text-align:right">${x[k]||""}</td>`).join("")}</tr>`;
  return`<h3 class="rh">Storie chiuse e obiettivi</h3><p class="note">Su <b>${L.length}</b> ${L.length==1?"storia chiusa":"storie chiuse"} in questo ciclo: <b>${tot.raggiunto}</b> ${tot.raggiunto==1?"ha":"hanno"} raggiunto l'obiettivo, <b>${tot["in parte"]}</b> in parte, <b>${tot["non raggiunto"]}</b> no${tot[""]?`, ${tot[""]} senza esito`:""}.</p>
<div class="scroll"><table><thead><tr><th>Responsabile</th><th style="text-align:right">Chiuse</th><th style="text-align:right">✅ Raggiunto</th><th style="text-align:right">🟡 In parte</th><th style="text-align:right">❌ No</th><th style="text-align:right">Senza esito</th></tr></thead><tbody>${Object.keys(per).sort((a,b)=>per[b].n-per[a].n||a.localeCompare(b,"it")).map(n=>riga(n,per[n])).join("")}</tbody></table></div>`}
