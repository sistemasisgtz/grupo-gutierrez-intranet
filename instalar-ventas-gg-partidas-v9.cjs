#!/usr/bin/env node
'use strict';
/*
 * Grupo Gutiérrez · Ventas · Partidas V9
 * Uso: node instalar-ventas-gg-partidas-v9.cjs [ruta del proyecto]
 * Basado en desarrollo grupo(7).zip. Sin SQL ni dependencias.
 * Aplica únicamente cambios puntuales; no crea archivos .bak.
 */
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const patches = {
  "js/gg-ventas-v5.js": [
    [
      "function mountForm(form,kind){",
      "function mountForm(form,kind,addLine){"
    ],
    [
      "    const markup='<span data-gg5-number>",
      "    // GG_VENTAS_PARTIDAS_V9: controles externos a las partidas.\n    // Las filas reales conservan sus elementos, IDs y campos al cambiar de posición.\n    const canInsert=!derived&&typeof addLine==='function';\n    const gaps=new Map();\n    function insertLine(before=null){\n      if(!form.isConnected||(before&&before.parentElement!==area)||form.dataset.saving==='1')return;\n      const submit=form.closest('.sales-modal')?.querySelector('footer [form=\"'+form.id+'\"]');\n      if(submit?.disabled)return;\n      const previous=new Set(rows());\n      addLine();\n      const added=rows().find(row=>!previous.has(row));\n      if(!added)return;\n      if(before)area.insertBefore(added,before);\n      refresh();\n      // El botón del pie está fuera del form; notificar también el nuevo orden al autosave.\n      form.dispatchEvent(new Event('input',{bubbles:true}));\n      const field=added.querySelector('[data-q-code],[data-o-code],[data-r-code]');\n      if(field){\n        field.focus({preventScroll:true});\n        added.scrollIntoView({block:'nearest',inline:'nearest'});\n      }\n    }\n    function syncGaps(list){\n      if(!canInsert)return;\n      const wanted=new Set(list.slice(1));\n      for(const [row,gap] of gaps){\n        if(!wanted.has(row)){gap.remove();gaps.delete(row);}\n      }\n      list.slice(1).forEach((row,i)=>{\n        let gap=gaps.get(row);\n        if(!gap){\n          gap=document.createElement('button');\n          gap.type='button';\n          gap.className='gg9-insert-gap';\n          gap.setAttribute('data-gg9-insert','');\n          gap.innerHTML='<span aria-hidden=\"true\">＋ Agregar partida aquí</span>';\n          gap.addEventListener('click',()=>insertLine(row));\n          gaps.set(row,gap);\n        }\n        const label='Insertar partida entre '+(i+1)+' y '+(i+2);\n        gap.setAttribute('aria-label',label);\n        gap.title=label;\n        if(row.previousElementSibling!==gap)area.insertBefore(gap,row);\n      });\n    }\n    if(canInsert){\n      const footer=form.closest('.sales-modal')?.querySelector(':scope > footer');\n      if(footer){\n        const button=document.createElement('button');\n        button.type='button';\n        button.className='sales-btn gg9-add-bottom';\n        button.setAttribute('data-gg9-add-bottom','');\n        button.textContent='+ Partida';\n        button.addEventListener('click',()=>insertLine());\n        footer.classList.add('gg9-lines-footer');\n        footer.prepend(button);\n      }\n    }\n    const markup='<span data-gg5-number>"
    ],
    [
      "        ctl.querySelector('[data-gg5-move=\"down\"]').disabled=i===list.length-1;\n      }",
      "        ctl.querySelector('[data-gg5-move=\"down\"]').disabled=i===list.length-1;\n      }\n      syncGaps(list);"
    ]
  ],
  "js/ventas-plus.js": [
    [
      "window.GGSalesV5?.mountForm(form,kind);",
      "window.GGSalesV5?.mountForm(form,kind,options.addLine);"
    ]
  ],
  "css/gg-ventas-v31.css": [
    [
      "@media(max-width:480px){.gg5-form>.sales-grid.three,.gg5-form .sales-plus-address{grid-template-columns:1fr!important}.gg5-form>.sales-grid.three>.sales-toggle{margin-top:0}#salesRItems .sales-line,#salesOItems .sales-line{grid-template-columns:repeat(2,minmax(0,1fr))}}",
      "@media(max-width:480px){.gg5-form>.sales-grid.three,.gg5-form .sales-plus-address{grid-template-columns:1fr!important}.gg5-form>.sales-grid.three>.sales-toggle{margin-top:0}#salesRItems .sales-line,#salesOItems .sales-line{grid-template-columns:repeat(2,minmax(0,1fr))}}\n\n\n/* GG_VENTAS_PARTIDAS_V9 · Inserción sin modificar los campos de las filas. */\n.gg9-insert-gap {\n  display:flex; align-items:center; justify-content:center; gap:8px;\n  width:100%; min-height:22px; height:22px; margin:-4px 0 2px; padding:0 8px;\n  border:0; border-radius:6px; background:transparent; color:var(--blue);\n  font:750 11px Inter,sans-serif; cursor:pointer;\n}\n.gg9-insert-gap::before,.gg9-insert-gap::after {\n  content:\"\"; flex:1; border-top:1px dashed currentColor; opacity:.18;\n  transition:opacity .15s;\n}\n.gg9-insert-gap > span {\n  display:inline-flex; align-items:center; justify-content:center;\n  border:1px solid transparent; border-radius:999px; padding:1px 10px;\n  opacity:0; white-space:nowrap; transition:opacity .15s,background .15s;\n}\n.gg9-insert-gap:is(:hover,:focus-visible) > span {\n  opacity:1; background:var(--surface2); border-color:var(--blue);\n}\n.gg9-insert-gap:is(:hover,:focus-visible)::before,\n.gg9-insert-gap:is(:hover,:focus-visible)::after { opacity:.8; }\n.gg9-insert-gap:focus-visible { outline:2px solid var(--blue); outline-offset:-2px; }\n#salesQItems > .gg9-insert-gap { position:sticky; left:0; }\n.sales-modal > footer.gg9-lines-footer { flex-wrap:wrap; }\n.sales-modal > footer .gg9-add-bottom {\n  margin-right:auto; border-color:var(--blue); color:var(--blue);\n  font-size:11px; white-space:nowrap;\n}\n@media(hover:none),(pointer:coarse) {\n  .gg9-insert-gap { height:32px; min-height:32px; }\n  .gg9-insert-gap > span { opacity:1; border-color:var(--line); background:var(--surface2); padding:4px 10px; }\n}"
    ]
  ],
  "ventas.html": [
    [
      "css/gg-ventas-v31.css?v=5",
      "css/gg-ventas-v31.css?v=partidas9"
    ],
    [
      "js/ventas-plus.js?v=6-odc",
      "js/ventas-plus.js?v=partidas9"
    ],
    [
      "js/gg-ventas-v5.js?v=gg8",
      "js/gg-ventas-v5.js?v=partidas9"
    ]
  ]
};

