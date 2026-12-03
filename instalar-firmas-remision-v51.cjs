#!/usr/bin/env node
'use strict';
// Grupo Gutiérrez · Ventas V5.1 · Ajuste de firmas de remisión.
// Ejecutar en la raíz del proyecto, después de V5. No requiere SQL.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const oldBlock="        if(data.kind==='REMISIÓN'){\n            const top=l.height-58;\n            if(currentY>top-5){doc.addPage();drawContinuationHeader(doc,l,data);}\n            const w=(l.contentWidth-12)/2;\n            for(const [idx,label] of ['ENTREGÓ (nombre y firma)','RECIBIÓ (nombre y firma)'].entries()){\n                const x=l.margin+idx*(w+12), center=x+w/2;\n                doc.setDrawColor(...C.steel);doc.setLineWidth(.35);\n                doc.setFont('helvetica','bold');doc.setFontSize(7);doc.setTextColor(...C.text);\n                doc.text(label,center,top,{align:'center'});\n                if(idx===0 && signature)drawImageContain(doc,signature,center-25,top+2,50,16);\n                doc.line(x+4,top+20,x+w-4,top+20);\n                doc.setFont('helvetica','normal');doc.setFontSize(6);\n                doc.text('Firma',center,top+24,{align:'center'});\n                const name=idx===0?data.format?.signer_name:'';\n                if(name)doc.text(doc.splitTextToSize(name,w-8)[0],center,top+30,{align:'center'});\n                doc.line(x+4,top+31,x+w-4,top+31);\n                doc.text('Nombre',center,top+35,{align:'center'});\n            }\n            return;\n        }\n";
const newBlock="        if(data.kind==='REMISIÓN'){\n            const top=l.height-58;\n            if(currentY>top-5){doc.addPage();drawContinuationHeader(doc,l,data);}\n            const w=(l.contentWidth-12)/2;\n            const lineY=top+31;\n            for(const [idx,label] of ['Entregó (nombre y firma)','Recibió (nombre y firma)'].entries()){\n                const x=l.margin+idx*(w+12), center=x+w/2;\n                doc.setDrawColor(...C.steel);doc.setLineWidth(.35);\n                if(idx===0 && signature)drawImageContain(doc,signature,center-25,lineY-19,50,16);\n                doc.line(x+4,lineY,x+w-4,lineY);\n                doc.setFont('helvetica','bold');doc.setFontSize(7);doc.setTextColor(...C.text);\n                doc.text(label,center,lineY+5,{align:'center'});\n            }\n            return;\n        }\n";
const file=path.join(process.cwd(),'js','ventas-pdf.js');
try {
  if(!fs.existsSync(path.join(process.cwd(),'ventas.html'))||!fs.existsSync(file))throw Error('Ejecuta desde la raíz de desarrollo grupo.');
  const original=fs.readFileSync(file); const source=original.toString('utf8');
  const nl=source.includes('\r\n')?'\r\n':'\n';
  const normalize=s=>s.replace(/\n/g,nl);
  const before=normalize(oldBlock),after=normalize(newBlock);
  if(source.includes(after)&&!source.includes(before)){console.log('Ajuste V5.1 ya instalado. Sin cambios.');process.exit(0);}
  if(source.split(before).length!==2)throw Error('No se encontró el bloque exacto de firmas V5. No se modificó nada.');
  const next=source.replace(before,after);
  new vm.Script(next,{filename:'js/ventas-pdf.js'});
  try {fs.writeFileSync(file,next,'utf8');if(fs.readFileSync(file,'utf8')!==next)throw Error('No se pudo confirmar la escritura.');}
  catch(e){try{fs.writeFileSync(file,original);}catch(r){throw Error(e.message+'; no se pudo restaurar: '+r.message);}throw e;}
  console.log('OK js/ventas-pdf.js · Una línea por persona. Actualiza con Ctrl+F5.');
}catch(e){console.error('Instalación cancelada: '+e.message);process.exitCode=1;}
