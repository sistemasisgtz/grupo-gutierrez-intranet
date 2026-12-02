/* GG_VENTAS_2026_V3 · Cotizaciones: contactos, requisición, dependencias y precios de catálogo */
(() => {
  'use strict';
  if (window.GGSalesQuoteV3) return;
  const tableDeps = 'sales_client_dependencies_v3';
  const tableExtras = 'sales_quote_extras_v3';
  const S = () => window.GGSales;
  const db = () => S().db;
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const msg = (value, error = false) => S().toast(value, error);
  const getClient = id => S().state.clients.find(c => c.id === id);
  const money = n => Number(n || 0).toFixed(2);
  const isGuid = x => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x || '');

  // Dependencias son distintas de la dirección fiscal: se consultan
  // por cliente, pero en la cotización se guarda una instantánea.
  function openDependencies() {
    const app = S();
    app.openModal({
      title: 'Dependencias de clientes', wide: true,
      body: `
      <div class="ggv3-manager">
        <label class="sales-field"><span>Cliente</span><select id="ggv3ManageClient">
          <option value="">Selecciona el cliente...</option>
          ${app.state.clients.map(c => `<option value="${c.id}">${esc(c.legal_name)}</option>`).join('')}
        </select></label>
        <form id="ggv3DepForm" class="ggv3-dep-form" hidden>
          <input type="hidden" id="ggv3DepId">
          <div class="sales-field"><label>Nombre de dependencia *</label>
            <input id="ggv3DepName" maxlength="160" required placeholder="Ej. Escuela Primaria Central"></div>
          <div class="sales-field"><label>Texto de la dependencia para cotización</label>
            <textarea id="ggv3DepText" rows="2" maxlength="1600" placeholder="Dirección, área, referencia o datos adicionales..."></textarea></div>
          <div class="ggv3-buttons"><button class="sales-btn primary" type="submit">Guardar dependencia</button>
            <button type="button" id="ggv3DepCancel" class="sales-btn">Cancelar edición</button></div>
        </form>
        <div id="ggv3DepStatus" class="sales-form-msg" role="status"></div>
        <div id="ggv3DepList" class="ggv3-dep-list"></div>
      </div>`,
      onOpen(root) {
        const select = $('#ggv3ManageClient', root);
        const form = $('#ggv3DepForm', root);
        const list = $('#ggv3DepList', root);
        const status = $('#ggv3DepStatus', root);
        let rows = [];
        const clear = () => {form.reset(); $('#ggv3DepId', root).value='';};
        const load = async () => {
          const client = select.value;
          clear();
          form.hidden = !client;
          list.innerHTML = client ? 'Cargando...' : '<div class="sales-empty">Selecciona un cliente para administrar sus dependencias.</div>';
          if (!client) return;
          const {data,error} = await db().from(tableDeps).select('*')
            .eq('client_id',client).order('name');
          if (error) {status.textContent=error.message;list.innerHTML='';return;}
          if (select.value !== client || !list.isConnected) return;
          rows = data || [];
          list.innerHTML = rows.length ? rows.map(d => `
            <article class="ggv3-dep-item">
              <div><strong>${esc(d.name)}</strong><small>${esc(d.quote_text || 'Sin texto adicional')}</small></div>
              <div class="ggv3-buttons">
                <button class="sales-mini" type="button" data-edit-dep="${d.id}">Editar</button>
                <button class="sales-mini danger" type="button" data-remove-dep="${d.id}">Eliminar</button>
              </div>
            </article>`).join('') : '<div class="sales-empty">Este cliente aún no tiene dependencias.</div>';
        };
        select.onchange=load;
        $('#ggv3DepCancel',root).onclick=clear;
        form.onsubmit=async e=>{
          e.preventDefault();status.textContent='';
          const client=select.value;
          if(!client)return;
          const id=$('#ggv3DepId',root).value;
          const payload={client_id:client,name:$('#ggv3DepName',root).value.trim(),quote_text:$('#ggv3DepText',root).value.trim()};
          if(!payload.name){status.textContent='Escribe el nombre.';return;}
          const query=id ? db().from(tableDeps).update(payload).eq('id',id).eq('client_id',client)
            : db().from(tableDeps).insert(payload);
          const {error}=await query;
          if(error){status.textContent=error.message;return;}
          await load();msg('Dependencia guardada.');
        };
        list.onclick=async e=>{
          const edit=e.target.closest('[data-edit-dep]');
          const remove=e.target.closest('[data-remove-dep]');
          const id=edit?.dataset.editDep || remove?.dataset.removeDep;
          if(!isGuid(id))return;
          const dep=rows.find(d=>d.id===id);
          if(!dep)return;
          if(edit){
            $('#ggv3DepId',root).value=dep.id;
            $('#ggv3DepName',root).value=dep.name;
            $('#ggv3DepText',root).value=dep.quote_text || '';
            $('#ggv3DepName',root).focus();
          } else if(remove && confirm(`¿Eliminar la dependencia "${dep.name}"? Las cotizaciones existentes conservarán su texto.`)) {
            const {error}=await db().from(tableDeps).delete().eq('id',id).eq('client_id',select.value);
            if(error){status.textContent=error.message;return;}
            await load();msg('Dependencia eliminada.');
          }
        };
        load();
      }
    });
  }

  function contactKey(c) {return JSON.stringify([c?.name || '', c?.title || '',c?.phone || '',c?.email || '']);}
  async function mountQuote(root, base, copy) {
    const form=$('#salesQuoteForm',root);
    if(!form || form.dataset.ggv3Mounted)return;
    form.dataset.ggv3Mounted='1';
    const client=$('#salesQClient',form);
    const contact=$('#ggv3Contact',form);
    const dep=$('#ggv3Dependency',form);
    const depCheck=$('#ggv3UseDependency',form);
    const req=$('#ggv3Requisition',form);
    const reqCheck=$('#ggv3UseRequisition',form);
    const note=$('#ggv3QuoteNotice',form);
    let version=0;
    let rows=[];
    let historicContact=null;
    const updateToggles=()=>{
      dep.disabled=!depCheck.checked || !client.value;
      req.disabled=!reqCheck.checked;
      if(!depCheck.checked)dep.value='';
    };
    async function refreshClient(preserve=false){
      const stamp=++version;
      const id=client.value;
      const clientData=getClient(id);
      const chosen=preserve ? contact.value : '';
      const selectedDep=preserve ? dep.value : '';
      contact.innerHTML='<option value="">Sin contacto en el PDF</option>'+
        (clientData?.contacts || []).map((c,i)=>`<option value="${i}">${esc([c.name,c.title,c.email].filter(Boolean).join(' · ') || 'Contacto '+(i+1))}</option>`).join('');
      if(historicContact && ![...(clientData?.contacts||[])].some(x=>contactKey(x)===contactKey(historicContact))) {
        contact.insertAdjacentHTML('beforeend','<option value="hist">Contacto histórico (conservar)</option>');
      }
      if(chosen && [...contact.options].some(opt=>opt.value===chosen))contact.value=chosen;
      dep.innerHTML='<option value="">Selecciona dependencia...</option>';
      rows=[];
      updateToggles();
      if(!id)return;
      const {data,error}=await db().from(tableDeps).select('*').eq('client_id',id).order('name');
      if(stamp!==version || !form.isConnected || client.value!==id)return;
      if(error){note.textContent='No se pudieron cargar dependencias: '+error.message;return;}
      note.textContent='';
      rows=data||[];
      dep.innerHTML='<option value="">Selecciona dependencia...</option>'+
        rows.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('');
      if(selectedDep && rows.some(d=>d.id===selectedDep))dep.value=selectedDep;
      updateToggles();
    }
    client.addEventListener('change',()=>{
      historicContact=null;depCheck.checked=false;contact.value='';refreshClient();
    });
    depCheck.addEventListener('change',updateToggles);
    reqCheck.addEventListener('change',updateToggles);
    // El guardado automático de V2 restaura campos después de consultar Supabase.
    // Rehacer las opciones dependientes del cliente al restaurar ese borrador.
    form.addEventListener('ggv3:draftrestored', async event=>{
      const fields=event.detail?.fields || {};
      const draftClient=fields.salesQClient || '';
      if(draftClient && client.value!==draftClient)client.value=draftClient;
      historicContact=null;
      await refreshClient();
      if(!form.isConnected)return;
      if(fields.ggv3Contact!=null && [...contact.options].some(o=>o.value===fields.ggv3Contact)){
        contact.value=fields.ggv3Contact;
      }
      depCheck.checked=Boolean(fields.ggv3UseDependency);
      if(depCheck.checked && rows.some(d=>d.id===fields.ggv3Dependency))dep.value=fields.ggv3Dependency;
      else depCheck.checked=false;
      reqCheck.checked=Boolean(fields.ggv3UseRequisition);
      req.value=fields.ggv3Requisition || '';
      updateToggles();
    });
    await refreshClient();
    if(base?.id){
      const {data,error}=await db().from(tableExtras).select('*').eq('quote_id',base.id).maybeSingle();
      if(!form.isConnected)return;
      if(error){note.textContent='No se pudieron recuperar los campos adicionales: '+error.message;form.dataset.ggv3LoadError='1';return;}
      if(!data && !copy && base?.id){
        // Una cotización histórica sin V3 conservaba el primer contacto del cliente.
        if(getClient(client.value)?.contacts?.length)contact.value='0';
      }
      if(data){
        // Al copiar se conserva la selección; se crea un snapshot nuevo al guardar.
        if(client.value===data.client_id){
          historicContact=data.contact_snapshot || null;
          form.__ggv3HistoricalContact=historicContact;
          const all=getClient(client.value)?.contacts || [];
          const ix=all.findIndex(c=>contactKey(c)===contactKey(historicContact));
          if(ix>=0)contact.value=String(ix);
          else if(historicContact){
            contact.insertAdjacentHTML('beforeend','<option value="hist">Contacto histórico (conservar)</option>');
            contact.value='hist';
          }
          depCheck.checked=Boolean(data.show_dependency && data.dependency_id);
          if(depCheck.checked && rows.some(d=>d.id===data.dependency_id))dep.value=data.dependency_id;
          else if(depCheck.checked){depCheck.checked=false;note.textContent='La dependencia anterior ya no existe: selecciona una vigente.';}
          reqCheck.checked=Boolean(data.show_requisition);
          req.value=data.requisition || '';
          updateToggles();
        }
      }
    }
  }

  function readExtras() {
    const form=$('#salesQuoteForm');
    if(!form || form.dataset.ggv3LoadError)return {error:'No se pudieron cargar los datos adicionales; vuelve a abrir la cotización.'};
    const clientId=$('#salesQClient',form).value;
    const c=getClient(clientId);
    const choose=$('#ggv3Contact',form).value;
    let contactSnapshot=null;
    if(choose==='hist')contactSnapshot=form.__ggv3HistoricalContact || null;
    else if(choose!=='')contactSnapshot=c?.contacts?.[Number(choose)] || null;
    const depEnabled=$('#ggv3UseDependency',form).checked;
    const dId=$('#ggv3Dependency',form).value;
    const depOption=$('#ggv3Dependency',form).selectedOptions[0];
    const depInfo=depEnabled && isGuid(dId) ? {
      id:dId,
      name:depOption?.textContent?.trim() || ''
    } : null;
    const requestEnabled=$('#ggv3UseRequisition',form).checked;
    const request=$('#ggv3Requisition',form).value.trim();
    if(depEnabled && !depInfo)return {error:'Selecciona una dependencia o desactiva la casilla.'};
    if(requestEnabled && !request)return {error:'Escribe la requisición o desactiva su casilla.'};
    return {client_id:clientId,contact_snapshot:contactSnapshot,
      dependency_id:depInfo?.id || null,show_dependency:depEnabled,
      requisition:requestEnabled?request:null,show_requisition:requestEnabled};
  }

  async function validateBeforeSave(items, originalId) {
    const extras=readExtras();
    if(extras.error)throw Error(extras.error);
    if(extras.show_dependency){
      const {data,error}=await db().from(tableDeps).select('id,client_id,name,quote_text')
        .eq('id',extras.dependency_id).eq('client_id',extras.client_id).maybeSingle();
      if(error)throw Error('Dependencia: '+error.message);
      if(!data)throw Error('La dependencia ya no pertenece al cliente.');
    }
    const rows=[...document.querySelectorAll('#salesQItems .sales-line')].filter(r=>isGuid(r.dataset.productId));
    if(!rows.length)return;
    const pg=$('#salesQPriceGroup')?.value;
    const ids=[...new Set(rows.map(r=>r.dataset.productId))];
    let prices=[];
    if(pg){
      const {data,error}=await db().from('sales_prices').select('product_id,unit_price,currency')
        .eq('price_group_id',pg).in('product_id',ids);
      if(error)throw Error('No pude validar los precios de catálogo: '+error.message);
      prices=data||[];
    }
    for(const row of rows){
      const id=row.dataset.productId;
      const found=prices.find(p=>p.product_id===id) || S().state.products.find(p=>p.id===id);
      if(!found)throw Error('No se encontró el producto en el catálogo.');
      const raw = $('[data-q-price]',row).value;
      if(raw.trim()==='' || !Number.isFinite(Number(raw)) || Number(raw)<0)
        throw Error('Indica un precio válido para el producto de catálogo.');
      const given=money(raw);
      const expected=money(found.unit_price == null ? 0 : found.unit_price);
      const currency=($('[data-q-currency]',row).value||'M.N.').toUpperCase();
      const curr=(found.currency || 'M.N.').toUpperCase();
      // Se conserva el precio histórico de cotizaciones existentes, sin permitir editarlo.
      const unchanged=Boolean(originalId && row.dataset.itemId && row.dataset.ggv3OriginalPrice===given && row.dataset.ggv3OriginalCurrency===currency);
      // V3.2: no se permite un recargo en nuevas partidas con tarifa positiva.
      // Las partidas históricas conservan el importe final ya guardado.
      if(!unchanged && Number(expected)>0 && (given!==expected || currency!==curr)){
        throw Error('El precio y la moneda deben coincidir con el catálogo. La ganancia está bloqueada.');
      }
    }
  }

  async function previewExtras(){
    const extras=readExtras();
    if(extras.error)throw Error(extras.error);
    if(extras.show_dependency){
      const {data,error}=await db().from(tableDeps).select('name,quote_text').eq('id',extras.dependency_id).eq('client_id',extras.client_id).single();
      if(error)throw Error(error.message);
      extras.dependency_snapshot=data;
    }
    return extras;
  }
  async function saveExtras(quoteId){
    const extras=readExtras();
    if(extras.error)throw Error(extras.error);
    if(!isGuid(quoteId))throw Error('No se obtuvo el ID correcto de la cotización; no repitas el guardado.');
    const form=$('#salesQuoteForm');
    if($('#ggv3Contact',form)?.value==='hist')extras.contact_snapshot=form.__ggv3HistoricalContact || null;
    const {data,error:depError}=extras.show_dependency
      ? await db().from(tableDeps).select('name,quote_text').eq('id',extras.dependency_id).eq('client_id',extras.client_id).single()
      : {data:null,error:null};
    if(depError)throw Error('Cotización guardada; error al leer dependencia: '+depError.message);
    const payload={quote_id:quoteId,...extras,
      dependency_snapshot:data?{name:data.name,quote_text:data.quote_text}:null};
    const {error}=await db().from(tableExtras).upsert(payload,{onConflict:'quote_id'});
    if(error)throw Error('Cotización principal guardada; error al guardar contacto/dependencia/requisición: '+error.message+'. NO dupliques la cotización.');
  }

  function lockCatalogRow(row,item={}){
    if(!row || !row.isConnected)return;
    const linked=isGuid(row.dataset.productId);
    const price=$('[data-q-price]',row);
    const currency=$('[data-q-currency]',row);
    const profit=$('[data-q-profit]',row);
    const lookup=$('[data-find-price]',row);
    const product=linked ? S().state.products.find(p=>p.id===row.dataset.productId) : null;
    const pg=$('#salesQPriceGroup')?.value;
    const groupPrice=linked ? S().state.prices.find(p=>p.price_group_id===pg && p.product_id===row.dataset.productId) : null;
    const tariff=groupPrice||product;
    const original=Number(tariff?.unit_price ?? 0);
    const validOriginal=Number.isFinite(original) && original>=0 ? original : 0;
    const sameProduct=linked && row.dataset.ggv31BaseProductId===row.dataset.productId;
    const snap=item?.catalog_base_price_at_quote ?? (sameProduct ? row.dataset.ggv31CatalogPrice : null);
    const reference=snap==null ? validOriginal : Number(snap);
    const safeReference=Number.isFinite(reference) && reference>=0 ? reference : validOriginal;
    const locked=linked && safeReference>0;
    row.classList.toggle('ggv3-catalog-locked',locked);
    row.classList.toggle('ggv31-zero-price',linked&&!locked);

    if(linked){
      if(!sameProduct){
        row.dataset.ggBasePrice=locked ? money(safeReference) : (price?.value || '');
        row.dataset.ggv31BaseProductId=row.dataset.productId;
      }
      row.dataset.ggv31CatalogPrice=money(safeReference);
      row.dataset.ggv31CatalogCurrency=String(item?.catalog_base_currency_at_quote || (sameProduct ? row.dataset.ggv31CatalogCurrency : '') || tariff?.currency || 'M.N.').toUpperCase();
    }else{
      delete row.dataset.ggv31CatalogPrice;
      delete row.dataset.ggv31CatalogCurrency;
      delete row.dataset.ggv31BaseProductId;
    }
    if(price){
      price.readOnly=locked;
      price.title=locked?'Precio del catálogo protegido':'Precio editable';
    }
    if(currency){
      currency.disabled=locked;
      currency.title=locked?'Moneda original del catálogo':'Moneda editable';
    }
    if(profit){
      profit.disabled=locked;
      profit.title=locked?'Ganancia bloqueada: producto con precio de catálogo mayor a $0':'Ganancia editable sobre el precio capturado';
      profit.closest('.gg-profit-field')?.classList.toggle('ggv32-profit-locked',locked);
      if(locked)profit.setCustomValidity('');
    }
    if(lookup){lookup.disabled=locked;lookup.title=locked?'Usa la lupa de producto para elegir otro':'Buscar precio';}
    if(linked && item?.id && !row.dataset.ggv3OriginalPrice){
      row.dataset.ggv3OriginalPrice=money(item.unit_price);
      row.dataset.ggv3OriginalCurrency=String(item.currency || 'M.N.').toUpperCase();
    }
  }
  function decorateRow(row,item={}){
    if(row)lockCatalogRow(row,item);
    // ventas-mejoras vuelve a aplicar la protección al crear el input de ganancia.
  }

  window.GGSalesQuoteV3={openDependencies,mountQuote,validateBeforeSave,saveExtras,previewExtras,decorateRow,lockCatalogRow};
  document.addEventListener('ggsales:ready',()=>{
    // Protección adicional ante interacciones posteriores al alta de una fila.
    document.addEventListener('input',e=>{
      const row=e.target.closest?.('#salesQItems .sales-line');
      if(!row || !isGuid(row.dataset.productId))return;
      if(e.target.matches('[data-q-price],[data-q-profit]'))lockCatalogRow(row);
    },true);
  });
})();
