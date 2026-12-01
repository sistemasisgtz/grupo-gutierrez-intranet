#!/usr/bin/env node
'use strict';
// Créditos · Grupo Gutiérrez / Ingeniería y Proyectos LO
// Ejecutar desde la raíz de cada proyecto: node instalar-creditos.cjs
// No crea backups. Valida antes de escribir y revierte cambios si falla.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const templates = {
  "grupo": {
    "index.html": "<!doctype html>\n<html lang=\"es-MX\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <meta name=\"color-scheme\" content=\"dark\">\n  <title>Créditos del sistema</title>\n  <link rel=\"stylesheet\" href=\"styles.css\">\n  <script src=\"script.js\" defer></script>\n</head>\n<body>\n  <main class=\"tribute\">\n    <figure class=\"matrix\" aria-hidden=\"true\">\n      <img src=\"agujero.gif\" alt=\"\" width=\"2048\" height=\"1587\">\n    </figure>\n    <section class=\"message\" aria-label=\"Dedicatoria\">\n      <p class=\"sr-only\" id=\"dedication\">Este sistema nació a finales de 2025, creado con cariño, dedicación y el esfuerzo de todos los que aportaron su granito de arena para hacerlo realidad. ♡</p>\n      <div class=\"terminal\" aria-hidden=\"true\">\n        <p class=\"reserve\">Este sistema nació a finales de 2025, creado con cariño, dedicación y el esfuerzo de todos los que aportaron su granito de arena para hacerlo realidad. ♡<span class=\"cursor\">_</span></p>\n        <p class=\"typed-line\"><span id=\"typed\">Este sistema nació a finales de 2025, creado con cariño, dedicación y el esfuerzo de todos los que aportaron su granito de arena para hacerlo realidad. <span class=\"heart\">♡</span></span><span class=\"cursor\">_</span></p>\n      </div>\n    </section>\n    <section class=\"credits\" aria-label=\"Colaboradores\">\n      <div class=\"separator\" aria-hidden=\"true\"><span></span><span class=\"separator-mark\">//</span><span></span></div>\n      <ul class=\"people\" id=\"people\">\n        <li><strong>Ivonne Banda</strong><span>Contralora</span></li>\n        <li><strong>Yair Morales</strong><span>Administrador Financiero</span></li>\n        <li><strong>Fatima Coronado</strong><span>Analista de Recursos Humanos</span></li>\n        <li><strong>Theodore Rinehart</strong><span>Desarrollador</span></li>\n        <li><strong>Carlos Lara</strong><span>Coordinador de Almacén</span></li>\n        <li><strong>Alan Rodriguez</strong><span>Coordinador de Embarques</span></li>\n        <li><strong>Brenda Davila</strong><span>Coordinador de Ventas</span></li>\n        <li><strong>Jennifer Valeria</strong><span>Ejecutivo de Cuenta</span></li>\n        <li><strong>Fernanda Recio</strong><span>Ejecutivo de Cuenta</span></li>\n        <li><strong>Efren Lopez</strong><span>Vendedor de campo</span></li>\n        <li><strong>Anahi de la Rosa</strong><span>Ejecutivo de Cuenta</span></li>\n        <li><strong>Fernando Gonzalez</strong><span>Jefe de Operaciones</span></li>\n      </ul>\n    </section>\n  </main>\n</body>\n</html>\n",
    "styles.css": ":root {\n  color-scheme: dark;\n  --background: #000000;\n  --green: #43ff6b;\n  --text: #d9f5df;\n  --muted: #87978b;\n  --mono: 'Cascadia Code', 'JetBrains Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;\n}\n* { box-sizing: border-box; }\nhtml { min-height: 100%; background: var(--background); }\nbody {\n  margin: 0;\n  min-height: 100vh;\n  min-height: 100svh;\n  display: grid;\n  place-items: center;\n  background: var(--background);\n  color: var(--text);\n  font-family: var(--mono);\n  -webkit-font-smoothing: antialiased;\n}\n.tribute {\n  width: min(100%, 900px);\n  padding: clamp(28px, 5vh, 65px) 24px;\n  text-align: center;\n}\n.matrix {\n  position: relative;\n  isolation: isolate;\n  width: clamp(150px, 27vw, 260px);\n  margin: 0 auto 26px;\n  animation: breathe 6s ease-in-out infinite;\n}\n.matrix img {\n  display: block;\n  width: 100%;\n  height: auto;\n  object-fit: contain;\n  mask-image: radial-gradient(ellipse at center, #000 43%, transparent 75%);\n}\n.matrix::after {\n  content: '';\n  position: absolute;\n  inset: 8% 12%;\n  z-index: -1;\n  background: radial-gradient(ellipse, #00ff2410, transparent 68%);\n  filter: blur(14px);\n}\n.message { max-width: 760px; margin: 0 auto; }\n.terminal { display: grid; }\n.terminal p {\n  grid-area: 1 / 1;\n  margin: 0;\n  font-size: clamp(13px, 2.05vw, 19px);\n  font-weight: 700;\n  line-height: 1.85;\n  letter-spacing: -0.025em;\n  overflow-wrap: anywhere;\n}\n.reserve { visibility: hidden; }\n.typed-line { color: var(--text); text-shadow: 0 0 16px #00ff2426; }\n.heart { color: var(--green); font-size: 1.2em; line-height: 1; }\n.cursor {\n  display: inline-block;\n  color: var(--green);\n  font-weight: 700;\n  text-shadow: 0 0 10px #00ff24;\n  animation: blink 1s step-end infinite;\n}\n.separator {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  gap: 12px;\n  margin: 33px auto 24px;\n  color: #318943;\n  font-size: 10px;\n  letter-spacing: 3px;\n}\n.separator > span:not(.separator-mark) {\n  width: 52px;\n  height: 1px;\n  background: linear-gradient(90deg, transparent, #235b2c);\n}\n.separator > span:last-child { transform: rotate(180deg); }\n.people {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 19px 16px;\n  list-style: none;\n  padding: 0;\n  margin: 0;\n  justify-items: center;\n}\n.people li { min-width: 0; }\n.people li:last-child:nth-child(3n + 1) { grid-column: 2; }\n.people strong, .people li > span { display: block; }\n.people strong {\n  color: #bdcebf;\n  font-size: 11px;\n  font-weight: 600;\n  line-height: 1.5;\n  letter-spacing: .015em;\n}\n.people li > span {\n  margin-top: 4px;\n  color: var(--muted);\n  font-size: 10px;\n  line-height: 1.55;\n}\n.credits.pending { opacity: 0; transform: translateY(8px); }\n.credits.revealed { animation: appear .9s ease both; }\n.credits.revealed li { animation: appear .65s ease both; animation-delay: var(--delay, 0ms); }\n.sr-only {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  padding: 0;\n  margin: -1px;\n  overflow: hidden;\n  clip: rect(0,0,0,0);\n  white-space: nowrap;\n  border: 0;\n}\n@keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }\n@keyframes breathe { 0%, 100% { transform: scale(.98); opacity: .76; } 50% { transform: scale(1.035); opacity: 1; } }\n@keyframes appear { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }\n@media (max-width: 600px) {\n  .tribute { padding-inline: 17px; }\n  .people { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 17px 12px; }\n  .people li:last-child:nth-child(3n + 1) { grid-column: auto; }\n  .separator { margin-block: 27px 20px; }\n}\n@media (prefers-reduced-motion: reduce) {\n  *, *::before, *::after { animation: none !important; transition: none !important; }\n  .credits.pending { opacity: 1; transform: none; }\n}\n",
    "script.js": "(() => {\n  'use strict';\n  const typed = document.getElementById('typed');\n  const source = document.getElementById('dedication');\n  const credits = document.querySelector('.credits');\n  const people = document.getElementById('people');\n  if (!typed || !source || !credits || !people) return;\n\n  // Fisher–Yates: un nuevo orden al abrir o recargar la página.\n  const entries = [...people.children];\n  for (let i = entries.length - 1; i > 0; i--) {\n    const j = Math.floor(Math.random() * (i + 1));\n    [entries[i], entries[j]] = [entries[j], entries[i]];\n  }\n  entries.forEach((entry, index) => {\n    entry.style.setProperty('--delay', `${index * 70}ms`);\n    people.append(entry);\n  });\n\n  const fullText = source.textContent.trim();\n  const characters = Array.from(fullText);\n  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');\n  let position = 0;\n  let timer;\n  let finished = false;\n  const text = document.createTextNode('');\n  const heart = document.createElement('span');\n  heart.className = 'heart';\n  heart.textContent = '♡';\n\n  function reveal() {\n    if (finished) return;\n    finished = true;\n    clearTimeout(timer);\n    typed.replaceChildren(document.createTextNode(fullText.slice(0, -1)), heart);\n    credits.classList.remove('pending');\n    credits.classList.add('revealed');\n  }\n\n  function typeNext() {\n    if (finished) return;\n    const character = characters[position++];\n    if (character === '♡') typed.append(heart);\n    else text.appendData(character);\n    if (position >= characters.length) {\n      reveal();\n      return;\n    }\n    // Pequeñas pausas en la puntuación, como escritura humana.\n    const pause = /[,.]/.test(character) ? 170 : 0;\n    timer = setTimeout(typeNext, 18 + Math.random() * 24 + pause);\n  }\n\n  if (reducedMotion.matches) { reveal(); return; }\n  credits.classList.add('pending');\n  typed.replaceChildren(text);\n  if (reducedMotion.addEventListener) {\n    reducedMotion.addEventListener('change', event => { if (event.matches) reveal(); });\n  }\n  timer = setTimeout(typeNext, 450);\n})();\n"
  },
  "lo": {
    "index.html": "<!doctype html>\n<html lang=\"es-MX\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <meta name=\"color-scheme\" content=\"dark\">\n  <title>Créditos del sistema</title>\n  <link rel=\"stylesheet\" href=\"styles.css\">\n  <script src=\"script.js\" defer></script>\n</head>\n<body>\n  <main class=\"tribute\">\n    <figure class=\"matrix\" aria-hidden=\"true\">\n      <img src=\"agujero.gif\" alt=\"\" width=\"2048\" height=\"1587\">\n    </figure>\n    <section class=\"message\" aria-label=\"Dedicatoria\">\n      <p class=\"sr-only\" id=\"dedication\">Este sistema nació a finales de 2025, creado con cariño, dedicación y el esfuerzo de todos los que aportaron su granito de arena para hacerlo realidad. ♡</p>\n      <div class=\"terminal\" aria-hidden=\"true\">\n        <p class=\"reserve\">Este sistema nació a finales de 2025, creado con cariño, dedicación y el esfuerzo de todos los que aportaron su granito de arena para hacerlo realidad. ♡<span class=\"cursor\">_</span></p>\n        <p class=\"typed-line\"><span id=\"typed\">Este sistema nació a finales de 2025, creado con cariño, dedicación y el esfuerzo de todos los que aportaron su granito de arena para hacerlo realidad. <span class=\"heart\">♡</span></span><span class=\"cursor\">_</span></p>\n      </div>\n    </section>\n    <section class=\"credits\" aria-label=\"Colaboradores\">\n      <div class=\"separator\" aria-hidden=\"true\"><span></span><span class=\"separator-mark\">//</span><span></span></div>\n      <ul class=\"people\" id=\"people\">\n        <li><strong>Daniela Valencia</strong><span>Coordinadora de Presupuestos</span></li>\n        <li><strong>Marcela Carrizales</strong><span>Gerente de Operaciones</span></li>\n        <li><strong>Oscar Lara</strong><span>Analista de Costos y Presupuestos</span></li>\n        <li><strong>Miguel Romero</strong><span>Analista de Costos y Presupuestos</span></li>\n        <li><strong>Fernanda Martinez</strong><span>Supervisor de obra</span></li>\n        <li><strong>Roberto Gonzalez</strong><span>Coordinador de proyectos</span></li>\n        <li><strong>Horacio Rodriguez</strong><span>Supervisor de Obra</span></li>\n        <li><strong>Miguel Angel</strong><span>Supervisor de Obra</span></li>\n        <li><strong>David Silva</strong><span>Coordinador Comercial</span></li>\n        <li><strong>Theodore Rinehart</strong><span>Desarrollador</span></li>\n      </ul>\n    </section>\n  </main>\n</body>\n</html>\n",
    "styles.css": ":root {\n  color-scheme: dark;\n  --background: #000000;\n  --green: #43ff6b;\n  --text: #d9f5df;\n  --muted: #87978b;\n  --mono: 'Cascadia Code', 'JetBrains Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;\n}\n* { box-sizing: border-box; }\nhtml { min-height: 100%; background: var(--background); }\nbody {\n  margin: 0;\n  min-height: 100vh;\n  min-height: 100svh;\n  display: grid;\n  place-items: center;\n  background: var(--background);\n  color: var(--text);\n  font-family: var(--mono);\n  -webkit-font-smoothing: antialiased;\n}\n.tribute {\n  width: min(100%, 900px);\n  padding: clamp(28px, 5vh, 65px) 24px;\n  text-align: center;\n}\n.matrix {\n  position: relative;\n  isolation: isolate;\n  width: clamp(150px, 27vw, 260px);\n  margin: 0 auto 26px;\n  animation: breathe 6s ease-in-out infinite;\n}\n.matrix img {\n  display: block;\n  width: 100%;\n  height: auto;\n  object-fit: contain;\n  mask-image: radial-gradient(ellipse at center, #000 43%, transparent 75%);\n}\n.matrix::after {\n  content: '';\n  position: absolute;\n  inset: 8% 12%;\n  z-index: -1;\n  background: radial-gradient(ellipse, #00ff2410, transparent 68%);\n  filter: blur(14px);\n}\n.message { max-width: 760px; margin: 0 auto; }\n.terminal { display: grid; }\n.terminal p {\n  grid-area: 1 / 1;\n  margin: 0;\n  font-size: clamp(13px, 2.05vw, 19px);\n  font-weight: 700;\n  line-height: 1.85;\n  letter-spacing: -0.025em;\n  overflow-wrap: anywhere;\n}\n.reserve { visibility: hidden; }\n.typed-line { color: var(--text); text-shadow: 0 0 16px #00ff2426; }\n.heart { color: var(--green); font-size: 1.2em; line-height: 1; }\n.cursor {\n  display: inline-block;\n  color: var(--green);\n  font-weight: 700;\n  text-shadow: 0 0 10px #00ff24;\n  animation: blink 1s step-end infinite;\n}\n.separator {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  gap: 12px;\n  margin: 33px auto 24px;\n  color: #318943;\n  font-size: 10px;\n  letter-spacing: 3px;\n}\n.separator > span:not(.separator-mark) {\n  width: 52px;\n  height: 1px;\n  background: linear-gradient(90deg, transparent, #235b2c);\n}\n.separator > span:last-child { transform: rotate(180deg); }\n.people {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 19px 16px;\n  list-style: none;\n  padding: 0;\n  margin: 0;\n  justify-items: center;\n}\n.people li { min-width: 0; }\n.people li:last-child:nth-child(3n + 1) { grid-column: 2; }\n.people strong, .people li > span { display: block; }\n.people strong {\n  color: #bdcebf;\n  font-size: 11px;\n  font-weight: 600;\n  line-height: 1.5;\n  letter-spacing: .015em;\n}\n.people li > span {\n  margin-top: 4px;\n  color: var(--muted);\n  font-size: 10px;\n  line-height: 1.55;\n}\n.credits.pending { opacity: 0; transform: translateY(8px); }\n.credits.revealed { animation: appear .9s ease both; }\n.credits.revealed li { animation: appear .65s ease both; animation-delay: var(--delay, 0ms); }\n.sr-only {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  padding: 0;\n  margin: -1px;\n  overflow: hidden;\n  clip: rect(0,0,0,0);\n  white-space: nowrap;\n  border: 0;\n}\n@keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }\n@keyframes breathe { 0%, 100% { transform: scale(.98); opacity: .76; } 50% { transform: scale(1.035); opacity: 1; } }\n@keyframes appear { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }\n@media (max-width: 600px) {\n  .tribute { padding-inline: 17px; }\n  .people { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 17px 12px; }\n  .people li:last-child:nth-child(3n + 1) { grid-column: auto; }\n  .separator { margin-block: 27px 20px; }\n}\n@media (prefers-reduced-motion: reduce) {\n  *, *::before, *::after { animation: none !important; transition: none !important; }\n  .credits.pending { opacity: 1; transform: none; }\n}\n",
    "script.js": "(() => {\n  'use strict';\n  const typed = document.getElementById('typed');\n  const source = document.getElementById('dedication');\n  const credits = document.querySelector('.credits');\n  const people = document.getElementById('people');\n  if (!typed || !source || !credits || !people) return;\n\n  // Fisher–Yates: un nuevo orden al abrir o recargar la página.\n  const entries = [...people.children];\n  for (let i = entries.length - 1; i > 0; i--) {\n    const j = Math.floor(Math.random() * (i + 1));\n    [entries[i], entries[j]] = [entries[j], entries[i]];\n  }\n  entries.forEach((entry, index) => {\n    entry.style.setProperty('--delay', `${index * 70}ms`);\n    people.append(entry);\n  });\n\n  const fullText = source.textContent.trim();\n  const characters = Array.from(fullText);\n  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');\n  let position = 0;\n  let timer;\n  let finished = false;\n  const text = document.createTextNode('');\n  const heart = document.createElement('span');\n  heart.className = 'heart';\n  heart.textContent = '♡';\n\n  function reveal() {\n    if (finished) return;\n    finished = true;\n    clearTimeout(timer);\n    typed.replaceChildren(document.createTextNode(fullText.slice(0, -1)), heart);\n    credits.classList.remove('pending');\n    credits.classList.add('revealed');\n  }\n\n  function typeNext() {\n    if (finished) return;\n    const character = characters[position++];\n    if (character === '♡') typed.append(heart);\n    else text.appendData(character);\n    if (position >= characters.length) {\n      reveal();\n      return;\n    }\n    // Pequeñas pausas en la puntuación, como escritura humana.\n    const pause = /[,.]/.test(character) ? 170 : 0;\n    timer = setTimeout(typeNext, 18 + Math.random() * 24 + pause);\n  }\n\n  if (reducedMotion.matches) { reveal(); return; }\n  credits.classList.add('pending');\n  typed.replaceChildren(text);\n  if (reducedMotion.addEventListener) {\n    reducedMotion.addEventListener('change', event => { if (event.matches) reveal(); });\n  }\n  timer = setTimeout(typeNext, 450);\n})();\n"
  }
};
const ROOT = process.cwd();
const marker = 'CREDITOS_EQUIPO_V1';
const ownMarker = '<!-- '+marker+' -->';
const cssMarker = '/* '+marker+' */';
function fail(msg){throw new Error(msg)}
function abs(rel){return path.join(ROOT,rel)}
function read(rel){return fs.readFileSync(abs(rel),'utf8')}
function isFile(rel){return fs.existsSync(abs(rel)) && fs.statSync(abs(rel)).isFile()}
function replaceOne(s,regex,replacement,label){
  const matches = [...s.matchAll(new RegExp(regex.source,regex.flags.replace(/g/g,'')+'g'))];
  if(matches.length !== 1) fail(`${label}: se esperaba una coincidencia, se encontraron ${matches.length}.`);
  return s.replace(regex,replacement);
}
function headerStyle(color){return `${cssMarker}
.creditos-equipo-link {
  display:inline-flex;align-items:center;justify-content:center;
  width:28px;height:32px;flex:0 0 28px;padding:0;
  color:${color};background:transparent;border:0;border-radius:8px;
  text-decoration:none;font:500 19px/1 Arial,sans-serif;
  opacity:.76;transition:opacity .2s,color .2s,background .2s;
}
.creditos-equipo-link span {display:inline-block;animation:creditosEquipoLatido 7s ease-in-out infinite;}
.creditos-equipo-link:hover,.creditos-equipo-link:focus-visible {opacity:1;color:#db7392;background:#db739214;}
.creditos-equipo-link:focus-visible {outline:2px solid currentColor;outline-offset:2px;}
@keyframes creditosEquipoLatido {0%,10%,100%{transform:scale(1)} 3%{transform:scale(1.18)} 6%{transform:scale(1.04)} 8%{transform:scale(1.13)}}
@media(prefers-reduced-motion:reduce){.creditos-equipo-link span{animation:none}.creditos-equipo-link{transition:none}}
`;}
const backCss = `
${cssMarker}
body {padding-top:48px;}
.creditos-equipo-back {
  position:absolute;top: max(15px, env(safe-area-inset-top));left: max(16px, env(safe-area-inset-left));
  display:inline-flex;align-items:center;gap:7px;padding:9px 10px;
  color:#87978b;text-decoration:none;border-radius:7px;font:500 11px/1.4 var(--mono);
  transition:color .2s,background .2s;
}
.creditos-equipo-back:hover,.creditos-equipo-back:focus-visible{color:var(--green);background:#43ff6b0d;}
.creditos-equipo-back:focus-visible{outline:1px solid var(--green);outline-offset:2px;}
`;
function main(){
  if(!isFile('package.json')) fail('Ejecuta desde la raíz del proyecto (donde está package.json).');
  const pkg=JSON.parse(read('package.json'));
  const gg=pkg.name==='grupo-gutierrez' && isFile('sistema.html') && isFile('vite.config.js');
  const lo=pkg.name==='desarrollo-lo' && isFile('public/dashboard.html');
  if(Number(gg)+Number(lo)!==1) fail('Proyecto no reconocido. No se modificó nada.');
  const key=gg?'grupo':'lo';
  const prefix=gg?'':'public/';
  const header=gg?'sistema.html':'public/dashboard.html';
  const gif=gg?'assets/agujero.gif':'public/agujero.gif';
  if(!isFile(gif)) fail(`Falta ${gif}. Coloca tu GIF en esa ruta y vuelve a ejecutar.`);
  const signature=fs.readFileSync(abs(gif)).subarray(0,6).toString('ascii');
  if(!['GIF87a','GIF89a'].includes(signature)) console.warn('Aviso: agujero.gif no tiene firma GIF; se respetará el archivo existente.');
  const plan=new Map();
  const headerCss=prefix+'css/creditos-equipo-header.css';
  const page=prefix+'creditos.html';
  const pageCss=prefix+'css/creditos-equipo.css';
  const pageJs=prefix+'js/creditos-equipo.js';
  for(const dir of [prefix+'css',prefix+'js']) if(!fs.existsSync(abs(dir))||!fs.statSync(abs(dir)).isDirectory()) fail('No existe la carpeta '+dir);
  let h=read(header);
  const headerMatch=gg?/<header\s+class="masthead"[^>]*>[\s\S]*?<\/header>/:/<header\s+class="lo-topbar"[^>]*>[\s\S]*?<\/header>/;
  if(!headerMatch.test(h)) fail('No se encontró el header esperado.');
  const link='<a class="creditos-equipo-link" href="creditos.html" aria-label="Ver créditos del sistema" title="Créditos del sistema"><span aria-hidden="true">♡</span></a>';
  const styleLink='<link rel="stylesheet" href="css/creditos-equipo-header.css">';
  const anchor=gg?/<div class="masthead-right">/:/<div class="lo-topbar-actions">/;
  if(!h.includes(ownMarker)){
    if(h.includes('creditos-equipo-link')||h.includes('creditos-equipo-header.css')) fail('Se detectó una instalación previa no reconocida.');
    h=replaceOne(h,headerMatch,m=>replaceOne(m,anchor,a=>a+'\n      '+ownMarker+'\n      '+link,'Acciones del header'),'Header');
    h=replaceOne(h,/<\/head>/,()=>`  ${styleLink}\n</head>`,'Cierre head');
  } else if(!h.includes(link)||!h.includes(styleLink)||!headerMatch.exec(h)[0].includes(link)) fail('Instalación previa incompleta o modificada; se cancela.');
  plan.set(header,h);
  const t=templates[key];
  let html=t['index.html'].replace('<head>','<head>\n  '+ownMarker)
    .replace('href="styles.css"','href="css/creditos-equipo.css"')
    .replace('<script src="script.js" defer></script>',gg?'<script type="module" src="js/creditos-equipo.js"></script>':'<script src="js/creditos-equipo.js" defer></script>')
    .replace('src="agujero.gif"',`src="${gg?'assets/':''}agujero.gif"`)
    .replace('<body>',`<body>\n  <a class="creditos-equipo-back" href="${gg?'sistema.html':'dashboard.html'}" aria-label="Regresar al sistema"><span aria-hidden="true">←</span> Regresar</a>`);
  const count=(html.match(/<li><strong>/g)||[]).length;
  if(count!==(gg?12:10)||!html.includes('creditos-equipo-back')) fail('Plantilla de créditos inválida.');
  const script=cssMarker+'\n'+t['script.js'];
  new vm.Script(script,{filename:pageJs});
  const generated=[[page,html,ownMarker],[pageCss,cssMarker+'\n'+t['styles.css']+backCss,cssMarker],[pageJs,script,cssMarker],[headerCss,headerStyle(gg?'#c6a5b4':'#9d657b'),cssMarker]];
  for(const [rel,content,mark] of generated){
    if(fs.existsSync(abs(rel)) && (!isFile(rel)||!read(rel).includes(mark))) fail(`Ya existe ${rel} y no pertenece a este instalador; no se sobrescribirá.`);
    plan.set(rel,content);
  }
  if(gg){
    let config=read('vite.config.js');
    const entry='creditosEquipo: resolve(__dirname, "creditos.html"),';
    if(!config.includes(entry)){
      if(/creditos\.html|creditosEquipo\s*:/.test(config)) fail('Ya existe una entrada de créditos diferente en Vite.');
      config=replaceOne(config,/\binput\s*:\s*\{/,m=>m+'\n                '+entry,'Entradas de Vite');
    }
    plan.set('vite.config.js',config);
  }
  const changes=[];
  for(const [rel,content] of plan){
    const file=abs(rel);const old=fs.existsSync(file)?fs.readFileSync(file):null;
    const next=Buffer.from(content,'utf8');if(old&&old.equals(next))continue;
    changes.push({rel,file,old,next});
  }
  if(!changes.length){console.log('Ya está instalado. Sin cambios.');return;}
  const touched=[];
  try{
    for(const c of changes){touched.push(c);fs.writeFileSync(c.file,c.next);if(!fs.readFileSync(c.file).equals(c.next))fail('No coincide la escritura de '+c.rel);}
  }catch(err){
    const rollbackErrors=[];
    for(const c of touched.reverse())try{if(c.old===null)fs.rmSync(c.file,{force:true});else fs.writeFileSync(c.file,c.old);}catch(e){rollbackErrors.push(c.rel+': '+e.message);}
    if(rollbackErrors.length)fail(err.message+'; no se pudo revertir: '+rollbackErrors.join('; '));
    fail(err.message+'; cambios revertidos.');
  }
  console.log(`\n♡ Créditos instalados en ${gg?'Grupo Gutiérrez (ISGTZ)':'Ingeniería y Proyectos LO'} (${count} colaboradores).`);
  for(const c of changes)console.log('  + '+c.rel);
  console.log('GIF existente conservado: '+gif);
  if(gg)console.log('Para producción ejecuta npm run build y publica dist actualizado.');
  console.log('Abre '+(gg?'sistema.html':'dashboard.html')+' y actualiza con Ctrl+F5.');
}
try{main()}catch(err){console.error('ERROR: '+err.message);process.exitCode=1;}
