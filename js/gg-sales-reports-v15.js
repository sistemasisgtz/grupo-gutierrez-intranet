(()=>{
'use strict';
const R=window.GGReports15;
const definitions={
 quotes:{label:'Cotizaciones',table:'sales_quotes',items:'sales_quote_items',foreign:'quote_id',date:'quote_date',pdf:'quote',party:'Cliente'},
 odc:{label:'ODC',table:'sales_purchase_orders',items:'sales_purchase_order_items',foreign:'purchase_order_id',date:'order_date',pdf:'purchaseOrder',party:'Proveedor'},
 remissions:{label:'Remisiones',table:'sales_remissions',items:'sales_remission_items',foreign:'remission_id',date:'remission_date',pdf:'remission',party:'Cliente'}
};
const STATUS={pending:'Pendiente',approved:'Aprobada',rejected:'Rechazada',remissioned:'Remisionado',cancelled:'Cancelada',partial_warehouse:'Parcial / En Almacén',in_warehouse:'En Almacén',completed:'Completada',unknown:'Sin verificar'};
const col=(key,label,format,badge)=>({key,label,format,badge});
const mx=v=>R.money(v,'MXN'),usd=v=>R.money(v,'USD');
async function load(kind){
 const d=definitions[kind],db=window.GGSales.db;
 const docs=await R.all(()=>db.from(d.table).select('*').order(d.date,{ascending:false}).order('id'));
 const map=new Map(),ships={};
 // Batch reads: no per-document requests. Never mix currencies.
 for(let i=0;i<docs.length;i+=150){
  const ids=docs.slice(i,i+150).map(r=>r.id);
  const items=await R.all(()=>db.from(d.items).select('*').in(d.foreign,ids).order('id'));
  for(const it of items){let m=map.get(it[d.foreign]);if(!m)map.set(it[d.foreign],m={count:0,mxn:0,usd:0,other:0,products:[]});let cur=String(it.currency||'M.N.').toUpperCase();let amount=R.numeric(it.line_total)??((R.numeric(it.quantity)||0)*(R.numeric(it.unit_price)||0));m.count++;if(cur==='USD')m.usd+=amount;else if(['M.N.','MN','MXN','M.N','PESOS'].includes(cur))m.mxn+=amount;else m.other++;m.products.push([it.code,it.description].join(' '));}
  if(kind==='odc')Object.assign(ships,await R.rpc(db,'gg_ship_sales_status',{p_ids:ids})||{});
 }
 return docs.map(r=>{const m=map.get(r.id)||{count:0,mxn:0,usd:0,other:0,products:[]};
  const rate=kind==='odc'?.16:r.iva_enabled?Number(r.iva_rate||0):0;
  const code=kind==='odc'?ships[r.id]||'unknown':kind==='quotes'?(r.status==='cancelled'?'cancelled':r.has_remission?'remissioned':'pending'):r.status==='cancelled'?'cancelled':'active';
  return {id:r.id,folio:r.folio,date:r[d.date],company:r.company_snapshot?.name||'Sin empresa',party:(kind==='odc'?r.supplier_snapshot?.legal_name:r.client_snapshot?.legal_name)||'Sin registro',agent:r.agent_snapshot||'Sin agente',status:STATUS[code]||'Activa',originalStatus:STATUS[r.status]||r.status||'Sin dato',source:r.source_quote_folio||'',items:m.count,mxn:m.count?Math.round(m.mxn*(1+rate)*100)/100:null,usd:m.count?Math.round(m.usd*(1+rate)*100)/100:null,other:m.other,created:r.created_at,delivery:r.delivery_recipient||'',address:r.delivery_address||r.pickup_address||'',_search:m.products.join(' ')};});
}
function config(kind){
 const d=definitions[kind],columns=[col('folio','Folio'),col('status','Estatus',null,true),col('date','Fecha',R.date),col('company','Empresa'),col('party',d.party),col('agent','Agente'),col('items','Partidas',R.num),col('mxn','Total MXN',mx),col('usd','Total USD',usd),col('source','Cotización origen'),col('originalStatus','Estatus administrativo'),col('created','Fecha de alta',R.datetime),col('delivery','Recibe'),col('address','Dirección')];
 const filters=columns.filter(c=>['status','company','party','agent','originalStatus'].includes(c.key));
 return {id:'GG_'+kind,title:'Reportes · '+d.label,cols:columns,filters,groups:filters,dates:[{key:'date',label:'Fecha del documento'},{key:'created',label:'Fecha de alta'}],sort:'date',countLabel:'Documentos',secondary:{key:'agent',label:'Documentos por agente'},metrics:[{key:'mxn',label:'Total MXN con IVA',format:mx},{key:'usd',label:'Total USD con IVA',format:usd},{key:'items',label:'Partidas',format:R.num}],note:'Importes de partidas con el IVA configurado; pesos y dólares separados. No son ingresos cobrados ni pagos realizados. Se incluyen cancelados si no filtras el estatus.',kpis:rs=>[{label:'Total MXN',value:mx(R.total(rs,'mxn'))},{label:'Total USD',value:usd(R.total(rs,'usd'))},{label:'Partidas',value:R.num(R.total(rs,'items'))},{label:'Sin partidas visibles',value:R.num(rs.filter(r=>!r.items).length)},{label:'Partidas de otra moneda',value:R.num(R.total(rs,'other')),note:'No incluidas en MXN ni USD'}],load:()=>load(kind),action:r=>window.GGSalesPDF.preview(()=>window.GGSalesPDF[d.pdf](r.id,true))};
}
let instance=null,initialized=false;
function init(){if(initialized)return;initialized=true;const host=document.getElementById('salesReportsApp');if(!host)return;
 host.innerHTML='<div class="rp rp-op-subtabs" role="group" aria-label="Tipo de reporte"><button type="button" data-report-type="odc">ODC</button><button type="button" data-report-type="quotes">Cotizaciones</button><button type="button" data-report-type="remissions">Remisiones</button></div><div id="salesReportBody"></div>';
 let selected='';
 const choose=kind=>{if(kind===selected)return;selected=kind;host.querySelectorAll('[data-report-type]').forEach(b=>{b.classList.toggle('rp-primary',b.dataset.reportType===kind);b.setAttribute('aria-pressed',String(b.dataset.reportType===kind));});instance?.destroy();instance=R.mount(document.getElementById('salesReportBody'),config(kind));};
 host.querySelectorAll('[data-report-type]').forEach(b=>b.onclick=()=>choose(b.dataset.reportType));document.getElementById('salesReportBody').innerHTML='<div class="rp-empty">Selecciona ODC, Cotizaciones o Remisiones para consultar su reporte.</div>';
}
document.addEventListener('click',e=>{if(e.target.closest('[data-sales-tab="reports"]'))init();});
})();
