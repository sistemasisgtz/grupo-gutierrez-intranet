/* GG_VENTAS_2026_V31 · Ganancia editable, precio de catálogo protegido, código automático y edición contextual */
(() => {
  'use strict';
  if (window.GGSalesQuoteV31) return;
  const S = () => window.GGSales;
  const $ = (selector, root=document) => root.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const numeric = n => Number(n == null || n === '' ? 0 : n);
  const round2 = n => (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2);
  const norm = str => String(S()?.normalize?.(str) ?? str ?? '').trim().toUpperCase();
  const toast = (text,error=false) => S()?.toast?.(text,error);

  function catalogInfo(productId) {
    const state=S()?.state;
    if(!state || !productId)return null;
    const product=state.products.find(p=>p.id===productId);
    if(!product)return null;
    const group=$('#salesQPriceGroup')?.value;
    const tariff=state.prices.find(p=>p.price_group_id===group && p.product_id===productId);
    const info=tariff || product;
    const value=info?.unit_price;
    return {
      product,
      price:(value==null || value==='') ? 0 : numeric(value),
      currency:info?.currency || 'M.N.',
      source:tariff?'grupo de precios':'precio base del producto'
    };
  }

  function updateReference(row) {
    if(!row?.isConnected)return;
    const label=$('.ggv31-original-price',row);
    if(!label)return;
    const id=row.dataset.productId;
    if(!id){
      label.textContent='Precio original del grupo: — (partida manual)';
      label.title='Esta partida no está vinculada a un producto del catálogo.';
      return;
    }
    const info=catalogInfo(id);
    if(!info){
      label.textContent='Precio original del grupo: — (producto no encontrado)';
      return;
    }
    const fromSnapshot=row.dataset.ggv31CatalogPrice;
    const base=fromSnapshot==null ? info.price : Number(fromSnapshot);
    const curr=row.dataset.ggv31CatalogCurrency || info.currency;
    label.textContent='Precio original del grupo: $'+round2(base)+' '+curr;
    label.title='Referencia fija antes de aplicar el porcentaje de ganancia. '+info.source+'.';
    label.classList.toggle('ggv31-free-price',base===0);
  }

  function applyProduct(row,product) {
    if(!row?.isConnected || !product)return;
    const info=catalogInfo(product.id);
    if(!info){toast('No pude localizar la ficha del producto.',true);return;}
    const unit=S().state.units.find(u=>u.id===product.unit_id);
    row.dataset.productId=product.id;
    row.dataset.ggv31BaseProductId='';
    delete row.dataset.ggv3OriginalPrice;
    delete row.dataset.ggv3OriginalCurrency;
    row.dataset.ggBasePrice=round2(info.price);
    const set=(sel,value)=>{const input=$(sel,row);if(input)input.value=value;return input;};
    set('[data-q-unit]',unit?.abbreviation || '');
    set('[data-q-code]',product.code || '');
    set('[data-q-desc]',product.description || '');
    const p=set('[data-q-price]',round2(info.price));
    set('[data-q-currency]',info.currency==='USD'?'USD':'M.N.');
    const profit=$('[data-q-profit]',row);
    if(profit){profit.value='';profit.setCustomValidity('');}
    window.GGSalesQuoteV3?.lockCatalogRow?.(row);
    p?.dispatchEvent(new Event('input',{bubbles:true}));
    updateReference(row);
  }

  function autoFromCode(row) {
    if(!row?.isConnected || !row.closest('#salesQItems'))return;
    const code=$('[data-q-code]',row)?.value.trim();
    if(!code)return;
    const group=$('#salesQProductGroup')?.value;
    if(!group){toast('Elige primero el grupo de productos.',true);return;}
    const matches=S().state.products.filter(p=>p.active!==false && p.group_id===group && norm(p.code)===norm(code));
    if(matches.length===1){
      if(row.dataset.productId===matches[0].id)return;
      applyProduct(row,matches[0]);
      toast('Producto '+matches[0].code+' cargado automáticamente.');
    }else if(matches.length>1){
      toast('La clave '+code+' está duplicada. Selecciona el producto con la lupa.',true);
    }else if(row.dataset.productId){
      // No conservar ocultamente un producto enlazado cuando escriben otra clave.
      const old=S().state.products.find(p=>p.id===row.dataset.productId);
      if(old && norm(old.code)!==norm(code)){
        row.dataset.productId='';
        delete row.dataset.ggv31CatalogPrice;
        delete row.dataset.ggv31CatalogCurrency;
        delete row.dataset.ggv31BaseProductId;
        delete row.dataset.ggv3OriginalPrice;
        delete row.dataset.ggv3OriginalCurrency;
        const price=$('[data-q-price]',row);
        if(price)price.value='';
        const profit=$('[data-q-profit]',row);
        if(profit)profit.value='';
        window.GGSalesQuoteV3?.lockCatalogRow?.(row);
        price?.dispatchEvent(new Event('input',{bubbles:true}));
        updateReference(row);
        toast('Clave no encontrada. La partida quedó manual; captura su precio.',false);
      }
    }
  }

  function editProduct(productId,afterSave=()=>{}) {
    const s=S();
    const p=s?.state.products.find(x=>x.id===productId);
    if(!p){toast('El producto ya no se encuentra en el catálogo.',true);return;}
    if(typeof s.openNestedModal!=='function'){toast('No está disponible el editor de productos.',true);return;}
    s.openNestedModal({
      kicker:'PRODUCTO · EDICIÓN RÁPIDA',
      title:'Editar '+(p.code||'producto'),
      wide:true,
      body:`<form class="ggv31-product-form" data-ggv31-product-form>
        <div class="ggv31-editor-grid">
          <label>Grupo de productos<select name="group" required>${s.state.productGroups.map(g=>`<option value="${esc(g.id)}" ${g.id===p.group_id?'selected':''}>${esc(g.name)}</option>`).join('')}</select></label>
          <label>Unidad<select name="unit" required>${s.state.units.map(u=>`<option value="${esc(u.id)}" ${u.id===p.unit_id?'selected':''}>${esc(u.name || u.abbreviation)}</option>`).join('')}</select></label>
          <label>Clave<input name="code" required maxlength="100" value="${esc(p.code)}"></label>
          <label>Moneda<select name="currency"><option value="M.N." ${p.currency!=='USD'?'selected':''}>M.N.</option><option value="USD" ${p.currency==='USD'?'selected':''}>USD</option></select></label>
          <label class="wide">Descripción<textarea name="description" rows="3" required>${esc(p.description)}</textarea></label>
          <label>Precio base<input name="price" type="number" min="0" step="0.01" placeholder="Sin precio" value="${esc(p.unit_price??'')}"></label>
        </div>
        <p class="ggv31-editor-hint">Si este producto tiene un precio propio en el grupo de precios de la cotización, ese precio seguirá teniendo prioridad.</p>
        <div class="ggv31-form-error" data-ggv31-error role="alert"></div>
        <div class="ggv31-editor-actions"><button type="button" class="sales-btn" data-ggv31-cancel>Cancelar</button><button type="submit" class="sales-btn primary">Guardar producto</button></div>
      </form>`,
      onOpen(layer){
        const form=$('[data-ggv31-product-form]',layer);
        const message=$('[data-ggv31-error]',layer);
        $('[data-ggv31-cancel]',layer).onclick=()=>s.closeNestedModal(layer);
        form.onsubmit=async e=>{
          e.preventDefault();
          const save=$('[type="submit"]',form);
          if(save.disabled)return;
          message.textContent='';
          const fields=new FormData(form);
          const raw=String(fields.get('price')??'').trim();
          const price=raw===''?null:Number(raw);
          if(raw!=='' && (!Number.isFinite(price)||price<0)){
            message.textContent='El precio debe ser un número válido mayor o igual a cero.';
            return;
          }
          const payload={
            group_id:String(fields.get('group')||''),
            unit_id:String(fields.get('unit')||''),
            code:String(fields.get('code')||'').trim(),
            description:String(fields.get('description')||'').trim(),
            unit_price:price,
            currency:String(fields.get('currency')||'M.N.')
          };
          if(!payload.code||!payload.description){message.textContent='La clave y descripción son obligatorias.';return;}
          save.disabled=true;
          try{
            const {error}=await s.db.from('sales_products').update(payload).eq('id',p.id);
            if(error)throw error;
            await s.reload('products');
            s.closeNestedModal(layer);
            try{afterSave();}catch(error){console.warn('[Ventas V3.1] No se pudo refrescar la lista:',error);}
            toast('Producto actualizado. Selecciónalo para tomar sus datos nuevos.');
          }catch(error){message.textContent=error.message || String(error);}
          finally{save.disabled=false;}
        };
      }
    });
  }

  const queued=new WeakMap();
  function queueCode(row,delay){
    const old=queued.get(row);
    if(old)clearTimeout(old);
    if(delay===0){queued.delete(row);autoFromCode(row);return;}
    queued.set(row,setTimeout(()=>{queued.delete(row);autoFromCode(row);},delay));
  }
  document.addEventListener('input', e=>{
    if(!e.target.matches?.('#salesQItems [data-q-code]'))return;
    const row=e.target.closest('.sales-line');
    if(row)queueCode(row,320);
  },true);
  document.addEventListener('change',e=>{
    if(!e.target.matches?.('#salesQItems [data-q-code]'))return;
    const row=e.target.closest('.sales-line');
    if(row)queueCode(row,0);
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key!=='Enter' || !e.target.matches?.('#salesQItems [data-q-code]'))return;
    e.preventDefault();
    const row=e.target.closest('.sales-line');
    if(row)queueCode(row,0);
  },true);

  window.GGSalesQuoteV31={catalogInfo,updateReference,applyProduct,editProduct};
})();
