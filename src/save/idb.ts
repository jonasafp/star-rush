import type { GameState } from '../progression/state';
import type { SaveStore } from './store';

const STORE = 'kv';
const done = <T>(r: IDBRequest<T>): Promise<T> => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export class IdbStore implements SaveStore {
  private db: Promise<IDBDatabase> | undefined;
  constructor(private name = 'starrush', private key = 'profile') {}

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((res, rej) => {
      if (typeof indexedDB === 'undefined') return rej(new Error('IndexedDB indisponível'));
      const req = indexedDB.open(this.name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
      req.onblocked = () => rej(new Error('IndexedDB bloqueado'));
    });
    return this.db;
  }
  private async os(mode: IDBTransactionMode): Promise<IDBObjectStore> { return (await this.open()).transaction(STORE, mode).objectStore(STORE); }

  async load(): Promise<unknown | null> { return (await done((await this.os('readonly')).get(this.key))) ?? null; }
  async save(d: GameState): Promise<void> { await done((await this.os('readwrite')).put(d, this.key)); }
  async clear(): Promise<void> { await done((await this.os('readwrite')).delete(this.key)); }
}
