/* GG · precios monetarios visuales y búsqueda de catálogos en los propios editores. */
(()=>{
'use strict';
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const priceSel='input[data-q-price],input[data-r-price],input[data-o-price],input[data-q-amount],input[data-r-amount],input[data-o-amount]';
const formatter=new Intl.NumberFormat('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=new Map(),catalogs=new Map(),catalogSel='#salesClientList,#salesCompanyList,#salesSimpleList,#salesSupplierList,#salesFormatList,#salesCatList,#salesPlusAddressList';
function updatePrice(input,r){
 if(!input.isConnected)return;
 const raw=input.value,n=Number(raw),show=raw!==''&&Number.isFinite(n)&&(document.activeElement!==input||input.readOnly||input.disabled);
 const text=show?(n<0?'−$':'$')+formatter.format(Math.abs(n)):'';
 if(r.label.textContent!==text)r.label.textContent=text;
 r.wrap.classList.toggle('gg10-money-show',show);
 if(show){const cs=getComputedStyle(input);r.label.style.font=cs.font;r.label.style.textAlign=cs.textAlign;r.label.style.paddingLeft=cs.paddingLeft;r.label.style.paddingRight=cs.paddingRight;r.label.style.opacity=input.disabled||input.readOnly?'.82':'1';}
}
function attachPrice(input){
 if(money.has(input)||!input.parentNode)return;
 // The quote extension moves the price into its profit group; wait until it is there.
 if(input.hasAttribute('data-q-price')&&!input.closest('.gg-price-profit'))return;
 const wrap=document.createElement('span'),label=document.createElement('span');
 wrap.className='gg10-money-wrap';label.className='gg10-money-label';label.setAttribute('aria-hidden','true');
 label.style.color=getComputedStyle(input).color;
 input.before(wrap);wrap.append(input,label);
 const r={wrap,label};money.set(input,r);
 for(const evt of ['focus','blur','input','change'])input.addEventListener(evt,()=>updatePrice(input,r));
 updatePrice(input,r);
}
function filter(r){
 const q=norm(r.input.value);
 const rows=[...r.list.querySelectorAll(':scope > .sales-list-row, :scope > .sales-plus-address-item')];
 let count=0;
 for(const row of rows){const visible=!q||norm(row.textContent).includes(q);row.toggleAttribute('data-gg10-filtered',!visible);if(visible)count++;}
 const text=count+' de '+rows.length+' registros';
 if(r.count.textContent!==text)r.count.textContent=text;
}
function attachCatalog(list){
 if(catalogs.has(list)||list.hidden||!list.closest('.sales-modal'))return;
 const container=list.parentElement,form=[...container.children].find(el=>el.tagName==='FORM');
 if(!form)return;
 const block=document.createElement('section');block.className='gg10-catalog';
 const toolbar=document.createElement('div');toolbar.className='gg10-catalog-toolbar';
 const input=document.createElement('input');input.type='search';input.placeholder='Buscar registro por nombre, RFC o correo…';input.setAttribute('aria-label','Buscar en catálogo');
 const count=document.createElement('small');count.setAttribute('aria-live','polite');
 toolbar.append(input,count);block.append(toolbar);form.before(block);block.append(list);
 const r={list,input,count,block,form};catalogs.set(list,r);
 input.addEventListener('input',()=>filter(r));
 // Existing delegated edit handler populates the form; do not copy or replace rows/listeners.
 list.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||!Array.from(b.attributes).some(a=>a.name.startsWith('data-')&&a.name.includes('edit')))return;
   requestAnimationFrame(()=>{if(form.isConnected)form.scrollIntoView({block:'nearest',behavior:'smooth'});});
 });
 filter(r);
}
let scheduled=false;
function scan(){
 scheduled=false;
 for(const [input,r] of money){if(!input.isConnected){money.delete(input);continue;}if(input.parentElement!==r.wrap){r.wrap.remove();money.delete(input);continue;}updatePrice(input,r);}
 document.querySelectorAll(priceSel).forEach(attachPrice);
 for(const [list,r] of catalogs){if(!list.isConnected){r.block.remove();catalogs.delete(list);continue;}r.block.hidden=list.hidden;filter(r);}
 document.querySelectorAll(catalogSel).forEach(attachCatalog);
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(scan);}}
const start=()=>{
 new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
 document.addEventListener('input',schedule,true);document.addEventListener('change',schedule,true);
 setInterval(()=>{if(!document.hidden)for(const [input,r] of money)if(input.isConnected)updatePrice(input,r);},300);
 schedule();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
