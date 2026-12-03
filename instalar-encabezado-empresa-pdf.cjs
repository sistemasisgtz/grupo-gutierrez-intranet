#!/usr/bin/env node
'use strict';
// GG Ventas V5.4 · Encabezado fiscal de cotizaciones y remisiones.
// No SQL. No respaldos en disco. Conserva parches ajenos al encabezado.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const pairs=[["        doc.setTextColor(\n            ...C.text\n        );\n\n\n        doc.setFont(\n            \"helvetica\",\n            \"bold\"\n        );\n\n\n        doc.setFontSize(\n            10.5\n        );\n\n\n        doc.text(\n\n            text(\n\n                data.company\n                    ?.name\n\n                ||\n\n                \"EMPRESA\"\n\n            ),\n\n            logoX\n            +\n            logoW\n            +\n            5,\n\n            14\n\n        );\n\n\n        doc.setFont(\n            \"helvetica\",\n            \"normal\"\n        );\n\n\n        doc.setFontSize(\n            6.3\n        );\n\n\n        doc.setTextColor(\n            ...C.muted\n        );\n\n\n        doc.text(\n\n            \"GRUPO GUTIERREZ · DOCUMENTO COMERCIAL\",\n\n            logoX\n            +\n            logoW\n            +\n            5,\n\n            19\n\n        );\n\n\n", "        // GG V5.4: datos fiscales en el encabezado comercial.\n        let headerRuleY = 30;\n        let overflowCompany = [];\n        const commercial = data.kind === \"COTIZACIÓN\" || data.kind === \"REMISIÓN\";\n        if (commercial) {\n            const x = logoX + logoW + 5;\n            const right = l.width - l.margin;\n            // Reservar el ancho real del tipo de documento, folio y estado.\n            doc.setFont(\"helvetica\", \"bold\");\n            doc.setFontSize(14);\n            const kindW = doc.getTextWidth(text(data.kind));\n            doc.setFontSize(9.5);\n            const folioW = doc.getTextWidth(text(data.folio));\n            const maxW = Math.max(20, right - Math.max(32, kindW, folioW) - 5 - x);\n            doc.setFontSize(10.5);\n            doc.setTextColor(...C.text);\n            const nameLines = wrapPreservingBreaks(doc, data.company?.name || \"EMPRESA\", maxW);\n            let nameY = 14;\n            for (const line of nameLines) {\n                doc.text(line, x, nameY);\n                nameY += 4.1;\n            }\n            let subtitleY = nameY + 0.9;\n            doc.setFont(\"helvetica\", \"normal\");\n            doc.setFontSize(6.3);\n            doc.setTextColor(...C.muted);\n            for (const line of wrapPreservingBreaks(doc, \"GRUPO GUTIERREZ · DOCUMENTO COMERCIAL\", maxW)) {\n                doc.text(line, x, subtitleY);\n                subtitleY += 2.8;\n            }\n            const details = text(data.companyDetails).trim();\n            if (details) {\n                doc.setFontSize(6.3);\n                doc.setTextColor(...C.text);\n                const lines = wrapPreservingBreaks(doc, details, maxW);\n                let detailY = subtitleY + 1.1;\n                // Normalmente cabe en el hueco actual. Si es extenso, crecer\n                // hasta 75 mm; contenido excepcional continúa en una sección paginada.\n                for (let i = 0; i < lines.length; i++) {\n                    if (detailY > 72) { overflowCompany = lines.slice(i); break; }\n                    doc.text(lines[i], x, detailY);\n                    headerRuleY = Math.max(headerRuleY, detailY + 2.8);\n                    detailY += 2.8;\n                }\n            }\n            headerRuleY = Math.max(headerRuleY, subtitleY + 0.3);\n        } else {\n            doc.setTextColor(\n                ...C.text\n            );\n\n\n            doc.setFont(\n                \"helvetica\",\n                \"bold\"\n            );\n\n\n            doc.setFontSize(\n                10.5\n            );\n\n\n            doc.text(\n\n                text(\n\n                    data.company\n                        ?.name\n\n                    ||\n\n                    \"EMPRESA\"\n\n                ),\n\n                logoX\n                +\n                logoW\n                +\n                5,\n\n                14\n\n            );\n\n\n            doc.setFont(\n                \"helvetica\",\n                \"normal\"\n            );\n\n\n            doc.setFontSize(\n                6.3\n            );\n\n\n            doc.setTextColor(\n                ...C.muted\n            );\n\n\n            doc.text(\n\n                \"GRUPO GUTIERREZ · DOCUMENTO COMERCIAL\",\n\n                logoX\n                +\n                logoW\n                +\n                5,\n\n                19\n\n            );\n        }\n\n"], ["        doc.line(\n\n            l.margin,\n\n            30,\n\n            l.width\n            -\n            l.margin,\n\n            30\n\n        );\n\n\n        return 35;", "        doc.line(\n\n            l.margin,\n\n            headerRuleY,\n\n            l.width\n            -\n            l.margin,\n\n            headerRuleY\n\n        );\n\n        let nextY = headerRuleY + 5;\n        if (overflowCompany.length) {\n            doc.setFont(\"helvetica\", \"normal\");\n            doc.setFontSize(6.2);\n            nextY = drawLongTextSection(doc, l, data, nextY,\n                \"DATOS DE LA EMPRESA · CONTINUACIÓN\", overflowCompany.join(\"\\n\"));\n        }\n        return nextY;"]];
const oldNote="        if (data.companyDetails) {\n            y = drawCompactNote(\n                doc, l, data, y,\n                \"DATOS DE LA EMPRESA\",\n                data.companyDetails\n            );\n        }\n";
const root=process.cwd(), pending=[];
function stage(rel,transform){
  const file=path.join(root,rel);
  if(!fs.existsSync(file))throw Error('Falta '+rel+'. Ejecuta desde la raíz del proyecto.');
  const original=fs.readFileSync(file), source=original.toString('utf8');
  const next=transform(source);
  if(next!==source)pending.push({file,rel,original,next:Buffer.from(next,'utf8')});
}
function replaceOnce(source,old,next,label){
  if(source.split(old).length!==2)throw Error('Bloque no reconocido o duplicado: '+label+'. Comparte tu ZIP actualizado.');
  return source.replace(old,()=>next);
}
try{
  stage('js/ventas-pdf.js',source=>{
    const crlf=source.includes('\r\n');let code=source.replace(/\r\n/g,'\n');
    const start=code.indexOf('    function drawMainHeader('), end=code.indexOf('    function drawContinuationHeader(',start);
    if(start<0||end<0)throw Error('No se encontró el encabezado PDF.');
    let header=code.slice(start,end);
    if(header.includes('GG V5.4: datos fiscales en el encabezado comercial.')){
      if(!pairs.every(([,next])=>header.includes(next))||code.includes(oldNote))throw Error('Instalación previa incompleta o modificada.');
      return source;
    }
    for(const [old,next] of pairs)header=replaceOnce(header,old,next,'encabezado PDF');
    code=code.slice(0,start)+header+code.slice(end);
    code=replaceOnce(code,oldNote,'','bloque anterior de datos de empresa');
    new vm.Script(code,{filename:'js/ventas-pdf.js'});
    return crlf?code.replace(/\n/g,'\r\n'):code;
  });
  stage('ventas.html',source=>{
    const re=/(\bsrc\s*=\s*["'](?:\.\/)?js\/ventas-pdf\.js)(?:\?[^"']*)?(["'])/gi;
    if(Array.from(source.matchAll(re)).length!==1)throw Error('Referencia a ventas-pdf.js desconocida.');
    return source.replace(re,'$1?v=54-empresa-header$2');
  });
  const touched=[];
  try{for(const e of pending){touched.push(e);fs.writeFileSync(e.file,e.next);if(!fs.readFileSync(e.file).equals(e.next))throw Error('Escritura incompleta: '+e.rel);}}
  catch(err){const failures=[];for(const e of touched.reverse()){try{fs.writeFileSync(e.file,e.original);}catch(e2){failures.push(e.rel+': '+e2.message);}}if(failures.length)throw Error(err.message+'; recuperación incompleta: '+failures.join('; '));throw err;}
  for(const e of pending)console.log('OK '+e.rel);
  console.log(pending.length?'Encabezado fiscal instalado. Recarga con Ctrl+F5.':'Parche ya instalado. Sin cambios.');
}catch(err){console.error('Instalación cancelada: '+err.message);process.exitCode=1;}