function count(text,needle){
  return text.split(needle).length-1;
}
function main(){
  const candidates=process.argv[2]?[path.resolve(process.argv[2])]:[process.cwd(),__dirname];
  const root=candidates.find(dir=>Object.keys(patches).every(file=>fs.existsSync(path.join(dir,file))));
  if(!root)throw Error('No encontré el proyecto GG. Ejecuta el CJS dentro de desarrollo grupo o indica su ruta.');
  console.log('Proyecto: '+root);
  const changes=[];
  // Verificar TODOS los archivos antes de modificar cualquiera.
  for(const [file,steps] of Object.entries(patches)){
    const target=path.join(root,file);
    const original=fs.readFileSync(target,'utf8');
    const crlf=original.includes('\r\n')&&!original.replaceAll('\r\n','').includes('\n');
    let content=original.replaceAll('\r\n','\n');
    const initial=content;
    for(const [from,to] of steps){
      const installed=count(content,to);
      if(installed===1)continue;
      if(installed>1||count(content,from)!==1){
        throw Error('Estructura distinta de la versión esperada en '+file+'. No se modificó ningún archivo. Usa el ZIP actualizado o envía este mensaje para adaptar el instalador.');
      }
      content=content.replace(from,()=>to);
    }
    if(file.endsWith('.js'))new vm.Script(content,{filename:file});
    if(initial!==content)changes.push({file,target,original,content:crlf?content.replaceAll('\n','\r\n'):content});
  }
  if(!changes.length){console.log('Partidas V9 ya está instalado. No se hicieron cambios.');return;}
  const attempted=[];
  try{
    for(const change of changes){
      attempted.push(change);
      fs.writeFileSync(change.target,change.content,'utf8');
      console.log('OK '+change.file);
    }
  }catch(error){
    const failed=[];
    for(const change of attempted.reverse()){
      try{fs.writeFileSync(change.target,change.original,'utf8');}catch(e){failed.push(change.file);}
    }
    throw Error(error.message+(failed.length?' · No pude restaurar: '+failed.join(', '):' · Se restauraron los archivos originales.'));
  }
  console.log('\nListo: inserción entre partidas y + Partida en el pie de cotizaciones, ODC y remisiones manuales.');
  console.log('No requiere SQL. Actualiza el sitio y recarga el navegador.');
}
try{main();}catch(error){console.error('ERROR: '+error.message);process.exitCode=1;}
