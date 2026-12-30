// GLSL ES 3.00 (WebGL 2). Cel shading com faixas de sombra, brilho, luz de contorno e linhas de painel.
export const SHIP_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=3) in float aMat;
uniform mat4 uVP; uniform mat4 uModel;
out vec3 vObj; out vec3 vN; out vec3 vW; flat out float vMat;
void main(){ vec4 w=uModel*vec4(aPos,1.0); vW=w.xyz; vObj=aPos; vN=mat3(uModel)*aNrm; vMat=aMat; gl_Position=uVP*w; }`;

export const SHIP_FS = `#version 300 es
precision highp float;
in vec3 vObj; in vec3 vN; in vec3 vW; flat in float vMat;
uniform vec3 uPrimary; uniform vec3 uSecondary; uniform vec3 uDark; uniform vec3 uGlow; uniform vec3 uGlass;
uniform vec3 uLight; uniform vec3 uCam; uniform vec3 uRim; uniform float uPulse;
out vec4 o;
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  int m=int(vMat+0.5);
  vec3 base=uPrimary;
  if(m==1) base=uSecondary; else if(m==2) base=uDark; else if(m==3) base=uGlow; else if(m==4) base=uGlass;
  if(m<=1){
    base=mix(base,uDark,1.0-smoothstep(-0.36,-0.28,n.y));                       // barriga escura
    float l=abs(fract(vObj.z*0.9+vObj.x*0.15)-0.5); base*=1.0-0.28*smoothstep(0.485,0.5,l); // linhas de painel
  }
  float d=dot(n,normalize(uLight))*0.5+0.5;
  float s=0.46+0.18*smoothstep(0.28,0.31,d)+0.20*smoothstep(0.52,0.55,d)+0.16*smoothstep(0.76,0.79,d);
  vec3 col=base*s*mix(vec3(0.62,0.58,1.05),vec3(1.0,0.98,0.94),smoothstep(0.55,0.85,s));
  vec3 V=normalize(uCam-vW); vec3 L=normalize(uLight); vec3 H=normalize(L+V);
  // PBR estilizado: resposta especular por material, fresnel e roughness aproximada.
  float rough = m==4 ? 0.16 : (m==2 ? 0.42 : (m==1 ? 0.28 : 0.34));
  float metal = m==1 ? 0.72 : (m==2 ? 0.48 : (m==4 ? 0.32 : 0.18));
  float nh=max(dot(n,H),0.0), nv=max(dot(n,V),0.0), nl=max(dot(n,L),0.0);
  float exponent=mix(88.0,12.0,rough);
  float spec=pow(nh,exponent)*(1.0-rough*0.55)*mix(0.18,0.72,metal)*smoothstep(0.02,0.22,nl);
  vec3 f0=mix(vec3(0.04),base,metal);
  vec3 fresnel=f0+(1.0-f0)*pow(1.0-nv,5.0);
  vec3 specular=fresnel*spec*1.7;
  float rim=smoothstep(0.58,0.72,1.0-nv);
  if(m==4){ col=mix(uGlass*0.45,uGlass*1.35,smoothstep(-0.2,0.9,n.y)); specular*=2.2; }
  col+=specular+rim*uRim*0.35*step(float(m),2.5);
  if(m==3) col=uGlow*(1.15+0.55*uPulse);
  o=vec4(col,1.0);
}`;

export const OUTLINE_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=2) in vec3 aOut;
uniform mat4 uVP; uniform mat4 uModel; uniform vec3 uCam; uniform float uOutline;
void main(){ vec4 w=uModel*vec4(aPos,1.0); float k=uOutline*distance(uCam,w.xyz); w.xyz+=normalize(mat3(uModel)*aOut)*k; gl_Position=uVP*w; }`;
export const OUTLINE_FS = `#version 300 es
precision mediump float; out vec4 o; void main(){ o=vec4(0.03,0.02,0.06,1.0); }`;

