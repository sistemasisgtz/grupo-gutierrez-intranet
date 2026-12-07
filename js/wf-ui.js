/* WF_UI_20261113 · Presupuestos / autorizaciones / relación de facturas */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const db = window.ggSupabase || window.supabaseClient;
const root = $('#wfApp');
if (!root) return;
const scope = document.body.dataset.scope;
const mode = document.body.dataset.mode;
const isLO = scope === 'LO';
const money = n => new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(Number(n)||0);
const esc = s => String(s??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Math.max(0,Number(n)||0).toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
const key = s=>String(s??'').toLocaleLowerCase('es-MX').normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
let distributionBusy=false,budgetBusy=false;
const state={editBatch:null,sources:[],ledger:null,invoice:null,active:[],week:'',pool:'LO',selected:[],filter:'',client:'',agent:'',creator:'',batch:null,link:null,step:0};
function toast(message,bad=false){const el=$('#wfToast');el.textContent=message;el.dataset.bad=String(bad);el.classList.add('show');setTimeout(()=>el.classList.remove('show'),4300)}
async function rpc(name,args={}){const {data,error}=await db.rpc(name,args);if(error)throw Error(error.message);return data}
async function ensureAuth(){if(!db)throw Error('Cliente Supabase no disponible');const {data,error}=await db.auth.getUser();if(error||!data?.user)throw Error('Inicia sesión primero');state.user=data.user;}
function monday(d=new Date()){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')}
const back = isLO?'dashboard.html':'sistema.html';
function ui(){
 const title=mode==='budget'?'Presupuesto semanal':mode==='approval'?'Autorización Presupuesto':'Relación de facturas';
 root.innerHTML=`<div class="wf-wrap"><header class="wf-top"><a class="wf-back" href="${back}">← Volver</a><div class="wf-brand">${isLO?'INGENIERÍA Y PROYECTOS LO':'GRUPO GUTIÉRREZ'} · FINANZAS</div><button class="wf-secondary" id="wfRefresh">↻ Actualizar</button></header><section class="wf-hero"><span class="wf-kicker">CONTROL FINANCIERO / ${esc(scope)}</span><h1>${title}<span class="wf-point">.</span></h1><p>${mode==='budget'?'Planeación semanal de inversión. Cada nuevo envío genera una versión y solicita una nueva autorización.':mode==='approval'?'Autoriza cada empresa por separado; cambia importes y consulta versiones anteriores.':'Relaciona CFDI con operaciones y distribuye únicamente pagos confirmados.'}</p></section><main id="wfContent" aria-live="polite"><div class="wf-loading">Preparando información…</div></main><footer class="wf-footer">Misma base de datos · Los importes se verifican en PostgreSQL</footer></div><div class="wf-modal" id="wfModal" hidden><div class="wf-shade" data-close></div><section class="wf-modal-window" role="dialog" aria-modal="true"><button class="wf-x" data-close aria-label="Cerrar">✕</button><div id="wfModalBody"></div></section></div><div class="wf-toast" id="wfToast" role="status"></div>`;
 $('#wfRefresh').onclick=()=>refresh();
 document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',close));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&& !$('#wfModal').hidden) close()});
}
function modal(html){$('#wfModalBody').innerHTML=html;$('#wfModal').hidden=false;document.body.classList.add('wf-modal-open')}
function close(){ if(distributionBusy)return;$('#wfModal').hidden=true;document.body.classList.remove('wf-modal-open') }
function renderFail(e){$('#wfContent').innerHTML=`<section class="wf-panel"><h2>No se pudo cargar</h2><p>${esc(e.message)}</p><button class="wf-primary" id="wfTry">Reintentar</button></section>`;$('#wfTry').onclick=refresh}
async function refresh(){
 $('#wfContent').innerHTML='<div class="wf-loading">Consultando Supabase…</div>';
 try{
  if(mode==='budget'){
   const [sources,data]=await Promise.all([rpc('wf_sources',{p_scope:scope}),rpc('wf_dashboard',{p_scope:scope})]);
   state.sources=sources;state.ledger=data;state.week=state.week||monday();
   state.editBatch=null;state.selected=isLO?sources.map(x=>({id:x.id,group_code:'LO',requested:0})):[];
   renderBudget();
  }else if(mode==='approval'){
   const [lo,gg]=await Promise.all([rpc('wf_dashboard',{p_scope:'LO'}),rpc('wf_dashboard',{p_scope:'GG'})]);
   state.active=[lo,gg];renderApprovals();
  }else{
   const [invoices,sources]=await Promise.all([rpc('wf_invoices',{p_scope:scope}),rpc('wf_sources',{p_scope:scope})]);
   state.invoice=invoices;state.sources=sources;renderInvoices();
  }
 }catch(e){console.error('[WF]',e);renderFail(e)}
}
const field=(caption,control)=>`<label class="wf-field"><span>${caption}</span>${control}</label>`;
const rowCard=(p,selected)=>`<article class="wf-entry"><div class="wf-entry-left"><small>${esc(p.folio)}${p.company?' · '+esc(p.company):''}</small><strong>${esc(p.title)}</strong><span>${p.agent?'Agente: '+esc(p.agent)+' · ':''}${p.currency==='MULTI'?'Varias monedas':money(p.total)}</span></div><label class="wf-entry-value">Solicitar esta semana <input inputmode="decimal" type="number" step="0.01" min="0" max="999999999999" class="wf-amount" data-id="${p.id}" value="${selected?.requested??0}"></label>${isLO?'':`<button class="wf-remove" data-remove="${p.id}" type="button" title="Retirar cotización">×</button>`}</article>`;
function bindBudgetInputs(){document.querySelectorAll('.wf-amount').forEach(n=>n.onchange=()=>{const item=state.selected.find(x=>x.id===n.dataset.id);if(item)item.requested=Number(n.value)});document.querySelectorAll('[data-remove]').forEach(n=>n.onclick=()=>{state.selected=state.selected.filter(x=>x.id!==n.dataset.remove);renderBudget()})}
function renderBudget(){
 const cur=state.ledger.batches.filter(x=>x.state!=='superseded');
 const old=state.ledger.batches.filter(x=>x.state==='superseded');
 const items=state.selected.map(x=>({ref:state.sources.find(s=>s.id===x.id),value:x})).filter(x=>x.ref);
 const finance=cur.filter(x=>x.week_start===state.week);
 $('#wfContent').innerHTML=`<div class="wf-stats"><div><span>Referencias a presupuestar</span><strong>${isLO?state.sources.length:state.selected.length}</strong></div><div><span>Semana seleccionada</span><strong>${esc(state.week)}</strong></div><div><span>Última revisión</span><strong>${finance.length?esc(finance[0].state==='approved'?'Autorizado':'Pendiente'):'Sin envío'}</strong></div></div><section class="wf-panel"><div class="wf-panel-head"><div><span class="wf-kicker">01 / CAPTURA</span><h2>Presupuesto a autorizar</h2>${state.editBatch?'<p>Editando versión '+esc(state.editBatch.version)+' · Requiere nueva autorización al enviar.</p>':''}</div><div class="wf-actions">${field('Lunes de la semana',`<input type="date" id="wfWeek" value="${state.week}">`)}${isLO?'':`<button class="wf-primary" id="wfAdd">+ Agregar cotización</button>`}</div></div><div class="wf-list">${items.map(x=>rowCard(x.ref,x.value)).join('')||'<p class="wf-muted">Agrega cotizaciones para preparar el presupuesto.</p>'}</div><div class="wf-panel-bottom"><span>${isLO?'Los proyectos ocultos no se incluyen.':'Puedes agregar tantas cotizaciones como necesites, hasta 300 por envío.'}</span><button class="wf-primary" id="wfSubmit" ${items.length?'':'disabled'}>${state.editBatch?'Reenviar para autorización':'Enviar a Finanzas'} ↗</button></div></section><section class="wf-panel"><div class="wf-panel-head"><div><span class="wf-kicker">02 / SEGUIMIENTO</span><h2>Enviados y autorizados</h2></div></div>${cur.map(b=>batchDetail(b,state.ledger,true)).join('')||'<p class="wf-muted">Aún no hay presupuestos enviados.</p>'}<details class="wf-history"><summary>Versiones anteriores · ${old.length}</summary>${old.map(b=>batchDetail(b,state.ledger)).join('')||'Sin versiones anteriores'}</details></section>`;
 $('#wfWeek').onchange=e=>{state.week=e.target.value;state.editBatch=null;state.selected=isLO?state.sources.map(x=>({id:x.id,group_code:'LO',requested:0})):[];renderBudget()};
 $('#wfSubmit').onclick=submitBudget;
 if(!isLO)$('#wfAdd').onclick=openQuotePicker;
 bindBudgetInputs();
 document.querySelectorAll('[data-edit-budget]').forEach(b=>b.onclick=()=>editBudget(b.dataset.editBudget));
}
function editBudget(id){
 const b=state.ledger.batches.find(x=>x.id===id&&x.state!=='superseded');if(!b)return;
 if(b.created_by&&state.user?.id&&b.created_by!==state.user.id){toast('Este presupuesto fue enviado por otro usuario.',true);return;}
 const lines=state.ledger.lines.filter(l=>l.batch_id===b.id),sel=[];
 for(const l of lines){const candidates=state.sources.filter(s=>l.source_id?s.id===l.source_id:String(s.folio)===String(l.source_folio));if(candidates.length!==1){toast('No se puede editar sin perder una referencia: '+l.source_folio,true);return;}sel.push({id:candidates[0].id,group_code:l.group_code,requested:Number(l.requested)});}
 if(state.selected.some(x=>Number(x.requested)>0)&&!confirm('¿Sustituir la captura actual por esta versión?'))return;
 state.week=b.week_start;state.editBatch=b;state.selected=sel;renderBudget();$('#wfWeek').scrollIntoView({block:'center',behavior:'smooth'});
}

function batchDetail(b,doc,editable=false){const lines=doc.lines.filter(x=>x.batch_id===b.id);return `<div class="wf-batch"><div><strong>Semana ${esc(b.week_start)} · Versión ${b.version}</strong><small class="wf-pill ${esc(b.state)}">${b.state==='approved'?'Autorizado':b.state==='submitted'?'Pendiente':'Histórico'}</small>${editable&&(!b.created_by||b.created_by===state.user?.id)?`<button class="wf-secondary" data-edit-budget="${esc(b.id)}">✎ Editar presupuesto</button>`:''}</div><div class="wf-batch-lines">${lines.map(l=>`<div><span>${esc(l.source_folio)}</span><span>Solicitado ${money(l.requested)}</span><strong>${l.approved===null?'En revisión':'Autorizado '+money(l.approved)}</strong>${l.approved!==null?`<small>Comprometido: ${money(l.spent)}</small>`:''}</div>`).join('')}</div></div>`}
function openQuotePicker(){
 modal(`<span class="wf-kicker">COTIZACIONES / VENTAS</span><h2>Agregar cotizaciones</h2><p>Busca por folio, cliente, agente o creador. Verifica la empresa de cada cotización.</p><div class="wf-pick-filters"><input id="wfSearch" placeholder="Folio, cliente, usuario…"><select id="wfAgent"><option value="">Todos los agentes</option>${[...new Set(state.sources.map(s=>s.agent).filter(Boolean))].map(x=>`<option>${esc(x)}</option>`).join('')}</select><select id="wfClient"><option value="">Todos los clientes</option>${[...new Set(state.sources.map(s=>s.title).filter(Boolean))].map(x=>`<option>${esc(x)}</option>`).join('')}</select><select id="wfCreator"><option value="">Todos los creadores</option>${[...new Set(state.sources.map(s=>s.creator).filter(Boolean))].map(x=>`<option>${esc(x)}</option>`).join('')}</select></div><div id="wfFound" class="wf-pick-results"></div>`);
 const update=()=>{
  const q=key($('#wfSearch').value);const a=$('#wfAgent').value,c=$('#wfClient').value,u=$('#wfCreator').value;
  const found=state.sources.filter(s=>!state.selected.some(x=>x.id===s.id)&&(!a||s.agent===a)&&(!c||s.title===c)&&(!u||s.creator===u)&&key(s.folio+' '+s.title+' '+s.agent+' '+s.creator).includes(q)).slice(0,60);
  $('#wfFound').innerHTML=found.map(s=>`<div class="wf-pick-item"><div><small>${esc(s.folio)} · ${esc(s.company||'Empresa sin identificar')}</small><strong>${esc(s.title)}</strong><span>${s.currency==='M.N.'?money(s.total):'Cotización multimoneda — no elegible para presupuesto MXN'}</span></div><select id="code_${s.id}" aria-label="Grupo"><option value="ISGTZ">ISGTZ</option><option value="JD">JD</option></select><button class="wf-secondary" data-pick="${s.id}" ${s.currency==='M.N.'?'':'disabled'}>Agregar +</button></div>`).join('')||'<p class="wf-muted">Sin coincidencias para estos filtros.</p>';
  document.querySelectorAll('[data-pick]').forEach(btn=>btn.onclick=()=>{state.selected.push({id:btn.dataset.pick,requested:0,group_code:$('#code_'+btn.dataset.pick).value});close();renderBudget()});
 };
 ['wfSearch','wfAgent','wfClient','wfCreator'].forEach(id=>$('#'+id).addEventListener('input',update));update();
}
async function submitBudget(){
 if(budgetBusy)return;
 try{
  if(!state.selected.length)throw Error('No hay referencias');
  if(!confirm('¿Enviar una nueva versión? La versión vigente de esta empresa y semana pasará al historial y requerirá autorización nuevamente.'))return;
  const p_items=state.selected.map(x=>({id:x.id,group_code:x.group_code,requested:Number(x.requested)}));
  if(p_items.some(x=>!Number.isFinite(x.requested)||x.requested<0))throw Error('Revisa los importes.');
  budgetBusy=true;$('#wfSubmit').disabled=true;
  if(state.editBatch){const current=await rpc('wf_dashboard',{p_scope:scope});if(!current.batches.some(b=>b.id===state.editBatch.id&&b.state!=='superseded'))throw Error('La versión cambió. Actualiza antes de reenviar.');}
  await rpc('wf_submit',{p_scope:scope,p_week:state.week,p_items});toast('Presupuesto enviado. Pendiente de Finanzas.');await refresh();
 }catch(e){toast(e.message,true)}finally{budgetBusy=false;if($('#wfSubmit'))$('#wfSubmit').disabled=!state.selected.length;}
}
function renderApprovals(){
 const content=state.active.map((doc,i)=>{
  const area=i===0?'LO':'GG';const label=i===0?'Ingeniería y Proyectos LO':'ISGTZ y José David';
  const newest=doc.batches.filter(b=>b.state!=='superseded').sort((a,b)=>b.week_start.localeCompare(a.week_start));
  const past=doc.batches.filter(b=>b.state==='superseded');
  return `<section class="wf-panel wf-company"><span class="wf-kicker">${area} / PRESUPUESTOS</span><h2>${label}</h2>${newest.map(batch=>`<article class="wf-approval-batch"><header><strong>Semana ${esc(batch.week_start)} · v${batch.version}</strong><small class="wf-pill ${batch.state}">${batch.state==='approved'?'Autorizado':'Por autorizar'}</small></header>${doc.lines.filter(l=>l.batch_id===batch.id).map(l=>`<div class="wf-approve-line"><div><small>${esc(l.group_code)} · ${esc(l.source_folio)}</small><strong>${esc(l.display_name)}</strong><span>Solicitado: ${money(l.requested)} · Comprometido: ${money(l.spent)}</span></div><label>Finanzas autoriza<input class="wf-approval-input" type="number" min="${l.spent}" step="0.01" value="${l.approved??l.requested}" data-line="${l.id}" data-batch="${batch.id}"></label></div>`).join('')}<button class="wf-primary" data-approve="${batch.id}">${batch.state==='approved'?'Guardar cambios':'Autorizar esta empresa'} ↗</button></article>`).join('')||'<p class="wf-muted">No hay una solicitud vigente.</p>'}<details class="wf-history"><summary>Historial · ${past.length} versiones</summary>${past.map(b=>batchDetail(b,doc)).join('')}</details></section>`;
 }).join('');
 $('#wfContent').innerHTML=`<div class="wf-split">${content}</div>`;
 document.querySelectorAll('[data-approve]').forEach(btn=>btn.onclick=async()=>{
  const p_values={}; document.querySelectorAll(`[data-batch="${btn.dataset.approve}"]`).forEach(n=>p_values[n.dataset.line]=Number(n.value));
  if(!confirm('¿Confirmas los importes que autorizará Finanzas para esta empresa?'))return;
  try{await rpc('wf_approve',{p_batch:btn.dataset.approve,p_values});toast('Autorización registrada');await refresh()}catch(e){toast(e.message,true)}
 });
}
function renderInvoices(){
 const docs=state.invoice.invoices, links=docs.filter(x=>x.link);
 const list=docs.filter(x=>!x.link);
 $('#wfContent').innerHTML=`<div class="wf-stats"><div><span>Facturas de esta empresa</span><strong>${docs.length}</strong></div><div><span>Facturas ligadas</span><strong>${links.length}</strong></div><div><span>Pagos confirmados disponibles</span><strong>${state.invoice.payments.filter(p=>Number(p.actual)>Number(p.used)).length}</strong></div></div><section class="wf-panel"><div class="wf-panel-head"><div><span class="wf-kicker">01 / VINCULACIÓN</span><h2>Facturas disponibles</h2></div><input id="wfInvoiceSearch" placeholder="Filtrar folio o RFC…" aria-label="Buscar factura"></div><div id="wfInvoiceList">${invoiceRows(list)}</div></section><section class="wf-panel"><div class="wf-panel-head"><div><span class="wf-kicker">02 / APLICACIONES</span><h2>Facturas relacionadas</h2></div></div>${links.map(x=>`<article class="wf-invoice-card"><div><small>${esc(x.group_code)} · ${esc(x.folio)}</small><strong>${esc(x.source_folio)}</strong><span>${money(x.applied)} aplicado de ${money(x.total)}</span></div><button class="wf-secondary" data-openlink="${x.link}">Distribuir pagos ↗</button></article>`).join('')||'<p class="wf-muted">Todavía no hay facturas relacionadas.</p>'}</section>`;
 $('#wfInvoiceSearch').oninput=e=>{$('#wfInvoiceList').innerHTML=invoiceRows(list.filter(x=>key(x.folio+' '+x.rfc+' '+x.issuer).includes(key(e.target.value))));bindInvoiceLinks()};
 bindInvoiceLinks();document.querySelectorAll('[data-openlink]').forEach(btn=>btn.onclick=()=>openDistribution(btn.dataset.openlink));

}
function invoiceRows(items){return items.map(i=>`<article class="wf-invoice-card"><div><small>${esc(i.group_code)} · ${esc(i.folio)} · ${esc(i.currency)}</small><strong>${esc(i.issuer)}</strong><span>${money(i.total)} · RFC ${esc(i.rfc)}</span></div><button class="wf-secondary" data-link="${i.id}">Vincular ↗</button></article>`).join('')||'<p class="wf-muted">Sin facturas nuevas para los RFC clasificados de esta empresa.</p>'}
function bindInvoiceLinks(){document.querySelectorAll('[data-link]').forEach(n=>n.onclick=()=>openInvoiceLink(n.dataset.link))}
function openInvoiceLink(id){const inv=state.invoice.invoices.find(x=>x.id===id);if(!inv)return;
 const sources=state.sources.filter(s=>isLO||s.currency==='M.N.');
 modal(`<span class="wf-kicker">PASO 1 DE 2 · RELACIÓN</span><h2>Vincular factura</h2><p>${esc(inv.folio)} · ${esc(inv.issuer)} · ${money(inv.total)}</p>${field(isLO?'Proyecto abierto':'Cotización',`<input id="wfSrcSearch" placeholder="Buscar folio / cliente" autocomplete="off"><select id="wfSrc" size="7">${sources.map(s=>`<option value="${s.id}">${esc(s.folio)} · ${esc(s.title)}</option>`).join('')}</select>`)}<p class="wf-muted">Solo se muestran referencias válidas de esta empresa. El grupo queda fijado por el RFC.</p><button class="wf-primary" id="wfLinkSave">Confirmar vínculo ↗</button>`);
 $('#wfSrcSearch').oninput=e=>{const q=key(e.target.value);$('#wfSrc').innerHTML=sources.filter(s=>key(s.folio+' '+s.title).includes(q)).map(s=>`<option value="${s.id}">${esc(s.folio)} · ${esc(s.title)}</option>`).join('')};
 $('#wfLinkSave').onclick=async()=>{try{const p_source=$('#wfSrc').value;if(!p_source)throw Error('Selecciona una referencia');await rpc('wf_link_invoice',{p_invoice:id,p_code:inv.group_code,p_source});close();toast('Factura vinculada');await refresh()}catch(e){toast(e.message,true)}};
}
const cents=n=>Math.round(Number(n)*100);
function openDistribution(linkId){const inv=state.invoice.invoices.find(i=>i.link===linkId);if(!inv)return;
 const same=state.invoice.payments.filter(p=>p.group_code===inv.group_code&&p.project===inv.source_folio);
 const matches=same.filter(p=>cents(p.actual)>cents(p.used));
 const allocations=state.invoice.applications.filter(a=>a.link_id===linkId);
 const remaining=Math.max(0,cents(inv.total)-cents(inv.applied));
 modal(`<span class="wf-kicker">PASO 2 DE 2 · APLICACIÓN</span><h2>Distribuir pagos</h2><p><strong>${esc(inv.folio)}</strong> · ${esc(inv.source_folio)} · Factura ${money(inv.total)}</p><div class="wf-progress"><span>Aplicado: ${money(inv.applied)}</span><strong>Pendiente de asignar: ${money(remaining/100)}</strong></div><div class="wf-distributions">${matches.map(p=>`<article class="wf-distribution"><div><button type="button" class="wf-secondary" data-payment-detail="${esc(p.id)}" style="align-self:flex-start">${esc(p.folio)} · Ver detalle ↗</button><strong>Pago confirmado ${money(p.actual)}</strong><span>Disponible ${money((cents(p.actual)-cents(p.used))/100)}</span><div data-inline-detail="${esc(p.id)}" hidden></div></div><input type="number" step="0.01" min="0" max="${Math.min(cents(p.actual)-cents(p.used),remaining)/100}" data-amount="${esc(p.id)}" placeholder="Monto utilizado"></article>`).join('')||'<p class="wf-muted">Todos los pagos están aplicados o todavía no hay pagos confirmados para esta referencia.</p>'}</div><div class="wf-panel-bottom"><strong id="wfBatchSum">A aplicar: $0.00</strong><button class="wf-primary" id="wfApplyAll" disabled>Aplicar todas las capturas</button></div><p id="wfBatchError" role="status" class="wf-muted"></p><details class="wf-history"><summary>Aplicaciones registradas (${allocations.length})</summary>${allocations.map(a=>{const rid=a.request_id||a.payment_request_id;return `<p>${money(a.amount)} · ${esc(String(a.created_at||'').slice(0,10))}${rid?` · <button class="wf-secondary" data-payment-detail="${esc(rid)}">Ver solicitud ↗</button><span data-inline-detail="${esc(rid)}" hidden></span>`:''}</p>`}).join('')}</details><details class="wf-history"><summary>Todos los pagos confirmados de esta referencia (${same.length})</summary>${same.map(p=>`<article class="wf-invoice-card"><div><strong>${esc(p.folio)} · ${money(p.actual)}</strong><span>Aplicado ${money(p.used)}</span><div data-inline-detail="${esc(p.id)}" hidden></div></div><button class="wf-secondary" data-payment-detail="${esc(p.id)}">Ver solicitud ↗</button></article>`).join('')}</details>`);
 const inputs=[...document.querySelectorAll('[data-amount]')],btn=$('#wfApplyAll');
 const validate=()=>{let sum=0,bad='';const items=[];for(const n of inputs){if(!n.value.trim())continue;const v=Number(n.value),c=cents(v);if(!Number.isFinite(v)||v<0||Math.abs(v*100-c)>0.00001||c>cents(n.max)||!n.validity.valid){bad='Revisa los importes individuales y sus saldos.';break;}if(c>0){items.push({request_id:n.dataset.amount,amount:c/100});sum+=c;}}if(sum>remaining)bad='El total capturado excede el saldo de la factura.';$('#wfBatchSum').textContent='A aplicar: '+money(sum/100)+' · Restante: '+money((remaining-sum)/100);$('#wfBatchError').textContent=bad;btn.disabled=distributionBusy||!!bad||!items.length;return bad?null:items;};
 inputs.forEach(n=>n.oninput=validate);validate();
 document.querySelectorAll('[data-payment-detail]').forEach(b=>b.onclick=async()=>{const target=b.parentElement.querySelector('[data-inline-detail]')||b.closest('article,p')?.querySelector('[data-inline-detail]');if(!target)return;if(!target.hidden){target.hidden=true;return;}target.hidden=false;target.textContent='Consultando solicitud…';try{const {data,error}=await db.from('finance_payment_requests').select('*').eq('id',b.dataset.paymentDetail).maybeSingle();if(error)throw error;const p=same.find(x=>x.id===b.dataset.paymentDetail);target.innerHTML=paymentDetail(data,p);}catch(e){target.textContent='Detalle no disponible con tu permiso actual: '+e.message;}});
 btn.onclick=async()=>{if(distributionBusy)return;const items=validate();if(!items?.length)return;if(items.length>300){toast('Máximo 300 aplicaciones por lote.',true);return;}if(!confirm('¿Aplicar '+items.length+' pago(s) en una sola operación?'))return;distributionBusy=true;inputs.forEach(n=>n.disabled=true);validate();try{await rpc('wf_apply_invoice_batch_v2',{p_link:linkId,p_items:items});distributionBusy=false;close();toast('Aplicaciones registradas correctamente');await refresh();openDistribution(linkId);}catch(e){$('#wfBatchError').textContent=e.message;toast(e.message,true);}finally{distributionBusy=false;inputs.forEach(n=>n.disabled=false);if(btn.isConnected){const errorText=$('#wfBatchError').textContent;validate();if(errorText)$('#wfBatchError').textContent=errorText;}}};
}
function paymentDetail(r,p){if(!r&&!p)return '<p>No hay detalle disponible para tu cuenta.</p>';const fields=[['Folio',r?.request_folio||p?.folio],['Proyecto / cotización',r?.project||p?.project],['Solicitante',r?.requester_name],['Proveedor',r?.provider_name],['Cliente',r?.client_name],['Responsable de captura',r?.created_by_email],['Concepto',r?.invoice_concept],['Folio factura',r?.invoice_folio],['Solicitado',r?.requested_amount==null?null:money(r.requested_amount)],['Pago confirmado',money(r?.actual_amount??p?.actual)],['Aplicado',p?money(p.used):null],['Fecha de pago',r?.payment_date],['Método',r?.payment_method_requested],['Comentarios',r?.additional_comments]];return '<dl class="wf-payment-detail">'+fields.filter(x=>x[1]!=null&&x[1]!=='').map(x=>`<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join('')+'</dl>';}
ui();ensureAuth().then(refresh).catch(renderFail);
})();
