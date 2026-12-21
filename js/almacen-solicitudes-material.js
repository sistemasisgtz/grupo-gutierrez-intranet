(() => {
 'use strict';
 const db=window.ggSupabase, $=id=>document.getElementById(id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels={pending:'Pendiente',separated:'Separado',supplied:'Surtido'};
 const eye='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
 let rows=[],page=1,total=0,seq=0,timer, busy=false;
 const wh=()=>window.GGWarehouse;
 document.addEventListener('ggwarehouse:ready',init,{once:true});
 if(wh()?.state.ready)init();
 function init(){
  const bar=document.querySelector('[data-module-tabs] .module-tabbar'), content=document.querySelector('[data-module-tabs] .module-tab-content');
  if(!bar||!content||$('warehouseMatList'))return;
  const tab=document.createElement('button');tab.type='button';tab.className='module-tab';tab.dataset.moduleTab='solicitudes-material';tab.setAttribute('aria-selected','false');tab.innerHTML='<span class="module-tab-dot"></span><span>Solicitudes de Material</span>';bar.append(tab);
  const panel=document.createElement('section');panel.className='module-tab-panel warehouse-panel warehouse-material-panel';panel.dataset.modulePanel='solicitudes-material';panel.hidden=true;
  panel.innerHTML=`<div class="warehouse-section-heading ggwh-head"><div><span class="warehouse-eyebrow">VENTAS → ALMACÉN</span><h2>Solicitudes de Material</h2><p>Separa, surte y consulta las partidas sin perder de vista el historial.</p></div><button class="module-button" id="warehouseMatRefresh">↻ Actualizar</button></div>
  <div class="warehouse-material-filters ggwh-filters"><label>Buscar<input id="warehouseMatSearch" type="search" placeholder="Folio, usuario, código o producto"></label><label>Estatus<select id="warehouseMatStatus"><option value="">Todos</option><option value="pending">Pendiente</option><option value="separated">Separado</option><option value="supplied">Surtido</option></select></label><label>Desde<input type="date" id="warehouseMatFrom"></label><label>Hasta<input type="date" id="warehouseMatTo"></label><button class="module-button" id="warehouseMatClear">Limpiar</button></div>
  <section class="warehouse-surface"><div class="ggwh-listhead"><strong>Solicitudes</strong><span id="warehouseMatCount">—</span></div><div id="warehouseMatList" class="ggwh-request-list"></div><div class="ggwh-pagination" id="warehouseMatPages"></div></section>`;
  content.append(panel);
  $('warehouseMatRefresh').onclick=()=>load();
  ['warehouseMatSearch','warehouseMatStatus','warehouseMatFrom','warehouseMatTo'].forEach(id=>$(id).addEventListener(id==='warehouseMatSearch'?'input':'change',()=>{page=1;clearTimeout(timer);timer=setTimeout(load,id==='warehouseMatSearch'?260:0);}));
  $('warehouseMatClear').onclick=()=>{['warehouseMatSearch','warehouseMatStatus','warehouseMatFrom','warehouseMatTo'].forEach(id=>$(id).value='');page=1;load();};
  $('warehouseMatPages').onclick=e=>{const b=e.target.closest('[data-page]');if(b&&!b.disabled){page=Number(b.dataset.page);load();}};
  $('warehouseMatList').onclick=async e=>{const b=e.target.closest('[data-mat-action]');if(!b)return;const r=rows.find(x=>x.id===b.dataset.id);if(!r)return;try{if(b.dataset.matAction==='pdf')await preview(r);else if(b.dataset.matAction==='details')details(r);else if(b.dataset.matAction==='save')await change(r,$(`mat-status-${r.id}`).value,b);}catch(err){wh().toast(err.message,true);}};
  document.addEventListener('ggwarehouse:refresh',()=>{if(!panel.hidden)load();});
  bar.closest('[data-module-tabs]').addEventListener('ggmodule:tab',e=>{if(e.detail.key==='solicitudes-material')load();});
 }
 async function load(){
  if(!$('warehouseMatList'))return;
  const ticket=++seq;const from=$('warehouseMatFrom').value,to=$('warehouseMatTo').value;
  if(from&&to&&from>to){$('warehouseMatList').textContent='La fecha inicial no puede ser posterior a la final.';$('warehouseMatPages').replaceChildren();$('warehouseMatCount').textContent='—';return;}
  $('warehouseMatList').setAttribute('aria-busy','true');$('warehouseMatList').innerHTML='<div class="ggwh-empty">Consultando solicitudes…</div>';$('warehouseMatPages').replaceChildren();
  try{const {data,error}=await db.rpc('gg_wh_material_page_v1',{p_search:$('warehouseMatSearch').value.trim(),p_status:$('warehouseMatStatus').value,p_from:from||null,p_to:to||null,p_page:page});if(ticket!==seq)return;if(error)throw error;rows=data.rows||[];page=data.page;total=data.total;render();}
  catch(e){if(ticket===seq){rows=[];$('warehouseMatList').textContent='No se pudieron consultar las solicitudes: '+e.message;$('warehouseMatCount').textContent='—';}}
  finally{if(ticket===seq)$('warehouseMatList').removeAttribute('aria-busy');}
 }
 function items(r){return [...(r.sales_material_request_items||[])].sort((a,b)=>a.position-b.position);}
 function summary(r){const a=items(r);return a.slice(0,2).map(i=>`${i.requested_quantity} ${i.unit_snapshot||''} · ${i.description_snapshot||i.code_snapshot}`).join(' / ')+(a.length>2?` · +${a.length-2} más`:'');}
 function render(){
  $('warehouseMatCount').textContent=`${total} solicitud(es) · ${rows.length?((page-1)*10+1)+'–'+((page-1)*10+rows.length):'0'}`;
  $('warehouseMatList').innerHTML=rows.length?rows.map(r=>`<article class="ggwh-request-row"><button type="button" class="ggwh-request-info" data-mat-action="details" data-id="${esc(r.id)}"><div class="ggwh-request-meta"><strong>${esc(r.folio)}</strong><span>${esc(r.request_date)} · ${esc(r.created_by_email)}</span></div><div class="ggwh-ellipsis" title="${esc(summary(r))}">${esc(summary(r)||'Sin partidas')}</div><small>${items(r).length} partida(s)${!r.stock_verified?' · ⚠ Conciliación histórica pendiente':r.status==='separated'&&r.stock_deducted===false?' · ⚠ Sin reserva · confirma Separado':''}</small></button><span class="warehouse-material-status ${esc(r.status)}">${esc(labels[r.status]||r.status)}</span><div class="ggwh-request-actions"><select id="mat-status-${esc(r.id)}" aria-label="Nuevo estatus ${esc(r.folio)}" ${r.stock_verified?'':'disabled'}>${Object.entries(labels).map(([v,l])=>`<option value="${v}" ${v===r.status?'selected':''}>${l}</option>`).join('')}</select><button type="button" class="module-button" data-mat-action="save" data-id="${esc(r.id)}" ${r.stock_verified?'':'disabled'}>${r.status==='supplied'?'🔒':r.status==='separated'&&r.stock_deducted===false?'Reservar':'Guardar'}</button><button class="module-button ggwh-eye" type="button" data-mat-action="pdf" data-id="${esc(r.id)}" title="Vista previa PDF" aria-label="Vista previa PDF ${esc(r.folio)}">${eye}</button></div></article>`).join(''):'<div class="ggwh-empty">No hay solicitudes con esos filtros.</div>';
  const pages=Math.max(1,Math.ceil(total/10));const nums=[...new Set([1,...Array.from({length:5},(_,i)=>page+i-2).filter(n=>n>=1&&n<=pages),pages])].sort((a,b)=>a-b);
  $('warehouseMatPages').innerHTML=`<button data-page="${page-1}" ${page===1?'disabled':''}>Anterior</button>${nums.map((n,i)=>`${i&&n>nums[i-1]+1?'<span>…</span>':''}<button data-page="${n}" ${n===page?'aria-current="page" disabled':''}>${n}</button>`).join('')}<button data-page="${page+1}" ${page===pages?'disabled':''}>Siguiente</button>`;
 }
 function details(r){wh().openModal({title:'Solicitud '+r.folio,kicker:labels[r.status]||r.status,wide:true,body:`<p>${esc(r.created_by_email)} · ${esc(r.request_date)} · ${items(r).length} partidas</p><div class="ggwh-scroll"><table class="ggwh-table"><thead><tr><th>Código</th><th>Descripción</th><th>Cantidad</th><th>Unidad</th></tr></thead><tbody>${items(r).map(i=>`<tr><td>${esc(i.code_snapshot)}</td><td>${esc(i.description_snapshot)}</td><td>${esc(i.requested_quantity)}</td><td>${esc(i.unit_snapshot)}</td></tr>`).join('')}</tbody></table></div>`,footer:'<button class="module-button" id="ggwhDetailPdf">'+eye+' Ver PDF</button>',onOpen:()=>{$('ggwhDetailPdf').onclick=()=>preview(r).catch(e=>wh().toast(e.message,true));}});}
 async function preview(r){const doc=await window.GGMaterialPDF.make(r,items(r));const url=URL.createObjectURL(doc.output('blob'));const d=document.createElement('dialog');d.className='ggwh-dialog ggwh-pdf';d.innerHTML=`<div class="ggwh-dialog-head"><strong>Vista previa · ${esc(r.folio)}</strong><div><button type="button" data-download>Descargar PDF</button><button type="button" data-close>Cerrar ×</button></div></div><iframe title="Vista previa de solicitud" src="${url}"></iframe>`;document.body.append(d);d.querySelector('[data-close]').onclick=()=>d.close();d.querySelector('[data-download]').onclick=()=>doc.save(String(r.folio||'solicitud').replace(/[^\w-]/g,'_')+'.pdf');d.addEventListener('close',()=>{URL.revokeObjectURL(url);d.remove();},{once:true});d.showModal();}
 async function change(r,status,button){
  if(busy||(status===r.status&&!(status==='separated'&&r.stock_deducted===false)))return;
  if(!r.stock_verified)throw Error('Solicitud histórica pendiente de conciliación.');
  const deducted=r.stock_deducted===true;
  const note=status==='pending'?(deducted?'Se devolverán las partidas a existencias.':'No habrá devolución porque no se había descontado material.'):(deducted?'No se volverá a descontar material ya reservado.':'Se descontarán todas las partidas del stock disponible.');
  if(!confirm(`${r.folio}: ${labels[r.status]} → ${labels[status]}. ${note} ¿Continuar?`))return;
  busy=true;button.disabled=true;
  try{const payload={p_request_id:r.id,p_expected:r.status,p_revision:r.gg_revision,p_status:status};
   if(r.status==='supplied'){const ok=await authorize(payload);if(!ok)return;}
   else{const {error}=await db.rpc('gg_wh_material_status_v10',payload);if(error)throw error;}
   wh().toast('Estatus actualizado correctamente.');await load();try{await Promise.all([wh().reloadProducts(),wh().reloadRecentMovements()]);document.dispatchEvent(new CustomEvent('ggwarehouse:history-refresh'));}catch(e){wh().toast('Estatus guardado; actualiza las existencias: '+e.message,true);}
  }finally{busy=false;button.disabled=false;}
 }
 function authorize(payload){return new Promise(resolve=>{
  const d=document.createElement('dialog');d.className='ggwh-dialog';d.innerHTML='<form><div class="ggwh-dialog-head"><strong>Autorización de Sistemas</strong><button type="button" data-close>×</button></div><p>Para modificar una solicitud surtida se requiere la contraseña de sistemas@isgtz.com.</p><label>Contraseña<input type="password" required autocomplete="off" name="password"></label><p role="status"></p><button type="submit">Autorizar cambio</button></form>';document.body.append(d);let ok=false,working=false;
  d.querySelector('[data-close]').onclick=()=>{if(!working)d.close();};d.addEventListener('cancel',e=>{if(working)e.preventDefault();});d.addEventListener('close',()=>{d.remove();resolve(ok);},{once:true});
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();if(working)return;working=true;const input=d.querySelector('input'),b=d.querySelector('[type=submit]'),msg=d.querySelector('[role=status]');b.disabled=true;const password=input.value;input.value='';msg.textContent='Verificando credenciales…';let isolated;
   try{isolated=window.supabase.createClient(db.supabaseUrl,db.supabaseKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'gg-wh-reauth-'+crypto.randomUUID()}});const {error}=await isolated.auth.signInWithPassword({email:'sistemas@isgtz.com',password});if(error)throw error;const result=await isolated.rpc('gg_wh_material_status_v10',payload);if(result.error)throw result.error;ok=true;}
   catch(err){msg.textContent='No se autorizó: '+err.message;}
   finally{try{if(isolated)await isolated.auth.signOut({scope:'local'});}catch{}working=false;b.disabled=false;if(ok)d.close();}
  };d.showModal();
 });}
})();
