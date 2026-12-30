import type { ShipDef } from '../data/schema';
import { toPalette, ThumbRenderer } from '../render/drawer';
import { assembleShip, partOnly } from '../render/models';
import { signature, type ShipView } from './shipView';

/** Miniaturas 3D reais (renderizadas uma vez e guardadas em cache). */
export class Thumbs {
  private tr = new ThumbRenderer();
  private cache = new Map<string, string>();
  private get(key: string, make: () => string): string {
    let u = this.cache.get(key);
    if (u === undefined) { try { u = make(); } catch (e) { console.error('miniatura', e); u = ''; } this.cache.set(key, u); }
    return u;
  }
  ship(v: ShipView): string { return this.get(`s|${signature(v)}`, () => this.tr.render(assembleShip(v.fitted, v.def.modelId), toPalette(v.def.palette))); }
  part(defId: string, ship: ShipDef): string { return this.get(`p|${defId}|${ship.id}`, () => this.tr.render(partOnly(defId), toPalette(ship.palette), 0.7, 0.35)); }
}
