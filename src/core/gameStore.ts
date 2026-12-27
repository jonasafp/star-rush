import type { Result } from './types';
import type { GameState } from '../progression/state';
import type { SaveStore } from '../save/store';

type Listener = (s: GameState) => void;

/** Guarda o estado do jogo, aplica comandos puros e salva (com atraso) a cada mudança bem-sucedida. */
export class GameStore {
  private listeners = new Set<Listener>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  lastSaveError: unknown = null;

  constructor(public state: GameState, private saver: SaveStore, private autosaveMs = 300) {}

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  run(command: (s: GameState) => Result<GameState>): Result<GameState> {
    const r = command(this.state);
    if (r.ok) {
      this.state = r.value;
      this.listeners.forEach((l) => l(this.state));
      if (this.autosaveMs > 0) {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => void this.flush(), this.autosaveMs);
      }
    }
    return r;
  }

  replace(state: GameState): void {
    this.state = state;
    this.listeners.forEach((l) => l(state));
    void this.flush();
  }

  async flush(): Promise<void> {
    clearTimeout(this.timer);
    try {
      await this.saver.save(this.state);
      this.lastSaveError = null;
    } catch (e) {
      this.lastSaveError = e;
      console.error('Falha ao salvar', e);
    }
  }
}
