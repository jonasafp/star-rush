import { createNewGame } from '../progression/state';
import { addCredits, addPlayerXp, addShipXp, setQuality } from '../progression/commands';
import { exportSave, importSave } from '../save/schema';
import type { Quality } from '../progression/state';
import { exec, type Ctx } from './ctx';
import { h } from './dom';

const QUALITY: Record<Quality, string> = { auto: 'Automática (recomendado)', low: 'Baixa (economiza bateria)', medium: 'Média', high: 'Alta' };

export function settingsView(c: Ctx): HTMLElement {
  const s = c.game.state, r = c.renderer;
  const perf = h('pre', { class: 'perf' });
  const upd = (): void => {
    perf.textContent = r ? `GPU: ${r.stats.gpu}\nFPS: ${r.stats.fps}   escala de resolução: ${r.stats.scale}   triângulos da nave: ${r.stats.tris}\nArmazenamento: ${c.persistent ? 'IndexedDB (progresso salvo)' : 'indisponível — o progresso NÃO é salvo'}` : 'WebGL 2 indisponível neste dispositivo.';
  };
  upd();
  const iv = setInterval(() => { if (!perf.isConnected) clearInterval(iv); else upd(); }, 500);
  const file = h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: async (e: Event) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    const imp = importSave(await f.text());
    if (imp) { c.game.replace(imp); c.toast('Save importado', 'ok'); } else c.toast('Arquivo de save inválido.', 'err');
  } });
  return h('div', { class: 'page settings' }, h('h2', {}, 'CONFIGURAÇÕES'),
    h('section', { class: 'panel' }, h('h3', {}, 'Gráficos'),
      h('label', {}, 'Qualidade ', h('select', { id: 'quality', onchange: (e: Event) => exec(c, (x) => setQuality(x, (e.target as HTMLSelectElement).value as Quality)) },
        ...(Object.keys(QUALITY) as Quality[]).map((q) => h('option', { value: q, selected: q === s.settings.quality }, QUALITY[q])))),
      h('p', { class: 'desc' }, 'Na automática a resolução se ajusta sozinha para manter a fluidez. A renderização só roda na tela do Hangar.'), perf),
    h('section', { class: 'panel' }, h('h3', {}, 'Ferramentas de teste'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => exec(c, (x) => addCredits(x, 1000), '+1000 créditos') }, '+1000 créditos'),
        h('button', { class: 'btn', onclick: () => exec(c, (x) => addCredits(x, 10000), '+10000 créditos') }, '+10000 créditos'),
        h('button', { class: 'btn', onclick: () => exec(c, (x) => addShipXp(x, s.selectedShipId, 100), '+100 XP na nave') }, '+100 XP nave'),
        h('button', { class: 'btn', onclick: () => exec(c, (x) => addPlayerXp(x, 400), '+400 XP de piloto') }, '+400 XP piloto'))),
    h('section', { class: 'panel' }, h('h3', {}, 'Salvamento'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([exportSave(s)], { type: 'application/json' })), download: 'star-rush-save.json' }); a.click(); URL.revokeObjectURL(a.href); } }, 'Exportar save'),
        h('button', { class: 'btn', onclick: () => file.click() }, 'Importar save'), file,
        h('button', { class: 'btn danger', onclick: () => { if (confirm('Apagar todo o progresso?')) { c.game.replace(createNewGame()); c.toast('Progresso apagado', 'ok'); } } }, 'Zerar progresso'))));
}
