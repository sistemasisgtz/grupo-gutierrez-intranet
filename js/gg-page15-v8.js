/* GG V8 · paginación de listados, conserva estado y eventos originales */
(()=>{'use strict';
if(window.GGPage15)return;
const sizes10=new Set(['salesQuoteList','salesOdcList','salesRemList','salesMatList','salesHistoryList','warehouseHistoryList','warehouseRecentMovements','warehouseInventoryRequests']);
async function fetchAll(factory){
 const data=[];const step=500;
 try{for(let off=0;;off+=step){const r=await factory().range(off,off+step-1);if(r.error)return {data:null,error:r.error};data.push(...(r.data||[]));if((r.data||[]).length<step)return {data,error:null};}}catch(error){return {data:null,error};}
}
window.GGPage15={fetchAll};
const style=document.createElement('style');style.textContent=`
#salesFormatList[hidden]{display:none!important}
[data-gg8-page-hidden]{display:none!important}
.gg8-pages{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:10px 0;padding:8px 0;color:inherit;font-size:12px}
.gg8-pages button{font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:7px;padding:6px 10px;cursor:pointer;min-width:30px}
.gg8-pages button[aria-current=page]{background:#426b91;color:white;border-color:#426b91;font-weight:700}.gg8-pages button:disabled{opacity:.4;cursor:default}.gg8-pages small{margin-right:8px}
.gg7-option-edit,.gg7-edit-format{font:inherit;cursor:pointer;border:1px solid currentColor;color:inherit;background:transparent;border-radius:6px;padding:4px 8px}.gg7-option-edit{float:right;margin-left:8px;font-size:11px}.gg7-edit-format{margin:4px;align-self:stretch}.gg7-option{overflow:auto}.gg7-trigger{max-width:100%;min-width:0}
`;document.head.append(style);
// Selectores explícitos: no se paginan partidas de documentos, tablas de captura ni calendarios.
const specs=[
 ['#salesQuoteList','table > tbody > tr'],['#salesOdcList','table > tbody > tr'],['#salesRemList','table > tbody > tr'],['#salesMatList','table > tbody > tr'],['#salesHistoryList',':scope > .sales-history-row'],
 ['#warehouseHistoryList',':scope > .warehouse-history-item'],['#warehouseRecentMovements',':scope > .warehouse-feed-item'],['#warehouseProductsBody',':scope > tr'],['#warehouseInventoryBody',':scope > tr'],['#warehouseInventoryRequests',':scope > article'],
 ['#rvRequestList',':scope > .rv-request'],['#rvUpcoming',':scope > .rv-v2-person'],['#employeesTableBody',':scope > tr'],['#nHistoryRows',':scope > .n-history-row','payroll'],['#financeRequestsTable','table > tbody > tr'],['#paymentGroupRequests','table > tbody > tr'],['#paymentMyRequests','table > tbody > tr'],['#ggProjTable','table > tbody > tr'],['#wfInvoiceList',':scope > .wf-invoice-card'],['.wf-history',':scope > .wf-batch'],['#wfContent .wf-panel',':scope > .wf-invoice-card, :scope > .wf-batch, :scope > .wf-approval-batch'],['#ggRelatedResults .gg-related-company',':scope > .gg-related-group'],['#ggRelatedResults .gg-related-group',':scope > .gg-related-row'],['#nHistoryRows .n-history-detail',':scope > .n-row']
];
const records=new Map();let queued=false;
function anchor(host){return host.tagName==='TBODY'?host.closest('table'):host;}
function update(host,selector,kind){
 const SIZE=sizes10.has(host.id)?10:15;
 const nodes=[...host.querySelectorAll(selector)].filter(n=>!(n.tagName==='TR'&&n.querySelector(':scope > td[colspan]')&&n.children.length===1));
 let rec=records.get(host);if(!rec){rec={page:0,bar:null,items:[]};records.set(host,rec);}
 const pages=Math.max(1,Math.ceil(nodes.length/SIZE));rec.page=Math.min(rec.page,pages-1);
 const groups=nodes.map(n=>kind==='payroll'&&n.nextElementSibling?.classList.contains('n-history-detail')?[n,n.nextElementSibling]:[n]);
 for(const [i,g] of groups.entries())for(const n of g)n.toggleAttribute('data-gg8-page-hidden',i<rec.page*SIZE||i>=(rec.page+1)*SIZE);
 const flat=groups.flat(), set=new Set(flat);for(const n of rec.items)if(n.isConnected&&!set.has(n))n.removeAttribute('data-gg8-page-hidden');
 rec.items=flat;
 if(pages===1){rec.bar?.remove();rec.bar=null;return;}
 const target=anchor(host);if(!target?.parentNode)return;
 if(!rec.bar?.isConnected){rec.bar=document.createElement('nav');rec.bar.className='gg8-pages';rec.bar.setAttribute('aria-label','Paginación del listado');if(host.matches('details,.n-history-detail,.wf-panel,.gg-related-company,.gg-related-group'))host.append(rec.bar);else target.after(rec.bar);}
 const signature=[rec.page,pages,nodes.length].join(':');if(rec.bar.dataset.sig===signature)return;rec.bar.dataset.sig=signature;rec.bar.replaceChildren();
 const caption=document.createElement('small');caption.textContent=`${rec.page*SIZE+1}–${Math.min((rec.page+1)*SIZE,nodes.length)} de ${nodes.length}`;rec.bar.append(caption);
 const button=(text,p,disabled=false)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;if(p===rec.page&&/^\d+$/.test(text))b.setAttribute('aria-current','page');b.onclick=()=>{rec.page=p;update(host,selector,kind);target.scrollIntoView({block:'nearest',behavior:'smooth'});};rec.bar.append(b);};
 button('‹',rec.page-1,rec.page===0);
 const nums=[...new Set([0,...Array.from({length:5},(_,i)=>rec.page+i-2).filter(x=>x>=0&&x<pages),pages-1])].sort((a,b)=>a-b);let prev=-1;
 for(const p of nums){if(prev>=0&&p-prev>1){const dots=document.createElement('span');dots.textContent='…';rec.bar.append(dots);}button(String(p+1),p);prev=p;}
 button('›',rec.page+1,rec.page===pages-1);
}
function scan(){queued=false;for(const [host,rec] of records)if(!host.isConnected){rec.bar?.remove();records.delete(host);}for(const [sel,child,kind] of specs)for(const host of document.querySelectorAll(sel))update(host,child,kind);}
function schedule(){if(!queued){queued=true;requestAnimationFrame(scan);}}
function start(){new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});document.addEventListener('input',e=>{if(e.target.matches('input[type=search],input[type=date],select,input[id*="Search"],input[id*="Filter"]')&&!e.target.closest('form,.sales-modal-backdrop,.gg8-pages,.gg7-picker')){for(const r of records.values())r.page=0;schedule();}},true);schedule();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
