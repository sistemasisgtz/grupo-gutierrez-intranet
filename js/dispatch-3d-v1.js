
(() => {
'use strict';
// Geometría original y renderizado WebGL local. No hay CDN, imágenes, modelos descargados ni peticiones de red.
// Ejes: X longitudinal (frente negativo), Y vertical, Z transversal.
const PI=Math.PI,TAU=PI*2;
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,t)=>a.map(x=>x*t);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a)||1;return mul(a,1/l)};
const lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const C={
 body:[.70,.73,.76,.52], roof:[.75,.77,.79,.5], trim:[.235,.25,.27,.2], tire:[.055,.061,.068,.035],
 rubber:[.09,.097,.105,.02],glass:[.145,.178,.207,.87],chrome:[.68,.71,.73,.86],
 wheel:[.42,.45,.48,.65],hub:[.24,.27,.30,.6],head:[.88,.91,.93,.85],rear:[.41,.44,.47,.5],
 grille:[.055,.066,.076,.18],line:[.21,.23,.25,.25],bed:[.24,.26,.28,.18],plate:[.80,.81,.82,.25]
};
class Mesh{
 constructor(){this.data=[]}
 tri(a,b,c,mat,na,nb,nc){const n=norm(cross(sub(b,a),sub(c,a)));if(Math.hypot(...n)<.01)return;for(const [p,v] of [[a,na||n],[b,nb||n],[c,nc||n]]) this.data.push(...p,...v,...mat)}
 quad(a,b,c,d,mat,ns){this.tri(a,b,c,mat,ns?.[0],ns?.[1],ns?.[2]);this.tri(a,c,d,mat,ns?.[0],ns?.[2],ns?.[3])}
 poly(pts,mat){for(let i=1;i<pts.length-1;i++)this.tri(pts[0],pts[i],pts[i+1],mat)}
 // Caja redondeada real: seis superficies muestreadas de una caja con cantos suaves.
 box(center,size,mat,r=.04,steps=4){
  const h=size.map(x=>x/2);r=Math.min(r,...h)*.98;
  for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
   const u=(axis+1)%3,v=(axis+2)%3;
   const coords=(k)=>{const a=h[k],b=Math.max(0,a-r);return [-a,-b-r*.707,-b,0,b,b+r*.707,a].filter((x,i,arr)=>i===0||Math.abs(x-arr[i-1])>1e-6)};
   const us=coords(u),vs=coords(v);
   const pt=(U,V)=>{const p=[0,0,0];p[axis]=sign*h[axis];p[u]=U;p[v]=V;const q=p.map((x,i)=>clamp(x,-h[i]+r,h[i]-r));const n=norm(sub(p,q));return [add(center,add(q,mul(n,r))),n]};
   for(let i=0;i<us.length-1;i++)for(let j=0;j<vs.length-1;j++){let arr=[pt(us[i],vs[j]),pt(us[i+1],vs[j]),pt(us[i+1],vs[j+1]),pt(us[i],vs[j+1])];if(sign<0)arr.reverse();this.quad(...arr.map(x=>x[0]),mat,arr.map(x=>x[1]))}
  }
 }
 // Segmento cilíndrico o aro, construido a partir de perfiles (radio, profundidad).
 lathe(center,profile,mat,segments=40){
  for(let k=0;k<profile.length-1;k++){const [ra,za]=profile[k],[rb,zb]=profile[k+1],dr=rb-ra,dz=zb-za;
   for(let i=0;i<segments;i++){const a=i/segments*TAU,b=(i+1)/segments*TAU;
    const pt=(r,z,t)=>[center[0]+r*Math.cos(t),center[1]+r*Math.sin(t),center[2]+z];
    const nn=t=>norm([dz*Math.cos(t),dz*Math.sin(t),-dr]);
    this.quad(pt(ra,za,a),pt(rb,zb,a),pt(rb,zb,b),pt(ra,za,b),mat,[nn(a),nn(a),nn(b),nn(b)]);
   }
  }
 }
 line(a,b,width,mat){const d=sub(b,a),m=mul(add(a,b),.5);const dz=d[2];if(Math.abs(dz)<.015){
  const L=Math.hypot(d[0],d[1]);if(!L)return;const ux=-d[1]/L*width/2,uy=d[0]/L*width/2;
  this.quad([a[0]+ux,a[1]+uy,a[2]],[b[0]+ux,b[1]+uy,b[2]],[b[0]-ux,b[1]-uy,b[2]],[a[0]-ux,a[1]-uy,a[2]],mat);
 }else{const L=Math.hypot(d[0],d[2]);if(!L)return;const ux=-d[2]/L*width/2,uz=d[0]/L*width/2;this.quad([a[0]+ux,a[1],a[2]+uz],[b[0]+ux,b[1],b[2]+uz],[b[0]-ux,b[1],b[2]-uz],[a[0]-ux,a[1],a[2]-uz],mat)}}
}
// Interpolación de estaciones longitudinales. Los pasos cortos dibujan pasos de rueda auténticos.
function sample(stations,x){if(x<=stations[0][0])return stations[0].slice(1);for(let i=1;i<stations.length;i++)if(x<=stations[i][0]){const a=stations[i-1],b=stations[i],t=(x-a[0])/(b[0]-a[0]);return a.slice(1).map((v,j)=>mix(v,b[j+1],t))}return stations.at(-1).slice(1)}
function lowerBody(mesh,st,axles,r,wheelY){
 const x0=st[0][0],x1=st.at(-1)[0],len=x1-x0,steps=Math.ceil(len/.065),xs=[...new Set([...Array.from({length:steps+1},(_,i)=>x0+i/steps*len),...st.map(q=>q[0]),...axles.flatMap(x=>[x-r-.055,x-r*.7,x,x+r*.7,x+r+.055])])].filter(x=>x>=x0&&x<=x1).sort((a,b)=>a-b);
 const rings=xs.map(x=>{
  const [top,w,base]=sample(st,x);
  let low=base;
  for(const axle of axles){const dx=Math.abs(x-axle),ar=r+.045;if(dx<ar)low=Math.max(low,wheelY+Math.sqrt(ar*ar-dx*dx))}
  low=Math.min(low,top-.11);
  const mid=Math.min(top-.06,Math.max(low+.025,top-.19));
  const t=[ [0,top+.025],[w*.66,top+.014],[w*.91,top-.018],[w*.985,top-.077],[w,mid],[w*.981,low+.024],[w*.87,low],[0,low-.018] ];
  return [...t,...t.slice(1,-1).reverse().map(([z,y])=>[-z,y])].map(([z,y])=>[x,y,z]);
 });
 const n=rings[0].length;
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const k=(j+1)%n;mesh.quad(rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k],C.body)}
 mesh.poly(rings[0].slice().reverse(),C.body);mesh.poly(rings.at(-1),C.body);
}
function cabin(mesh,st,{windows=[],front=true,rear=true}={}){
 // x, altura de cintura, altura de techo, semiancho inferior, semiancho superior
 const side=(x,t,sgn,offset=.013)=>{const [base,roof,bw,tw]=sample(st,x);return [x,mix(base,roof,t),sgn*(mix(bw,tw,t)+offset)]};
 for(let i=0;i<st.length-1;i++){
  const a=st[i],b=st[i+1];
  for(let s of [-1,1])mesh.quad(side(a[0],0,s,0),side(b[0],0,s,0),side(b[0],1,s,0),side(a[0],1,s,0),C.body);
  const r=(station,z)=>[station[0],station[2]+.035*(1-Math.abs(z)),station[4]*z];
  for(const [z,z1] of [[-1,-.72],[-.72,0],[0,.72],[.72,1]])mesh.quad(r(a,z),r(b,z),r(b,z1),r(a,z1),C.roof);
 }
 for(const [i,sign] of [[0,-1],[st.length-1,1]]){const a=st[i];mesh.quad([a[0],a[1],-a[3]],[a[0],a[1],a[3]],[a[0],a[2],a[4]],[a[0],a[2],-a[4]],C.body)}
 // Vidrio lateral, con marcos y pilares sólidos.
 for(const w of windows)for(const s of [-1,1]){
  const [a,b,ta,tb,ba=.13,bb=.13]=w;
  const cuts=[a,...st.map(q=>q[0]).filter(x=>x>a&&x<b),b];
  for(let i=0;i<cuts.length-1;i++){const x=cuts[i],y=cuts[i+1],t0=(x-a)/(b-a),t1=(y-a)/(b-a);mesh.quad(side(x,mix(ba,bb,t0),s),side(y,mix(ba,bb,t1),s),side(y,mix(ta,tb,t1),s),side(x,mix(ta,tb,t0),s),C.glass)}
 }
 function windshield(a,b){
  const frame=(t,z)=>{const x=mix(a[0],b[0],t),y=mix(a[2],b[2],t),width=mix(a[4],b[4],t);return [x,y+.026+.036*(1-Math.abs(z)),width*z]};
  for(let i=0;i<6;i++){const z=mix(-.84,.84,i/6),z1=mix(-.84,.84,(i+1)/6);mesh.quad(frame(.11,z),frame(.89,z),frame(.89,z1),frame(.11,z1),C.glass)}
 }
 if(front)windshield(st[0],st[1]);
 if(rear)windshield(st.at(-2),st.at(-1));
 return side;
}
// Neumáticos con hombro, llanta, cinco radios metálicos y buje.
function wheel(mesh,x,y,z,r,w,side){
 const c=[x,y,z],inner=r*.61,half=w/2;
 mesh.lathe(c,[[inner,-half],[r*.88,-half],[r*.98,-half*.65],[r,0],[r*.98,half*.65],[r*.88,half],[inner,half]],C.tire,48);
 for(const sg of [-1,1]){
  const out=sg*(half+.006),rr=r*.32;
  mesh.lathe(c,[[0,out*.99],[inner,out*.99],[inner,out]],C.hub,40);
  mesh.lathe(c,[[inner*.95,out],[inner,out],[inner*.98,out+sg*.013],[inner*.86,out+sg*.017]],C.chrome,40);
  mesh.lathe(c,[[0,out+sg*.022],[rr*.62,out+sg*.022],[rr*.73,out+sg*.012]],C.wheel,36);
  for(let j=0;j<5;j++){
   const a=j*TAU/5+.22,pt=(radius,t)=>[x+radius*Math.cos(t),y+radius*Math.sin(t),z+out+sg*.018];
   mesh.poly([pt(rr*.52,a-.23),pt(inner*.90,a-.13),pt(inner*.91,a+.08),pt(rr*.52,a+.20)],C.chrome);
  }
  mesh.lathe(c,[[0,out+sg*.028],[r*.085,out+sg*.028],[r*.102,out+sg*.019]],C.hub,24);
 }
}
function decorate(mesh,config,body,cabSide){
 const {axles,r,wheelY,halfWidth,front,rear,hood,tail,van,pickup}=config;
 for(const a of axles)for(const s of [-1,1])wheel(mesh,a,wheelY,s*(halfWidth-.095),r,config.tireWidth||.30,s);
 // Parrilla, entradas de aire, ópticas y placa sin marcas.
 const fw=sample(body,front)[1],rw=sample(body,rear)[1];
 const fx=front-.017,rx=rear+.017;
 const frontY=hood-.18,backY=tail-.15;
 mesh.box([fx,frontY-.055,0],[.065,.19,fw*1.03],C.grille,.045);
 for(let q=0;q<3;q++)mesh.box([fx-.036,frontY-.107+q*.054,0],[.014,.012,fw*1.01],C.chrome,.006);
 for(let s of [-1,1]){
  mesh.box([fx-.014,frontY+.018,s*fw*.71],[.075,.128,fw*.47],C.trim,.032);
  mesh.box([fx-.052,frontY+.027,s*fw*.71],[.023,.076,fw*.40],C.head,.024);
  mesh.box([fx-.009,frontY-.185,s*fw*.72],[.06,.071,.15],C.trim,.02);
  mesh.box([rx+.012,backY,s*rw*.73],[.07,.13,rw*.40],C.rear,.028);
  mesh.box([rx+.05,backY+.009,s*rw*.73],[.017,.046,rw*.28],C.head,.011);
 }
 mesh.box([fx-.008,Math.max(.38,hood-.43),0],[.09,.12,fw*1.75],C.trim,.036);
 mesh.box([rx+.008,Math.max(.38,tail-.40),0],[.09,.12,rw*1.70],C.trim,.035);
 mesh.box([fx-.061,frontY-.23,0],[.017,.09,.28],C.plate,.009);
 mesh.box([rx+.064,backY-.20,0],[.017,.09,.29],C.plate,.009);
 // Retrovisores abatibles, umbrales y tiradores.
 const mirrorX=config.mirrorX;
 for(const s of [-1,1]){
  const [t,w]=sample(body,mirrorX),mz=s*(w+.12);
  mesh.box([mirrorX,t+.10,s*(w+.025)],[.17,.065,.17],C.trim,.025);
  mesh.box([mirrorX-.015,t+.165,mz],[.235,.123,.21],C.body,.048);
  mesh.box([mirrorX+.10,t+.16,mz],[.016,.085,.15],C.glass,.026);
  const doorPositions=config.doors;
  for(const d of doorPositions){
   const [top,wd]=sample(body,d);const zz=s*(wd+.004);
   // Costura fina vertical solo en la parte útil, sin cruzar los pasos de rueda.
   const onWheel=axles.some(a=>Math.abs(a-d)<r+.09);
   if(!onWheel){mesh.line([d,top-.13,zz],[d+(van?.015:.026),Math.max(.40,top-.57),zz],.009,C.line)}
  }
  for(const d of config.handles){const [top,wd]=sample(body,d);mesh.box([d,top-.15,s*(wd+.018)],[.18,.035,.035],C.chrome,.014)}
  const lo=axles[0]+r+.12,hi=axles[1]-r-.12;
  if(hi>lo)mesh.box([(lo+hi)/2,.32,s*(halfWidth-.035)],[hi-lo,.055,.064],C.trim,.02);
 }
 // Toma inferior de parachoques (frontal) y pequeño escape posterior.
 mesh.box([fx-.012,Math.max(.42,hood-.35),0],[.032,.065,fw*.91],C.grille,.018);
 if(!van&&!pickup)mesh.box([rx-.025,.32,-rw*.60],[.25,.072,.13],C.chrome,.03);
}
const models={
 hatchback:{name:"Hatchback",description:"Compacto de cinco puertas",front:-2.0,rear:2.0,r:.405,wheelY:.42,axles:[-1.23,1.21],halfWidth:.89,hood:1.04,tail:1.06,mirrorX:-.70,doors:[-.80,.35,1.18],handles:[.16,1.04],
  body:[[-2,1.005,.69,.34],[-1.88,1.055,.83,.31],[-1.55,1.08,.89,.29],[-.83,1.11,.89,.31],[.7,1.13,.89,.31],[1.56,1.11,.89,.31],[1.89,1.075,.81,.33],[2,1.035,.73,.37]],
  cabin:[[-1.00,1.09,1.11,.83,.81],[-.30,1.10,1.69,.85,.70],[.79,1.12,1.71,.85,.71],[1.38,1.12,1.55,.83,.72],[1.84,1.08,1.10,.78,.77]],
  windows:[[-.85,.27,.64,.91,.12,.12],[.36,1.36,.91,.82,.12,.12]]
 },
 sedan:{name:"Sedán",description:"Carrocería de cuatro puertas y maletero",front:-2.36,rear:2.36,r:.41,wheelY:.425,axles:[-1.49,1.49],halfWidth:.94,hood:1.045,tail:1.04,mirrorX:-.77,doors:[-.89,.25,1.18],handles:[.05,.99],
  body:[[-2.36,.98,.73,.32],[-2.20,1.035,.86,.29],[-1.69,1.08,.94,.28],[-.95,1.11,.94,.30],[.95,1.105,.94,.30],[1.83,1.065,.93,.31],[2.22,1.04,.86,.32],[2.36,1.015,.77,.36]],
  cabin:[[-1.12,1.10,1.12,.87,.84],[-.38,1.105,1.68,.89,.70],[.63,1.105,1.65,.89,.70],[1.43,1.075,1.11,.85,.81]],
  windows:[[-.95,.16,.62,.91,.12,.12],[.24,1.18,.91,.65,.12,.12]]
 },
 pickup:{name:"Pickup",description:"Cabina doble con caja de carga",front:-2.66,rear:2.66,r:.485,wheelY:.50,axles:[-1.70,1.66],halfWidth:1.02,hood:1.28,tail:1.18,mirrorX:-1.00,tireWidth:.34,pickup:true,doors:[-1.12,-.17,.63],handles:[-.33,.51],
  body:[[-2.66,1.19,.84,.43],[-2.5,1.28,.97,.39],[-1.88,1.32,1.02,.39],[-.88,1.32,1.02,.4],[.68,1.29,1.02,.40],[.85,1.14,1.02,.4],[2.44,1.15,1.02,.4],[2.66,1.12,.89,.43]],
  cabin:[[-1.31,1.32,1.34,.94,.91],[-.78,1.32,2.01,.94,.80],[.48,1.29,2.04,.94,.80],[.76,1.285,1.35,.92,.88]],
  windows:[[-1.18,-.25,.67,.91,.13,.13],[-.16,.60,.91,.78,.13,.13]]
 },
 van:{name:"Van",description:"Furgoneta comercial de techo alto",front:-2.54,rear:2.54,r:.435,wheelY:.45,axles:[-1.56,1.57],halfWidth:1.01,hood:1.21,tail:1.20,mirrorX:-1.31,tireWidth:.31,van:true,doors:[-1.5,-.49,1.77],handles:[-.67,1.57],
  body:[[-2.54,1.085,.85,.36],[-2.37,1.18,.95,.33],[-1.78,1.23,1.01,.33],[-.80,1.23,1.01,.33],[1.85,1.23,1.01,.33],[2.39,1.22,.98,.34],[2.54,1.19,.90,.38]],
  cabin:[[-1.99,1.17,1.19,.91,.89],[-1.26,1.22,2.25,.96,.84],[-.62,1.22,2.31,.98,.86],[2.20,1.22,2.31,.98,.86],[2.47,1.20,2.19,.93,.81]],
  windows:[[-1.78,-.61,.67,.91,.12,.12]],rearGlass:false
 }
};
function makeModel(config){
 const m=new Mesh();lowerBody(m,config.body,config.axles,config.r,config.wheelY);
 const ss=cabin(m,config.cabin,{windows:config.windows,rear:config.rearGlass!==false});
 if(config.pickup){
  // Caja de carga abierta. Paredes, portón y fondo acanalado.
  const a=.79,b=2.49,y=1.31,len=b-a;
  m.box([(a+b)/2,1.155,0],[len,.07,1.52],C.bed,.025);
  for(let s of [-1,1]){
   m.box([(a+b)/2,y,s*.93],[len,.37,.17],C.body,.055);
   m.box([(a+b)/2,1.50,s*.93],[len,.055,.185],C.trim,.018);
  }
  m.box([a+.02,y,0],[.18,.37,1.71],C.body,.04);
  m.box([b-.015,y,0],[.17,.37,1.72],C.body,.042);
  m.box([b+.05,1.50,0],[.15,.05,1.74],C.trim,.019);
  for(let i=-5;i<=5;i++)m.box([(a+b)/2,1.204,i*.117],[len-.15,.024,.025],C.trim,.01);
  m.box([2.55,1.41,0],[.05,.055,.20],C.chrome,.017);
 }
 if(config.van){
  // Puerta corrediza de carga, paneles laterales y división de portones traseros.
  for(const sign of [-1,1]){
   for(const [x0,x1] of [[-.46,1.79]]){
    const p=[ss(x0,.06,sign,.012),ss(x0,.93,sign,.012),ss(x1,.93,sign,.012),ss(x1,.06,sign,.012)];
    for(let j=0;j<p.length;j++){const a=p[j],b=p[(j+1)%p.length];const qa=add(a,[0,0,sign*.007]),qb=add(b,[0,0,sign*.007]);m.line(qa,qb,.012,C.line)}
   }
  }
  const x=2.478, y0=1.22,y1=2.17,w=.82;
  m.quad([x,y0,-.91],[x,y0,.91],[x,y1,w],[x,y1,-w],C.body);
  m.box([x+.009,1.70,0],[.02,.90,.016],C.line,.005);
  for(let s of [-1,1]){
    m.box([x+.013,1.57,s*.81],[.024,.30,.11],C.rear,.027);
    m.box([x+.026,1.36,s*.14],[.034,.055,.19],C.chrome,.015);
  }
 }
 decorate(m,config,config.body,ss);
 // Pequeñas superficies de portón/techo para dar lectura a la forma sin logotipos.
 if(!config.pickup&&!config.van){for(let s of [-1,1]){const x=config.rear-.20;const [top,w]=sample(config.body,x);m.box([x,top+.009,s*w*.57],[.06,.014,.36],C.line,.006)}}
 return new Float32Array(m.data);
}

