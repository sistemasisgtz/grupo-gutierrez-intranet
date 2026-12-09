#!/usr/bin/env node
'use strict';
// Ventas GG V6.1: IVA 16% en ODC y datos fiscales en encabezado.
// Solo presentación PDF; no altera tablas, precios ni órdenes almacenadas.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.cwd(), pending=[];
const marker='// GG ODC V6.1: datos fiscales en cabecera e IVA en el PDF.';
const replace=(s,old,next,label)=>{
  if(s.split(old).length!==2)throw Error('Bloque no reconocido o duplicado: '+label+'. Se requiere Ventas V6.');
  return s.replace(old,()=>next);
};
function stage(rel,transform){
  const file=path.join(root,rel);
  if(!fs.existsSync(file))throw Error('Falta '+rel+'. Ejecuta en la raíz de desarrollo grupo.');
  const original=fs.readFileSync(file), source=original.toString('utf8'), next=transform(source);
  if(next!==source)pending.push({file,rel,original,next:Buffer.from(next,'utf8')});
}
try{
  stage('js/ventas-pdf.js',source=>{
    const crlf=source.includes('\r\n');let code=source.replace(/\r\n/g,'\n');
    const start=code.indexOf('    async function renderPurchaseOrderPdf('), end=code.indexOf('    function drawMainHeader(',start);
    if(start<0||end<0)throw Error('No se encontró el generador de ODC.');
    let odc=code.slice(start,end);
    const taxOld='                items,\n\n                false,\n\n                0,\n\n                y';
    const taxNew='                items,\n\n                true,\n\n                0.16,\n\n                y';
    const oldKind='const commercial = data.kind === "COTIZACIÓN" || data.kind === "REMISIÓN";';
    const newKind='const commercial = data.kind === "COTIZACIÓN" || data.kind === "REMISIÓN" || data.kind === "ORDEN DE COMPRA";';
    const oldNote=`        const companyDetails =
            GGSalesPlus.companyDetails(
                null,
                order.company_id,
                order.company_snapshot
            );

        if (companyDetails) {
            y = drawCompactNote(
                doc, l, data, y,
                "DATOS DE LA EMPRESA",
                companyDetails
            );
        }

`;
    const company='                order.company_snapshot,\n\n            status:';
    const companyNew=`                order.company_snapshot,

            companyDetails: GGSalesPlus.companyDetails(null, order.company_id, order.company_snapshot),

            status:`;
    if(!odc.includes('AUTORIZACIÓN FINANZAS'))throw Error('Instala primero Ventas ODC V6 para conservar la firma de Finanzas.');
    if(odc.includes(marker)){
      if(!odc.includes(taxNew)||!odc.includes(companyNew)||odc.includes(oldNote)||!code.includes(newKind))throw Error('Parche previo incompleto o modificado.');
      return source;
    }
    odc=replace(odc,company,companyNew,'datos del emisor');
    odc=replace(odc,oldNote,'','tarjeta fiscal anterior');
    odc=replace(odc,taxOld,taxNew,'IVA ODC');
    odc=replace(odc,'        const data = {','        '+marker+'\n        const data = {','marca V6.1');
    code=code.slice(0,start)+odc+code.slice(end);
    code=replace(code,oldKind,newKind,'encabezado compartido');
    new vm.Script(code,{filename:'js/ventas-pdf.js'});
    return crlf?code.replace(/\n/g,'\r\n'):code;
  });
  stage('ventas.html',source=>{
    const re=/(\bsrc\s*=\s*["'](?:\.\/)?js\/ventas-pdf\.js)(?:\?[^"']*)?(["'])/gi;
    if([...source.matchAll(re)].length!==1)throw Error('Referencia a ventas-pdf.js desconocida.');
    return source.replace(re,'$1?v=61-odc-iva-header$2');
  });
  if(process.argv.includes('--check')){console.log('Compatible. Archivos por actualizar: '+pending.length);process.exit(0);}
  const touched=[];
  try{for(const e of pending){touched.push(e);fs.writeFileSync(e.file,e.next);if(!fs.readFileSync(e.file).equals(e.next))throw Error('Escritura incompleta: '+e.rel);}}
  catch(err){const failures=[];for(const e of touched.reverse()){try{fs.writeFileSync(e.file,e.original);}catch(e2){failures.push(e.rel+': '+e2.message);}}if(failures.length)throw Error(err.message+'; falló restauración: '+failures.join(', '));throw err;}
  pending.forEach(e=>console.log('OK '+e.rel));
  console.log(pending.length?'ODC PDF V6.1 instalado. Recarga con Ctrl+F5.':'Parche ya instalado. Sin cambios.');
}catch(err){console.error('Instalación cancelada: '+err.message);process.exitCode=1;}