export const GLOW_VS = `#version 300 es
layout(location=4) in vec4 aGlow;
uniform mat4 uVP; uniform mat4 uModel; uniform float uPx; uniform float uPulse;
void main(){ vec4 c=uVP*(uModel*vec4(aGlow.xyz,1.0)); gl_Position=c; gl_PointSize=clamp(2.0*aGlow.w*uPx/max(c.w,0.1)*(1.0+0.15*uPulse),2.0,128.0); }`;
export const GLOW_FS = `#version 300 es
precision mediump float; uniform vec3 uGlow; out vec4 o;
void main(){ vec2 d=gl_PointCoord*2.0-1.0; float r=dot(d,d); float a=exp(-r*3.5)*(1.0-smoothstep(0.8,1.0,r)); o=vec4(uGlow*a*1.4,a); }`;

export const ENV_VS = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uVP; out vec3 vObj;
void main(){ vObj=aPos; gl_Position=uVP*vec4(aPos,1.0); }`;
export const ENV_FS = `#version 300 es
precision highp float;
in vec3 vObj; uniform int uKind; uniform float uTime; uniform vec3 uCam; out vec4 o;
float ring(float r,float c,float w){ return 1.0-smoothstep(w*0.5,w,abs(r-c)); }
void main(){
  vec3 col; float TAU=6.2832;
  float dist=distance(uCam,vObj);
  if(uKind==0){
    float r=length(vObj.xz), a=atan(vObj.z,vObj.x);
    col=vec3(0.035,0.04,0.06);
    col+=vec3(0.03,0.032,0.045)*smoothstep(0.46,0.5,abs(fract(a*24.0/TAU)-0.5));
    col+=vec3(0.02,0.022,0.03)*step(0.5,fract(r*0.8));
    float g=ring(r,3.1,0.1)+ring(r,4.7,0.14)+ring(r,6.6,0.1)+ring(r,5.6,0.2)*step(0.5,fract(a*16.0/TAU));
    col+=vec3(1.0,0.45,0.08)*g*(1.0+0.25*sin(uTime*2.0));
    col*=1.0-smoothstep(13.0,17.0,r);
  } else {
    float a=atan(vObj.z,vObj.x), y=vObj.y, c=a*24.0/TAU;
    col=vec3(0.045,0.05,0.075);
    col+=vec3(0.03,0.032,0.05)*smoothstep(0.46,0.5,abs(fract(c)-0.5));
    col+=vec3(0.02,0.025,0.04)*step(0.5,fract(y*0.35));
    float st=1.0-smoothstep(0.03,0.06,abs(fract(a*12.0/TAU)-0.5));
    col+=vec3(1.0,0.4,0.05)*st*(0.8+0.2*sin(y*0.5+uTime))*smoothstep(-1.5,1.0,y)*(1.0-smoothstep(5.0,9.0,y));
    col*=1.0-smoothstep(6.0,16.0,y);
  }
  col*=exp(-dist*0.018);
  o=vec4(col,1.0);
}`;


// Pluma de exaustão estilizada: sprites aditivos com distribuição volumétrica barata.
export const PARTICLE_VS = `#version 300 es
layout(location=5) in vec4 aSeed;
uniform mat4 uVP; uniform mat4 uModel; uniform float uPulse; uniform float uTime; uniform float uPx;
out float vAlpha;
void main(){
  float age=fract(aSeed.y+uTime*0.72);
  float spread=mix(0.08,0.58,age);
  float x=aSeed.x*1.06+(aSeed.z-0.5)*spread;
  float y=-0.02+(aSeed.z-0.5)*spread*0.46;
  float z=-5.05-age*(1.55+0.75*aSeed.w);
  vec4 clip=uVP*(uModel*vec4(x,y,z,1.0));
  gl_Position=clip;
  gl_PointSize=clamp((1.0-age)*(2.0+aSeed.w*4.0)*uPx/max(clip.w,0.1),1.5,28.0);
  vAlpha=(1.0-age)*(0.38+0.62*aSeed.w)*(0.82+0.18*uPulse);
}`;
export const PARTICLE_FS = `#version 300 es
precision mediump float; in float vAlpha; uniform vec3 uGlow; out vec4 o;
void main(){ vec2 d=gl_PointCoord*2.0-1.0; float r=dot(d,d); float a=exp(-r*3.0)*(1.0-smoothstep(0.72,1.0,r))*vAlpha; o=vec4(uGlow*a*1.8,a); }`;
