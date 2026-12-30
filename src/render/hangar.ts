import type { Quality } from '../progression/state';
import { GpuMesh, Prog } from './gl';
import { lookAt, multiply, perspective, translation, type Vec3 } from './math';
import type { MeshData } from './mesh';
import { ENV_FS, ENV_VS } from './shaders';
import { ShipDrawer, type Palette } from './drawer';

const FLOOR_Y = -1.7;
interface EnvMesh { vao: WebGLVertexArrayObject; count: number }

/** Hangar 3D: ambiente (piso com anéis, paredes com luzes), nave flutuando, câmera orbital, resolução adaptativa. */
export class HangarRenderer {
  readonly stats = { fps: 0, frameMs: 0, scale: 1, tris: 0, gpu: '' };
  private gl: WebGL2RenderingContext; private drawer: ShipDrawer; private env: Prog; private floor: EnvMesh; private walls: EnvMesh;
  private ship: GpuMesh | null = null; private pal: Palette | null = null;
  private yaw = 0.85; private pitch = 0.2; private zoom = 1; private lastInput = -1e9;
  private active = false; private raf = 0; private last = 0; private quality: Quality = 'auto';
  private dyn = 1; private accMs = 0; private accN = 0; private fpsT = 0; private fpsN = 0;
  private stage: HTMLElement | null = null; private ptrs = new Map<number, { x: number; y: number }>(); private pinch = 0;
  private readonly fov = 0.62;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL 2 indisponível neste navegador/dispositivo.');
    this.gl = gl; this.drawer = new ShipDrawer(gl); this.env = new Prog(gl, ENV_VS, ENV_FS);
    this.floor = this.mk(this.disc(18, 30, 96)); this.walls = this.mk(this.cylinder(64, 40, 96));
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.stats.gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    canvas.addEventListener('pointerdown', this.down); canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up); canvas.addEventListener('pointercancel', this.up);
    canvas.addEventListener('wheel', this.wheel, { passive: false });
    this.raf = requestAnimationFrame(this.frame);
  }

  // ---- geometria do ambiente
  private disc(R: number, rings: number, seg: number): { p: number[]; i: number[] } {
    const p = [0, FLOOR_Y, 0], i: number[] = [];
    for (let r = 1; r <= rings; r++) for (let s = 0; s < seg; s++) { const a = (s / seg) * Math.PI * 2, rr = (r / rings) * R; p.push(Math.cos(a) * rr, FLOOR_Y, Math.sin(a) * rr); }
    const id = (r: number, s: number): number => (r === 0 ? 0 : 1 + (r - 1) * seg + (s % seg));
    for (let s = 0; s < seg; s++) i.push(0, id(1, s), id(1, s + 1));
    for (let r = 1; r < rings; r++) for (let s = 0; s < seg; s++) i.push(id(r, s), id(r + 1, s), id(r, s + 1), id(r, s + 1), id(r + 1, s), id(r + 1, s + 1));
    return { p, i };
  }
  private cylinder(R: number, H: number, seg: number): { p: number[]; i: number[] } {
    const p: number[] = [], i: number[] = [];
    for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2; p.push(Math.cos(a) * R, FLOOR_Y, Math.sin(a) * R, Math.cos(a) * R, H, Math.sin(a) * R); }
    for (let s = 0; s < seg; s++) { const a = s * 2; i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    return { p, i };
  }
  private mk(g: { p: number[]; i: number[] }): EnvMesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.p), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.i), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: g.i.length };
  }

  // ---- API
  setShip(mesh: MeshData, pal: Palette): void {
    this.ship?.dispose(); this.ship = new GpuMesh(this.gl, mesh); this.pal = pal; this.stats.tris = this.ship.tris;
  }
  setStage(el: HTMLElement | null): void { this.stage = el; }
  setActive(a: boolean): void { this.active = a; if (a) this.last = 0; }
  setQuality(q: Quality): void { this.quality = q; if (q !== 'auto') this.dyn = 1; }
  dispose(): void { cancelAnimationFrame(this.raf); this.ship?.dispose(); }

  // ---- entrada (mouse, toque e pinça)
  private touch(): void { this.lastInput = performance.now(); }
  private down = (e: PointerEvent): void => { this.canvas.setPointerCapture(e.pointerId); this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.pinch = 0; this.touch(); };
  private move = (e: PointerEvent): void => {
    const p = this.ptrs.get(e.pointerId); if (!p) return;
    if (this.ptrs.size === 2) {
      const [a, b] = [...this.ptrs.values()]; p.x = e.clientX; p.y = e.clientY;
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      if (this.pinch) this.zoom = Math.min(1.6, Math.max(0.55, (this.zoom * this.pinch) / d));
      this.pinch = d;
    } else {
      this.yaw -= (e.clientX - p.x) * 0.008; this.pitch = Math.min(1.2, Math.max(-0.15, this.pitch + (e.clientY - p.y) * 0.006));
      p.x = e.clientX; p.y = e.clientY;
    }
    this.touch();
  };
  private up = (e: PointerEvent): void => { this.ptrs.delete(e.pointerId); this.pinch = 0; this.touch(); };
  private wheel = (e: WheelEvent): void => { e.preventDefault(); this.zoom = Math.min(1.6, Math.max(0.55, this.zoom * (1 + Math.sign(e.deltaY) * 0.08))); this.touch(); };

  // ---- loop
  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.active || document.hidden) return;
    const cap = this.quality === 'low' ? 30 : 0;
    if (this.last && cap && now - this.last < 1000 / cap - 2) return;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0.016;
    this.last = now;
    if (now - this.lastInput > 2500 && this.ptrs.size === 0) this.yaw += dt * 0.22; // gira sozinha quando ninguém mexe
    const t0 = performance.now();
    this.draw(now / 1000);
    this.adapt(performance.now() - t0 + 0, dt);
  };

  private adapt(workMs: number, dt: number): void {
    this.fpsN++; this.fpsT += dt;
    if (this.fpsT >= 0.5) { this.stats.fps = Math.round(this.fpsN / this.fpsT); this.fpsN = 0; this.fpsT = 0; }
    this.accMs += dt * 1000; this.accN++; this.stats.frameMs = Math.round(workMs * 10) / 10;
    if (this.accN >= 45) {
      const avg = this.accMs / this.accN; this.accMs = 0; this.accN = 0;
      if (this.quality === 'auto') {
        if (avg > 24 && this.dyn > 0.5) this.dyn = Math.max(0.5, this.dyn - 0.15);
        else if (avg < 14 && this.dyn < 1) this.dyn = Math.min(1, this.dyn + 0.05);
      }
    }
  }

  private fit(): void {
    const cap = { low: 1, medium: 1.5, high: 2, auto: 2 }[this.quality];
    const s = Math.min(window.devicePixelRatio || 1, cap) * this.dyn * (this.quality === 'low' ? 0.75 : 1);
    const w = Math.max(2, Math.round(this.canvas.clientWidth * s)), h = Math.max(2, Math.round(this.canvas.clientHeight * s));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.stats.scale = Math.round(s * 100) / 100;
  }

  private draw(t: number): void {
    const gl = this.gl;
    this.fit();
    const W = this.canvas.width, H = this.canvas.height, cw = this.canvas.clientWidth || 1, ch = this.canvas.clientHeight || 1;
    let sx = 0, sy = 0, fh = 1, fw = 1;
    if (this.stage?.isConnected) { // enquadra a nave no "palco" (área livre entre os painéis)
      const r = this.stage.getBoundingClientRect(), c = this.canvas.getBoundingClientRect();
      sx = ((r.left + r.width / 2 - c.left) / cw) * 2 - 1; sy = -(((r.top + r.height / 2 - c.top) / ch) * 2 - 1);
      fh = Math.max(0.2, r.height / ch); fw = Math.max(0.2, r.width / cw);
    }
    const th = Math.tan(this.fov / 2), fit = Math.max(5 / (2 * th * fh), 10 / (2 * th * (cw / ch) * fw)); // distância para a nave caber no palco
    const dist = Math.min(44, Math.max(11, fit)) * this.zoom, target: Vec3 = [0, 0.2, 0];
    const eye: Vec3 = [target[0] + dist * Math.cos(this.pitch) * Math.sin(this.yaw), target[1] + dist * Math.sin(this.pitch), target[2] + dist * Math.cos(this.pitch) * Math.cos(this.yaw)];
    const P = perspective(this.fov, W / H, 0.5, 90); P[8] = -sx; P[9] = -sy;
    const vp = multiply(P, lookAt(eye, target));
    gl.viewport(0, 0, W, H); gl.clearColor(0.03, 0.035, 0.06, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    this.env.use().m4('uVP', vp).v3('uCam', eye).f('uTime', t);
    for (const [m, kind] of [[this.floor, 0], [this.walls, 1]] as const) { this.env.i('uKind', kind); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); }
    gl.bindVertexArray(null);
    if (this.ship && this.pal) {
      this.drawer.draw(this.ship, this.pal, { vp, model: translation(0, Math.sin(t * 1.3) * 0.1, 0), cam: eye, pulse: 0.5 + 0.5 * Math.sin(t * 5), time: t, outlinePx: (2.4 * W) / cw, viewH: H, fov: this.fov });
    }
  }
}
