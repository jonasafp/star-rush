import {initGPU} from './render.js';
const $=s=>document.querySelector(s),cv=$('#gpu');
const toast=m=>{console.error(m);let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:99;background:#ff4d8d;color:#fff;font:700 14px system-ui;padding:8px 14px;border-radius:10px;max-width:90vw';document.body.append(t)}t.textContent='⚠ '+m;t.style.display='block';setTimeout(()=>t.style.display='none',8000)};
addEventListener('error',e=>toast(e.message));addEventListener('unhandledrejection',e=>toast(e.reason?.message||String(e.reason)));
$('#menu').append(Object.assign(document.createElement('small'),{textContent:'build update-09'}));
let NAMES=['Fuselagem','Asas','Motores','Cabine','Armas','Cauda'],IDS=['hull','wings','engines','cockpit','weapons','tail'];
let gpu,mesh=null,paints=[],cur=0,screen='menu',spec={},sel=-1;
const cam={yaw:.7,pitch:.25,dist:20};
// ---------- Web Audio (tudo sintetizado, sem arquivos)
let ac,muted=false;
const tone=(f,d=.15,type='square',v=.06,f2)=>{if(muted)return;ac??=new AudioContext();ac.resume();const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);f2&&o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)};
const ok=()=>[523,659,784].forEach((f,i)=>setTimeout(()=>tone(f,.18,'triangle'),i*90));
function ambient(){if(!ac||ac.amb)return;ac.amb=1;const g=ac.createGain(),lp=ac.createBiquadFilter();g.gain.value=.025;lp.frequency.value=500;[110,164.8,220.5].forEach(f=>{const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=f;o.connect(lp);o.start()});lp.connect(g).connect(ac.destination)}
$('#mute').onclick=()=>{muted=!muted;$('#mute').textContent=muted?'🔇 Mudo':'🔊 Som';muted?ac?.suspend():ac?.resume()};
// ---------- navegação
const go=n=>{screen=n;document.querySelectorAll('section').forEach(s=>s.classList.toggle('on',s.id==n));tone(440,.08,'square',.05,660);ambient();if(n=='gallery')renderGallery()};
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
$('#new').onclick=()=>{paints=[];go('create')};
// ---------- entrada unificada: mouse/toque (arrastar, pinça, roda), teclado e gamepad
const ptrs=new Map(),keys={};
let down=null;cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,e);down={x:e.clientX,y:e.clientY}};
cv.onpointermove=e=>{const p=ptrs.get(e.pointerId);if(!p)return;
 if(ptrs.size==2){const d0=dist2();ptrs.set(e.pointerId,e);cam.dist*=d0/dist2()}
 else{cam.yaw-=(e.clientX-p.clientX)*.01;cam.pitch+=(e.clientY-p.clientY)*.01;ptrs.set(e.pointerId,e)}};
const dist2=()=>{const [a,b]=[...ptrs.values()];return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1};
cv.onpointerup=e=>{ptrs.delete(e.pointerId);if(down&&screen=='paint'&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5)pick(e);down=null};cv.onpointercancel=e=>ptrs.delete(e.pointerId);
cv.onwheel=e=>{cam.dist*=1+Math.sign(e.deltaY)*.08};
onkeydown=e=>{if(!/INPUT|SELECT/.test(e.target.tagName))keys[e.key]=1};onkeyup=e=>keys[e.key]=0;
// ---------- worker de geração
const wk=new Worker('gen.worker.js');
const make=s=>new Promise(r=>{wk.onmessage=e=>r(e.data);wk.postMessage(s)});
async function load(s){const m=await make(s);gpu?.setMesh(m.v,m.i);mesh=m;let e=1;for(let k=0;k<m.v.length;k+=11)e=Math.max(e,Math.abs(m.v[k]),Math.abs(m.v[k+1]),Math.abs(m.v[k+2]));cam.dist=e*2.6}
// ---------- gerar nave: kit modular no worker; a semente sorteia o que o texto não disser (campos vazios = surpresa)
const read=()=>Object.fromEntries(IDS.map(i=>[i,$('#'+i).value]));
const draft=async s=>{spec=s;await load(spec);drawSketch(mesh)};
$('#gen').onclick=async()=>{await draft({...read(),seed:Math.random()*1e9|0});if(!paints.length)randomPaint();ok();go('sketch')};
$('#again').onclick=async()=>{await draft({...spec,seed:Math.random()*1e9|0});tone(600,.1,'triangle')};
$('#ok1').onclick=()=>{ok();go('view')};
$('#ok2').onclick=()=>{selectPart(0);ok();go('paint')};  // confirmar design -> pintura
// ---------- editor de silhuetas: contorno de cima (um lado, espelhado) + perfil -> máscara em bits para o worker
const SW=112,SH=128,SP=48,pads={t:{c:$('#pt'),s:[],w:SW},s:{c:$('#ps'),s:[],w:SP}};let lastPad='t';
const strokePath=(x,st,m,W,H)=>{x.beginPath();st.forEach(([a,b],i)=>{const X=(m?1-a:a)*W;i?x.lineTo(X,b*H):x.moveTo(X,b*H)});x.closePath()};
function redraw(k){const p=pads[k],c=p.c,x=c.getContext('2d'),W=c.width,H=c.height;x.fillStyle='#f3eddc';x.fillRect(0,0,W,H);
 x.strokeStyle='#2a243866';x.setLineDash([6,6]);x.beginPath();x.moveTo(W/2,0);x.lineTo(W/2,H);x.stroke();x.setLineDash([]);
 if(p.layer)x.drawImage(p.layer,0,0);x.fillStyle='#7b8cc4aa';x.strokeStyle='#2a2438';x.lineWidth=3;x.lineJoin='round';
 for(const st of p.s)for(const m of k=='t'?[0,1]:[0]){strokePath(x,st,m,W,H);x.fill();x.stroke()}
 x.fillStyle='#2a2438';x.font='bold 13px system-ui';x.fillText(k=='t'?'TOPO · nariz ↑':'PERFIL · nariz ↑, cima →',6,16)}
