// Estaleiro modular (Web Worker). Dois modos:
//  1) kit: o texto escolhe/ajusta peças; o que não for dito é sorteado pela semente (spec.seed);
//  2) silhueta (spec.sil): máscaras de topo e perfil viram um volume "inflado"; motores, cabine, armas e cauda continuam vindo do kit.
// Vértice (11 floats): pos3, normal3, direção-do-contorno3, parte, tag (0 base, 1 detalhe/acento, 2 brilho).
const Nz=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const WN={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6};
const num=(s,d)=>{const m=s.match(/\d+/);if(m)return+m[0];for(const k in WN)if(RegExp('\\b'+k+'\\b').test(s))return WN[k];return d};
const T=(s,r)=>r.test(s),no=s=>/\b(sem|nenhum|nenhuma)\b/.test(s);
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
let V=[],I=[],part=0;
const vert=(x,y,z,t=0)=>(V.push(x,y,z,0,0,0,0,0,0,part,t),V.length/11-1),pos=i=>[V[i*11],V[i*11+1],V[i*11+2]];
function lathe(pr,{c=[0,0,0],s=[1,1],n=2,tag=0,A=-1,B=-1}){ // sólido de revolução ao longo de +Z
 const S=16,R=[],e=2/n;
 for(const [z,r] of pr){const q=[];for(let j=0;j<S;j++){const a=j/S*6.2832,co=Math.cos(a),si=Math.sin(a);q.push(vert(c[0]+r*s[0]*Math.sign(co)*Math.abs(co)**e,c[1]+r*s[1]*Math.sign(si)*Math.abs(si)**e,c[2]+z,tag))}R.push(q)}
 for(let k=0;k<R.length-1;k++)for(let j=0;j<S;j++){const a=R[k][j],b=R[k][(j+1)%S],cc=R[k+1][j],d=R[k+1][(j+1)%S];I.push(a,b,cc,b,d,cc)}
 const cap=(ring,z,t,up)=>{const ce=vert(c[0],c[1],c[2]+z,t),rv=ring.map(i=>vert(...pos(i),t));for(let j=0;j<S;j++){const p=rv[j],q=rv[(j+1)%S];up?I.push(ce,p,q):I.push(ce,q,p)}};
 if(A>=0)cap(R[0],pr[0][0],A,0);if(B>=0)cap(R.at(-1),pr.at(-1)[0],B,1);
}
function slab(pr,tag){ // prisma convexo (asas, aletas, caixas): 4 pares [baixo,cima] em laço; faces com normal para fora
 const p=[...pr.map(x=>x[0]),...pr.map(x=>x[1])],ce=[0,1,2].map(i=>p.reduce((a,v)=>a+v[i],0)/8);
 for(const f of [[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]){
  const [a,b,c,d]=f.map(i=>p[i]),n=cr(sub(b,a),sub(c,a)),m=[0,1,2].map(i=>(a[i]+b[i]+c[i]+d[i])/4-ce[i]),o=f.map(i=>vert(...p[i],tag));
  n[0]*m[0]+n[1]*m[1]+n[2]*m[2]>0?I.push(o[0],o[1],o[2],o[0],o[2],o[3]):I.push(o[0],o[2],o[1],o[0],o[3],o[2]);
 }}
const ball=r=>Array.from({length:7},(_,i)=>{const a=i/6*Math.PI-Math.PI/2;return[Math.sin(a)*r,Math.cos(a)*r]});
function torus(c,R,r,tag){ // anel no plano XY, eixo Z
 const U=28,Sg=10,g=[];for(let i=0;i<U;i++){const a=i/U*6.2832,row=[];for(let j=0;j<Sg;j++){const b=j/Sg*6.2832,k=R+r*Math.cos(b);row.push(vert(c[0]+k*Math.cos(a),c[1]+k*Math.sin(a),c[2]+r*Math.sin(b),tag))}g.push(row)}
 for(let i=0;i<U;i++)for(let j=0;j<Sg;j++){const a=g[i][j],b=g[i][(j+1)%Sg],d=g[(i+1)%U][j],e=g[(i+1)%U][(j+1)%Sg];I.push(a,d,b,b,d,e)}}
function prong(sg,x0,x1,z0,z1,w0,t,tag){ // lâmina plana de x0,z0 até x1,z1 (vista de cima), afinando
 for(let i=0;i<6;i++){const p=u=>({x:sg*(x0+(x1-x0)*u),z:z0+(z1-z0)*u,w:w0*(1-u)+.06}),A=p(i/6),B=p((i+1)/6),pt=(q,s)=>[[q.x+s*q.w/2,-t/2,q.z],[q.x+s*q.w/2,t/2,q.z]];slab([pt(A,-1),pt(A,1),pt(B,1),pt(B,-1)],tag)}}
// ---- catálogo. Cascos: perfil R(t) (t=0 cauda → 1 nariz). Asas: [corda raiz, corda ponta, enflechamento, curva?, subida, envergadura, vertical?]
const H={
 dart:{R:t=>(.5+.5*sm(0,.4,t))*(1-.96*sm(.45,1,t)**1.1),fl:.8,wx:1,bx:2,l:1.1},
 spear:{R:t=>(.3+.7*Math.sin(Math.PI*Math.min(1,t*.95+.05))**.6)*(1-.9*sm(.7,1,t)),fl:.7,wx:.8,bx:2,l:1.35},
 manta:{R:t=>(.25+.75*Math.sin(Math.PI*(.1+.8*t))**.7)*(1-.7*sm(.8,1,t)),fl:.3,wx:2.6,bx:2.4,l:.8},
 brick:{R:t=>.85*(1-.5*sm(.82,1,t))+.15*sm(0,.1,t),fl:.8,wx:1,bx:5,l:.9},
 drop:{R:t=>Math.sqrt(Math.max(0,1-((t-.6)/.62)**2))*(1-.85*sm(.9,1,t)),fl:1,wx:1,bx:2,l:.85}};
const WP={delta:[6,.8,4.2,0,0,4.5],inv:[3.5,1.6,-2.2,0,0,5],claw:[2.4,.5,6.5,0,0,6],moon:[3.2,.8,4.5,1,.9,5.5],bi:[3,2,1,0,0,5],flat:[3.5,3,0,0,0,5],sail:[4.5,1.2,2.5,0,0,5,1]};
// ---- silhueta: máscaras em bits (topo 112x128 com nariz na linha 0; perfil 48x128, centro = y 0)
const SW=112,SH=128,SP=48;
const unpack=(b,n)=>{const s=atob(b||''),o=new Uint8Array(n);for(let i=0;i<n;i++)o[i]=(s.charCodeAt(i>>3)||0)>>(i&7)&1;return o};
function sdf(M,W,H){ // distância com sinal (chamfer 1/1.41), >0 dentro; a borda da grade conta como "fora"
 const w=W+2,h=H+2,inside=(x,y)=>x>0&&y>0&&x<=W&&y<=H&&M[(y-1)*W+x-1],dist=ins=>{const d=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)d[y*w+x]=ins(x,y)?1e6:0;
  for(let y=1;y<h;y++)for(let x=1;x<w-1;x++){const i=y*w+x;d[i]=Math.min(d[i],d[i-1]+1,d[i-w]+1,d[i-w-1]+1.414,d[i-w+1]+1.414)}
  for(let y=h-2;y>=0;y--)for(let x=w-2;x>=1;x--){const i=y*w+x;d[i]=Math.min(d[i],d[i+1]+1,d[i+w]+1,d[i+w+1]+1.414,d[i+w-1]+1.414)}return d};
 const a=dist(inside),b=dist((x,y)=>!inside(x,y)),o=new Float32Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y+1)*w+x+1;o[y*W+x]=M[y*W+x]?a[i]-.5:.5-b[i]}return o}