// Matrices 4x4 column-major: proyección perspectiva y cámara orbital.
function perspective(fovy,aspect,near,far){const f=1/Math.tan(fovy/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0])}
function lookAt(eye,target){const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function matmul(a,b){const out=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let v=0;for(let k=0;k<4;k++)v+=a[k*4+r]*b[c*4+k];out[c*4+r]=v}return out}
const VERT=`
 attribute vec3 aPos;attribute vec3 aNormal;attribute vec4 aMat;
 uniform mat4 uVP;varying vec3 vPos;varying vec3 vNormal;varying vec4 vMat;
 void main(){vPos=aPos;vNormal=aNormal;vMat=aMat;gl_Position=uVP*vec4(aPos,1.0);}
`;
const FRAG=`
 precision mediump float;
 varying vec3 vPos;varying vec3 vNormal;varying vec4 vMat;uniform vec3 uEye;
 void main(){
  vec3 N=normalize(vNormal);if(!gl_FrontFacing)N=-N;
  vec3 V=normalize(uEye-vPos);
  vec3 L=normalize(vec3(-0.55,1.0,0.65));
  vec3 F=normalize(vec3(0.8,0.45,-0.55));
  float ndl=max(0.0,dot(N,L)),fill=max(0.0,dot(N,F));
  float sky=0.5+N.y*0.5;
  float gloss=vMat.a;
  vec3 H=normalize(L+V);
  float spec=pow(max(0.0,dot(N,H)),mix(12.0,95.0,gloss))*mix(.025,.48,gloss);
  vec3 R=reflect(-V,N);
  float rim=pow(1.0-max(0.0,dot(N,V)),3.0);
  float softbox=pow(max(0.0,dot(R,normalize(vec3(-0.8,1.2,-0.3)))),mix(7.0,22.0,gloss));
  float stripe=smoothstep(.07,.30,R.y)*(1.0-smoothstep(.48,.76,R.y));
  vec3 light=vMat.rgb*(.44+.54*ndl+.15*fill+.20*sky);
  light+=vec3(.93,.96,1.0)*(spec+gloss*(.09*softbox+.05*stripe+.055*rim));
  light*=.86+.14*smoothstep(0.0,.55,vPos.y);
  gl_FragColor=vec4(clamp(light,0.0,1.0),1.0);
 }
`;
const SHADOW_VERT=`attribute vec3 aPos;uniform mat4 uVP;varying vec2 vCoord;void main(){vCoord=aPos.xz;gl_Position=uVP*vec4(aPos,1.0);}`;
const SHADOW_FRAG=`precision mediump float;varying vec2 vCoord;uniform vec2 uSize;void main(){vec2 p=vCoord/uSize;float a=exp(-4.4*dot(p,p))*0.56;gl_FragColor=vec4(0.025,0.028,0.033,a);}`;
function shader(gl,t,source){const s=gl.createShader(t);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
function program(gl,v,f){const p=gl.createProgram(),vs=shader(gl,gl.VERTEX_SHADER,v),fs=shader(gl,gl.FRAGMENT_SHADER,f);gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
const geometries={};
function Renderer(canvas,small=false){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false})||canvas.getContext('experimental-webgl',{alpha:true,antialias:true});
 if(!gl)throw Error('WebGL no disponible');
 const p=program(gl,VERT,FRAG),sp=program(gl,SHADOW_VERT,SHADOW_FRAG);
 const loc={pos:gl.getAttribLocation(p,'aPos'),normal:gl.getAttribLocation(p,'aNormal'),mat:gl.getAttribLocation(p,'aMat'),vp:gl.getUniformLocation(p,'uVP'),eye:gl.getUniformLocation(p,'uEye')};
 const sl={pos:gl.getAttribLocation(sp,'aPos'),vp:gl.getUniformLocation(sp,'uVP'),size:gl.getUniformLocation(sp,'uSize')};
 const shadow=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,shadow);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-7,.015,-4,7,.015,-4,7,.015,4,-7,.015,-4,7,.015,4,-7,.015,4]),gl.STATIC_DRAW);
 const buffers={};let disposed=false;
 const pp=program(gl,`attribute vec3 aPos;attribute vec2 aUV;uniform mat4 uVP;varying vec2 uv;void main(){uv=aUV;gl_Position=uVP*vec4(aPos,1.);}`,`precision mediump float;varying vec2 uv;uniform sampler2D uPlate;void main(){gl_FragColor=texture2D(uPlate,uv);}`);
 const pl={pos:gl.getAttribLocation(pp,'aPos'),uv:gl.getAttribLocation(pp,'aUV'),vp:gl.getUniformLocation(pp,'uVP'),tex:gl.getUniformLocation(pp,'uPlate')};
 const plateBuffer=gl.createBuffer(),texture=gl.createTexture(),surface=document.createElement('canvas');surface.width=256;surface.height=80;
 const ctx=surface.getContext('2d');let plateCache='';
 function renderPlate(m,plate,vp){
   if(!plate||!ctx)return;
   const str=String(plate).toUpperCase().slice(0,15);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
   if(str!==plateCache){ctx.fillStyle='#e9ebed';ctx.fillRect(0,0,256,80);ctx.strokeStyle='#555';ctx.lineWidth=3;ctx.strokeRect(3,3,250,74);ctx.fillStyle='#101317';ctx.font='bold 45px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(str,128,42,244);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,surface);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);plateCache=str;}
   const x=m.front-.09,y=m.hood-.41,h=.046,w=.145;
   const a=[x,y-h,-w,0,0],b=[x,y-h,w,1,0],c=[x,y+h,w,1,1],d=[x,y+h,-w,0,1];
   gl.useProgram(pp);gl.bindBuffer(gl.ARRAY_BUFFER,plateBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([...a,...b,...c,...a,...c,...d]),gl.DYNAMIC_DRAW);gl.uniformMatrix4fv(pl.vp,false,vp);gl.uniform1i(pl.tex,0);
   gl.enableVertexAttribArray(pl.pos);gl.enableVertexAttribArray(pl.uv);gl.vertexAttribPointer(pl.pos,3,gl.FLOAT,false,20,0);gl.vertexAttribPointer(pl.uv,2,gl.FLOAT,false,20,12);gl.drawArrays(gl.TRIANGLES,0,6);gl.disableVertexAttribArray(pl.pos);gl.disableVertexAttribArray(pl.uv);
 }

 function render(type,angle,elevation=.22,plate="",frontFocus=false){
  if(disposed||gl.isContextLost())return;
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
  const dpr=1,W=Math.max(1,Math.round(rect.width)),H=Math.max(1,Math.round(rect.height));
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}gl.viewport(0,0,W,H);
  const m=models[type],aspect=W/H,len=m.rear-m.front,ht=m.cabin.at(1)[2],target=frontFocus?[m.front,ht*.48,0]:[0,ht*.47,0];
  let dist;
  // Encajar en ancho y alto, también en móvil; las cuatro miniaturas mantienen la misma perspectiva.
  const radius=Math.hypot(len*.50,m.halfWidth)*.96;
  dist=Math.max(radius/(Math.tan(.255)*aspect)*1.05,(ht*.55+radius*.23)/Math.tan(.255)*1.35,small?6.5:7.0);
  if(!small&&aspect>1.55)dist=Math.max(dist, len*1.60);
  if(small)dist*=1.06;
  if(frontFocus)dist=Math.max(m.halfWidth/(Math.tan(.255)*aspect)*1.2,ht*.56/Math.tan(.255)*1.2);
  const eye=add(target,[dist*Math.sin(angle)*Math.cos(elevation),dist*Math.sin(elevation),dist*Math.cos(angle)*Math.cos(elevation)]);
  const vp=matmul(perspective(.51,aspect,.05,100),lookAt(eye,target));
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);
  gl.useProgram(sp);gl.bindBuffer(gl.ARRAY_BUFFER,shadow);gl.enableVertexAttribArray(sl.pos);gl.vertexAttribPointer(sl.pos,3,gl.FLOAT,false,0,0);gl.uniformMatrix4fv(sl.vp,false,vp);gl.uniform2f(sl.size,len*.70,m.halfWidth*1.45);gl.drawArrays(gl.TRIANGLES,0,6);gl.disableVertexAttribArray(sl.pos);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  if(!buffers[type]){geometries[type]??=makeModel(models[type]);buffers[type]=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffers[type]);gl.bufferData(gl.ARRAY_BUFFER,geometries[type],gl.STATIC_DRAW)}
  gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,buffers[type]);gl.uniformMatrix4fv(loc.vp,false,vp);gl.uniform3fv(loc.eye,eye);
  [[loc.pos,3,0],[loc.normal,3,12],[loc.mat,4,24]].forEach(([a,n,o])=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,40,o)});
  gl.drawArrays(gl.TRIANGLES,0,geometries[type].length/10);
  [loc.pos,loc.normal,loc.mat].forEach(a=>gl.disableVertexAttribArray(a));
  renderPlate(m,plate,vp);
 }
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();disposed=true;});
 return {render,dispose(){disposed=true;Object.values(buffers).forEach(b=>gl.deleteBuffer(b));gl.deleteBuffer(shadow);gl.deleteBuffer(plateBuffer);gl.deleteTexture(texture);[p,sp,pp].forEach(q=>gl.deleteProgram(q));}};
}