for(const k in pads){const p=pads[k],c=p.c;let cur=null;
 const add=e=>{const r=c.getBoundingClientRect();cur.push([+((e.clientX-r.left)/r.width).toFixed(3),+((e.clientY-r.top)/r.height).toFixed(3)]);redraw(k)};
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);lastPad=k;cur=[];p.s.push(cur);add(e)};c.onpointermove=e=>cur&&add(e);
 c.onpointerup=c.onpointercancel=()=>{if(cur&&cur.length<3)p.s.pop();cur=null;redraw(k)}}
function mask(k){const p=pads[k],W=p.w,c=document.createElement('canvas');c.width=W;c.height=SH;const x=c.getContext('2d',{willReadFrequently:true});
 if(p.layer)x.drawImage(p.layer,0,0,W,SH);x.fillStyle='#fff';for(const st of p.s)for(const m of k=='t'?[0,1]:[0]){strokePath(x,st,m,W,SH);x.fill()}
 const d=x.getImageData(0,0,W,SH).data,b=new Uint8Array(W*SH/8);for(let i=0;i<W*SH;i++)if(d[i*4+3]>127)b[i>>3]|=1<<(i&7);return btoa(String.fromCharCode(...b))}
const PRE={dardo:[[.5,.03],[.58,.3],[.6,.7],[.72,.97],[.5,.97]],garra:[[.5,.05],[.56,.3],[.62,.4],[.97,.97],[.9,.98],[.6,.65],[.56,.92],[.5,.92]],lua:[[.5,.12],[.6,.3],[.82,.36],[.98,.1],[.93,.5],[.76,.8],[.6,.92],[.5,.94]],manta:[[.5,.1],[.8,.3],[.99,.55],[.8,.62],[.6,.82],[.5,.9]],estrela:[[.5,.04],[.58,.35],[.95,.4],[.66,.58],[.82,.95],[.5,.75]]},LENS=[[.5,.04],[.63,.3],[.66,.7],[.56,.96],[.42,.96],[.34,.6],[.38,.25]];
$('#dpre').onchange=e=>{const v=PRE[e.target.value];if(!v)return;pads.t.s=[v.map(p=>[...p])];pads.t.layer=null;pads.s.s=[LENS.map(p=>[...p])];redraw('t');redraw('s');e.target.value=''};
$('#dundo').onclick=()=>{pads[lastPad].s.pop();redraw(lastPad)};
$('#dclr').onclick=()=>{for(const k in pads){pads[k].s=[];pads[k].layer=null;redraw(k)}};
$('#dimg').onchange=async e=>{const f=e.target.files[0];if(!f)return;const bm=await createImageBitmap(f),p=pads.t,W=p.c.width,H=p.c.height,s=Math.min(W/bm.width,H/bm.height)*.95,w=bm.width*s|0,h=bm.height*s|0,ox=(W-w)/2|0,oy=(H-h)/2|0,L=document.createElement('canvas');L.width=W;L.height=H;
 const x=L.getContext('2d',{willReadFrequently:true});x.drawImage(bm,ox,oy,w,h);const d=x.getImageData(0,0,W,H),px=d.data,at=(a,b)=>px.slice((b*W+a)*4,(b*W+a)*4+4),cs=[at(ox+2,oy+2),at(ox+w-3,oy+2),at(ox+2,oy+h-3),at(ox+w-3,oy+h-3)],clear=cs.every(q=>q[3]<40),bg=[0,1,2].map(j=>cs.reduce((a,q)=>a+q[j],0)/4);
 for(let i=0;i<W*H;i++){const o=i*4,inn=px[o+3]>40&&(clear||Math.hypot(px[o]-bg[0],px[o+1]-bg[1],px[o+2]-bg[2])>60);px[o]=123;px[o+1]=140;px[o+2]=196;px[o+3]=inn?170:0}
 x.putImageData(d,0,0);p.layer=L;redraw('t');e.target.value=''}; // imagem de cima, nariz para cima, fundo liso ou transparente
