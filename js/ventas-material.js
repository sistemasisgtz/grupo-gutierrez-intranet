(()=>{
'use strict';
let s,requests=[],busyList=false;
const esc=v=>s.escapeHtml(String(v??''));
const val=id=>document.getElementById(id)?.value?.trim()||'';
const statusLabel=v=>({pending:'Pendiente',separated:'Separado',supplied:'Surtido',partial:'Surtido parcial',partially_supplied:'Surtido parcial'})[v]||v;
const editable=r=>r.created_by===s.state.user?.id&&['pending','separated'].includes(r.status)&&!r.gg_deleted_at;
const fail=e=>s.toast(e.message||String(e),true);
const btn=(action,label,id)=>'<button type="button" class="sales-mini" data-mat-action="'+action+'" data-id="'+esc(id)+'">'+label+'</button>';
function panel(){
 const host=document.getElementById('salesMaterialApp');if(!host)return;
 host.innerHTML=`<div class="sales-section-head"><div><span>VENTAS → ALMACÉN</span><h2>Solicitud de material</h2><p>Consulta, copia y da seguimiento a tus solicitudes.</p></div><button class="sales-btn primary" id="salesNewMaterial">+ Nueva solicitud</button></div>
 <div class="sales-toolbar"><input id="salesMatSearch" type="search" placeholder="Buscar folio, usuario o estatus"><select id="salesMatStatus"><option value="">Todos los estatus</option><option value="pending">Pendiente</option><option value="separated">Separado</option><option value="supplied">Surtido</option></select><input id="salesMatFrom" type="date" aria-label="Desde"><input id="salesMatTo" type="date" aria-label="Hasta"><button id="salesMatReload" class="sales-btn">Actualizar</button></div>
 <div class="sales-surface"><div class="sales-surface-head"><strong id="salesMatCount">Solicitudes</strong></div><div class="sales-table-wrap" id="salesMatList"></div></div>`;
 host.querySelector('#salesNewMaterial').onclick=()=>editor('create').catch(fail);
 host.querySelector('#salesMatReload').onclick=()=>load().catch(fail);
 for(const id of ['salesMatSearch','salesMatStatus','salesMatFrom','salesMatTo'])host.querySelector('#'+id).oninput=render;
 host.querySelector('#salesMatList').onclick=e=>{const b=e.target.closest('[data-mat-action]'),r=e.target.closest('[data-mat-row]');if(b)act(b.dataset.matAction,b.dataset.id).catch(fail);else if(r)detail(r.dataset.matRow).catch(fail);};
 host.querySelector('#salesMatList').onkeydown=e=>{if(e.target.matches('[data-mat-row]')&&['Enter',' '].includes(e.key)){e.preventDefault();detail(e.target.dataset.matRow).catch(fail);}};
 render();
}
async function load(){
 if(busyList)return;busyList=true;
 try{const {data,error}=await GGPage15.fetchAll(()=>s.db.from('sales_material_requests').select('*').is('gg_deleted_at',null).order('request_date',{ascending:false}).order('created_at',{ascending:false}).order('id'));if(error)throw error;requests=data||[];render();}finally{busyList=false;}
}
function render(){
 const host=document.getElementById('salesMatList');if(!host)return;
 const q=s.normalize(val('salesMatSearch')),st=val('salesMatStatus'),from=val('salesMatFrom'),to=val('salesMatTo');
 const rows=requests.filter(r=>(!st||r.status===st)&&(!from||r.request_date>=from)&&(!to||r.request_date<=to)&&(!q||s.normalize([r.folio,r.created_by_email,statusLabel(r.status)].join(' ')).includes(q)));
 document.getElementById('salesMatCount').textContent=rows.length+' solicitudes';
 host.innerHTML=rows.length?`<table class="sales-table"><thead><tr><th>Folio</th><th>Fecha</th><th>Usuario</th><th>Estatus</th><th>Atendido por</th><th>Acciones</th></tr></thead><tbody>${rows.map(r=>`<tr data-mat-row="${esc(r.id)}" tabindex="0" class="gg10-click-row"><td><strong>${esc(r.folio)}</strong></td><td>${esc(s.date(r.request_date))}</td><td>${esc(r.created_by_email)}</td><td><span class="sales-status ${esc(r.status)}">${esc(statusLabel(r.status))}</span></td><td>${esc(r.resolved_by_email||'—')}</td><td><div class="gg10-actions">${btn('detail','Ver',r.id)}${editable(r)?btn('edit','Editar',r.id)+btn('delete','Eliminar',r.id):''}${btn('copy','Copiar',r.id)}${['separated','supplied'].includes(r.status)?btn('pdf','PDF',r.id):''}</div></td></tr>`).join('')}</tbody></table>`:'<div class="sales-empty">Sin solicitudes.</div>';
}
async function fresh(id){
 const {data:r,error}=await s.db.from('sales_material_requests').select('*').eq('id',id).is('gg_deleted_at',null).single();if(error)throw error;
 const {data:items,error:ie}=await GGPage15.fetchAll(()=>s.db.from('sales_material_request_items').select('*').eq('request_id',id).order('position').order('id'));if(ie)throw ie;
 return {r,items:items||[]};
}
async function detail(id){
 const {r,items}=await fresh(id);
 s.openModal({title:'Solicitud '+r.folio,wide:true,body:`<div class="gg10-request-meta"><strong>${esc(statusLabel(r.status))}</strong><span>${esc(r.created_by_email)} · ${esc(s.date(r.request_date))}</span></div><div class="sales-table-wrap"><table class="sales-table"><thead><tr><th>Partida</th><th>Código</th><th>Producto</th><th>Unidad</th><th>Cantidad</th></tr></thead><tbody>${items.map((i,n)=>`<tr><td>${n+1}</td><td>${esc(i.code_snapshot)}</td><td class="wrap">${esc(i.description_snapshot)}</td><td>${esc(i.unit_snapshot)}</td><td>${esc(i.requested_quantity)}</td></tr>`).join('')}</tbody></table></div><p class="sales-hint">${items.length} partida(s). ${r.status==='supplied'?'La solicitud ya fue surtida y no es editable.':''}</p>`,
 footer:`<button class="sales-btn" data-close>Cerrar</button>${editable(r)?btn('delete','Eliminar',r.id)+btn('edit','Editar',r.id):''}${btn('copy','Copiar solicitud',r.id)}${['separated','supplied'].includes(r.status)?btn('pdf','PDF',r.id):''}`,
 onOpen(root){root.querySelector('[data-close]').onclick=s.closeModal;root.querySelectorAll('[data-mat-action]').forEach(b=>b.onclick=()=>act(b.dataset.matAction,b.dataset.id).catch(fail));}});
}
let deleting=false;
async function act(action,id){
 if(action==='detail')return detail(id);
 if(action==='pdf')return GGSalesPDF.materialRequest(id);
 if(action==='edit'||action==='copy')return editor(action,id);
 if(action!=='delete'||deleting)return;
 deleting=true;
 try{const {r}=await fresh(id);if(!editable(r))throw Error('Solo puedes eliminar una solicitud propia no surtida.');if(!confirm('¿Eliminar '+r.folio+'? '+(r.status==='separated'?'Se devolverá al almacén el material separado.':'')))return;
 const {error}=await s.db.rpc('gg_sales_material_mutate_v10',{p_batch_id:crypto.randomUUID(),p_action:'delete',p_request_id:id,p_expected_revision:r.gg_revision,p_items:[]});if(error)throw error;
 s.closeModal();s.toast('Solicitud eliminada.');await load();}finally{deleting=false;}
}
async function editor(mode,id){
 const src=id?await fresh(id):null;
 if(mode==='edit'&&!editable(src.r))throw Error('La solicitud ya no se puede editar.');
 const {data,error}=await GGPage15.fetchAll(()=>s.db.from('warehouse_products').select('id,folio,code,description_main,description_long,location,unit,stock,unit_cost,active').eq('active',true).order('code').order('id'));if(error)throw error;
 const products=data||[],byId=new Map(products.map(p=>[p.id,p])),selected=new Map(),reserved=new Map();
 for(const i of src?.items||[]){
  const p=byId.get(i.warehouse_product_id)||{id:i.warehouse_product_id,code:i.code_snapshot,description_main:i.description_snapshot,unit:i.unit_snapshot,stock:0,active:false};
  selected.set(p.id,{p,qty:String(i.requested_quantity)});
  if(mode==='edit'&&src.r.status==='separated'&&src.r.stock_applied)reserved.set(p.id,Number(i.requested_quantity));
 }
 const available=p=>Number(p.stock||0)+(reserved.get(p.id)||0);
 let pending=false,uncertain=false,batch=null,last=null;
 s.openModal({title:mode==='edit'?'Editar '+src.r.folio:mode==='copy'?'Nueva solicitud · copia de '+src.r.folio:'Nueva solicitud de material',xwide:true,
 body:`<form id="gg10MatForm"><div class="sales-toolbar two"><input id="gg10MatSearch" type="search" placeholder="Buscar código, descripción o ubicación" autocomplete="off"><span class="sales-hint">Agrega productos; tu selección se conserva al buscar.</span></div><div class="gg10-material-search" id="gg10MatResults"></div><div class="sales-table-wrap material-picker"><table class="sales-table"><thead><tr><th>Código</th><th>Producto</th><th>Unidad</th><th>Disponible</th><th>Costo unitario</th><th>Cantidad</th><th></th></tr></thead><tbody id="gg10MatSelected"></tbody></table></div>${mode==='edit'&&src.r.status==='separated'?'<p class="sales-hint">Al guardar se liberará la reserva y la solicitud regresará a Pendiente.</p>':''}<p class="sales-form-msg" role="status" id="gg10MatMsg"></p></form>`,
 footer:'<button class="sales-btn" data-close>Cancelar</button><button type="submit" class="sales-btn primary" form="gg10MatForm" id="gg10MatSave">Enviar solicitud</button>',
 onOpen(root){
  const $=sel=>root.querySelector(sel),form=$('#gg10MatForm'),search=$('#gg10MatSearch'),result=$('#gg10MatResults'),body=$('#gg10MatSelected'),msg=$('#gg10MatMsg'),save=$('#gg10MatSave');
  function showSearch(){const q=s.normalize(search.value);const found=q?products.filter(p=>s.normalize([p.code,p.folio,p.description_main,p.description_long,p.location].join(' ')).includes(q)).slice(0,40):[];result.innerHTML=found.map(p=>`<button type="button" class="sales-mini" data-add="${esc(p.id)}"><strong>${esc(p.code)}</strong> · ${esc(p.description_main)} <small>Disponible: ${esc(available(p))} ${esc(p.unit)}</small></button>`).join('')||(q?'<small>Sin coincidencias</small>':'<small>Escribe para buscar productos.</small>');}
  function rows(){body.innerHTML=selected.size?[...selected.values()].map(({p,qty})=>`<tr><td><strong>${esc(p.code)}</strong></td><td class="wrap">${esc(p.description_main)}${!p.active?'<small>Producto inactivo o no disponible; retíralo de la solicitud.</small>':''}</td><td>${esc(p.unit)}</td><td>${esc(available(p))}</td><td>${p.unit_cost==null?'—':esc(Number(p.unit_cost).toLocaleString('es-MX',{style:'currency',currency:'MXN'}))}</td><td><input type="number" min=".001" step=".001" class="sales-inline-input" data-qty="${esc(p.id)}" value="${esc(qty)}" required></td><td><button type="button" class="sales-mini" data-remove="${esc(p.id)}" aria-label="Quitar partida">×</button></td></tr>`).join(''):'<tr><td colspan="7">Agrega productos de la búsqueda.</td></tr>';save.disabled=!selected.size;save.textContent=(mode==='edit'?'Guardar cambios':'Enviar solicitud')+' · '+selected.size;}
  function lock(){form.querySelectorAll('input,button').forEach(x=>x.disabled=pending||uncertain);save.disabled=pending||!selected.size;save.textContent=pending?'Guardando…':uncertain?'Reintentar mismo envío':(mode==='edit'?'Guardar cambios':'Enviar solicitud')+' · '+selected.size;}
  search.oninput=showSearch;result.onclick=e=>{const b=e.target.closest('[data-add]');if(!b||pending||uncertain)return;const p=byId.get(b.dataset.add);if(!p)return;if(!selected.has(p.id)){if(selected.size>=500){msg.textContent='Máximo 500 partidas.';return;}selected.set(p.id,{p,qty:'1'});rows();}body.querySelector('[data-qty="'+p.id+'"]')?.focus();};
  body.oninput=e=>{const l=selected.get(e.target.dataset.qty);if(l)l.qty=e.target.value;};body.onclick=e=>{const b=e.target.closest('[data-remove]');if(b&&!pending&&!uncertain){selected.delete(b.dataset.remove);rows();}};
  root.querySelector('[data-close]').onclick=()=>{if(!pending&&!uncertain)s.closeModal();};
  root.querySelector('.sales-modal').addEventListener('click',e=>{if((pending||uncertain)&&e.target.closest('[data-sales-close],[data-close]')){e.stopImmediatePropagation();e.preventDefault();}},true);
  form.onsubmit=async e=>{e.preventDefault();if(pending||!selected.size)return;
   if(!uncertain){const items=[...selected.values()].map(({p,qty},n)=>({warehouse_product_id:p.id,quantity:Number(qty),position:n+1,unit_cost:Number(p.unit_cost||0)}));if(items.some(i=>{const p=byId.get(i.warehouse_product_id);return !p||!Number.isFinite(i.quantity)||i.quantity<=0||i.quantity>available(p)||Math.abs(i.quantity*1000-Math.round(i.quantity*1000))>1e-6;})){msg.textContent='Revisa las partidas: producto activo, cantidad positiva, máximo tres decimales y existencia suficiente.';return;}last={p_action:mode==='edit'?'edit':'create',p_request_id:mode==='edit'?id:null,p_expected_revision:mode==='edit'?src.r.gg_revision:null,p_items:items};batch=crypto.randomUUID();}
   pending=true;lock();msg.textContent='Guardando solicitud…';
   try{const {error}=await s.db.rpc('gg_sales_material_mutate_v10',{p_batch_id:batch,...last});if(error)throw error;uncertain=false;s.closeModal();s.toast(mode==='edit'?'Solicitud actualizada.':'Solicitud enviada a Almacén.');try{await load();}catch(e){fail(e);}}
   catch(e){uncertain=!e.code||['FETCH_ERROR','PGRST000','PGRST001','PGRST002','PGRST003'].includes(e.code);msg.textContent=(uncertain?'Respuesta no confirmada. Reintenta el mismo envío: ':'')+(e.message||e);}finally{pending=false;lock();}
  };showSearch();rows();
 }});
}
function init(){s=window.GGSales;panel();load().catch(fail);}
if(window.GGSales?.state?.ready)init();else document.addEventListener('ggsales:ready',init,{once:true});
})();
