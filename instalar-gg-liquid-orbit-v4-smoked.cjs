#!/usr/bin/env node
'use strict';
// Grupo Gutiérrez — Liquid Orbit V4 / Smoked Glass. Requiere V2 o V3 Dark.
// Solo CSS y versión de caché en sistema.html. Sin .bak, sin SQL.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=process.cwd();
const cssFile=path.join(root,'css/gg-liquid-orbit-2027.css');
const htmlFile=path.join(root,'sistema.html');
const base='css/gg-liquid-orbit-2027.css?v=';
const marker='/* GG LIQUID V4 — SMOKED GLASS */';
const patch=`
${marker}
/* Negro profundo. La onda conserva sus colores, pero queda en segundo plano. */
body.gg-liquid-home {background:#030405;}
body.gg-liquid-home::before {background:radial-gradient(ellipse at 48% 45%,#0b0d10 0%,#060709 45%,#030405 80%,#020304 100%);}
body.gg-liquid-home .atmosphere {opacity:.025!important;}
body.gg-liquid-home .gg-liquid-wave {opacity:.36;filter:saturate(.88) brightness(.88);}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .gg-orbit {opacity:.33!important;}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .gg-energy {opacity:.12!important;}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .gg-energy.second {opacity:.09!important;}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .gg-orbit-core {opacity:.19!important;box-shadow:0 0 65px #83d9ed05;}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .gg-filament {opacity:.13!important;filter:none;}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .gg-particle {opacity:.22!important;box-shadow:0 0 4px var(--particle-color);}
/* Vidrio ahumado: capa translúcida oscura + reflejos cromáticos suaves.
   No se aplica opacity al módulo entero: texto e iconos conservan legibilidad. */
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .module-shell .module-card {
  background:radial-gradient(ellipse at 8% -15%,rgba(231,243,255,.075),transparent 53%),radial-gradient(ellipse at 100% 111%,rgba(var(--lg-tint),.12),transparent 65%),radial-gradient(ellipse at 103% 7%,rgba(182,158,235,.045),transparent 55%),linear-gradient(132deg,rgba(18,23,31,.50),rgba(9,13,19,.54) 47%,rgba(20,25,33,.46))!important;
  border:1px solid rgba(211,230,255,.19)!important;
  border-top-color:rgba(245,249,255,.32)!important;
  border-bottom-color:rgba(var(--lg-tint),.29)!important;
  -webkit-backdrop-filter:blur(3.5px) saturate(120%) brightness(.90);
  backdrop-filter:blur(3.5px) saturate(120%) brightness(.90);
  box-shadow:inset 0 1px 1px #ffffff39,inset 1px 0 2px #e2f4ff19,inset -1px -1px 2px rgba(var(--lg-tint),.27),inset 0 -4px 9px rgba(var(--lg-tint),.04),0 7px 18px #0006,0 0 10px rgba(var(--lg-tint),.035)!important;
}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .module-shell .module-card::before {opacity:.12;}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .module-shell .module-card::after {background:linear-gradient(90deg,transparent,#f4fbff75,#a1e0ff35,#d7bfff48,transparent);opacity:.47;}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .module-shell .module-card:hover {
  border-color:rgba(211,230,255,.32)!important;
  border-top-color:rgba(245,249,255,.44)!important;
  border-bottom-color:rgba(var(--lg-tint),.40)!important;
  box-shadow:inset 0 1px 2px #ffffff48,inset 0 -2px 4px rgba(var(--lg-tint),.32),0 12px 26px #0008,0 0 13px rgba(var(--lg-tint),.10)!important;
}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .module-shell .module-card:hover::before {opacity:.29;}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .module-shell .card-icon {background:linear-gradient(145deg,#d6edff12,#ffffff03);border-color:#d9efff26;box-shadow:inset 0 1px #e2f4ff19;}
body.gg-liquid-home .workspace[data-liquid-orbit="1"] .module-shell .is-restricted {border-color:#a8b8c733!important;}
/* Mantener la distribución y las animaciones existentes. */
`;
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const expected={
 '2':'f394ef31ef3cae16a1e2b7ae036851c911f00380fe7c6371a60749e890213cec',
 '3-dark':'bc7b7d5849c865e3fd7a7e3687df81e97e60c64a16115fd64c447dd9f3278ade'
};
function install(){
 const css=fs.readFileSync(cssFile,'utf8'), html=fs.readFileSync(htmlFile,'utf8');
 const nextLink=base+'4-smoked';
 if(css.includes(marker)&&html.includes(nextLink)){console.log('GG Smoked Glass V4 ya instalado.');return;}
 const version=Object.keys(expected).find(v=>html.includes(base+v+'"')&&hash(css)===expected[v]);
 if(!version||css.includes(marker)||!html.includes('liquid2027-2')||html.split(base+version+'"').length!==2)throw Error('Se requiere Liquid Orbit V2 o V3 Dark sin modificaciones en su CSS. No se cambió nada.');
 const changes=[{file:cssFile,before:css,after:css+patch},{file:htmlFile,before:html,after:html.replace(base+version+'"',nextLink+'"')}];
 const touched=[];
 try{for(const c of changes){touched.push(c);fs.writeFileSync(c.file,c.after,'utf8');}for(const c of changes){if(fs.readFileSync(c.file,'utf8')!==c.after)throw Error('Verificación fallida: '+c.file);}}
 catch(e){for(const c of touched.reverse()){try{fs.writeFileSync(c.file,c.before,'utf8');}catch(r){console.error('No se pudo restaurar '+c.file,r.message);}}throw e;}
 console.log('GG Smoked Glass V4 instalado. Ctrl + F5.');
}
try{install();}catch(e){console.error('Instalación cancelada: '+e.message);process.exitCode=1;}