function silBody(top,side){ // altura = perfil lateral por linha × arredondamento pela distância à borda do contorno de cima
 const W=SW,H=SH,P=SP,dz=10/H,M=unpack(top,W*H),Sm=unpack(side,P*H),sd=sdf(M,W,H);
 const dm=new Float32Array(H),hw=new Float32Array(H),yt=new Float32Array(H),yb=new Float32Array(H);let rN=-1,rE=-1;
 for(let r=0;r<H;r++){let m=0,x0=W,x1=-1;for(let c=0;c<W;c++){const i=r*W+c;if(sd[i]>m)m=sd[i];if(M[i]){if(c<x0)x0=c;x1=c}}
  dm[r]=m;hw[r]=x1<0?0:Math.max(x1+1-W/2,W/2-x0);if(m>0){if(rN<0)rN=r;rE=r}
  let a=P,b=-1;for(let c=0;c<P;c++)if(Sm[r*P+c]){if(c<a)a=c;b=c}
  yt[r]=b<0?Math.max(.8,m*.7):Math.max(.4,b+1-P/2);yb[r]=b<0?Math.max(.8,m*.7):Math.max(.4,P/2-a)}
 if(rN<0)return null;
 for(const A of[yt,yb])for(let k=0;k<2;k++){const o=A.slice();for(let r=1;r<H-1;r++)A[r]=(o[r-1]+2*o[r]+o[r+1])/4}
 const hs=[...hw].filter(v=>v>0).sort((a,b)=>a-b),core=Math.max(1.5,hs[hs.length*.35|0]*.95)*dz,tv=new Int32Array(W*H).fill(-1),bv=new Int32Array(W*H).fill(-1);
 const g=(r,c)=>sd[Math.min(H-1,Math.max(0,r))*W+Math.min(W-1,Math.max(0,c))];
 for(let r=0;r<H;r++)for(let c=0;c<W;c++){const i=r*W+c,s=sd[i];if(s<=-1.6)continue;let x=(c-(W-1)/2)*dz,z=5-r*dz,h0=0,h1=0;
  if(s>0){const t=Math.min(1,s/Math.max(dm[r],1)),pr=Math.sqrt(Math.max(0,2*t-t*t));h0=yt[r]*dz*pr;h1=yb[r]*dz*pr}
  else{const gx=(g(r,c+1)-g(r,c-1))/2,gy=(g(r+1,c)-g(r-1,c))/2,n=Math.hypot(gx,gy);if(n>.05){x+=-s*gx/n*dz;z+=s*gy/n*dz}} // projeta o ponto de fora sobre o contorno
  part=Math.abs(x)<=core*1.05?0:1;tv[i]=vert(x,h0,z,0);bv[i]=h0||h1?vert(x,-h1,z,0):tv[i]}
 for(let r=0;r<H-1;r++)for(let c=0;c<W-1;c++){const a=r*W+c,b=a+1,d=a+W,e=d+1;if(tv[a]<0||tv[b]<0||tv[d]<0||tv[e]<0||(sd[a]<=0&&sd[b]<=0&&sd[d]<=0&&sd[e]<=0))continue;
  I.push(tv[a],tv[b],tv[d],tv[b],tv[e],tv[d],bv[a],bv[d],bv[b],bv[b],bv[d],bv[e])}
 const rowOf=t=>Math.round(rE-(rE-rN)*t),xmax=Math.max(...hw)*dz;
 return{len:(rE-rN+1)*dz,zN:5-rN*dz,zE:5-rE*dz,rad:core,topY:t=>yt[rowOf(t)]*dz,halfW:t=>Math.min(hw[rowOf(t)]*dz,core*1.2),
  wing:xmax>core*1.5?{at:fr=>{const X=core+(xmax-core)*fr;let l=-1,tr=-1;for(let r=rN;r<=rE;r++)if(hw[r]*dz>=X){if(l<0)l=r;tr=r}return{x:X,z:5-(l<0?rN:l)*dz,zt:5-(tr<0?rE:tr)*dz,y:0}}}:null}}
