/* Kaizen The Gustibus – v2.27 · «Chiusa da»
   - Chi chiude una storia o un sotto-task al posto del responsabile sceglie un motivo (obbligatorio).
   - Sulla scheda chiusa: «chiuso da Nome il gg/mm/aaaa ore hh.mm» e il motivo, solo se ha chiuso un altro.
   - Il responsabile lo trova nelle Novità.
   Chi e quando li scrive il database (regola imposta_chiusura, script 30): qui si mettono subito
   anche sul dispositivo, così si vedono senza aspettare il ricaricamento. */
const CH_MOTIVI=["L'ho fatta io al suo posto","Non serve più","Era un doppione"];
const chNome=em=>{const p=S.people.find(q=>String(q.email||"").toLowerCase()==String(em||"").toLowerCase());return p?p.name:String(em||"").split("@")[0]};
const chChiuso=(x,k)=>k=="s"?x.status=="attiva"&&x.phase=="Chiusa":x.status=="fatta";
/* chi è collegato sta chiudendo un'attività di cui non è responsabile */
const chAlPosto=x=>!!(ME&&x&&x.owner&&x.owner!="Tutti"&&x.owner!=ME.name);
/* chiusa da una persona diversa dal responsabile */
const chAltro=(x,k)=>chChiuso(x,k)&&!!x.chiuso_da&&!!x.owner&&x.owner!="Tutti"&&chNome(x.chiuso_da)!=x.owner;
function chQuando(ts){const d=new Date(ts);if(isNaN(d))return"";return it4(dayOf(ts))+" ore "+String(d.getHours()).padStart(2,"0")+"."+String(d.getMinutes()).padStart(2,"0")}
function chiusoSet(x,motivo){if(!ME)return;x.chiuso_da=String(ME.email||"").toLowerCase()||null;x.chiuso_at=new Date().toISOString();x.chiuso_motivo=motivo||""}
function chiusoClear(x){x.chiuso_da=null;x.chiuso_at="";x.chiuso_motivo=""}
/* etichetta sulla scheda: k = "t" sotto-task, "s" storia */
function chiusoTag(x,k){if(!chAltro(x,k))return"";const q=x.chiuso_at?" il "+chQuando(x.chiuso_at):"";
  return`<span class="chda" title="Il responsabile è ${esc(x.owner)}">${k=="s"?"chiusa":"chiuso"} da ${esc(chNome(x.chiuso_da))}${q}${x.chiuso_motivo?` · motivo: ${esc(x.chiuso_motivo)}`:""}</span>`}
/* riquadro del motivo nei moduli di chiusura */
function chMotivoBox(x,nascosto){return`<div class="w chmot" id="chmot"${nascosto?" hidden":""}><label>Stai chiudendo al posto di ${esc(x.owner)}: perché? *</label><div class="qm">${CH_MOTIVI.map(m=>`<button type="button" class="chip" data-chm="${esc(m)}">${esc(m)}</button>`).join("")}<button type="button" class="chip" data-chm="">Altro…</button></div><input id="chmv" maxlength="200" placeholder="Scrivi il motivo in poche parole" hidden style="margin-top:8px"><p class="note" style="margin:6px 0 0">${esc(x.owner)} lo vedrà nelle Novità.</p><p class="note" id="chmerr" style="margin:6px 0 0;color:var(--red,#c0392b)" hidden>Scegli il motivo: senza non si può chiudere al posto del responsabile.</p></div>`}
function chMotivoBind(f){const v=f.querySelector("#chmv");if(!v)return;let scelto=null;
  f.querySelectorAll("[data-chm]").forEach(b=>b.onclick=()=>{f.querySelectorAll("[data-chm]").forEach(z=>z.classList.remove("on"));b.classList.add("on");f.querySelector("#chmerr").hidden=true;scelto=b.dataset.chm;if(scelto){v.hidden=true;v.value=scelto}else{v.hidden=false;v.value="";v.focus()}});
  v.oninput=()=>{f.querySelector("#chmerr").hidden=true}}
/* restituisce il motivo, oppure null (e mostra l'errore) se manca */
function chMotivoVal(f){const box=f.querySelector("#chmot");if(!box||box.hidden)return"";const v=String(f.querySelector("#chmv").value||"").trim();if(!v){f.querySelector("#chmerr").hidden=false;return null}return v}
/* Novità per il responsabile: un'altra persona ha chiuso una sua storia o un suo sotto-task */
function chNovita(P,since){const out=[],em=String(P.email||"").toLowerCase();
  const nuovo=x=>x.owner==P.name&&x.chiuso_da&&String(x.chiuso_da).toLowerCase()!=em&&x.chiuso_at&&x.chiuso_at>since;
  const mot=x=>x.chiuso_motivo?`<br><span class="off">Motivo: ${esc(x.chiuso_motivo)}</span>`:"";
  S.stories.filter(x=>chChiuso(x,"s")&&nuovo(x)).forEach(x=>out.push({k:"s",id:x.id,when:x.chiuso_at,txt:`<b>${esc(chNome(x.chiuso_da))}</b> ha chiuso la tua storia <b>${esc(x.id)} – ${esc(x.title)}</b> il ${chQuando(x.chiuso_at)}${mot(x)}`}));
  S.tasks.filter(t=>chChiuso(t,"t")&&nuovo(t)).forEach(t=>out.push({k:"t",id:t.id,when:t.chiuso_at,txt:`<b>${esc(chNome(t.chiuso_da))}</b> ha chiuso il tuo sotto-task <b>${esc(t.desc)}</b>${t.story?" · "+esc(t.story):""} il ${chQuando(t.chiuso_at)}${mot(t)}`}));
  return out}
