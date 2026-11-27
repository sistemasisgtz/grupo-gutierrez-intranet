"use strict";
/*
 Grupo Gutiérrez | Ventas 2026 V2
 Requiere el código base del ZIP "desarrollo grupo 2611.zip".
 - No ejecuta SQL ni modifica Supabase.
 - No crea respaldos .bak.
 - Valida TODOS los cambios antes de escribir.
 - Revierte si falla una escritura.
 - Repetible: si ya está instalado, no modifica archivos.
*/
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const zlib=require('node:zlib');
const PAYLOAD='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';
const HASH='61e43038880eafb5609d61be2a46a5929dae4da2e7f623275d26720e6abf0bdd';
const root=process.cwd();
const at=rel=>path.join(root,rel);
const count=(src,part)=>part && src.split(part).length-1;
const raw=zlib.brotliDecompressSync(Buffer.from(PAYLOAD,'base64'));
const hash=crypto.createHash('sha256').update(raw).digest('hex');
if(hash!==HASH)throw Error('Instalador incompleto: comprobación SHA-256 falló.');
const instructions=JSON.parse(raw.toString('utf8'));
const cssPatch=instructions.find(x=>x.file==='css/gg-ventas-2026-v2.css');
if(fs.existsSync(at(cssPatch.file))){
  const now=fs.readFileSync(at(cssPatch.file),'utf8');
  if(now!==cssPatch.new)throw Error('Existe una hoja V2 distinta. No sobreescribo.');
  const checks=[
    ['js/ventas-pdf.js','function wordsAmount('],
    ['js/ventas-cotizaciones.js','gg-v2-delivery'],
    ['js/ventas-historial.js','let visibleCount=15'],
    ['js/ventas-plus.js','salesPlusRemissionText'],
    ['js/ventas-productos-precios.js','<th>Precio base</th>'],
    ['ventas.html','gg-ventas-2026-v2.css']
  ];
  for(const [file,token] of checks){
    if(!fs.existsSync(at(file))||!fs.readFileSync(at(file),'utf8').includes(token))
      throw Error('Instalación V2 inconsistente: '+file);
  }
  console.log('✓ Ventas V2 ya instalada: 0 archivos modificados');
  process.exit(0);
}
const files=new Map();
const original=new Map();
for(const patch of instructions){
  const file=patch.file;
  if(file.includes('..')||path.isAbsolute(file))throw Error('Ruta no válida: '+file);
  if(!files.has(file)){
    const old=fs.existsSync(at(file))?fs.readFileSync(at(file)):null;
    original.set(file,old);
    files.set(file,old?.toString('utf8').replace(/\r\n/g,'\n')??null);
  }
  const value=files.get(file);
  if(patch.old===null){
    if(value!==null && value!==patch.new)throw Error('El archivo nuevo ya existe con contenido distinto: '+file);
    files.set(file,patch.new);
    continue;
  }
  if(value===null)throw Error('Falta '+file+'. Ejecuta desde la raíz correcta.');
  const found=count(value,patch.old);
  if(found===0 && patch.new && value.includes(patch.new))continue;
  if(found!==1)throw Error('Versión incompatible ('+patch.note+') en '+file+'; coincidencias: '+found+'. No se modificó nada.');
  files.set(file,value.replace(patch.old,()=>patch.new));
}
for(const [file,value] of files){
  if(file.endsWith('.js'))new vm.Script(value,{filename:file});
  if(file.endsWith('.html') && !value.includes('</html>'))throw Error('HTML incompleto: '+file);
}
const written=[];
try{
  for(const [file,value] of files){
    const bytes=Buffer.from(value,'utf8');
    const old=original.get(file);
    if(old?.equals(bytes))continue;
    fs.mkdirSync(path.dirname(at(file)),{recursive:true});
    written.push(file);
    fs.writeFileSync(at(file),bytes);
  }
}catch(error){
  for(const file of written.reverse()){
    try{
      const old=original.get(file);
      if(old===null)fs.rmSync(at(file),{force:true});
      else fs.writeFileSync(at(file),old);
    }catch(recover){console.error('Recuperación pendiente:',file,recover.message);}
  }
  throw error;
}
console.log('✓ Ventas V2: '+written.length+' archivos modificados');
console.log('✓ PDF: logo, datos compactos, firma, $, total en letras');
console.log('✓ Cotizaciones: plazo por partida y guardar avance');
console.log('✓ Remisiones: direcciones por cliente y texto individual');
console.log('✓ Productos con precio base; historial de 15 en 15');
console.log('✓ Sin .bak ni SQL');
