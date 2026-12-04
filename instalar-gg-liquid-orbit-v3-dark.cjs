#!/usr/bin/env node
'use strict';
// GG Liquid Orbit V3 — Dark Glass. Requiere V2. Solo apariencia.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = process.cwd();
const cssFile = path.join(root, 'css/gg-liquid-orbit-2027.css');
const htmlFile = path.join(root, 'sistema.html');
const v2Link = 'css/gg-liquid-orbit-2027.css?v=2';
const v3Link = 'css/gg-liquid-orbit-2027.css?v=3-dark';
const marker = '/* GG LIQUID V3 — DARK GLASS */';
const patch = `
${marker}
/* Negro profundo; el color reside en los puntos y reflejos, no en el fondo. */
body.gg-liquid-home { background:#050608; }
body.gg-liquid-home::before {
  background:radial-gradient(ellipse at 48% 45%,#12151a 0%,#090b0e 42%,#050608 78%,#030405 100%);
}
body.gg-liquid-home .atmosphere { opacity:.055; }
body.gg-liquid-home .gg-liquid-wave { opacity:.86; }
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .gg-energy { opacity:.14; }
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .gg-energy.second { opacity:.11; }
/* No oscurecer los textos ni rellenar el cristal: se conserva V2. */
`;
function install(){
  const css=fs.readFileSync(cssFile,'utf8'), html=fs.readFileSync(htmlFile,'utf8');
  if(css.includes(marker)&&html.includes(v3Link)){console.log('GG Dark Glass ya instalado.');return;}
  const hash=crypto.createHash('sha256').update(css).digest('hex');
  if(hash!=='f394ef31ef3cae16a1e2b7ae036851c911f00380fe7c6371a60749e890213cec'||html.split(v2Link).length!==2||!html.includes('liquid2027-2'))throw new Error('Se requiere Liquid Orbit V2 sin cambios en su CSS. No se modificó nada.');
  const changes=[{file:cssFile,before:css,after:css+patch},{file:htmlFile,before:html,after:html.replace(v2Link,v3Link)}];
  const touched=[];
  try {for(const c of changes){touched.push(c);fs.writeFileSync(c.file,c.after,'utf8');}for(const c of changes){if(fs.readFileSync(c.file,'utf8')!==c.after)throw new Error('Error de verificación: '+c.file);}}
  catch(e){for(const c of touched.reverse()){try{fs.writeFileSync(c.file,c.before,'utf8');}catch(r){console.error('No se pudo restaurar '+c.file,r.message);}}throw e;}
  console.log('GG Dark Glass V3 instalado. Ctrl + F5.');
}
try{install();}catch(e){console.error('Instalación cancelada:',e.message);process.exitCode=1;}
