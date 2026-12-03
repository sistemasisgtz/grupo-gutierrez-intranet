#!/usr/bin/env node
'use strict';
// Grupo Gutiérrez · V5.2 · Solo firmas PDF de remisión. Sin SQL ni respaldos.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const oldBlock="        if(data.kind==='REMISIÓN'){\n            const top=l.height-58;\n            if(currentY>top-5){doc.addPage();drawContinuationHeader(doc,l,data);}\n            const w=(l.contentWidth-12)/2;\n            for(const [idx,label] of ['ENTREGÓ (nombre y firma)','RECIBIÓ (nombre y firma)'].entries()){\n                const x=l.margin+idx*(w+12), center=x+w/2;\n                doc.setDrawColor(...C.steel);doc.setLineWidth(.35);\n                doc.setFont('helvetica','bold');doc.setFontSize(7);doc.setTextColor(...C.text);\n                doc.text(label,center,top,{align:'center'});\n                if(idx===0 && signature)drawImageContain(doc,signature,center-25,top+2,50,16);\n                doc.line(x+4,top+20,x+w-4,top+20);\n                doc.setFont('helvetica','normal');doc.setFontSize(6);\n                doc.text('Firma',center,top+24,{align:'center'});\n                const name=idx===0?data.format?.signer_name:'';\n                if(name)doc.text(doc.splitTextToSize(name,w-8)[0],center,top+30,{align:'center'});\n                doc.line(x+4,top+31,x+w-4,top+31);\n                doc.text('Nombre',center,top+35,{align:'center'});\n            }\n            return;\n        }\n";
const previousBlock="        if(data.kind==='REMISIÓN'){\n            const top=l.height-58;\n            if(currentY>top-5){doc.addPage();drawContinuationHeader(doc,l,data);}\n            const w=(l.contentWidth-12)/2;\n            const lineY=top+31;\n            for(const [idx,label] of ['Entregó (nombre y firma)','Recibió (nombre y firma)'].entries()){\n                const x=l.margin+idx*(w+12), center=x+w/2;\n                doc.setDrawColor(...C.steel);doc.setLineWidth(.35);\n                if(idx===0 && signature)drawImageContain(doc,signature,center-25,lineY-19,50,16);\n                doc.line(x+4,lineY,x+w-4,lineY);\n                doc.setFont('helvetica','bold');doc.setFontSize(7);doc.setTextColor(...C.text);\n                doc.text(label,center,lineY+5,{align:'center'});\n            }\n            return;\n        }\n";
const newBlock="        if(data.kind==='REMISIÓN'){\n            // GG V5.2: encabezado arriba y una sola línea por persona.\n            const top=l.height-58;\n            if(currentY>top-5){doc.addPage();drawContinuationHeader(doc,l,data);}\n            const w=(l.contentWidth-12)/2;\n            for(const [idx,label] of ['ENTREGÓ (nombre y firma)','RECIBIÓ (nombre y firma)'].entries()){\n                const x=l.margin+idx*(w+12), center=x+w/2;\n                doc.setFont('helvetica','bold');doc.setFontSize(7);doc.setTextColor(...C.text);\n                doc.text(label,center,top,{align:'center'});\n                doc.setDrawColor(...C.steel);doc.setLineWidth(.35);\n                doc.line(x+4,top+20,x+w-4,top+20);\n            }\n            return;\n        }\n";
const root=process.cwd();
const pending=[];
function stage(rel,transform){
  const file=path.join(root,rel);
  if(!fs.existsSync(file)) throw Error('No existe '+rel+'. Ejecuta desde la raíz del proyecto.');
  const original=fs.readFileSync(file), source=original.toString('utf8');
  const next=transform(source);
  if(next!==source)pending.push({file,rel,original,next:Buffer.from(next,'utf8')});
}
try{
  stage('js/ventas-pdf.js',source=>{
    const nl=source.includes('\r\n')?'\r\n':'\n';
    const norm=s=>s.replace(/\n/g,nl);
    const candidates=[oldBlock,previousBlock,newBlock].map(norm);
    const hits=candidates.map(s=>source.split(s).length-1);
    if(hits.reduce((a,b)=>a+b,0)!==1)throw Error('Bloque de firmas desconocido o duplicado. No se modifica nada; comparte el ZIP actualizado.');
    const next=source.replace(candidates[hits.indexOf(1)],candidates[2]);
    new vm.Script(next,{filename:'js/ventas-pdf.js'});
    return next;
  });
  stage('ventas.html',source=>{
    const re=/(\bsrc\s*=\s*["'](?:\.\/)?js\/ventas-pdf\.js)(?:\?[^"']*)?(["'])/gi;
    const matches=Array.from(source.matchAll(re));
    if(matches.length!==1)throw Error('Se esperaba una sola referencia a ventas-pdf.js en ventas.html. No se modifica nada.');
    return source.replace(re,'$1?v=52-firmas$2');
  });
  const touched=[];
  try{
    for(const e of pending){touched.push(e);fs.writeFileSync(e.file,e.next);if(!fs.readFileSync(e.file).equals(e.next))throw Error('Escritura incompleta: '+e.rel);}
  }catch(error){const failures=[];for(const e of touched.reverse()){try{fs.writeFileSync(e.file,e.original);}catch(err){failures.push(e.rel+': '+err.message);}}if(failures.length)throw Error(error.message+'; recuperación incompleta: '+failures.join('; '));throw error;}
  for(const e of pending)console.log('OK '+e.rel);
  console.log(pending.length?'V5.2 instalada. Dos líneas en total. Versión JS: 52-firmas.':'V5.2 ya instalada. Sin cambios.');
  console.log('Recarga ventas.html con Ctrl+F5. Si usas una copia compilada, vuelve a compilar/publicar los archivos correspondientes.');
}catch(e){console.error('Instalación cancelada: '+e.message);process.exitCode=1;}