// Un solo contexto WebGL para todas las miniaturas y el editor. Las tarjetas se copian a Canvas 2D.
let surface,engine,failed=false;
const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
const visible=new Set(),items=new Map();let raf=0,previous=0;
const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>entries.forEach(e=>{
 const item=items.get(e.target);if(!item)return;
 if(e.isIntersecting){visible.add(item);item.dirty=true;schedule();}else visible.delete(item);
})):null;
function init(){if(engine||failed)return;try{surface=document.createElement('canvas');surface.getBoundingClientRect=()=>({width:surface.width,height:surface.height});engine=Renderer(surface);}catch(e){failed=true;console.warn('[Flota 3D]',e);}}
function paint(item){const canvas=item.canvas,r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
 init();const dpr=Math.min(devicePixelRatio||1,item.editor?2:1.35);const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.clearRect(0,0,w,h);
 if(!engine){ctx.fillStyle='#98a2b3';ctx.font='14px system-ui';ctx.textAlign='center';ctx.fillText(models[item.type]?.name||'Vehículo',w/2,h/2);return;}
 if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;}engine.render(item.type,item.angle,item.elevation,item.plate,item.front);ctx.drawImage(surface,0,0);
}
function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(tick);}
function tick(t){raf=0;const dt=Math.min(.05,(t-(previous||t))/1000);previous=t;let more=false;
 for(const item of visible){if(!item.canvas.isConnected){unmount(item.canvas);continue;}const active=item.spin&&!motion.matches;
  if(active){item.angle=(item.angle+dt*.65)%TAU;item.dirty=true;more=true;}
  if(item.front&&item.animateFront){let diff=(((-PI/2-item.angle+PI)%TAU+TAU)%TAU)-PI;item.angle+=diff*Math.min(1,dt*14);item.elevation+=(.055-item.elevation)*Math.min(1,dt*14);if(Math.abs(diff)>.015||Math.abs(item.elevation-.055)>.015){item.dirty=true;more=true;}else{item.angle=-PI/2;item.elevation=.055;item.animateFront=false;item.dirty=true;}}
  if(item.dirty){paint(item);item.dirty=false;}
 }
 if(more)schedule();else previous=0;
}
function unmount(canvas){const i=items.get(canvas);if(!i)return;visible.delete(i);observer?.unobserve(canvas);i.resize?.disconnect();i.cleanup?.();items.delete(canvas);}
function mount(canvas,type,opts={}){unmount(canvas);const item={canvas,type:models[type]?type:'hatchback',plate:opts.plate||'',angle:-.83,elevation:.24,spin:!!opts.spin,editor:!!opts.editor,front:false,dirty:true};
 items.set(canvas,item);if(observer)observer.observe(canvas);else visible.add(item);
 if(window.ResizeObserver){item.resize=new ResizeObserver(()=>{item.dirty=true;schedule()});item.resize.observe(canvas);}
 const host=opts.host||canvas,enter=()=>{if(!item.editor){item.spin=true;schedule()}},leave=()=>{if(!item.editor){item.spin=false;item.angle=-.83;item.dirty=true;schedule()}};
 const down=e=>{if(!item.editor||item.front||e.button!==0)return;item.drag={x:e.clientX,y:e.clientY};item.spin=false;canvas.setPointerCapture?.(e.pointerId);},move=e=>{if(!item.drag)return;item.angle+=(e.clientX-item.drag.x)*.009;item.elevation=clamp(item.elevation+(item.drag.y-e.clientY)*.005,.05,.65);item.drag={x:e.clientX,y:e.clientY};item.dirty=true;schedule();},up=()=>{if(item.drag){item.drag=null;item.spin=true;schedule();}};
 host.addEventListener('pointerenter',enter);host.addEventListener('pointerleave',leave);canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
 item.cleanup=()=>{host.removeEventListener('pointerenter',enter);host.removeEventListener('pointerleave',leave);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);};
 schedule();
 return {type(t){if(models[t]){item.type=t;item.dirty=true;schedule();}},plate(v){item.plate=v;item.dirty=true;schedule()},front(on){item.front=on;item.spin=!on;item.animateFront=on&&!motion.matches;if(on&&motion.matches){item.angle=-PI/2;item.elevation=.055;}if(!on)item.elevation=.24;item.dirty=true;schedule()},close:()=>unmount(canvas)};
}
function clean(root){for(const c of [...items.keys()])if(!c.isConnected||root?.contains(c))unmount(c);}
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;previous=0;}else{visible.forEach(i=>i.dirty=true);schedule();}});
window.Dispatch3D={mount,clean,dispose(){clean();[...items.keys()].forEach(unmount);if(raf)cancelAnimationFrame(raf);raf=0;engine?.dispose();engine=null;surface=null;Object.keys(geometries).forEach(k=>delete geometries[k]);}};
})();
