/* Comprobante de movimientos generado en memoria, sin subir PDF a Storage. */
(()=>{
'use strict';
let loading;
async function library(){
 if(window.jspdf?.jsPDF)return window.jspdf.jsPDF;
 if(!loading)loading=new Promise((resolve,reject)=>{
  const el=document.createElement('script');el.src='https://unpkg.com/jspdf@4.2.1/dist/jspdf.umd.min.js';el.onload=()=>window.jspdf?.jsPDF?resolve(window.jspdf.jsPDF):reject(Error('No se pudo cargar jsPDF'));el.onerror=()=>reject(Error('No se pudo cargar el generador PDF'));document.head.append(el);
 }).catch(e=>{loading=null;throw e;});
 return loading;
}
const str=v=>String(v??'').replace(/[\u0000-\u001f]/g,' ').trim();
const qty=v=>Number.isFinite(Number(v))?Number(v).toLocaleString('es-MX',{maximumFractionDigits:3}):'—';
const when=v=>{const d=new Date(v);return isNaN(d)?'Fecha no disponible':d.toLocaleString('es-MX',{timeZone:'America/Mexico_City',dateStyle:'medium',timeStyle:'short'});};
function groups(rows){
 const map=new Map();
 for(const r of rows||[]){const k=r.gg_batch_id?'batch:'+r.gg_batch_id+':'+r.movement_type+':'+r.requested_by:'row:'+r.id;if(!map.has(k))map.set(k,{key:k,rows:[],first:r});map.get(k).rows.push(r);}
 return [...map.values()];
}
function product(r,products){
 const current=(products||[]).find(p=>p.id===r.product_id);
 return {code:r.gg_product_code||current?.code||'—',description:r.gg_product_description||current?.description_main||'Producto sin descripción disponible',unit:r.gg_product_unit||current?.unit||'—',legacy:!r.gg_product_code||!r.gg_product_description||!r.gg_product_unit};
}
async function make(group,products){
 const jsPDF=await library(),doc=new jsPDF({orientation:'portrait',unit:'mm',format:'letter'});
 if(!group?.rows?.length)throw Error('Movimiento sin partidas.');
 const r=group.first,w=215.9,foot=263,margin=12,right=w-margin,content=right-margin;
 const title=r.movement_type==='ingreso'?'COMPROBANTE DE ENTRADA':'COMPROBANTE DE SALIDA';
 const ref=r.gg_batch_id||r.id||'sin folio',cols=[{t:'#',x:12,w:9},{t:'Código',x:21,w:31},{t:'Producto / descripción',x:52,w:80},{t:'Unidad',x:132,w:18},{t:'Cantidad',x:150,w:19},{t:'Antes',x:169,w:17},{t:'Después',x:186,w:18}];
 let y=0,page=0;
 function header(){
  page++;doc.setFillColor(21,44,67);doc.rect(0,0,w,34,'F');doc.setTextColor(255);doc.setFont('helvetica','bold');doc.setFontSize(18);doc.text('GRUPO GUTIÉRREZ',margin,14);doc.setFontSize(10);doc.text('ALMACÉN · '+title,margin,22);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text('Referencia: '+str(ref),margin,29);
  doc.setTextColor(26,42,57);y=42;
 }
 function newPage(){doc.addPage();header();}
 function write(label,val){
  if(!str(val))return;doc.setFont('helvetica','bold');doc.setFontSize(9);const prefix=label+': ';const lines=doc.splitTextToSize(prefix+str(val),content);for(const line of lines){if(y>foot-8)newPage();doc.text(line,margin,y);y+=4.7;}y+=1;
 }
 function tableHead(){if(y>foot-14)newPage();doc.setFillColor(225,235,243);doc.rect(margin,y,content,8,'F');doc.setFont('helvetica','bold');doc.setFontSize(7.5);cols.forEach(c=>doc.text(c.t,c.x+1,y+5));y+=9;}
 header();write('Fecha',when(r.created_at));write('Registrado por',r.requested_by_email||'Usuario no disponible');
 write('Proveedor',r.supplier);write('Factura',r.invoice);write('Cliente',r.customer);write('Remisión',r.remision);
 write('Motivo',str(r.reason).replace(/(?:^| · )Lote [0-9a-f-]{36}$/i,''));write('Partidas',group.rows.length);y+=3;tableHead();
 let legacy=false;
 group.rows.forEach((row,index)=>{
  const p=product(row,products);legacy||=p.legacy;
  const values=[index+1,p.code,p.description,p.unit,qty(row.quantity),qty(row.stock_before),qty(row.stock_after)];
  doc.setFont('helvetica','normal');doc.setFontSize(8);const lines=values.map((v,i)=>doc.splitTextToSize(str(v),cols[i].w-2));const total=Math.max(...lines.map(l=>l.length),1);
  let start=0;
  while(start<total){
   let fit=Math.floor((foot-y-3)/4);if(fit<1){newPage();tableHead();fit=Math.floor((foot-y-3)/4);}
   const n=Math.min(fit,total-start),h=n*4+3;
   doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(26,42,57);
   if(index%2===0){doc.setFillColor(246,249,252);doc.rect(margin,y,content,h,'F');}
   lines.forEach((arr,i)=>arr.slice(start,start+n).forEach((line,j)=>doc.text(line,cols[i].x+1,y+4+j*4)));
   doc.setDrawColor(210,222,232);doc.line(margin,y+h,right,y+h);y+=h;start+=n;
   if(start<total){newPage();tableHead();}
  }
 });
 if(legacy){y+=6;write('Nota','En movimientos anteriores a la actualización, los datos de producto faltantes se consultan del catálogo actual; pueden diferir del registro original.');}
 const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setDrawColor(196,211,223);doc.line(margin,269,right,269);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(75,95,110);doc.text('Grupo Gutiérrez · Comprobante de movimiento',margin,273);doc.text(i+' / '+pages,right,273,{align:'right'});}
 return doc;
}
function filename(g){return 'Almacen-'+g.first.movement_type+'-'+str(g.first.gg_batch_id||g.first.id).replace(/[^a-zA-Z0-9_-]/g,'_')+'.pdf';}
async function download(g,p){const doc=await make(g,p);doc.save(filename(g));}
async function preview(g,p){
 const doc=await make(g,p),url=URL.createObjectURL(doc.output('blob')),dialog=document.createElement('dialog');dialog.className='gg10-receipt-dialog';dialog.innerHTML='<header><strong>Vista previa · Movimiento de almacén</strong><div><button type="button" data-save>Descargar PDF</button> <button type="button" data-close>Cerrar ×</button></div></header><iframe title="Comprobante de movimiento"></iframe>';
 dialog.querySelector('iframe').src=url;dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.querySelector('[data-save]').onclick=()=>doc.save(filename(g));dialog.addEventListener('close',()=>{URL.revokeObjectURL(url);dialog.remove();},{once:true});document.body.append(dialog);
 try{dialog.showModal();}catch(e){URL.revokeObjectURL(url);dialog.remove();throw e;}
}
window.GGMovementPDF={groups,product,make,preview,download};
})();