$('#dgo').onclick=async()=>{if(!pads.t.s.length&&!pads.t.layer)return toast('Desenhe o contorno de cima primeiro (ou escolha um modelo).');await draft({...read(),sil:{top:mask('t'),side:mask('s')},seed:Math.random()*1e9|0});if(!paints.length)randomPaint();ok();go('sketch')};
$('#todraw').onclick=()=>{redraw('t');redraw('s');go('draw')};redraw('t');redraw('s');
// ---------- esboço 2D (perspectiva, topo, lateral) a partir da malha
const TINT=[[217,212,232],[201,216,230],[230,211,211],[207,232,240],[227,220,195],[214,230,211]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function drawSketch(m){
 const c=$('#sk'),x=c.getContext('2d'),W=c.width,H=c.height,v=m.v,ix=m.i,pw=W/3,cs=Math.cos,sn=Math.sin,a=.7,b=.45;
 x.fillStyle='#f3eddc';x.fillRect(0,0,W,H);x.lineJoin='round';
 const proj=[p=>{const x1=p[0]*cs(a)+p[2]*sn(a),z1=-p[0]*sn(a)+p[2]*cs(a);return[x1,p[1]*cs(b)-z1*sn(b),p[1]*sn(b)+z1*cs(b)]},p=>[-p[0],p[2],p[1]],p=>[p[2],p[1],-p[0]]];
 ['PERSPECTIVA','TOPO','LATERAL'].forEach((label,vi)=>{
  const P=[];for(let k=0;k<v.length;k+=11)P.push(proj[vi]([v[k],v[k+1],v[k+2]]));
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of P){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
  const s=Math.min((pw-60)/(x1-x0),(H-90)/(y1-y0)),ox=vi*pw+pw/2-(x0+x1)/2*s,oy=H/2+10+(y0+y1)/2*s,S=p=>[ox+p[0]*s,oy-p[1]*s],tris=[];
  for(let k=0;k<ix.length;k+=3){const A=P[ix[k]],B=P[ix[k+1]],C=P[ix[k+2]],n=cross(sub(B,A),sub(C,A));if(n[2]<=0)continue;
   const d=Math.max(0,(-.35*n[0]+.6*n[1]+.7*n[2])/Math.hypot(...n)),tn=d>.75?1:d>.4?.85:.7;
   tris.push({z:(A[2]+B[2]+C[2])/3,p:[A,B,C].map(S),c:TINT[v[ix[k]*11+9]].map(q=>q*tn|0)})}
  tris.sort((p,q)=>p.z-q.z);
  const path=t=>{x.beginPath();x.moveTo(...t.p[0]);x.lineTo(...t.p[1]);x.lineTo(...t.p[2]);x.closePath()};
  x.fillStyle=x.strokeStyle='#2a2438';x.lineWidth=4;for(const t of tris){path(t);x.fill();x.stroke()}
  x.lineWidth=1;for(const t of tris){x.fillStyle=x.strokeStyle=`rgb(${t.c})`;path(t);x.fill();x.stroke()}
  x.fillStyle='#2a2438';x.font='bold 22px system-ui';x.fillText(label,vi*pw+16,H-14);
 });
}
// ---------- pintura
const hx=(h,s,l)=>{const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))))};return'#'+[f(0),f(8),f(4)].map(v=>v.toString(16).padStart(2,'0')).join('')};
const r=Math.random;
function randomPaint(){const h=r()*360;paints=NAMES.map((_,i)=>({b:i==3?hx(190,.8,.75):hx(h+r()*40-20,.5+r()*.3,.55+r()*.25),a:hx(h+150+r()*50,.85,.55),p:i==3?0:Math.floor(r()*4),f:+(.4+r()*1.4).toFixed(1)}));selectPart(cur)}
function selectPart(i){cur=i;const p=paints[i];$('#cb').value=p.b;$('#ca').value=p.a;$('#pat').value=p.p;$('#fr').value=p.f;[...$('#parts').children].forEach((b,j)=>b.classList.toggle('sel',j==i))}
const buildParts=()=>$('#parts').replaceChildren(...NAMES.map((n,i)=>Object.assign(document.createElement('button'),{textContent:n,onclick:()=>selectPart(i)})));buildParts();
['cb','ca','pat','fr'].forEach(i=>$('#'+i).oninput=()=>{const p=paints[cur];p.b=$('#cb').value;p.a=$('#ca').value;p.p=+$('#pat').value;p.f=+$('#fr').value;tone(700,.05,'sine')});
$('#rnd').onclick=()=>{randomPaint();tone(300,.3,'sawtooth',.05,900)};
// ---------- galeria: guarda só a "receita" (texto + semente + cores), poucos KB
const gal=()=>{try{return JSON.parse(localStorage.nave||'[]')}catch{return[]}};
$('#save').onclick=()=>{const name=prompt('Nome da nave:','Nave '+(gal().length+1));if(!name)return;const t=document.createElement('canvas');t.width=300;t.height=110;t.getContext('2d').drawImage($('#sk'),0,0,300,110);const g=gal();g.push({name,spec,paints,thumb:t.toDataURL('image/jpeg',.7)});localStorage.nave=JSON.stringify(g);ok();go('gallery')};
function renderGallery(){$('#list').replaceChildren(...gal().map((s,i)=>{if(s.ai)return null;const f=document.createElement('figure');f.innerHTML='<img><figcaption></figcaption>';f.querySelector('img').src=s.thumb;f.querySelector('figcaption').textContent=s.name;f.onclick=async()=>{sel=i;spec=s.spec;paints=s.paints;await load(spec);go('gview')};return f}).filter(Boolean))}
$('#del').onclick=()=>{const g=gal();g.splice(sel,1);localStorage.nave=JSON.stringify(g);go('gallery')};
// ---------- pintar clicando na nave (raio x triângulos, Möller–Trumbore)
function pick(ev){if(!mesh)return;const e=[cam.dist*Math.cos(cam.pitch)*Math.sin(cam.yaw),cam.dist*Math.sin(cam.pitch),cam.dist*Math.cos(cam.pitch)*Math.cos(cam.yaw)],
 nm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)},z=nm(e),X=nm(cross([0,1,0],z)),Y=cross(z,X),r=cv.getBoundingClientRect(),
 nx=(ev.clientX-r.left)/r.width*2-1,ny=1-(ev.clientY-r.top)/r.height*2,tf=Math.tan(.4),
 D=nm([0,1,2].map(q=>-z[q]+nx*tf*r.width/r.height*X[q]+ny*tf*Y[q])),{v,i}=mesh,P=j=>[v[i[j]*11],v[i[j]*11+1],v[i[j]*11+2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];let best=1e9,hit=-1;
 for(let k=0;k<i.length;k+=3){const A=P(k),e1=sub(P(k+1),A),e2=sub(P(k+2),A),h=cross(D,e2),a=dot(e1,h);if(Math.abs(a)<1e-9)continue;
  const s=sub(e,A),u=dot(s,h)/a;if(u<0||u>1)continue;const q=cross(s,e1),w=dot(D,q)/a;if(w<0||u+w>1)continue;const t=dot(e2,q)/a;if(t>0&&t<best){best=t;hit=v[i[k]*11+9]}}
 if(hit>=0){selectPart(hit);tone(900,.06,'sine')}}
