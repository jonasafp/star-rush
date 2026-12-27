import { CATEGORIES, STATS } from '../core/types';
import { allParts, allShips, getPart } from '../data/catalog';
import { CATEGORY_LABEL, CLASS_LABEL, RARITY_LABEL, STAT_LABEL } from '../data/labels';
import { buyPart, buyShip, selectShip } from '../progression/commands';
import { partContribution } from '../ships/stats';
import { exec, type Ctx } from './ctx';
import { fmt, h } from './dom';
import { shipView, viewStats } from './shipView';

export function shopView(c: Ctx): HTMLElement {
  const s = c.game.state, tab = c.ui.shopTab;
  const sw = h('div', { class: 'subtabs' }, ...(['ships', 'parts'] as const).map((k) => h('button', { class: `cat${tab === k ? ' on' : ''}`, 'data-shop': k, onclick: () => { c.ui.shopTab = k; c.rerender(); } }, k === 'ships' ? 'Naves prontas' : 'Peças de modificação')));

  const shipCards = allShips().map((d) => {
    const v = shipView(s, d.id), st = viewStats(v), lock = s.player.level < d.requiredPlayerLevel;
    return h('article', { class: 'shopcard ship', 'data-shop-ship': d.id },
      h('img', { src: c.thumbs?.ship(v) || null, alt: '' }), h('h3', {}, d.name), h('small', {}, `Classe ${CLASS_LABEL[d.class]}`),
      h('div', { class: 'mini' }, ...(['topSpeed', 'handling', 'durability', 'turbo'] as const).map((k) => h('span', {}, `${STAT_LABEL[k]} `, h('b', {}, String(st[k]))))),
      v.owned ? h('div', { class: 'owned' }, 'Na sua garagem', h('button', { class: 'btn', onclick: () => { exec(c, (x) => selectShip(x, d.id)); c.ui.tab = 'hangar'; c.rerender(); } }, 'Ver no hangar'))
        : h('button', { class: 'btn gold', 'data-buy-ship': d.id, disabled: lock || s.player.credits < d.price, title: lock ? `Requer piloto Nv ${d.requiredPlayerLevel}` : '',
            onclick: () => { if (exec(c, (x) => buyShip(x, d.id), `${d.name} adquirida!`)) exec(c, (x) => selectShip(x, d.id)); } },
          lock ? `🔒 Piloto Nv ${d.requiredPlayerLevel}` : `Comprar ⬡ ${fmt(d.price)}`));
  });

  const ref = allShips().find((x) => s.ships[x.id].owned) ?? allShips()[0];
  const partGroups = CATEGORIES.map((cat) => h('section', { class: 'group' }, h('h3', {}, CATEGORY_LABEL[cat]), h('div', { class: 'grid' },
    ...allParts().filter((p) => p.category === cat).map((p) => {
      const lock = s.player.level < p.requiredPlayerLevel, have = s.parts.filter((x) => x.defId === p.id).length, contrib = partContribution(getPart(p.id)!, 1);
      return h('article', { class: `shopcard part r-${p.rarity}`, 'data-shop-part': p.id },
        h('img', { src: c.thumbs?.part(p.id, ref) || null, alt: '' }), h('h4', {}, p.name), h('small', {}, `${RARITY_LABEL[p.rarity]}${have ? ` · você tem ${have}` : ''}`),
        h('div', { class: 'chips' }, ...STATS.filter((k) => p.profile[k]).map((k) => h('span', { class: contrib[k] > 0 ? 'up' : 'dn' }, `${contrib[k] > 0 ? '+' : ''}${Math.round(contrib[k])} ${STAT_LABEL[k]}`))),
        h('button', { class: 'btn gold', 'data-buy': p.id, disabled: lock || s.player.credits < p.price, title: lock ? `Requer piloto Nv ${p.requiredPlayerLevel}` : '',
          onclick: () => exec(c, (x) => buyPart(x, p.id), 'Peça comprada — equipe no Hangar') }, lock ? `🔒 Piloto Nv ${p.requiredPlayerLevel}` : `Comprar ⬡ ${fmt(p.price)}`));
    }))));
  return h('div', { class: 'page shop' }, h('h2', {}, 'LOJA'), sw, tab === 'ships' ? h('div', { class: 'grid ships' }, ...shipCards) : h('div', {}, ...partGroups));
}
