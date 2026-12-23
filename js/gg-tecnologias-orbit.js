/* GG LIQUID ORBIT 2027 — solo presentación. No altera permisos ni rutas. */
(() => {
  'use strict';
  const miniNames = new Map([
    ['relacion-facturas','Relación de facturas'],
    ['presupuesto-semanal','Presupuesto semanal'],
    ['autorizacion-presupuesto','Autorización de presupuesto'],
    ['direccion','Dirección'], ['sistemas','Sistemas'], ['cobranza','Cobranza'], ['embarques-rutas','Embarques'], ['rutas','Rutas'], ['operaciones','Operaciones'] /* DISPATCH_ROUTES_V1 */
  ]);
  const colors = [[115,185,236],[155,148,229],[116,209,192],[218,161,131],[151,180,242],[200,155,213]];
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function init() {
    const board = document.querySelector('.workspace');
    const grid = board?.querySelector('.module-grid');
    const hero = board?.querySelector('.hero');
    if (!board || !grid || !hero || board.dataset.liquidOrbit) return;
    const shells = [...grid.querySelectorAll('.module-shell')];
    const main = [], mini = [];
    shells.forEach((shell,i) => {
      const card = shell.querySelector('[data-module]');
      if (!card) return;
      const key = card.dataset.module;
      const label = card.querySelector('.card-title')?.textContent.trim().replace(/\s+/g,' ') || key;
      shell.style.setProperty('--lg-tint', colors[i % colors.length].join(','));
      if (miniNames.has(key)) {
        shell.classList.add('gg-liquid-mini');
        const name = miniNames.get(key);
        const text = document.createElement('span');
        text.className = 'gg-mini-label'; text.textContent = ({'relacion-facturas':'Relación de facturas','presupuesto-semanal':'Presupuesto semanal','autorizacion-presupuesto':'Autorizar presupuesto'})[key] || name;
        card.append(text);
        card.title = label + (key === 'cobranza' ? ' · Próximamente' : '');
        card.setAttribute('aria-label',card.title);
        if(key==='cobranza') {
          const status = document.createElement('span'); status.className='gg-mini-soon';
          status.textContent='Próximamente'; card.append(status);
        }
        mini.push(shell);
      } else {shell.classList.add('gg-liquid-main');main.push(shell);}
    });
    if (mini.length !== miniNames.size || main.length !== 10) {
      console.warn('[GG Liquid] Se detectó una cantidad distinta de módulos; se adapta el menú.');
    }
    // Fisher–Yates una sola vez. No mover los destinos mientras alguien intenta pulsarlos.
    for(let i=mini.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[mini[i],mini[j]]=[mini[j],mini[i]];}
    mini.forEach((shell,i)=>{
      shell.style.setProperty('--lg-float-delay',`${-i*1.43}s`);
      shell.style.setProperty('--lg-float-time',`${6.4+i*.55}s`);
      shell.style.setProperty('--lg-order',String(i));
    });
    main.forEach((shell,i)=>{shell.style.setProperty('--lg-order',String(20+i));const serial=shell.querySelector('.card-serial');if(serial)serial.textContent=String(i+1).padStart(2,'0')+' / '+String(main.length).padStart(2,'0');});
    board.dataset.liquidOrbit='1'; document.body.classList.add('gg-liquid-home');
    const hint=board.querySelector('.gg-orbit-hint');
    if(hint)hint.textContent=`${main.length+mini.length} ESPACIOS · UNA SOLA PLATAFORMA`;
    // Desfase aleatorio estable durante esta visita; no cambiar posiciones al redimensionar.
    const phase = (Math.random()-.5)*.28;
    const jitter = mini.map(()=>({angle:(Math.random()-.5)*.14, radial:(Math.random()-.5)*.06}));
    let pending=0;
    function layout(){
      pending=0;
      const w=board.clientWidth;
      if(!w)return;
      // En móviles se conserva la jerarquía en una cuadrícula de 6 pistas.
      const compact=w<800 || main.length!==10;
      board.dataset.liquidCompact=compact?'1':'0';
      if(compact)return;
      const h=w<1280?1040:920;
      const cw=Math.min(224,Math.max(156,Math.round(w*.163)));
      const ch=w<1050?136:118;
      const ms=Math.min(76,Math.max(66,Math.round(w*.064)));
      const cx=w/2, cy=h/2+12, rx=(w-cw)/2-12, ry=(h-ch)/2-54;
      board.style.setProperty('--lg-height',h+'px');
      board.style.setProperty('--lg-width',cw+'px');
      board.style.setProperty('--lg-card-height',ch+'px');
      board.style.setProperty('--lg-mini-size',ms+'px');
      board.style.setProperty('--lg-center-y',cy+'px');
      board.style.setProperty('--lg-ring-width',2*rx+'px');
      board.style.setProperty('--lg-ring-height',2*ry+'px');
      function pos(el,x,y){el.style.setProperty('--lg-x',x.toFixed(2)+'px');el.style.setProperty('--lg-y',y.toFixed(2)+'px');}
      main.forEach((el,i)=>{const a=-Math.PI/2+i*2*Math.PI/main.length;pos(el,cx+rx*Math.cos(a),cy+ry*Math.sin(a));});
      // Órbita interna de seis estaciones, aleatoria pero sin colisiones.
      const heroW=hero.offsetWidth/2, heroH=hero.offsetHeight/2;
      const outer=main.map((_,i)=>{const a=-Math.PI/2+i*2*Math.PI/main.length;return {x:rx*Math.cos(a),y:ry*Math.sin(a),w:cw/2+8,h:ch/2+8};});
      const clear=(a,b)=>Math.abs(a.x-b.x)>=a.w+b.w || Math.abs(a.y-b.y)>=a.h+b.h;
      let chosen=null;
      // Probar elipse interior con distintas proporciones y rotaciones.
      for(const rotation of [phase,0,-phase,.26,-.26,.52]){
        if(chosen)break;
        for(const sx of [.72,.76,.80,.68,.84,.64,.88]){
          if(chosen)break;
          for(const sy of [.65,.70,.75,.60,.80,.55]){
            const pts=mini.map((_,i)=>{
              const angle=rotation+i*2*Math.PI/mini.length+jitter[i].angle;
              const r=1+jitter[i].radial;
              return {x:rx*sx*r*Math.cos(angle),y:ry*sy*r*Math.sin(angle),w:ms/2+9,h:ms/2+10};
            });
            if(pts.every((p,i)=>clear(p,{x:0,y:0,w:heroW+5,h:heroH+5}) && outer.every(q=>clear(p,q)) && pts.slice(0,i).every(q=>clear(p,q)))){
              chosen=pts;break;
            }
          }
        }
      }
      if(chosen){mini.forEach((el,i)=>pos(el,cx+chosen[i].x,cy+chosen[i].y));}
      else if(mini.length>6){board.dataset.liquidCompact='1';return;}
      else {
        // En anchos intermedios, mantener los minis seguros arriba y abajo si la marca central es demasiado grande.
        const gap=ms+16, innerY=Math.max(168,hero.offsetHeight/2+ms/2+16);
        mini.forEach((el,i)=>{const col=i%3-1,row=i<3?-1:1;pos(el,cx+col*gap+(row===1?8:-8),cy+row*(innerY+(col===0?9:0)));});
      }
      board.dataset.liquidInner=chosen?'orbit':'safe';
    }
    function schedule(){if(!pending)pending=requestAnimationFrame(layout);}
    layout();
    if('ResizeObserver' in window){const ro=new ResizeObserver(schedule);ro.observe(board);ro.observe(hero);}
    window.addEventListener('resize',schedule,{passive:true});
    document.fonts?.ready.then(schedule);
    wave();
  }
  function wave(){
    const canvas=document.createElement('canvas');canvas.className='gg-liquid-wave';canvas.setAttribute('aria-hidden','true');
    document.body.insertBefore(canvas,document.querySelector('.masthead'));
    const ctx=canvas.getContext('2d');if(!ctx)return;
    let w=0,h=0,frame=0,last=-100;
    function size(){w=innerWidth;h=innerHeight;const d=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);}
    function draw(t){
      ctx.clearRect(0,0,w,h);
      const cols=Math.min(78,Math.max(24,Math.ceil(w/19))), rows=32;
      const time=t*.00032;
      // Dos ondas cromáticas que atraviesan el vidrio sin saturar el texto.
      for(let j=0;j<rows;j++){
        const v=j/(rows-1), scale=.72+v*.42;
        for(let i=0;i<cols;i++){
          const u=i/(cols-1), x=w/2+(u-.5)*w*1.32*scale;
          const wave=Math.sin(u*9+v*7-time), fold=Math.cos(u*16-v*6+time*.8);
          const y=h*.04+v*h*1.03+wave*h*.055*scale+fold*h*.024;
          const edge=(.35+.65*Math.sin(Math.PI*u))*(.48+.52*Math.sin(Math.PI*v));
          const crest=.5+.5*Math.sin(u*8-v*7+time*.65);
          const warm=Math.pow(.5+.5*Math.sin(u*5+v*5-time*.55),5);
          const rgb=[Math.round(48+crest*40+warm*147),Math.round(94+crest*93-warm*13),Math.round(146+crest*87-warm*107)];
          const alpha=(.29+.28*crest+.16*warm)*edge;
          const radius=.83+v*.62+crest*.58+warm*.25;
          ctx.fillStyle=`rgba(${rgb.join(',')},${alpha})`;
          ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
          if(crest>.86||warm>.78){ctx.fillStyle=`rgba(${rgb.join(',')},${alpha*.12})`;ctx.beginPath();ctx.arc(x,y,radius*2.45,0,Math.PI*2);ctx.fill();}
        }
      }
    }
    function tick(t){frame=0;if(document.hidden||motion.matches)return;if(t-last>=42){draw(t);last=t;}frame=requestAnimationFrame(tick);}
    function restart(){if(frame)cancelAnimationFrame(frame);frame=0;if(document.hidden)return;draw(0);if(!motion.matches)frame=requestAnimationFrame(tick);}
    function resize(){size();restart();}
    window.addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',restart);
    if(motion.addEventListener)motion.addEventListener('change',restart);else motion.addListener(restart);
    resize();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
