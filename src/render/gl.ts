import type { Mat4, Vec3 } from './math';
import type { MeshData } from './mesh';

export function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Shader inválido: ${gl.getShaderInfoLog(s)}`);
  return s;
}

export class Prog {
  readonly p: WebGLProgram;
  private cache = new Map<string, WebGLUniformLocation | null>();
  constructor(private gl: WebGL2RenderingContext, vs: string, fs: string) {
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Programa inválido: ${gl.getProgramInfoLog(p)}`);
    this.p = p;
  }
  use(): this { this.gl.useProgram(this.p); return this; }
  private loc(n: string): WebGLUniformLocation | null {
    if (!this.cache.has(n)) this.cache.set(n, this.gl.getUniformLocation(this.p, n));
    return this.cache.get(n)!;
  }
  m4(n: string, v: Mat4): this { this.gl.uniformMatrix4fv(this.loc(n), false, v); return this; }
  v3(n: string, v: Vec3): this { this.gl.uniform3f(this.loc(n), v[0], v[1], v[2]); return this; }
  f(n: string, v: number): this { this.gl.uniform1f(this.loc(n), v); return this; }
  i(n: string, v: number): this { this.gl.uniform1i(this.loc(n), v); return this; }
}

/** Malha na GPU: atributos 0 pos, 1 normal, 2 direção do contorno, 3 material; 4 = brilhos (pontos). */
export class GpuMesh {
  readonly vao: WebGLVertexArrayObject; readonly count: number; readonly glowVao: WebGLVertexArrayObject; readonly glowCount: number; readonly tris: number;
  private bufs: WebGLBuffer[] = [];
  constructor(private gl: WebGL2RenderingContext, m: MeshData) {
    const buf = (target: number, data: ArrayBufferView): WebGLBuffer => { const b = gl.createBuffer()!; gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); this.bufs.push(b); return b; };
    this.vao = gl.createVertexArray()!; gl.bindVertexArray(this.vao);
    ([[0, m.pos, 3], [1, m.nrm, 3], [2, m.out, 3], [3, m.mat, 1]] as const).forEach(([loc, data, size]) => {
      buf(gl.ARRAY_BUFFER, new Float32Array(data)); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    });
    buf(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.idx));
    this.count = m.idx.length; this.tris = m.idx.length / 3;
    this.glowVao = gl.createVertexArray()!; gl.bindVertexArray(this.glowVao);
    buf(gl.ARRAY_BUFFER, new Float32Array(m.glows.flatMap((g) => [...g.p, g.r])));
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, 0);
    this.glowCount = m.glows.length;
    gl.bindVertexArray(null);
  }
  dispose(): void { this.bufs.forEach((b) => this.gl.deleteBuffer(b)); this.gl.deleteVertexArray(this.vao); this.gl.deleteVertexArray(this.glowVao); }
}
