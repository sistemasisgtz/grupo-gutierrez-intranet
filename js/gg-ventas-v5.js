/* Grupo Gutiérrez · Ventas V5 */
(() => {
  'use strict';
  const S=()=>window.GGSales;
  const $=(id,root=document)=>root.querySelector('#'+id);
  const val=id=>$(id)?.value?.trim()||'';
  const esc=x=>S().escapeHtml(String(x??''));
  const eye='<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  function bindPreview(root,formId,make){
    const btn=root.querySelector('[data-gg5-preview]');
    btn.onclick=async()=>{
      const form=$(formId,root);
      if(!form||!form.reportValidity())return;
      if(btn.disabled)return;btn.disabled=true;
      try{await GGSalesPDF.preview(make);}catch(e){S().toast(e.message||String(e),true);}finally{btn.disabled=false;}
    };
  }
  const find=(key,id)=>S().state[key].find(x=>x.id===id);
  function checkItems(items){
    if(!items.length||items.some(i=>!Number.isFinite(i.quantity)||i.quantity<=0||!i.description||!Number.isFinite(i.unit_price)||i.unit_price<0))throw Error('Revisa las partidas antes de generar la vista previa.');
    return items.map((i,index)=>({...i,position:index+1,line_total:Math.round(i.quantity*i.unit_price*100)/100}));
  }
  async function remissionDraft(base,quote,items){
    items=checkItems(items);
    const prefix=quote?'salesRQ':'salesR';
    const format=find('formats',val(prefix+'Format'));
    const client=quote?quote.client_snapshot:find('clients',val('salesRClient'));
    const agent=quote?quote.agent_snapshot:find('agents',val('salesRAgent'))?.name;
    const company=find('companies',format?.company_id) || (base?.format_id===format?.id?base?.company_snapshot:null);
    if(!format||!client||!agent||!company)throw Error('Completa los datos de cliente, agente y formato con empresa emisora.');
    return GGSalesPDF.remissionDraft({folio:base?.folio||('REM'+(company.folio_prefix||'')+'-PENDIENTE'),date:val(prefix+'Date'),status:base?.status||'active',agent,client,company,companyDetails:GGSalesPlus.companyDetails(format.id,company.id,company),format:{...format,remission_text:val('salesPlusRemissionText')},items,ivaEnabled:$(prefix+'Iva').checked,ivaRate:.16,source:quote?.folio||null,deliveryAddress:val('salesPlusAddress'),deliveryRecipient:val('salesDeliveryRecipient')});
  }
  async function orderDraft(base,items){
    items=checkItems(items);
    const company=find('companies',val('salesOCompany'));
    const supplier=find('suppliers',val('salesOSupplier'));
    const agent=find('agents',val('salesOAgent'));
    if(!company||!supplier||!agent)throw Error('Completa empresa, proveedor y agente.');
    return GGSalesPDF.purchaseOrderDraft({folio:base?.folio||('ODC'+(company.folio_prefix||'')+'-PENDIENTE'),status:base?.status||'pending',company_id:company.id,company_snapshot:company,supplier_snapshot:supplier,agent_snapshot:agent.name,order_date:val('salesODate'),instructions:val('salesOInstructions'),pickup_address:val('salesPlusAddress')},items);
  }
  // GG Ventas V13 · resumen local de ODC y remisiones, igual al cálculo del PDF.
  // Los montos se agrupan por moneda y se suman en centavos.
  const liveTotalsForms=new WeakMap();
  const liveTotalsConfig={
    odc:{qty:'data-o-qty',price:'data-o-price',currency:'data-o-currency',msg:'salesOMsg'},
    remission_manual:{qty:'data-r-qty',price:'data-r-price',currency:'data-r-currency',iva:'salesRIva',msg:'salesRMsg'},
    remission_quote:{qty:'data-rq-qty',iva:'salesRQIva',msg:'salesRQMsg',derived:true}
  };
  const moneyCurrency=raw=>raw==='USD'?'USD':'M.N.';
  function summarizeLiveRows(rows,config,ivaEnabled){
    const sums=new Map(),fallback=new Set();let invalid=false;
    for(const row of rows){
      const q=row.querySelector('['+config.qty+']')?.value;
      const p=config.derived?row.dataset.price:row.querySelector('['+config.price+']')?.value;
      const currency=moneyCurrency(config.derived?row.dataset.currency:row.querySelector('['+config.currency+']')?.value);
      fallback.add(currency);
      // Las partidas sin surtir, o aún sin precio, no suman.
      if(q==null||q===''||(config.derived&&Number(q)===0))continue;
      if(p==null||p==='')continue;
      const quantity=Number(q),price=Number(p);
      if(!Number.isFinite(quantity)||!Number.isFinite(price)||quantity<=0||price<0){invalid=true;continue;}
      const cents=Math.round(quantity*price*100);
      if(!Number.isSafeInteger(cents)||!Number.isSafeInteger((sums.get(currency)||0)+cents)){invalid=true;continue;}
      sums.set(currency,(sums.get(currency)||0)+cents);
    }
    if(!sums.size)sums.set(fallback.values().next().value||'M.N.',0);
    const totals=Array.from(sums,([currency,subtotal])=>{
      const iva=ivaEnabled?Math.round(subtotal*.16):0;
      return {currency,subtotal,iva,total:subtotal+iva};
    });
    return {totals,invalid};
  }
  function mountLiveTotals(form,kind,rows){
    const config=liveTotalsConfig[kind];
    if(!config||liveTotalsForms.has(form))return;
    const msg=$(config.msg,form);
    if(!msg)return;
    const host=document.createElement('div');
    host.className='sales-doc-totals gg13-live-totals';
    host.setAttribute('data-gg13-live-totals','');
    host.setAttribute('aria-label','Resumen de importes');
    host.setAttribute('aria-live','polite');
    msg.before(host);
    let previous=null;
    function render(){
      if(!host.isConnected)return;
      const ivaEnabled=config.iva?Boolean($(config.iva,form)?.checked):true;
      const {totals,invalid}=summarizeLiveRows(rows(),config,ivaEnabled);
      const money=(value,currency)=>esc(S().money(value/100,currency));
      const markup=totals.map(({currency,subtotal,iva,total})=>`<div data-gg13-currency="${currency}">
        <span>Subtotal ${currency}</span><strong data-gg13-amount="subtotal">${money(subtotal,currency)}</strong>
        <span>IVA ${ivaEnabled?'16%':'0%'}</span><strong data-gg13-amount="iva">${money(iva,currency)}</strong>
        <span class="gg13-total-label">Total ${currency}</span><strong class="gg13-total-value" data-gg13-amount="total">${money(total,currency)}</strong>
      </div>`).join('')+(invalid?'<small class="gg13-invalid">Revisa las cantidades o precios inválidos.</small>':'');
      if(previous!==markup){host.innerHTML=markup;previous=markup;}
    }
    liveTotalsForms.set(form,render);
    // input cubre captura y las lupas que cargan precios; change cubre moneda/IVA.
    // El observador existente de partidas invoca refreshLiveTotals al agregar/eliminar.
    const relevant='['+config.qty+']'+(config.price?', ['+config.price+']':'')+(config.currency?', ['+config.currency+']':'')+(config.iva?', #'+config.iva:'');
    function onEdit(event){if(event.target===form||event.target.matches?.(relevant))render();}
    form.addEventListener('input',onEdit);
    form.addEventListener('change',onEdit);
    render();
  }
  function refreshLiveTotals(form){if(form)liveTotalsForms.get(form)?.();}

  function mountForm(form,kind,addLine){
    if(form.dataset.gg5Mounted)return;form.dataset.gg5Mounted='1';
    if(kind!=='quote'){
      form.classList.add('gg5-form');
      const grid=form.querySelector('.sales-grid.three');
      grid?.insertAdjacentHTML('beforebegin','<div class="gg5-heading">01 · DATOS DEL DOCUMENTO</div>');
      if(kind==='remission_manual'&&grid){
        const ids=['salesRAgent','salesRClient','salesRGroup','salesRPriceGroup','salesRFormat','salesRDate','salesRIva'];
        for(const id of ids){const field=$(id,grid)?.closest('.sales-field,.sales-toggle');if(field)grid.append(field);}
      }
      const area=kind==='remission_quote'?form.querySelector('.sales-table-wrap'):$(kind==='odc'?'salesOItems':'salesRItems',form);
      if(area){
        const lines=form.querySelector('.sales-lines-head');const section=document.createElement('section');section.className='gg5-lines';
        (lines||area).before(section);
        section.insertAdjacentHTML('afterbegin','<div class="gg5-heading">02 · PARTIDAS Y CANTIDADES</div>');
        if(lines)section.append(lines);section.append(area);
      }
    }
    const area=kind==='remission_quote'?form.querySelector('tbody'):$(kind==='quote'?'salesQItems':kind==='odc'?'salesOItems':'salesRItems',form);
    if(!area)return;
    const derived=kind==='remission_quote';
    const rowSelector=derived?'[data-rq-line]':'.sales-line';
    const rows=()=>Array.from(area.children).filter(r=>r.matches(rowSelector));
    if(kind!=='quote')mountLiveTotals(form,kind,rows);
    // GG_VENTAS_PARTIDAS_V9: controles externos a las partidas.
    // Las filas reales conservan sus elementos, IDs y campos al cambiar de posición.
    const canInsert=!derived&&typeof addLine==='function';
    const gaps=new Map();
    function insertLine(before=null){
      if(!form.isConnected||(before&&before.parentElement!==area)||form.dataset.saving==='1')return;
      const submit=form.closest('.sales-modal')?.querySelector('footer [form="'+form.id+'"]');
      if(submit?.disabled)return;
      const previous=new Set(rows());
      addLine();
      const added=rows().find(row=>!previous.has(row));
      if(!added)return;
      if(before)area.insertBefore(added,before);
      refresh();
      // El botón del pie está fuera del form; notificar también el nuevo orden al autosave.
      form.dispatchEvent(new Event('input',{bubbles:true}));
      const field=added.querySelector('[data-q-code],[data-o-code],[data-r-code]');
      if(field){
        field.focus({preventScroll:true});
        added.scrollIntoView({block:'nearest',inline:'nearest'});
      }
    }
    function syncGaps(list){
      if(!canInsert)return;
      const wanted=new Set(list.slice(1));
      for(const [row,gap] of gaps){
        if(!wanted.has(row)){gap.remove();gaps.delete(row);}
      }
      list.slice(1).forEach((row,i)=>{
        let gap=gaps.get(row);
        if(!gap){
          gap=document.createElement('button');
          gap.type='button';
          gap.className='gg9-insert-gap';
          gap.setAttribute('data-gg9-insert','');
          gap.innerHTML='<span aria-hidden="true">＋ Agregar partida aquí</span>';
          gap.addEventListener('click',()=>insertLine(row));
          gaps.set(row,gap);
        }
        const label='Insertar partida entre '+(i+1)+' y '+(i+2);
        gap.setAttribute('aria-label',label);
        gap.title=label;
        if(row.previousElementSibling!==gap)area.insertBefore(gap,row);
      });
    }
    if(canInsert){
      const footer=form.closest('.sales-modal')?.querySelector(':scope > footer');
      if(footer){
        const button=document.createElement('button');
        button.type='button';
        button.className='sales-btn gg9-add-bottom';
        button.setAttribute('data-gg9-add-bottom','');
        button.textContent='+ Partida';
        button.addEventListener('click',()=>insertLine());
        footer.classList.add('gg9-lines-footer');
        footer.prepend(button);
      }
    }
    const markup='<span data-gg5-number></span><button type="button" class="sales-mini" data-gg5-move="up" aria-label="Subir partida" title="Subir partida">↑</button><button type="button" class="sales-mini" data-gg5-move="down" aria-label="Bajar partida" title="Bajar partida">↓</button>';
    function refresh(){
      const list=rows();let n=0;
      for(const [i,row] of list.entries()){
        let ctl=row.querySelector('.gg5-order');
        if(!ctl){ctl=document.createElement('div');ctl.className='gg5-order';ctl.innerHTML=markup;(derived?row.querySelector('[data-gg5-order-cell]'):row)?.prepend(ctl);}
        const selected=!derived||Number(row.querySelector('[data-rq-qty]')?.value)>0;
        const label=selected?'Partida '+(++n):'Sin surtir';
        const number=ctl.querySelector('[data-gg5-number]');if(number.textContent!==label)number.textContent=label;
        ctl.querySelector('[data-gg5-move="up"]').disabled=i===0;
        ctl.querySelector('[data-gg5-move="down"]').disabled=i===list.length-1;
      }
      syncGaps(list);
      refreshLiveTotals(form);
    }
    area.addEventListener('click',e=>{
      const button=e.target.closest('[data-gg5-move]');if(!button)return;
      e.preventDefault();e.stopPropagation();
      const row=button.closest(rowSelector),list=rows(),index=list.indexOf(row);
      const other=list[index+(button.dataset.gg5Move==='up'?-1:1)];if(!other)return;
      if(button.dataset.gg5Move==='up')area.insertBefore(row,other);else area.insertBefore(other,row);
      refresh();form.dispatchEvent(new Event('input',{bubbles:true}));
    });
    if(derived)area.addEventListener('input',refresh);
    new MutationObserver(refresh).observe(area,{childList:true});refresh();
  }
  function manageAddresses(clientId){
    const s=S(),client=find('clients',clientId);if(!client)return;
    s.openNestedModal({title:'Direcciones de entrega · '+client.legal_name,wide:true,body:`
      <form data-gg5-address-form><input type="hidden" name="id"><div class="sales-grid two">
      <div class="sales-field"><label>Nombre corto *</label><input required name="label" maxlength="160" placeholder="Obra, sucursal, bodega"></div>
      <div class="sales-field full"><label>Dirección completa *</label><textarea required name="address" maxlength="2000" rows="3"></textarea></div></div>
      <div class="sales-actions"><button class="sales-btn primary" type="submit">Guardar dirección</button><button class="sales-btn" type="button" data-gg5-reset>Nueva / limpiar</button></div>
      <div class="sales-form-msg" data-gg5-error role="alert"></div></form><div class="sales-list" data-gg5-address-list></div>`,onOpen(layer){
        const form=layer.querySelector('[data-gg5-address-form]'),list=layer.querySelector('[data-gg5-address-list]'),msg=layer.querySelector('[data-gg5-error]');let rows=[],busy=false;
        const table=()=>s.db.from('sales_client_delivery_addresses_v5');
        async function load(){const {data,error}=await table().select('*').eq('client_id',clientId).order('label');if(error)throw error;rows=data||[];
          list.innerHTML=rows.map(r=>`<article class="sales-list-row"><div><strong>${esc(r.label)}</strong><small style="white-space:pre-wrap">${esc(r.address)}</small></div><div><button type="button" class="sales-mini" data-gg5-edit="${r.id}">Editar</button><button type="button" class="sales-mini danger" data-gg5-delete="${r.id}">Eliminar</button></div></article>`).join('')||'<div class="sales-empty">Sin direcciones registradas.</div>';}
        function reset(){form.reset();form.elements.id.value='';msg.textContent='';}
        layer.querySelector('[data-gg5-reset]').onclick=reset;
        form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;msg.textContent='';const save=form.querySelector('[type=submit]');save.disabled=true;
          try{const id=form.elements.id.value,label=form.elements.label.value.trim(),address=form.elements.address.value.trim();if(!label||!address)throw Error('Completa nombre y dirección.');
            const query=id?table().update({label,address}).eq('id',id).eq('client_id',clientId):table().insert({client_id:clientId,label,address});
            const {data,error}=await query.select('id').single();if(error||!data)throw error||Error('No se guardó la dirección.');reset();await load();s.toast('Dirección guardada.');
          }catch(e){msg.textContent=e.message;}finally{busy=false;save.disabled=false;}};
        list.onclick=async e=>{const edit=e.target.closest('[data-gg5-edit]'),del=e.target.closest('[data-gg5-delete]');if(busy||(!edit&&!del))return;const r=rows.find(x=>x.id===(edit?.dataset.gg5Edit||del?.dataset.gg5Delete));if(!r)return;
          if(edit){form.elements.id.value=r.id;form.elements.label.value=r.label;form.elements.address.value=r.address;form.elements.label.focus();return;}
          if(!confirm('¿Eliminar esta dirección del catálogo? Los documentos históricos no cambiarán.'))return;busy=true;
          try{const {data,error}=await table().delete().eq('id',r.id).eq('client_id',clientId).select('id').single();if(error||!data)throw error||Error('No se eliminó.');if(form.elements.id.value===r.id)reset();await load();s.toast('Dirección eliminada.');}catch(e){msg.textContent=e.message;}finally{busy=false;}};
        load().catch(e=>msg.textContent=e.message);
      }});
  }
  window.GGSalesV5={eye,bindPreview,remissionDraft,orderDraft,mountForm,manageAddresses,refreshLiveTotals};
})();