// ---------- loop
let tp=0;const dz=v=>Math.abs(v)>.15?v:0;
function frame(t){requestAnimationFrame(frame);if(document.hidden)return; // economiza GPU: aba oculta = nada; menus ~8fps; 3D parado ~30fps
 const sh=mesh&&['view','paint','gview'].includes(screen);if(t-tp<(sh?(ptrs.size||Object.values(keys).some(Boolean)?15:32):120))return;
 const dt=Math.min(.05,(t-tp)/1e3);tp=t;
 const k=keys,g=navigator.getGamepads?.()[0];
 cam.yaw+=((k.ArrowLeft||k.a?1:0)-(k.ArrowRight||k.d?1:0))*dt*2-(g?dz(g.axes[0])*dt*3:0);
 cam.pitch+=((k.ArrowUp||k.w?1:0)-(k.ArrowDown||k.s?1:0))*dt*2+(g?dz(g.axes[1])*dt*3:0);
 cam.dist*=1+((k['-']?1:0)-(k['+']||k['=']?1:0)+(g?(g.buttons[7]?.value||0)-(g.buttons[6]?.value||0):0)*-1)*dt;
 const show=mesh&&['view','paint','gview'].includes(screen);
 if(show&&!ptrs.size)cam.yaw+=dt*.25;
 cam.pitch=Math.max(-1.45,Math.min(1.45,cam.pitch));cam.dist=Math.max(4,Math.min(80,cam.dist));
 gpu?.draw(show,paints,cam,t/1e3);
}
try{gpu=await initGPU(cv)}catch(err){$('#msg').textContent='⚠ '+err.message+' (use Chrome/Edge atual)'}
requestAnimationFrame(frame);
