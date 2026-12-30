import type { GameStore } from '../core/gameStore';
import { getShip } from '../data/catalog';
import { toPalette } from '../render/drawer';
import { HangarRenderer } from '../render/hangar';
import { assembleShip } from '../render/models';
import type { Ctx, UiState } from './ctx';
import { fmt, h } from './dom';
import { hangarView } from './hangarView';
import { settingsView } from './settingsView';
import { shipView, signature } from './shipView';
import { shopView } from './shopView';
import { Thumbs } from './thumbs';

const TABS: { id: UiState['tab'] | null; label: string; soon?: string }[] = [
  { id: 'hangar', label: 'HANGAR' }, { id: null, label: 'CORRIDA', soon: 'Etapa 3' }, { id: null, label: 'PERSONALIZAÇÃO', soon: 'Pintura e adesivos: próxima fase' },
  { id: 'shop', label: 'LOJA' }, { id: 'settings', label: 'CONFIGURAÇÕES' },
];

export function mountApp(root: HTMLElement, game: GameStore, persistent: boolean): void {
  const canvas = h('canvas', { id: 'gl' }), ui = h('div', { class: 'ui' });
  root.append(canvas, ui);
  let renderer: HangarRenderer | null = null, thumbs: Thumbs | null = null, glError = '';
  try { renderer = new HangarRenderer(canvas); thumbs = new Thumbs(); } catch (e) { glError = e instanceof Error ? e.message : String(e); console.error(e); renderer = null; thumbs = null; }
  const state: UiState = { tab: 'hangar', category: 'fuselage', sel: null, shopTab: 'ships' };
  let stage: HTMLElement | null = null, lastSig = '', toastEl: HTMLElement | null = null, toastT = 0;

  const toast = (msg: string, kind: 'ok' | 'err' = 'ok'): void => {
    toastEl?.remove(); clearTimeout(toastT);
    toastEl = h('div', { class: `toast ${kind}`, role: 'status' }, msg); document.body.append(toastEl);
    toastT = window.setTimeout(() => toastEl?.remove(), 2800);
  };
  const ctx: Ctx = { game, ui: state, thumbs, renderer, persistent, toast, rerender: () => render() };

  function render(): void {
    const s = game.state;
    const nav = h('nav', { class: 'nav' }, ...TABS.map((t) => h('button', { class: `tab${t.id === state.tab ? ' on' : ''}`, 'data-tab': t.id ?? t.label, disabled: !t.id, title: t.soon ?? '', onclick: () => { if (t.id) { state.tab = t.id; render(); } } }, t.label, t.soon && h('small', {}, 'em breve'))));
    const top = h('header', { class: 'top' }, h('div', { class: 'logo' }, h('span', {}, 'STAR'), h('b', {}, 'RUSH')), nav,
      h('div', { class: 'wallet', id: 'credits', title: `Piloto Nv ${s.player.level}` }, `⬡ ${fmt(s.player.credits)}`));
    let view: HTMLElement;
    stage = null;
    if (state.tab === 'hangar') { const hv = hangarView(ctx); view = hv.el; stage = hv.stage; }
    else if (state.tab === 'shop') view = shopView(ctx);
    else view = settingsView(ctx);
    ui.replaceChildren(...[top, glError && h('div', { class: 'banner err' }, `⚠ ${glError} As miniaturas e o hangar 3D não funcionarão.`),
      !persistent && h('div', { class: 'banner err' }, '⚠ Armazenamento do navegador indisponível: o progresso NÃO será salvo.'), h('main', { class: `view v-${state.tab}` }, view)].filter((x): x is HTMLElement => !!x));
    ui.classList.toggle('hangar-on', state.tab === 'hangar');
    sync();
  }

  function sync(): void {
    const r = renderer;
    if (!r) return;
    const show = state.tab === 'hangar';
    canvas.style.display = show ? 'block' : 'none';
    r.setActive(show);
    if (!show) return;
    try {
      r.setStage(stage); r.setQuality(game.state.settings.quality);
      const v = shipView(game.state, game.state.selectedShipId), sig = signature(v);
      if (sig !== lastSig) { r.setShip(assembleShip(v.fitted, v.def.modelId), toPalette(getShip(v.def.id)!.palette)); lastSig = sig; }
    } catch (e) { console.error(e); toast('Erro ao montar a nave 3D (veja o console).', 'err'); }
  }

  game.subscribe(() => render());
  render();
}
