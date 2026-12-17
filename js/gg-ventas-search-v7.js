/* GG VENTAS V7 · selector con búsqueda; el select original sigue siendo la fuente de verdad. */
(() => {
  'use strict';
  const root = document.getElementById('salesModalRoot');
  if (!root || root.dataset.gg7SearchReady) return;
  root.dataset.gg7SearchReady = '1';
  const selector = '#salesModalRoot select:not([data-gg8-no-search]), .sales-toolbar select:not([data-gg8-no-search])';
  const records = new Map();
  let active = null, serial = 0, timer = null, frame = 0;
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es-MX').trim();
  const disabled = opt => opt.disabled || (opt.parentElement?.tagName === 'OPTGROUP' && opt.parentElement.disabled);
  const optionLabel = opt => opt?.label?.trim() || opt?.textContent?.trim() || 'Selecciona...';
  const create = (tag,cls,text) => { const el=document.createElement(tag); el.className=cls; if(text!==undefined)el.textContent=text; return el; };
  function fieldLabel(select) {
    const field=select.closest('.sales-field');
    return select.getAttribute('aria-label') || field?.querySelector('label')?.textContent.trim().replace(/\s*\*\s*$/,'') || select.closest('[data-address-kind]')?.querySelector('strong')?.textContent.trim() || 'Opción';
  }
  function close(restore=false) {
    if(!active)return;
    const a=active; active=null;
    a.panel.remove();
    a.record.button.setAttribute('aria-expanded','false');
    a.record.button.removeAttribute('aria-controls');
    if(restore && a.record.button.isConnected && !a.record.button.disabled) a.record.button.focus({preventScroll:true});
  }
  function sync(record) {
    const {select,button,label}=record;
    const value=optionLabel(select.selectedOptions[0]);
    if(label.textContent!==value)label.textContent=value;
    if(button.title!==value)button.title=value;
    const accessible=`${fieldLabel(select)}: ${value}`;
    if(button.getAttribute('aria-label')!==accessible)button.setAttribute('aria-label',accessible);
    const off=select.matches(':disabled');
    if(button.disabled!==off)button.disabled=off;
    if(button.hidden!==select.hidden)button.hidden=select.hidden;
    button.classList.toggle('gg7-empty', !select.value);
    if(select.validity.valid)button.removeAttribute('aria-invalid');
    if(active?.record===record && (off||select.hidden))close();
  }
  function position() {
    if(!active)return;
    const {record,panel,list}=active;
    const b=record.button;
    const modal=b.closest('.sales-modal-backdrop');
    const layers=root.querySelectorAll('.sales-modal-backdrop');
    if(!b.isConnected || b.disabled || (modal && layers[layers.length-1]!==modal)) {close();return;}
    const r=b.getBoundingClientRect(), clip=b.closest('.sales-modal-body')?.getBoundingClientRect();
    const viewport=window.visualViewport;
    const left=viewport?.offsetLeft||0, top=viewport?.offsetTop||0;
    const right=left+(viewport?.width||document.documentElement.clientWidth), bottom=top+(viewport?.height||window.innerHeight);
    if(!r.width || !r.height || r.bottom<=Math.max(top,clip?.top??top) || r.top>=Math.min(bottom,clip?.bottom??bottom)){close();return;}
    const gap=6, margin=8;
    const width=Math.min(Math.max(r.width,280),right-left-margin*2);
    const x=Math.min(Math.max(r.left,left+margin),right-margin-width);
    const below=bottom-r.bottom-gap-margin, above=r.top-top-gap-margin;
    const up=below<230 && above>below;
    const available=Math.max(0,up?above:below);
    // Si el teclado móvil deja poco espacio, usar la altura visible y mantener el buscador accesible.
    const cap=Math.min(360,Math.max(100,available));
    panel.style.width=width+'px'; panel.style.left=x+'px';
    panel.style.maxHeight=Math.min(cap,bottom-top-2*margin)+'px';
    list.style.maxHeight=Math.max(36,Math.min(270,cap-126))+'px';
    const h=panel.getBoundingClientRect().height;
    panel.style.top=Math.max(top+margin,Math.min(up?r.top-gap-h:r.bottom+gap,bottom-margin-h))+'px';
  }
  function highlight(index,scroll=true){
    if(!active)return;
    const a=active;
    a.index=index;
    a.rows.forEach((row,i)=>row.el.classList.toggle('gg7-active',i===index));
    const row=a.rows[index];
    if(row){a.search.setAttribute('aria-activedescendant',row.el.id);if(scroll)row.el.scrollIntoView({block:'nearest'});}
    else a.search.removeAttribute('aria-activedescendant');
  }
  function render(preferSelected=false){
    if(!active)return;
    const a=active,s=a.record.select;
    const terms=normalize(a.search.value).split(/\s+/).filter(Boolean);
    const opts=Array.from(s.options).filter(opt=>!opt.hidden && !opt.closest('optgroup[hidden]') && terms.every(t=>normalize(optionLabel(opt)).includes(t)));
    a.list.replaceChildren(); a.rows=[];
    for(const opt of opts){
      const row=create('div','gg7-option',optionLabel(opt));
      row.id=`${a.list.id}-opt-${a.rows.length}`;
      row.setAttribute('role','option');row.setAttribute('aria-selected',String(opt.selected));
      if(disabled(opt))row.setAttribute('aria-disabled','true');
      row.addEventListener('click',()=>choose(opt));
      if(['salesQFormat','salesRQFormat','salesRFormat'].includes(s.id)&&opt.value&&!disabled(opt)){
        const edit=create('button','gg7-option-edit','Editar');edit.type='button';edit.tabIndex=-1;
        edit.setAttribute('aria-label','Editar '+optionLabel(opt));
        edit.addEventListener('click',e=>{e.stopPropagation();close();window.GGSalesCatalogs.openFormats(s.id==='salesQFormat'?'quote':'remission',{id:opt.value,select:s});});
        row.append(edit);
      }
      a.rows.push({opt,el:row});a.list.append(row);
    }
    if(!opts.length)a.list.append(create('div','gg7-no-results','Sin coincidencias'));
    a.count.textContent=`${opts.length} ${opts.length===1?'opción':'opciones'}`;
    const selected=preferSelected?a.rows.findIndex(r=>r.opt.selected&&!disabled(r.opt)):-1;
    highlight(selected>=0?selected:a.rows.findIndex(r=>!disabled(r.opt)),false);
    a.list.scrollTop=0;
    position();
    if(active===a && preferSelected && selected>=0)a.rows[selected].el.scrollIntoView({block:'nearest'});
  }
  function choose(opt){
    if(!active)return;
    const {record}=active;const s=record.select;
    if(!s.isConnected||s.matches(':disabled')||!Array.from(s.options).includes(opt)||disabled(opt)||opt.hidden)return;
    const previous=s.selectedIndex;
    s.selectedIndex=opt.index;
    close(true);sync(record);
    if(previous!==s.selectedIndex){
      s.dispatchEvent(new Event('input',{bubbles:true}));
      s.dispatchEvent(new Event('change',{bubbles:true}));
      sync(record);
      syncAll();
    }
  }
  function open(record,invalid=false){
    const s=record.select;
    if(s.matches(':disabled')||!s.isConnected)return;
    if(active?.record===record){if(invalid){active.search.focus();return;}close(true);return;}
    close();sync(record);
    const panel=create('div','gg7-picker');
    panel.setAttribute('role','group');panel.setAttribute('aria-label',`Seleccionar ${fieldLabel(s)}`);
    const search=create('input','gg7-search');search.type='search';search.placeholder='Buscar...';search.autocomplete='off';search.spellcheck=false;
    search.setAttribute('role','combobox');search.setAttribute('aria-label',`Buscar ${fieldLabel(s)}`);search.setAttribute('aria-autocomplete','list');search.setAttribute('aria-expanded','true');
    const list=create('div','gg7-list');list.id='gg7-list-'+(++serial);list.setAttribute('role','listbox');list.setAttribute('aria-label',fieldLabel(s));search.setAttribute('aria-controls',list.id);
    const count=create('div','gg7-count');count.setAttribute('role','status');count.setAttribute('aria-live','polite');
    panel.append(search,list,count);
    if(['salesQFormat','salesRQFormat','salesRFormat'].includes(s.id)){
      const edit=create('button','gg7-edit-format','Editar formato'); edit.type='button';
      const syncEdit=()=>{edit.disabled=!s.value;}; syncEdit();
      edit.addEventListener('click',()=>{const id=s.value;if(!id)return;close();window.GGSalesCatalogs.openFormats(s.id==='salesQFormat'?'quote':'remission',{id,select:s});});
      panel.append(edit);
    }
    document.body.append(panel);
    active={record,panel,search,list,count,rows:[],index:-1};
    record.button.setAttribute('aria-expanded','true');record.button.setAttribute('aria-controls',list.id);
    if(invalid)record.button.setAttribute('aria-invalid','true');
    search.addEventListener('input',()=>render());
    search.addEventListener('keydown',e=>{
      if(!active || active.search!==search)return;
      const a=active;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
      if(e.key==='Tab'){close(true);return;}
      if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(a.rows[a.index])choose(a.rows[a.index].opt);return;}
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();const step=e.key==='ArrowDown'?1:-1;
      let i=a.index<0?(step>0?-1:a.rows.length):a.index;
      for(i+=step;i>=0&&i<a.rows.length;i+=step){if(!disabled(a.rows[i].opt)){highlight(i);break;}}
    });
    render(true);if(active?.record===record)search.focus({preventScroll:true});
  }
  function mount(select){
    if(records.has(select)||select.multiple||select.size>1)return;
    const button=create('button','gg7-trigger');button.type='button';button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-expanded','false');
    const label=create('span','gg7-trigger-text');const arrow=create('span','gg7-chevron');arrow.setAttribute('aria-hidden','true');button.append(label,arrow);
    const originalTab=select.getAttribute('tabindex'),originalAria=select.getAttribute('aria-hidden');
    const record={select,button,label,originalTab,originalAria};records.set(select,record);
    select.classList.add('gg7-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');select.after(button);
    button.addEventListener('click',()=>open(record));
    button.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open(record);}});
    record.onInvalid=e=>{
      button.setAttribute('aria-invalid','true');
      if(!e.defaultPrevented && select.form?.querySelector(':invalid')===select){
        e.preventDefault();button.focus();open(record,true);
      }
    };
    select.addEventListener('invalid',record.onInvalid);
    sync(record);
  }
  function unmount(record){
    if(active?.record===record)close();
    const {select,button,originalTab,originalAria}=record;
    button.remove();select.classList.remove('gg7-native');
    if(originalTab===null)select.removeAttribute('tabindex');else select.setAttribute('tabindex',originalTab);
    if(originalAria===null)select.removeAttribute('aria-hidden');else select.setAttribute('aria-hidden',originalAria);
    select.removeEventListener('invalid',record.onInvalid);records.delete(select);
  }
  function syncAll(){for(const r of records.values())sync(r);if(active)position();}
  function scan(){
    for(const record of records.values())if(!record.select.isConnected||!record.select.matches(selector)||!record.button.isConnected||record.button.previousElementSibling!==record.select)unmount(record);
    document.querySelectorAll(selector).forEach(mount);syncAll();
    // Los borradores y los selectores dependientes también pueden asignar .value sin emitir eventos.
    // Solo se comprueban los controles del formulario abierto, no se hacen consultas de red.
    if(records.size && timer===null)timer=setInterval(syncAll,200);
    if(!records.size && timer!==null){clearInterval(timer);timer=null;}
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;scan();});}
  const observer=new MutationObserver(mutations=>{
    if(active && mutations.some(m=>active.record.select.contains(m.target)))render(true);
    schedule();
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:['disabled','selected','label','value','hidden']});
  document.addEventListener('change',syncAll);
  root.addEventListener('ggv3:draftrestored',schedule);
  root.addEventListener('reset',schedule);
  document.addEventListener('pointerdown',e=>{if(active&&!active.panel.contains(e.target)&&!active.record.button.contains(e.target))close();},true);
  document.addEventListener('focusin',e=>{if(active&&!active.panel.contains(e.target)&&!active.record.button.contains(e.target))close();});
  document.addEventListener('keydown',e=>{if(active&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}},true);
  window.addEventListener('scroll',e=>{if(active&&!active.panel.contains(e.target instanceof Node?e.target:null))position();},true);
  window.addEventListener('resize',position);window.visualViewport?.addEventListener('resize',position);window.visualViewport?.addEventListener('scroll',position);
  scan();
})();
