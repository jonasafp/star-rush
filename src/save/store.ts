import type { GameState } from '../progression/state';

/** Abstração do armazenamento: hoje IndexedDB/memória; amanhã pode ser nuvem. */
export interface SaveStore {
  load(): Promise<unknown | null>;
  save(data: GameState): Promise<void>;
  clear(): Promise<void>;
}

/** Guarda em memória (testes e fallback quando o IndexedDB não está disponível). Simula serialização. */
export class MemoryStore implements SaveStore {
  private data: string | null = null;
  async load(): Promise<unknown | null> { return this.data === null ? null : JSON.parse(this.data); }
  async save(d: GameState): Promise<void> { this.data = JSON.stringify(d); }
  async clear(): Promise<void> { this.data = null; }
}