function build(t){
 V=[];I=[];const r=rng(t.seed||1),RR=(a,b)=>a+(b-a)*r(),pk=(s,tab,skip='')=>{for(const k in tab)if(tab[k].test(s))return k;const ks=Object.keys(tab).filter(k=>k!=skip);return ks[r()*ks.length|0]}; // skip: opção "comum" que só entra se pedida
 const h=Nz(t.hull),w=Nz(t.wings),e=Nz(t.engines),c=Nz(t.cockpit),g=Nz(t.weapons),f=Nz(t.tail);
 const sc=T(h,/grande|enorme|gigante/)?1.25:T(h,/pequen|mini/)?.8:1;
 let len,rad,wx=1,fl=1,dd=0,topY,halfW,zE,zN,wing=null,greeb=true;part=0;
 const G=t.sil&&silBody(t.sil.top,t.sil.side);
 if(G)({len,rad,topY,halfW,zE,zN,wing}=G);
 else{
  const hk=pk(h,{spear:/lanca|espada|long|alonga|comprid|fin[oa]|esguio/,dart:/agulha|dardo|flecha|pontud/,manta:/manta|achat|plan[oa]|disco|raia/,brick:/bloco|quadrad|cubic|caixa|tanque|angular/,drop:/gota|ovo|redond|bojud|gord/,twin:/gemea|catamar|dois cascos|twin|dupl/,tri:/trilobo|tres cascos|tripla|triplo/,ring:/anel|aro|toro|donut|circular/,claw:/pinca|forquilha|caranguej/});
  const HT=H[{twin:'dart',tri:'dart',claw:'dart',ring:'drop'}[hk]||hk],Rr=t=>Math.max(.04,HT.R(t));wx=HT.wx;fl=HT.fl;
  len=sc*RR(8,11)*HT.l*(T(h,/long|alonga|comprid/)?1.3:T(h,/curt|compact/)?.7:1);
  rad=sc*RR(.9,1.25)*(T(h,/fin[oa]|esguio|estreit/)?.7:T(h,/larg|gross|robust|gord/)?1.4:1);dd=hk=='twin'?rad*wx*1.7:0;
  topY=t=>Rr(t)*rad*fl;halfW=t=>Rr(t)*rad*wx;zE=-len/2;zN=len/2;greeb=hk!='tri'&&hk!='ring';
  const body=(cx,s,sl,cy=0)=>lathe(Array.from({length:25},(_,k)=>[(k/24-.5)*len*sl,Rr(k/24)*rad*s]),{c:[cx,cy,0],s:[wx,fl],n:HT.bx,A:0,B:0});
  if(hk=='twin'){body(dd,.55,1);body(-dd,.55,1);body(0,.7,.55);const y=rad*.18,pt=(x,z)=>[[x,-y,z],[x,y,z]];slab([pt(-dd,len*.1),pt(dd,len*.1),pt(dd,-len*.2),pt(-dd,-len*.2)],0)}
  else if(hk=='tri')for(const[cx,cy]of[[0,.9],[-.8,-.45],[.8,-.45]])body(cx*rad,.62,1,cy*rad);
  else if(hk=='ring'){body(0,.55,1);const R=rad*2.2,y=rad*.12,pt=(x,z)=>[[x,-y,z],[x,y,z]],q=(a,b)=>[[-y,a,b],[y,a,b]];torus([0,0,len*.05],R,rad*.35,1);slab([pt(-R,len*.12),pt(R,len*.12),pt(R,-len*.02),pt(-R,-len*.02)],1);slab([q(-R,len*.12),q(R,len*.12),q(R,-len*.02),q(-R,-len*.02)],1)}
  else{body(0,1,1);if(hk=='claw')for(const s of[1,-1])prong(s,rad*.7,rad*.2,len*.05,len*.62,rad*.55,rad*.4,0)}
  part=1;
  if(!no(w)){
   const wk=pk(w,{delta:/delta|triang/,inv:/invertid|frente/,claw:/garra|lamina|lanca|espada|afiad/,feather:/pena|leque|tripla|tres asas/,moon:/lua|crescente|curva|foice/,sail:/vela|vertical|painel/,bi:/dupl|bipl|duas asas|quatro asas/,flat:/ret[ao]s?\b|simples/},'flat'),P=WP[wk=='feather'?'claw':wk];
   const span=P[5]*sc*(T(w,/fin[oa]|estreit|curt/)?.7:T(w,/larg|grande|enorm|long/)?1.4:1),xin=dd?dd*.8:rad*wx*.6,cc=P[0]*sc,tc=P[1]*sc,sw=P[2]*sc;
   const LE=(u,dz=0)=>-len*.05+dz+cc/2-sw*(P[3]?u*u:u),CH=u=>cc*(1-u)+tc*u,DY=u=>span*(.03*u+.28*P[4]*u*u);
   const layer=(m,dz,dy0)=>{for(const s of[1,-1])for(let i=0;i<8;i++){const pt=(u,l)=>{const th=(.5*(1-u)+.12*u)*sc,z=LE(u,dz)-(l?0:CH(u));
     if(P[6]){const x=s*(xin+span*.12*m*u),y=span*.8*m*u+dy0;return[[x-th/2,y,z],[x+th/2,y,z]]}
     const y=dy0+DY(u)*m,x=s*(xin+span*m*u);return[[x,y-th/2,z],[x,y+th/2,z]]};
     slab([pt(i/8,1),pt(i/8,0),pt((i+1)/8,0),pt((i+1)/8,1)],P[2]>4&&i>=5?1:0)}};
   layer(1,0,0);if(wk=='bi')layer(.75,-1.2*sc,sc);if(wk=='feather'){layer(.75,-1.2*sc,-.4*sc);layer(.5,-2.4*sc,-.8*sc)}
   wing={at:fr=>({x:xin+span*fr,z:LE(fr),zt:LE(fr)-CH(fr),y:P[6]?0:DY(fr)})};
  }
 }
 const Z=t=>zE+(zN-zE)*t;
 part=0;if(greeb)for(let k=0,n=3+(r()*4|0);k<n;k++){const tt=RR(.2,.8),zz=Z(tt),q=RR(.25,.55),y0=topY(tt)*.85,x=RR(-.5,.5)*halfW(tt)*.8,b=(sx,sz)=>[[x+sx*q,y0,zz+sz*q],[x+sx*q,y0+.25*sc,zz+sz*q]];slab([b(-1,1),b(1,1),b(1,-1),b(-1,-1)],1)}
 // 2 MOTORES
 part=2;{const en=Math.min(6,num(e,1+(r()*3|0))),er=.5*sc*(T(e,/grande|enorm|potente/)?1.4:T(e,/pequen/)?.7:1)*(en==1?1.6:en>4?.8:1),el=2.4*sc,wm=wing&&T(e,/asa/),ring=T(e,/anel|circul|volta/);
  if(T(e,/reator|orbe|esfera|nucleo/))lathe(ball(1.1*sc),{c:[0,0,zE-.1],tag:2});
  else for(let i=0;i<en;i++){let x,y=0,z=zE+.6;
   if(wm){const a=wing.at(.3+.2*(i>>1));x=(i%2?1:-1)*a.x;z=(a.z+a.zt)/2+el*.4;y=a.y-.5*sc}
   else if(ring&&en>2){const a=i/en*6.2832,ro=rad*wx*.6+er;x=Math.cos(a)*ro;y=Math.sin(a)*ro*fl}
   else if(dd){x=(i%2?1:-1)*dd;z-=(i>>1)*el*.5}
   else{x=(i-(en-1)/2)*er*2.4;if(en>3)y=(i%2?1:-1)*er*1.1}
   lathe([[-el,1.15*er],[-.8*el,.9*er],[-.5*el,er],[0,.85*er]],{c:[x,y,z],A:2})}}
 // 3 CABINE
 part=3;if(!no(c)){const ck=pk(c,{bubble:/bolha|redond|domo|cupula/,canopy:/alongad|comprid|cacha|canopy/,visor:/viseira|visor|faixa|neon|luz/,twin:/dupl|dois|tandem|duas/,eye:/olho|esfera|orbe|nucleo/}),k=T(c,/grande/)?1.3:T(c,/pequen/)?.75:1;
  if(ck=='visor'){const tt=.78,zz=Z(tt),wv=halfW(tt)*.8,y0=topY(tt)*.75,pt=(x,z)=>[[x,y0,z],[x,y0+.4*sc,z]];slab([pt(-wv*.6,zz+.9),pt(wv*.6,zz+.9),pt(wv,zz-.6),pt(-wv,zz-.6)],2)}
  else if(ck=='eye')lathe(ball(.8*sc*k),{c:[0,topY(.8)*.8,Z(.8)],tag:2});
  else{const cn=ck=='canopy',cl=1.7*sc*k*(cn?1.7:ck=='bubble'?.7:1);
   for(const tt of ck=='twin'?[.7,.45]:[.62+.1*r()])lathe(Array.from({length:9},(_,i)=>{const q=i/4-1;return[q*cl,Math.sqrt(Math.max(0,1-q*q))]}),{c:[0,topY(tt)*.7,Z(tt)],s:[.62*rad*k*(cn?.8:1),.55*rad*k*(cn?.7:1)]})}}
 // 4 ARMAS
 part=4;if(!no(g)){const gk=pk(g,{cannon:/canhao|canhoes|laser|blaster|metralh|arma/,missile:/missil|foguete/,turret:/torre|torreta/,spike:/espinho|chifre|lamina|espada|lanca/,main:/central|principal|gigante|boca|mega/,orb:/orbe|plasma|energia/}),gn=Math.min(8,num(g,2+(r()*3|0))),q=sc;
  for(let i=0;i<gn;i++){const sg=i%2?1:-1,k=i>>1;
   if(gk=='main'){if(!i)lathe([[-1.5,1],[0,1],[.1,.55],[3.5,.55]].map(([a,b])=>[a*q,b*.5*q]),{c:[0,0,zN-1],B:2})}
   else if(gk=='spike')lathe([[-1,.6],[0,.45],[3.2,.02]].map(([a,b])=>[a*q*1.2,b*.3*q]),{c:[sg*(rad*wx*.45+k*.5),k*.25,zN-1.5],tag:1,A:1});
   else if(gk=='turret'){const tt=.3+.14*k,x=sg*halfW(tt)*.5,y=topY(tt)*.9,z=Z(tt);lathe(ball(.5*q),{c:[x,y,z]});lathe([[0,.12*q],[1.7*q,.12*q]],{c:[x,y,z+.3*q],B:0})}
   else{let x,z,y=0;if(wing){const a=wing.at(Math.min(.95,.4+.2*k));x=sg*a.x;z=a.z;y=a.y}else{x=sg*rad*wx*.9;z=zE+len*.7-k*1.5}
    gk=='orb'?lathe(ball(.38*q),{c:[x,y,z],tag:2}):gk=='missile'?lathe([[-1,.35],[-.7,1],[.8,1],[1.3,.3]].map(([a,b])=>[a*q,b*.22*q]),{c:[x,y-.4*q,z-.5*q]}):lathe([[-.8,1],[.6,1],[.65,.5],[2.6,.5]].map(([a,b])=>[a*q,b*.2*q]),{c:[x,y,z],B:0})}}}
 // 5 CAUDA / DETALHES
 part=5;if(!no(f)){const fk=pk(f,{fin:/aleta|vertical|simples/,twin:/dupl|gemea|duas|dois/,vtail:/\bv\b|borboleta/,crest:/crista|espinh|serra|detalhe/,halo:/halo|aureola|argola/},'fin'),hh=2.2*sc*(T(f,/alt[ao]|grande/)?1.5:T(f,/baix|pequen/)?.6:1),zr=zE+2,y0=topY(.15)*.6,xs=dd||rad*wx*.5;
  const fin=(x,tilt,z0,hg,yb)=>{const pt=(z,y)=>[[x+(y-yb)*tilt-.07*sc,y,z],[x+(y-yb)*tilt+.07*sc,y,z]];slab([pt(z0+1.4*sc,yb),pt(z0-1.6*sc,yb),pt(z0-2.2*sc,yb+hg),pt(z0-.2*sc,yb+hg)],1)};
  if(fk=='fin')fin(0,0,zr,hh,y0);else if(fk=='twin')for(const s of[1,-1])fin(s*xs,0,zr,hh,y0);else if(fk=='vtail')for(const s of[1,-1])fin(s*xs*.5,s*.7,zr,hh,y0);
  else if(fk=='halo')torus([0,0,zE+.5],Math.max(rad*wx,.9)*1.5+.3,.13*sc,1);
  else for(let k=0;k<5;k++){const tt=.25+.1*k;fin(0,0,Z(tt),hh*(.5-.06*k),topY(tt)*.9)}}
 for(let k=0;k<I.length;k+=3){const n=cr(sub(pos(I[k+1]),pos(I[k])),sub(pos(I[k+2]),pos(I[k])));for(let j=0;j<3;j++)for(let q=0;q<3;q++)V[I[k+j]*11+3+q]+=n[q]}
 const key=i=>pos(i).map(x=>Math.round(x*400)).join(),acc=new Map,N=V.length/11;
 for(let i=0;i<N;i++){const n=nm(V.slice(i*11+3,i*11+6)),kk=key(i),a=acc.get(kk)||[0,0,0];acc.set(kk,[a[0]+n[0],a[1]+n[1],a[2]+n[2]]);V.splice(i*11+3,3,...n)}
 for(let i=0;i<N;i++)V.splice(i*11+6,3,...nm(acc.get(key(i))));
 return{v:new Float32Array(V),i:new Uint32Array(I)};
}
onmessage=e=>{const m=build(e.data);postMessage(m,[m.v.buffer,m.i.buffer])};
