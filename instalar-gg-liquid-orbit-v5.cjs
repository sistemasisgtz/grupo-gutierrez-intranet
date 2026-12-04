#!/usr/bin/env node
'use strict';
// Grupo Gutiérrez — Liquid Orbit V5: cristal ahumado más translúcido.
// Requiere V4 Smoked Glass. Solo CSS y caché HTML. Sin SQL ni respaldos.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = process.cwd();
const cssFile = path.join(root, 'css/gg-liquid-orbit-2027.css');
const htmlFile = path.join(root, 'sistema.html');
const oldLink = 'css/gg-liquid-orbit-2027.css?v=4-smoked"';
const newLink = 'css/gg-liquid-orbit-2027.css?v=5-smoked"';
const marker = '/* GG LIQUID V4 — SMOKED GLASS */';
const nextMarker = '/* GG LIQUID V5 — SOFT SMOKED GLASS */';
const valid = new Set([
  '4053f692143a6e083da978946c498bba4a153c60dabca57b7e74b335c14608d6',
  'b456bb3f5b1c480eb13164d20cace41b56d660db3bbdb764a3f274dede2aa24f'
]);
const hash = s => crypto.createHash('sha256').update(s).digest('hex');
function once(s, old, replacement) {
  if (s.split(old).length !== 2) throw Error('No se encontró el ajuste exacto: '+old);
  return s.replace(old, replacement);
}
function install() {
  const css = fs.readFileSync(cssFile, 'utf8');
  const html = fs.readFileSync(htmlFile, 'utf8');
  if (css.includes(nextMarker) && html.includes(newLink)) { console.log('GG Liquid V5 ya instalado.'); return; }
  if (!valid.has(hash(css)) || !html.includes('liquid2027-2') || css.split(marker).length !== 2 || html.split(oldLink).length !== 2) throw Error('Requiere la V4 Smoked Glass original. No se modificó nada.');
  const [base, v4] = css.split(marker);
  let glass = v4;
  // Más transmisión del fondo: aproximadamente 40% de opacidad base.
  const changes = [
    ['rgba(18,23,31,.50),rgba(9,13,19,.54) 47%,rgba(20,25,33,.46)', 'rgba(13,17,24,.40),rgba(7,10,15,.43) 47%,rgba(15,19,26,.37)'],
    ['rgba(231,243,255,.075)', 'rgba(211,226,243,.065)'],
    ['rgba(var(--lg-tint),.12)', 'rgba(var(--lg-tint),.10)'],
    ['rgba(182,158,235,.045)', 'rgba(164,145,212,.038)'],
    ['rgba(211,230,255,.19)', 'rgba(211,230,255,.17)'],
    ['rgba(245,249,255,.32)', 'rgba(245,249,255,.29)'],
    ['rgba(var(--lg-tint),.29)', 'rgba(var(--lg-tint),.25)'],
    ['#ffffff39',' #ffffff32'],
    ['rgba(var(--lg-tint),.27)', 'rgba(var(--lg-tint),.23)'],
    ['saturate(120%) brightness(.90)', 'saturate(112%) brightness(.88)'],
    ['#f4fbff75,#a1e0ff35,#d7bfff48', '#e6f2ff66,#a1d5ee30,#c7afe642'],
    ['opacity:.47;', 'opacity:.42;'],
    ['rgba(var(--lg-tint),.40)', 'rgba(var(--lg-tint),.36)'],
    ['rgba(var(--lg-tint),.32)', 'rgba(var(--lg-tint),.28)']
  ];
  for (const [old, replacement] of changes) {
    // backdrop-filter tiene dos declaraciones idénticas (estándar y WebKit).
    if (old.startsWith('saturate(')) {
      if (glass.split(old).length !== 3) throw Error('Filtros inesperados.');
      glass = glass.split(old).join(replacement);
    } else glass = once(glass, old, replacement);
  }
  const edits = [
    {file:cssFile,before:css,after:base+nextMarker+glass},
    {file:htmlFile,before:html,after:once(html,oldLink,newLink)}
  ];
  const touched = [];
  try {
    for (const e of edits) { touched.push(e); fs.writeFileSync(e.file,e.after,'utf8'); }
    for (const e of edits) if (fs.readFileSync(e.file,'utf8') !== e.after) throw Error('Verificación fallida: '+e.file);
  } catch (err) {
    for (const e of touched.reverse()) try { fs.writeFileSync(e.file,e.before,'utf8'); } catch (r) { console.error('No se pudo restaurar '+e.file,r.message); }
    throw err;
  }
  console.log('GG Liquid V5 instalado. Fondo y animaciones intactos. Ctrl + F5.');
}
try { install(); } catch(e) { console.error('Instalación cancelada: '+e.message); process.exitCode=1; }
