// Módulo WebAssembly montado à mão (sem toolchain): multiplicação de matrizes 4x4 (column-major).
const leb=n=>{const o=[];do{let b=n&127;n>>>=7;if(n)b|=128;o.push(b)}while(n);return o};
const sec=(id,b)=>[id,...leb(b.length),...b],str=s=>[s.length,...[...s].map(c=>c.charCodeAt(0))],c=[];
for(let o=0;o<4;o++)for(let r=0;r<4;r++){c.push(0x20,2);for(let k=0;k<4;k++){c.push(0x20,0,0x2a,2,...leb((k*4+r)*4),0x20,1,0x2a,2,...leb((o*4+k)*4),0x94);if(k)c.push(0x92)}c.push(0x38,2,...leb((o*4+r)*4))}
const body=[0,...c,0x0b];
const bytes=new Uint8Array([0,0x61,0x73,0x6d,1,0,0,0,...sec(1,[1,0x60,3,0x7f,0x7f,0x7f,0]),...sec(3,[1,0]),...sec(5,[1,0,1]),...sec(7,[2,...str('m'),2,0,...str('mul'),0,0]),...sec(10,[1,...leb(body.length),...body])]);
const {m,mul}=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports,mem=new Float32Array(m.buffer);
export function mat4mul(a,b){mem.set(a,0);mem.set(b,16);mul(0,64,128);return mem.slice(32,48)}
