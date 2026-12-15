// GG · Pestañas dinámicas, con delegación y aislamiento por módulo.
(() => {
 'use strict';
 for (const container of document.querySelectorAll('[data-module-tabs]')) {
  if (container.dataset.ggTabsBound) continue;
  container.dataset.ggTabsBound='1';
  const own = selector => [...container.querySelectorAll(selector)].filter(el=>el.closest('[data-module-tabs]')===container);
  function activate(key) {
   own('[data-module-tab]').forEach(tab=>{const active=tab.dataset.moduleTab===key;tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));});
   own('[data-module-panel]').forEach(panel=>{const active=panel.dataset.modulePanel===key;panel.classList.toggle('active',active);panel.hidden=!active;});
   container.dispatchEvent(new CustomEvent('ggmodule:tab',{detail:{key}}));
  }
  container.addEventListener('click',e=>{const tab=e.target.closest('[data-module-tab]');if(tab?.closest('[data-module-tabs]')===container) activate(tab.dataset.moduleTab);});
  const initial=own('[data-module-tab].active')[0]||own('[data-module-tab]')[0];if(initial)activate(initial.dataset.moduleTab);
 }
})();
