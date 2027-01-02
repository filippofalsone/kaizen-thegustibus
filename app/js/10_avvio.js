/* Kaizen The Gustibus – Avvio, accesso, comandi e aggiornamento in tempo reale */
function draw(){if(!ME)return;tabs();const lock=V.tab=="persone"&&!isAdm();$("add").style.visibility=$("fab").style.visibility=lock?"hidden":"";const noNew=V.tab=="andamento"||V.tab=="standup";$("add").style.display=noNew?"none":"";$("flt").style.display=noNew?"none":"";$("fab").style.display=noNew?"none":"";$("ttl").textContent={andamento:"Il mio andamento",plan:"Kaizen Plan",storie:"Storie",standup:"Stand-up",gantt:"Gantt delle storie",retro:"Retrospettive",persone:"Team"}[V.tab];({andamento,plan,storie,standup,gantt,retro,persone})[V.tab]();if(V.tab=="storie")bzBox();if(V.tab=="persone"&&typeof raciApply=="function")raciApply();keepV()}
const add=()=>({plan:()=>taskForm(),storie:()=>storyForm(),gantt:()=>storyForm(),retro:retroForm,persone:()=>personForm()})[V.tab]();
$("add").onclick=add;$("fab").onclick=add;$("me").onchange=e=>{if(!(isAdm())){$("me").value=ME?ME.name:"";return}/* v2.25: «Tutto il team» c'è solo nella scheda Stand-up */if(e.target.value=="__tutti"){V.sxTutti=true;draw();return}V.sxTutti=false;V.me=e.target.value;draw()};
document.addEventListener("click",e=>{const b=e.target.closest("button,[data-edit],[data-tog],[data-sedit]");if(!b)return;const d=b.dataset;
if(d.t){if(V.drill)drillEnd(false);V.tab=d.t;draw()}else if(d.dr){drillGo(d.dr)}else if(b.id=="drback"){drillEnd(true)}else if(d.amb){V.amb=d.amb;draw()}else if(d.ptab){V.ptab=d.ptab;draw();window.scrollTo(0,0)}else if(d.samb){V.sAmb=d.samb;draw()}else if(d.gph){V.gPh=d.gph;draw()}else if(d.gwho){V.gWho=d.gwho;draw()}else if(d.sta){V.sta=d.sta;draw()}
else if(d.pub){const[k,id]=[d.pub.slice(0,1),d.pub.slice(2)];const x=(k=="s"?S.stories:S.tasks).find(y=>y.id==id);if(x&&canPub(x)){const nome=k=="s"?id+" – "+x.title:x.desc;if(confirm(`Pubblicare "${nome}"?\nDa adesso la vedranno il responsabile e le persone coinvolte${k=="s"?", con tutti i suoi task":""}.`)){x.bozza=false;x.pubblica_dal=TODAY;save();draw();toast("Pubblicato: "+nome)}}}
else if(d.done){const t=S.tasks.find(x=>x.id==d.done);if(t.status=="fatta"){/* v2.20: riaprire un task fatto chiede conferma (prima bastava un clic sulla spunta, anche per sbaglio) */
openDlg(`<h2>Riaprire il task?</h2><p class="note" style="margin:0 0 10px">${esc(t.desc)}</p><p style="margin:0 0 6px">È segnato come fatto${t.done?" il "+itF(t.done):""}. Se lo riapri torna tra quelli da fare.</p><div class="acts"><button type="button" class="btn" id="cx">No, resta fatto</button><button class="btn p" id="riap">Riapri</button></div>`,()=>{t.status="aperta";t.done="";chiusoClear(t)},f=>{f.querySelector("#cx").onclick=()=>$("dlg").close();f.querySelector("#cx").focus()})}
else if(t.status=="aperta"){minDlg(t,m=>{t.status="fatta";t.done=TODAY;chiusoSet(t,m);toast("✓ Segnato come fatto")})}}

else if(b.id=="pmadd"){pmAdd()}
else if(d.pmconv){const t=(S.pm||[]).find(x=>x.id==d.pmconv);if(t)taskForm(null,"",{desc:t.desc,due:t.due,done:()=>{t.status="annullata";t.note=((t.note||"")+" [trasformato in task "+TODAY+"]").trim()}})}
else if(d.pmdel){const t=(S.pm||[]).find(x=>x.id==d.pmdel);if(t){if(b.dataset.c){t.status="annullata";save();draw();toast("Promemoria tolto.")}else{b.dataset.c=1;b.textContent="Conferma"}}}
else if(b.id=="accre"){ACC=null;draw()}
else if(b.id=="nvok"){const tutte=novita(),ora=new Date().toISOString();try{localStorage.setItem(SEENK(),ora)}catch(e){}if(S){S.nv=ora;if(typeof nvSalva=="function")nvSalva(ora)}if(typeof letSegna=="function")letSegna(tutte.map(o=>({k:o.k,id:o.id})));draw()}
else if(b.id=="bkgo"){backup(b)}
else if(b.id=="sqx"){V.sq="";draw();$("sq").focus()}
else if(b.id=="qx"){V.q="";if(V.sta=="tutte")V.sta="aperta";draw();$("q").focus()}
else if(b.id=="rnGo"){raciAdd()}
else if(d.rst){const[st,day]=[d.rst.split(":")[0],d.rst.slice(d.rst.indexOf(":")+1)];(async()=>{try{const r=await sb.from("retros").update({stato:st}).eq("day",day);if(r&&r.error)throw r.error;(S.rst=S.rst||{})[day]=st;draw();toast(st=="chiusa"?`Retrospettiva del ${itY(day)} chiusa: ora è in corso il ciclo successivo.`:`Retrospettiva del ${itY(day)} riaperta fino a fine giornata.`)}catch(e){toast("Non salvato: "+(e.message||e))}})()}
else if(b.id=="rlgo"){relDownload(V.rc,$("rlw").value)}
else if(b.id=="xpgo"){const v=$("xp").value;xpDownload(V.rc,v=="__me"?ME.name:v)}
else if(d.edit)taskForm(S.tasks.find(x=>x.id==d.edit));else if(d.sedit)storyForm(st(d.sedit));else if(d.newfor)taskForm(null,d.newfor);
else if(d.tog){V.open[d.tog]=!V.open[d.tog];draw()}else if(d.pedit!=null)personForm(+d.pedit);else if(d.rdel){retroTogli(d.rdel)}
else if(d.pk){if(b.classList.contains("lk")){toast("Lo richiede la Matrice RACI per questa attività: per toglierlo cambia la categoria.");return}b.classList.toggle("on")}});
document.addEventListener("change",e=>{if(e.target.id=="per"){V.per=e.target.value;draw()}if(e.target.id=="mgf"){V.mg=e.target.value;if(V.mg){V.per="all";V.sta="fatta";V.q=""}draw()}if(e.target.id=="gEnd"){V.gEnd=e.target.value;draw()}if(e.target.id=="rc"){V.rc=e.target.value;draw()}if(e.target.id=="ord"){V.ord=e.target.value;draw()}if(e.target.id=="tc"){V.tc=e.target.value;draw()}if(e.target.id=="tpf"){V.tp=e.target.value;draw()}if(e.target.id=="sbyc"){V.sOrd=e.target.checked?"rec":"code";draw()}if(e.target.id=="byc"){V.ord=e.target.checked?"rec":"asc";draw()}if(e.target.id=="xp"){V.xp=e.target.value}});
/* ---------- Accesso ---------- */
const LB=()=>$("lbody");
function showLogin(msg,err,mode){$("login").hidden=false;mode=mode||"in";
if(mode=="cfg"){LB().innerHTML=`<p class="lerr">${esc(msg)}</p>`;return}
if(mode=="newpw"){LB().innerHTML=`<p class="lmsg">${esc(msg||"Scegli la tua password personale.")}</p><p class="lmsg">Almeno 10 caratteri, con lettere e numeri. Non usare la password provvisoria.</p><label>Nuova password<input id="lp" type="password" autocomplete="new-password" minlength="10" required></label><label>Ripeti la nuova password<input id="lp2" type="password" autocomplete="new-password" minlength="10" required></label><p class="lerr" id="lerr"></p><button class="btn p" id="lgo">Salva la password</button>${err?'<button type="button" class="lnk" id="lback">Annulla</button>':""}`;
if($("lback"))$("lback").onclick=()=>{$("login").hidden=true};
$("lf").onsubmit=async e=>{e.preventDefault();const pw=$("lp").value;if(pw.length<10||!/[A-Za-z]/.test(pw)||!/\d/.test(pw)){$("lerr").textContent="Servono almeno 10 caratteri, con lettere e numeri.";return}if(pw!==$("lp2").value){$("lerr").textContent="Le due password non coincidono.";return}$("lgo").disabled=true;const{data,error}=await sb.auth.updateUser({password:pw,data:{pw_set:true}});$("lgo").disabled=false;if(error){$("lerr").textContent=/different/i.test(error.message)?"La nuova password deve essere diversa da quella attuale.":/weak|short|characters/i.test(error.message)?"Password troppo debole: allungala e usa lettere e numeri.":error.message;return}inRec=false;if(location.hash)history.replaceState(null,"",location.pathname+location.search);const{data:sd}=await sb.auth.getSession();if(ME&&err){$("login").hidden=true;toast("Password cambiata.")}else enter(sd.session||{user:data.user})};return}
LB().innerHTML=`<p class="lmsg">Accedi con la tua email e la password che ti ha dato l'amministratore.</p><label>Email<input id="le" type="email" autocomplete="username" required></label><label>Password<input id="lp" type="password" autocomplete="current-password" required></label><p class="${err?"lerr":"lmsg"}" id="lerr">${esc(msg||"")}</p><button class="btn p" id="lgo">Entra</button><button type="button" class="lnk" id="lfg">Password dimenticata?</button><a class="lnk" href="manuale.html" style="text-align:center">Leggi il manuale d'uso</a>`;
$("lfg").onclick=async()=>{const em=$("le").value.trim();if(!em){$("lerr").className="lerr";$("lerr").textContent="Scrivi prima la tua email.";return}const{error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin+location.pathname});$("lerr").className=error?"lerr":"lmsg";$("lerr").textContent=error?error.message:"Se l'email è registrata riceverai un link per scegliere una nuova password."};
$("lf").onsubmit=async e=>{e.preventDefault();const em=$("le").value.trim(),pw=$("lp").value;if(!em||!pw)return;$("lgo").disabled=true;$("lerr").className="lmsg";$("lerr").textContent="Accesso in corso…";const{data,error}=await sb.auth.signInWithPassword({email:em,password:pw});$("lgo").disabled=false;if(error){$("lerr").className="lerr";$("lerr").textContent=/invalid/i.test(error.message)?"Email o password non corrette.":error.message;return}enter(data.session)}}
let chan=null,rT=null,pend=false,inRec=false;
/* v2.36: mentre si scrive in un campo della pagina (data-keep, es. «Scrivi un promemoria») i dati dei colleghi
   non ridisegnano la pagina: si aspetta che si esca dal campo, così quello che si sta scrivendo non si cancella */
