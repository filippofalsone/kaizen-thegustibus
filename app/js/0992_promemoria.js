/* Kaizen The Gustibus – v2.30 · «Trasforma in promemoria»
   Chi ha usato il Kaizen come un calendario può togliere un task o una storia dalle attività future:
   il task (o la storia, con i suoi task ancora aperti) viene annullato e diventa un promemoria
   per il responsabile, che lo trova in Andamento › I miei promemoria.
   Nel task o nella storia resta scritto che è stato annullato e trasformato in promemoria.
   Lo possono fare gli amministratori, il responsabile e chi l'ha creato. */
const pmPuo=x=>respPuo(x);
const pmPer=x=>x.owner&&x.owner!="Tutti"&&active().includes(x.owner)?x.owner:ME.name;
function pmNuovo(desc,owner,due,nota,ris){const p={id:"t"+Date.now()+Math.floor(Math.random()*1000),desc,story:"",owner,members:[],due:due||"",done:"",status:"aperta",prio:"Media",cad:"Una tantum",note:nota,tipo:"Promemoria",categoria:"",minuti:null,migliorabile:"",chi_poteva:"",sigla:"",riservata:!!ris,created_at:new Date().toISOString()};(S.pm=S.pm||[]).push(p);return p}
const pmRiga=(cosa,chi)=>`[${cosa} il ${it4(TODAY)} da ${ME.name} e trasformat${cosa.startsWith("Annullata")?"a":"o"} in promemoria per ${chi}]`;
function pmDaTask(t){if(!pmPuo(t)||t.status!="aperta")return;const chi=pmPer(t);$("dlg").close();
  setTimeout(()=>openDlg(`<h2>Trasformare il task in promemoria?</h2><p><b>${esc(t.desc)}</b></p><p>Il task viene <b>annullato</b>: esce dal Kaizen Plan, dal Gantt e dalle statistiche. Al suo posto ${chi==ME.name?"trovi":"<b>"+esc(chi)+"</b> trova"} un <b>promemoria</b> in Andamento › I miei promemoria${t.due?", entro il "+esc(it4(t.due)):""}.</p><p class="note">Nel task resta scritto che è stato annullato e trasformato in promemoria. Dal promemoria si può rifare un task in qualsiasi momento.</p><div class="acts"><button type="button" class="btn" id="cx">Annulla</button><button class="btn p" id="pmok">Sì, trasforma in promemoria</button></div>`,
  ()=>{pmNuovo(t.desc,chi,t.due,`[dal task ${t.id}${t.story?" della storia "+t.story:""}]`,t.riservata);t.status="annullata";t.note=((t.note||"").trim()+"\n"+pmRiga("Annullato",chi)).trim();toast("Task annullato: ora è un promemoria per "+chi+".")},
  f=>{f.querySelector("#cx").onclick=()=>$("dlg").close()}),0)}
function pmDaStoria(s){if(!pmPuo(s)||s.status!="attiva"||s.phase=="Chiusa")return;const chi=pmPer(s),ap=S.tasks.filter(t=>t.story==s.id&&t.status=="aperta");$("dlg").close();
  setTimeout(()=>openDlg(`<h2>Trasformare la storia in promemoria?</h2><p><b>${esc(s.id)} – ${esc(s.title)}</b></p><p>La storia viene <b>annullata</b>${ap.length?` insieme ai suoi <b>${ap.length} task ancora aperti</b>`:""}: esce dalle attività future, dal Gantt e dalle statistiche. Al suo posto ${chi==ME.name?"trovi":"<b>"+esc(chi)+"</b> trova"} un <b>promemoria</b> in Andamento › I miei promemoria${s.due?", entro il "+esc(it4(s.due)):""}.</p>${ap.length?`<p class="note">Task annullati: ${ap.map(t=>esc(t.desc)).join(" · ")}</p>`:""}<p class="note">I task già fatti restano com'erano. Nella storia${ap.length?" e nei task":""} resta scritto che è stata annullata e trasformata in promemoria.</p><div class="acts"><button type="button" class="btn" id="cx">Annulla</button><button class="btn p" id="pmok">Sì, trasforma in promemoria</button></div>`,
  ()=>{pmNuovo(s.id+" – "+s.title,chi,s.due,`[dalla storia ${s.id}${ap.length?"; task annullati: "+ap.map(t=>t.id).join(", "):""}]`,s.riservata);
    ap.forEach(t=>{t.status="annullata";t.note=((t.note||"").trim()+"\n"+`[Annullato il ${it4(TODAY)} da ${ME.name} con la storia ${s.id}, trasformata in promemoria per ${chi}]`).trim()});
    s.status="annullata";s.goal=((s.goal||"").trim()+"\n"+pmRiga("Annullata",chi)).trim();toast("Storia annullata: ora è un promemoria per "+chi+".")},
  f=>{f.querySelector("#cx").onclick=()=>$("dlg").close()}),0)}
