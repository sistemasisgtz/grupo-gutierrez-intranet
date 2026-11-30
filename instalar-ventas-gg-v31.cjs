#!/usr/bin/env node
'use strict';
/**
 * GRUPO GUTIÉRREZ · VENTAS V3.1 · 30 NOV 2026
 * Instalar sobre la V3 exacta del 30/nov.
 * Primero ejecutar: 02_ventas_precios_catalogo_v31.sql
 * Precio >0 protegido, ganancia libre, precio 0 editable,
 * edición de producto sin salir y clave autocompletada.
 * Sin archivos .bak; recuperación ante error de escritura.
 */
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const crypto=require('node:crypto');
const vm=require('node:vm');
const PAYLOAD=
  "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" +
  "kHA+FqiTLRb/H9IPBjs=";
const SHA256="280a9e6f9167cd3306ac6b96f216fc95a08a18b5c80eae6735408c815da4a8b4";
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const root=process.cwd();
const at=n=>path.join(root,n);
if(!fs.existsSync(at('ventas.html'))||!fs.existsSync(at('js/ventas-core.js')))
  throw Error('Ejecuta desde la raíz de desarrollo grupo, no desde js/.');
let bundle;
try{
  const plain=zlib.inflateSync(Buffer.from(PAYLOAD,'base64'));
  if(digest(plain)!==SHA256)throw Error('SHA-256 no coincide; archivo incompleto');
  bundle=JSON.parse(plain.toString('utf8'));
  if(bundle.version!=='GG_VENTAS_V31_20261130')throw Error('Paquete V3.1 incorrecto');
}catch(error){throw Error('No se pudo validar el instalador: '+error.message);}
const edits=new Map();
const originals=new Map();
for(const [name,detail] of Object.entries(bundle.files)){
  const file=at(name);
  const original=fs.existsSync(file)?fs.readFileSync(file):null;
  const current=original===null?null:digest(original);
  const updated=Buffer.from(detail.content,'utf8');
  if(digest(updated)!==detail.patchedHash)throw Error('Recurso dañado: '+name);
  if(current===detail.patchedHash)continue;
  if(current!==detail.sourceHash)throw Error(
    'Versión diferente de Ventas detectada en '+name+

    '. No sobrescribo modificaciones ajenas. No se cambió nada.');
  if(name.endsWith('.js'))new vm.Script(detail.content,{filename:name});
  if(name.endsWith('.html')&&!detail.content.includes('</html>'))
    throw Error('HTML incompleto: '+name);
  edits.set(name,updated);
  originals.set(name,original);
}
if(edits.size===0){console.log('✓ Ventas V3.1 instalada anteriormente. 0 archivos cambiados.');process.exit(0);}
const done=[];
try{
  for(const [name,bytes] of edits){
    fs.mkdirSync(path.dirname(at(name)),{recursive:true});
    done.push(name);
    fs.writeFileSync(at(name),bytes);
  }
}catch(error){
  for(const name of done.reverse()){
    try{
      const old=originals.get(name);
      if(old===null)fs.rmSync(at(name),{force:true});
      else fs.writeFileSync(at(name),old);
    }catch(e){console.error('No se pudo recuperar '+name+': '+e.message);}
  }
  throw error;
}
console.log('✓ Ventas V3.1: '+done.length+' archivos cambiados');
console.log('✓ Ganancia libre, precio positivo protegido, precio $0 editable');
console.log('✓ Precio original visible / código autocompleta / edición desde selector');
console.log('✓ Sin .bak ni SQL automático.');