const scrivendo=()=>{const a=document.activeElement;return!!(a&&a.hasAttribute&&a.hasAttribute("data-keep"))};let pendK=false;
document.addEventListener("focusout",e=>{if(pendK&&e.target.hasAttribute&&e.target.hasAttribute("data-keep"))setTimeout(()=>{if(pendK&&!scrivendo()){pendK=false;remote()}},150)});
function remote(){clearTimeout(rT);rT=setTimeout(async()=>{if($("dlg").open){pend=true;return}if(scrivendo()){pendK=true;return}await busy;const d=DLGSEQ,sv=SAVESEQ;
/* v2.20: se mentre arrivano i dati si apre una finestra o si salva qualcosa, i dati arrivati sono vecchi: si scartano e si ricarica dopo */
try{if(await load(()=>!$("dlg").open&&!scrivendo()&&d==DLGSEQ&&sv==SAVESEQ)===false){if($("dlg").open)pend=true;else if(scrivendo())pendK=true;else remote();return}draw();if(typeof docCarica=="function")docCarica()}catch(e){setSync("Non collegato",0)}},600)}
$("dlg").addEventListener("close",()=>{if(pend){pend=false;remote()}});
/* Versione sempre aggiornata: all'apertura e quando si torna sull'app controlla versione.json sul server;
   se è uscita una versione nuova ricarica la pagina con un indirizzo nuovo, così il browser non usa la copia vecchia */
