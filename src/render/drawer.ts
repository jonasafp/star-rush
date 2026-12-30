import { GpuMesh, Prog } from './gl';
import { hex, lookAt, multiply, perspective, translation, type Mat4, type Vec3 } from './math';
import { bounds, type MeshData } from './mesh';
import { GLOW_FS, GLOW_VS, OUTLINE_FS, OUTLINE_VS, PARTICLE_FS, PARTICLE_VS, SHIP_FS, SHIP_VS } from './shaders';

export interface PaletteDef { primary: string; secondary: string; dark: string; glow: string; glass: string }
export interface Palette { primary: Vec3; secondary: Vec3; dark: Vec3; glow: Vec3; glass: Vec3 }
export const toPalette = (p: PaletteDef): Palette => ({ primary: hex(p.primary), secondary: hex(p.secondary), dark: hex(p.dark), glow: hex(p.glow), glass: hex(p.glass) });

export interface DrawOpts { vp: Mat4; model: Mat4; cam: Vec3; pulse: number; time: number; outlinePx: number; viewH: number; fov: number }
const LIGHT: Vec3 = [-0.45, 0.8, 0.55], RIM: Vec3 = [0.12, 0.62, 1.0];

/** Desenha uma nave: cel shading, contorno (casco invertido) e halos de brilho. */
export class ShipDrawer {
  private ship: Prog; private line: Prog; private glow: Prog; private particles: Prog;
  private particleVao: WebGLVertexArrayObject; private particleBuffer: WebGLBuffer;
  constructor(private gl: WebGL2RenderingContext) {
    this.ship = new Prog(gl, SHIP_VS, SHIP_FS); this.line = new Prog(gl, OUTLINE_VS, OUTLINE_FS); this.glow = new Prog(gl, GLOW_VS, GLOW_FS);
    this.particles = new Prog(gl, PARTICLE_VS, PARTICLE_FS);
    this.particleVao = gl.createVertexArray()!; this.particleBuffer = gl.createBuffer()!;
    const seeds: number[] = [];
    for (let i = 0; i < 96; i++) {
      const side = i % 2 ? -1 : 1, phase = ((i * 37) % 97) / 97, spread = ((i * 19) % 31) / 30, size = 0.55 + ((i * 13) % 19) / 19;
      seeds.push(side, phase, spread, size);
    }
    gl.bindVertexArray(this.particleVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(seeds), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  }
  draw(m: GpuMesh, pal: Palette, o: DrawOpts): void {
    const gl = this.gl;
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindVertexArray(m.vao);
    gl.cullFace(gl.BACK);
    this.ship.use().m4('uVP', o.vp).m4('uModel', o.model).v3('uPrimary', pal.primary).v3('uSecondary', pal.secondary).v3('uDark', pal.dark).v3('uGlow', pal.glow).v3('uGlass', pal.glass)
      .v3('uLight', LIGHT).v3('uCam', o.cam).v3('uRim', RIM).f('uPulse', o.pulse);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    gl.cullFace(gl.FRONT);
    this.line.use().m4('uVP', o.vp).m4('uModel', o.model).v3('uCam', o.cam).f('uOutline', (o.outlinePx * 2 * Math.tan(o.fov / 2)) / o.viewH);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    gl.cullFace(gl.BACK);
    if (m.glowCount) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      this.glow.use().m4('uVP', o.vp).m4('uModel', o.model).f('uPx', o.viewH / (2 * Math.tan(o.fov / 2))).v3('uGlow', pal.glow).f('uPulse', o.pulse);
      gl.bindVertexArray(m.glowVao); gl.drawArrays(gl.POINTS, 0, m.glowCount);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    // Partículas de exaustão: partículas determinísticas animadas no shader, sem alocação por quadro.
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    this.particles.use().m4('uVP', o.vp).m4('uModel', o.model).f('uPulse', o.pulse).f('uTime', o.time).f('uPx', o.viewH / (2 * Math.tan(o.fov / 2))).v3('uGlow', pal.glow);
    gl.bindVertexArray(this.particleVao); gl.drawArrays(gl.POINTS, 0, 96);
    gl.depthMask(true); gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
}

/** Gera miniaturas (naves e peças) em um canvas fora da tela, com fundo transparente. */
export class ThumbRenderer {
  private canvas = document.createElement('canvas');
  private gl: WebGL2RenderingContext; private drawer: ShipDrawer;
  constructor(w = 256, h = 160) {
    this.canvas.width = w; this.canvas.height = h;
    const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL 2 indisponível');
    this.gl = gl; this.drawer = new ShipDrawer(gl);
  }
  render(mesh: MeshData, pal: Palette, yaw = 0.95, pitch = 0.3): string {
    const gl = this.gl, gpu = new GpuMesh(gl, mesh), { min, max } = bounds(mesh), fov = 0.5;
    const c: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    const radius = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2 * 0.6;
    const d = radius / Math.sin(fov / 2);
    const eye: Vec3 = [c[0] + d * Math.cos(pitch) * Math.sin(yaw), c[1] + d * Math.sin(pitch), c[2] + d * Math.cos(pitch) * Math.cos(yaw)];
    const W = this.canvas.width, H = this.canvas.height;
    const vp = multiply(perspective(fov, W / H, 0.5, 200), lookAt(eye, c));
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.drawer.draw(gpu, pal, { vp, model: translation(0, 0, 0), cam: eye, pulse: 0.5, time: 0, outlinePx: 2, viewH: H, fov });
    const url = this.canvas.toDataURL('image/png');
    gpu.dispose();
    return url;
  }
}
