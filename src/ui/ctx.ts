import type { GameStore } from '../core/gameStore';
import type { Category, Result } from '../core/types';
import type { HangarRenderer } from '../render/hangar';
import type { GameState } from '../progression/state';
import type { Thumbs } from './thumbs';

export interface UiState { tab: 'hangar' | 'shop' | 'settings'; category: Category; sel: string | null; shopTab: 'ships' | 'parts' }
export interface Ctx {
  game: GameStore; ui: UiState; thumbs: Thumbs | null; renderer: HangarRenderer | null; persistent: boolean;
  toast: (msg: string, kind?: 'ok' | 'err') => void; rerender: () => void;
}
/** Executa um comando do jogo; erro vira aviso na tela (nada falha em silêncio). */
export function exec(c: Ctx, cmd: (s: GameState) => Result<GameState>, okMsg?: string): boolean {
  const r = c.game.run(cmd);
  if (!r.ok) c.toast(r.message, 'err'); else if (okMsg) c.toast(okMsg, 'ok');
  return r.ok;
}