const APP_VER="2.12";
function checkVer(){try{if(location.protocol=="file:"||/[?&](code|token|type)=/.test(location.search)||/access_token|type=recovery/.test(location.hash))return;fetch("versione.json?t="+Date.now(),{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.v||j.v==APP_VER)return;
const k="kz-rl-"+j.v;let n=0;try{n=+sessionStorage.getItem(k)||0}catch(e){}if(n>=2)return;
if($("dlg")&&$("dlg").open){toast("È disponibile una versione nuova dell'app: si aggiornerà quando chiudi questa finestra.");$("dlg").addEventListener("close",checkVer,{once:true});return}
try{sessionStorage.setItem(k,n+1)}catch(e){}location.replace(location.pathname+"?v="+encodeURIComponent(j.v)+location.hash)}).catch(()=>{})}catch(e){}}
checkVer();
document.addEventListener("change",e=>{const el=e.target;if(!el||!el.classList)return;if(el.classList.contains("capin"))capSave(el);else if(el.classList.contains("raciR")||el.classList.contains("raciA")||el.classList.contains("raciN"))raciSave(el)});
/* alle 17:30 del giorno della retrospettiva l'app passa da sola al ciclo successivo */
let LASTNR=null;setInterval(()=>{try{if(!ME)return;const n=nextR();if(LASTNR!==null&&n!==LASTNR&&!($("dlg")&&$("dlg").open))draw();LASTNR=n}catch(e){}},60000);
/* Cruscotto → elenco filtrato → indietro (pulsante o tasto indietro del telefono/browser) */
function drillGo(k){if(k=="stat"){V.statOpen=true;draw();const h=$("trendh");if(h)h.scrollIntoView({behavior:"smooth",block:"start"});return}const o=(window.DRILL||{})[k];if(!o)return;
V.cs=false;V.back={amb:V.amb,per:V.per,sta:V.sta,tp:V.tp,q:V.q,mg:V.mg,y:window.scrollY};Object.assign(V,{amb:o.amb,per:o.per,sta:o.sta,tp:o.tp,mg:o.mg||"",q:""});V.drill=o.lab;V.tab="plan";try{history.pushState({kzDrill:1},"")}catch(e){}draw();window.scrollTo(0,0)}
function drillEnd(toDash){if(!V.drill)return;const b=V.back||{};Object.assign(V,{amb:b.amb||"mie",per:b.per||"next",sta:b.sta||"aperta",tp:b.tp||"",q:b.q||"",mg:b.mg||""});V.drill=null;if(toDash){V.tab="andamento";if(history.state&&history.state.kzDrill){try{history.back()}catch(e){}}draw();setTimeout(()=>window.scrollTo(0,b.y||0),0)}}
window.addEventListener("popstate",()=>{if(V.drill){drillEnd(false);V.tab="andamento";draw()}});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState=="visible"){checkVer();if(ME){remote();touchAcc()}}});
async function enter(session){if(!session){showLogin();return}
try{await load()}catch(e){showLogin("Errore di collegamento al database: "+(e.message||e),1);return}if(typeof docCarica=="function")docCarica();
const em=(session.user.email||"").toLowerCase();ME=S.people.find(p=>(p.email||"").toLowerCase()==em&&p.active)||null;
if(!ME){await sb.auth.signOut();showLogin("L'account "+em+" non è abilitato. Chiedi all'amministratore di inserire la tua email nella scheda Persone.",1);return}
const md=(session.user.user_metadata)||{};if(!md.pw_set){showLogin("Primo accesso: per sicurezza scegli ora la tua password personale.",0,"newpw");return}
V.me=ME.name;V.tab="andamento";V.tp="";$("login").hidden=true;touchAcc(true);
$("acct").innerHTML=`<span id="sync" class="ok">Collegato</span><br>${esc(em)}<br><small>Profilo: ${ME.super_user?"Super utente":isAdm()?"Amministratore":"Standard"}</small><br><a class="mlink" href="manuale.html">📖 Manuale</a><br><a class="mlink" id="todocs" href="docs/">📚 Kaizen Docs</a><br><button type="button" id="chpw">Cambia password</button> <button type="button" id="out">Esci</button>`;if(typeof spzAgg=="function")spzAgg();
$("chpw").onclick=()=>showLogin("Cambia la tua password.",1,"newpw");
$("out").onclick=async()=>{await busy;if(chan)sb.removeChannel(chan);chan=null;ME=null;await sb.auth.signOut();showLogin("Sei uscito.")};
if(!chan)chan=sb.channel("kaizen").on("postgres_changes",{event:"*",schema:"public"},remote).subscribe();
draw()}
async function boot(){if(!sb){showLogin("Configurazione mancante: apri config.js e inserisci l'indirizzo e la chiave del progetto Supabase.",1,"cfg");return}
sb.auth.onAuthStateChange((ev,ses)=>{if(ev=="PASSWORD_RECOVERY"){inRec=true;showLogin("",0,"newpw")}});
const{data}=await sb.auth.getSession();if(inRec||/type=recovery/.test(location.hash))return;if(data.session)enter(data.session);else showLogin()}
function pmAdd(){const v=($("pmT").value||"").trim();if(!v){$("pmT").focus();return}S.pm.push({id:"t"+Date.now(),desc:v,story:"",owner:ME.name,members:[],due:$("pmD").value||"",done:"",status:"aperta",prio:"Media",cad:"Una tantum",note:"",tipo:"Promemoria",categoria:"",minuti:null,migliorabile:"",chi_poteva:"",sigla:"",created_at:new Date().toISOString()});$("pmT").value="";if($("pmD"))$("pmD").value="";save();draw();setTimeout(()=>{const x=$("pmT");if(x)x.focus()},0)}
document.addEventListener("keydown",e=>{if(e.target.id=="pmT"&&e.key=="Enter"){e.preventDefault();pmAdd()}});
let sqT;document.addEventListener("input",e=>{if(e.target.id!="sq")return;const v=e.target.value;clearTimeout(sqT);sqT=setTimeout(()=>{V.sq=v;draw();const q=$("sq");if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}},250)});
let qT;document.addEventListener("input",e=>{if(e.target.id!="q")return;const v=e.target.value;clearTimeout(qT);qT=setTimeout(()=>{const was=!V.q;V.q=v;if(was&&v)V.sta="tutte";if(!v&&V.sta=="tutte")V.sta="aperta";draw();const q=$("q");if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}},250)});
boot();
/* v2.9 · "occhio" per vedere la password mentre si scrive (accesso e cambio password) */
function pwEyes(root){(root||document).querySelectorAll('input[type="password"]:not([data-eye]),input[data-eye="t"]').forEach(inp=>{if(inp.dataset.eye)return;inp.dataset.eye="1";
  const w=document.createElement("span");w.className="pwwrap";inp.parentNode.insertBefore(w,inp);w.appendChild(inp);
  const b=document.createElement("button");b.type="button";b.className="pweye";b.setAttribute("aria-label","Mostra la password");b.title="Mostra la password";b.textContent="👁";
  b.addEventListener("click",()=>{const vis=inp.type=="password";inp.type=vis?"text":"password";b.classList.toggle("on",vis);b.setAttribute("aria-label",vis?"Nascondi la password":"Mostra la password");b.title=vis?"Nascondi la password":"Mostra la password";b.textContent=vis?"🙈":"👁";inp.focus()});
  w.appendChild(b)})}
(()=>{const l=document.getElementById("login");if(!l)return;pwEyes(l);new MutationObserver(()=>pwEyes(l)).observe(l,{childList:true,subtree:true})})();

/* v2.36: rete di sicurezza – se la pagina si ridisegna per altri motivi, i campi data-keep
   conservano il testo, il cursore e la posizione (il testo si svuota solo quando il promemoria viene aggiunto) */
{const _draw=draw;draw=function(){const k={};document.querySelectorAll("[data-keep]").forEach(e=>{if(e.id&&e.value)k[e.id]=e.value});
  const a=document.activeElement,aid=a&&a.id&&a.hasAttribute&&a.hasAttribute("data-keep")?a.id:null;let s0=null,s1=null;try{if(aid&&a.type!="date"){s0=a.selectionStart;s1=a.selectionEnd}}catch(e){}
  const r=_draw.apply(this,arguments);
  for(const id in k){const e=document.getElementById(id);if(e&&!e.value)e.value=k[id]}
  if(aid){const e=document.getElementById(aid);if(e&&document.activeElement!==e){e.focus();try{if(s0!=null)e.setSelectionRange(s0,s1)}catch(x){}}}return r}}
