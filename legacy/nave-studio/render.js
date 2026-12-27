// Renderer WebGPU: cel-shading (3 faixas + brilho + rim) + contorno "casco invertido" + fundo estrelado.
import {mat4mul} from './wasm.js';
const WGSL=`
struct P{b:vec4f,a:vec4f,q:vec4f}
struct U{vp:mat4x4f,cam:vec4f,lit:vec4f,m:vec4f,p:array<P,8>}
@group(0)@binding(0) var<uniform> u:U;
struct VI{@location(0)p:vec3f,@location(1)n:vec3f,@location(2)o:vec3f,@location(3)t:vec2f}
struct VO{@builtin(position)c:vec4f,@location(0)w:vec3f,@location(1)n:vec3f,@location(2)@interpolate(flat)t:vec2f}
@vertex fn vs(i:VI)->VO{var r:VO;r.c=u.vp*vec4f(i.p,1);r.w=i.p;r.n=i.n;r.t=i.t;return r;}
@vertex fn vso(i:VI)->VO{var r:VO;let dv=i.p-u.cam.xyz;let k=u.m.z*length(dv);r.c=u.vp*vec4f(i.p+i.o*k+normalize(dv)*k*2.5,1);r.w=i.p;r.n=i.n;r.t=i.t;return r;}
@fragment fn fso(i:VO)->@location(0)vec4f{return vec4f(.07,.04,.13,1);}
@fragment fn fs(i:VO,@builtin(front_facing)ff:bool)->@location(0)vec4f{
 var n=normalize(i.n);if(!ff){n=-n;}
 let pp=u.p[u32(i.t.x)];var col=pp.b.rgb;var s=0.;let q=pp.q;
 if(q.x==1.){s=smoothstep(.47,.53,fract(i.w.z*q.y));}
 else if(q.x==2.){s=smoothstep(-5.*q.y,5.*q.y,i.w.z);}
 else if(q.x==3.){s=1.-smoothstep(.2*q.y,.24*q.y,abs(i.w.x));}
 col=mix(col,pp.a.rgb,s);if(i.t.y==1.){col=pp.a.rgb;}
 let L=normalize(u.lit.xyz);let V=normalize(u.cam.xyz-i.w);let d=dot(n,L)*.5+.5;
 let sh=.45+.18*smoothstep(.28,.3,d)+.2*smoothstep(.5,.52,d)+.17*smoothstep(.75,.77,d);
 let sp=smoothstep(.9,.92,pow(max(dot(n,normalize(L+V)),0.),30.))*.35;
 let rim=smoothstep(.62,.7,1.-max(dot(n,V),0.))*.3*d;
 var c=col*sh*mix(vec3f(.62,.58,1.1),vec3f(1,.98,.94),smoothstep(.55,.8,sh))+sp+rim*vec3f(1.,.8,.55);
 if(i.t.y==2.){c=col*1.5+.2;}
 return vec4f(c,1);}
@vertex fn vsb(@builtin(vertex_index)v:u32)->@builtin(position)vec4f{var p=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));return vec4f(p[v],.9999,1);}
@fragment fn fsb(@builtin(position)f:vec4f)->@location(0)vec4f{
 let uv=f.xy/u.m.xy;let g=floor(f.xy/3.);let h=fract(sin(dot(g,vec2f(12.9898,78.233)))*43758.5453);
 let st=step(.997,h)*(.6+.4*sin(u.m.w*2.+h*50.));
 return vec4f(mix(vec3f(.04,.03,.16),vec3f(.5,.25,.55),pow(uv.y,1.5))+st,1);}`;
