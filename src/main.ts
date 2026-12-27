import { GameStore } from './core/gameStore';
import { validateCatalog } from './data/catalog';
import { createNewGame } from './progression/state';
import { IdbStore } from './save/idb';
import { migrate } from './save/schema';
import { MemoryStore, type SaveStore } from './save/store';
import { mountApp } from './ui/app';

async function boot(): Promise<void> {
  const root = document.getElementById('app')!;
  const issues = validateCatalog();
  if (issues.length) console.error(`Catálogo inconsistente:\n${issues.join('\n')}`);

  let saver: SaveStore = new IdbStore();
  let persistent = true;
  let raw: unknown = null;
  try { raw = await saver.load(); } catch (e) {
    console.warn('IndexedDB indisponível; usando memória (o progresso não será salvo).', e);
    saver = new MemoryStore();
    persistent = false;
  }
  const loaded = migrate(raw);
  if (raw && !loaded) console.warn('Save existente inválido ou de versão futura; iniciando novo jogo (o save antigo só é sobrescrito na próxima ação).');
  const game = new GameStore(loaded ?? createNewGame(), saver);
  if (!raw) await game.flush();

  mountApp(root, game, persistent);
  const flush = (): void => void game.flush();
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  (window as unknown as { game: GameStore }).game = game; // depuração no console
}

boot().catch((e) => {
  console.error(e);
  document.body.append(Object.assign(document.createElement('pre'), { textContent: `Erro ao iniciar: ${e instanceof Error ? e.message : String(e)}`, style: 'color:#f66;padding:16px' }));
});