export async function initGPU(cv){
 const ad=await navigator.gpu?.requestAdapter();if(!ad)throw Error('WebGPU indisponível neste navegador/dispositivo');
 const d=await ad.requestDevice(),cx=cv.getContext('webgpu'),fmt=navigator.gpu.getPreferredCanvasFormat();
 cx.configure({device:d,format:fmt,alphaMode:'opaque'});
 const m=d.createShaderModule({code:WGSL}),U=d.createBuffer({size:512,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const bl=d.createBindGroupLayout({entries:[{binding:0,visibility:3,buffer:{}}]}),bg=d.createBindGroup({layout:bl,entries:[{binding:0,resource:{buffer:U}}]}),pl=d.createPipelineLayout({bindGroupLayouts:[bl]});
 const L={arrayStride:44,attributes:[{shaderLocation:0,offset:0,format:'float32x3'},{shaderLocation:1,offset:12,format:'float32x3'},{shaderLocation:2,offset:24,format:'float32x3'},{shaderLocation:3,offset:36,format:'float32x2'}]};
 const mk=(v,f,w,c)=>d.createRenderPipeline({layout:pl,vertex:{module:m,entryPoint:v,buffers:v=='vsb'?[]:[L]},fragment:{module:m,entryPoint:f,targets:[{format:fmt}]},primitive:{cullMode:'none'},depthStencil:{format:'depth24plus',depthWriteEnabled:w,depthCompare:c},multisample:{count:4}});
 const pB=mk('vsb','fsb',false,'always'),pM=mk('vs','fs',true,'less'),pO=mk('vso','fso',false,'less');
 let vb,ib,n=0,tx,dp,tw=0,th=0;
 const nm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)},cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const rgb=s=>[1,3,5].map(i=>parseInt(s.substr(i,2),16)/255);
 return{
  setMesh(v,i){vb=d.createBuffer({size:v.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});d.queue.writeBuffer(vb,0,v);ib=d.createBuffer({size:i.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});d.queue.writeBuffer(ib,0,i);n=i.length},
  draw(show,paints,cam,t){
   const dpr=Math.min(devicePixelRatio||1,1.5),w=cv.clientWidth*dpr|0,h=cv.clientHeight*dpr|0;if(!w||!h)return;
   if(w!=tw||h!=th){tw=cv.width=w;th=cv.height=h;tx?.destroy();dp?.destroy();tx=d.createTexture({size:[w,h],format:fmt,sampleCount:4,usage:GPUTextureUsage.RENDER_ATTACHMENT});dp=d.createTexture({size:[w,h],format:'depth24plus',sampleCount:4,usage:GPUTextureUsage.RENDER_ATTACHMENT})}
   const e=[cam.dist*Math.cos(cam.pitch)*Math.sin(cam.yaw),cam.dist*Math.sin(cam.pitch),cam.dist*Math.cos(cam.pitch)*Math.cos(cam.yaw)];
   const z=nm(e),x=nm(cr([0,1,0],z)),y=cr(z,x);
   const V=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dt(x,e),-dt(y,e),-dt(z,e),1],f=1/Math.tan(.4);
   const P=[f*h/w,0,0,0,0,f,0,0,0,0,200/(.1-200),-1,0,0,20/(.1-200),0];
   const u=new Float32Array(128);u.set(mat4mul(P,V));u.set(e,16);
   u.set([0,1,2].map(i=>-.5*x[i]+.8*y[i]+.6*z[i]),20);u.set([w,h,.008,t],24);
   paints.slice(0,8).forEach((p,i)=>u.set([...rgb(p.b),1,...rgb(p.a),1,p.p,p.f,0,0],28+i*12));
   d.queue.writeBuffer(U,0,u);
   const enc=d.createCommandEncoder(),ps=enc.beginRenderPass({colorAttachments:[{view:tx.createView(),resolveTarget:cx.getCurrentTexture().createView(),clearValue:[0,0,0,1],loadOp:'clear',storeOp:'discard'}],depthStencilAttachment:{view:dp.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}});
   ps.setBindGroup(0,bg);ps.setPipeline(pB);ps.draw(3);
   if(show&&n){ps.setVertexBuffer(0,vb);ps.setIndexBuffer(ib,'uint32');ps.setPipeline(pM);ps.drawIndexed(n);ps.setPipeline(pO);ps.drawIndexed(n)}
   ps.end();d.queue.submit([enc.finish()]);
  }};
}
