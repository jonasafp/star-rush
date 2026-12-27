import { CATEGORIES, RARITIES, STATS, type Category, type StatBlock, type StatKey } from '../core/types';
import { BALANCE, partMaxLevel, upgradeCost } from '../data/balance';
import { allParts, allShips, getPart, getShip } from '../data/catalog';
import { CATEGORY_LABEL, CLASS_LABEL, RARITY_LABEL, STAT_LABEL } from '../data/labels';
import { buyPart, equipPart, selectShip, unequipPart, upgradePart } from '../progression/commands';
import { partUsage, type GameState } from '../progression/state';
import { computeStats, partContribution, statSources } from '../ships/stats';
import { fmt, h, type Child } from './dom';
import { exec, type Ctx } from './ctx';
import { shipView, toEquipped, viewStats, withPart } from './shipView';

interface Entry { key: string; defId: string; uid: string | null; level: number; here: boolean; elsewhere: string | null }

function entries(s: GameState, shipId: string, cat: Category): Entry[] {
  const out: Entry[] = [], owned = s.parts.filter((p) => getPart(p.defId)?.category === cat);
  for (const p of owned) {
    const u = partUsage(s, p.uid);
    out.push({ key: `i:${p.uid}`, defId: p.defId, uid: p.uid, level: p.level, here: !!u && u.shipId === shipId, elsewhere: u && u.shipId !== shipId ? getShip(u.shipId)?.name ?? u.shipId : null });
  }
  const have = new Set(owned.map((p) => p.defId));
  for (const d of allParts()) if (d.category === cat && !have.has(d.id)) out.push({ key: `d:${d.id}`, defId: d.id, uid: null, level: 1, here: false, elsewhere: null });
  const rar = (e: Entry): number => RARITIES.indexOf(getPart(e.defId)!.rarity);
  return out.sort((a, b) => Number(b.here) - Number(a.here) || Number(!!b.uid) - Number(!!a.uid) || rar(a) - rar(b));
}

export function hangarView(c: Ctx): { el: HTMLElement; stage: HTMLElement } {
  const s = c.game.state, def = getShip(s.selectedShipId)!, v = shipView(s, def.id), stats = viewStats(v), cat = c.ui.category;
  const list = entries(s, def.id, cat);
  if (!list.some((e) => e.key === c.ui.sel)) c.ui.sel = (list.find((e) => e.here) ?? list[0])?.key ?? null;
  const sel = list.find((e) => e.key === c.ui.sel) ?? null, selDef = sel ? getPart(sel.defId)! : null;
  const slots = def.slots.filter((x) => x.category === cat), target = slots.find((x) => !v.st.loadout[x.id]) ?? slots[0];
  const preview: StatBlock | null = sel && selDef && v.owned && !sel.here && target ? computeStats(def, v.st.level, toEquipped(withPart(v, target.id, sel.defId, sel.level))) : null;
  const eq = toEquipped(v.fitted), need = BALANCE.shipXpToNext(v.st.level);

  const statRow = (k: StatKey): HTMLElement => {
    const d = preview ? preview[k] - stats[k] : 0;
    return h('div', { class: 'stat', 'data-stat': k, title: [`base ${def.base[k]}`, ...statSources(eq, k).map((x) => `${x.name} ${x.value > 0 ? '+' : ''}${x.value}`)].join('\n') },
      h('span', { class: 'lbl' }, STAT_LABEL[k]),
      h('span', { class: 'bar' }, h('i', { style: `width:${stats[k] / 10}%` }),
        d > 0 && h('i', { class: 'gain', style: `left:${stats[k] / 10}%;width:${d / 10}%` }), d < 0 && h('i', { class: 'loss', style: `left:${(stats[k] + d) / 10}%;width:${-d / 10}%` })),
      h('b', { class: 'val' }, String(stats[k])), d !== 0 && h('em', { class: d > 0 ? 'up' : 'dn' }, `${d > 0 ? '+' : ''}${d}`));
  };

  const ships = h('aside', { class: 'ships' }, ...allShips().map((sd) => {
    const sv = shipView(s, sd.id);
    return h('button', { class: `ship${sd.id === def.id ? ' sel' : ''}${sv.owned ? '' : ' locked'}`, 'data-ship': sd.id, onclick: () => exec(c, (x) => selectShip(x, sd.id)) },
      h('img', { src: c.thumbs?.ship(sv) || null, alt: '' }), h('b', {}, sd.name), h('small', {}, sv.owned ? `Nv ${sv.st.level}` : '🔒 Loja'));
  }));

  const stage = h('div', { class: 'stage' }, h('div', { class: 'shiptitle' }, h('h1', {}, def.name), h('p', {}, `Classe: ${CLASS_LABEL[def.class]}`),
    !v.owned && h('p', { class: 'warn' }, `🔒 Prévia — compre na Loja (⬡ ${fmt(def.price)}${s.player.level < def.requiredPlayerLevel ? `, piloto Nv ${def.requiredPlayerLevel}` : ''})`)));

  const statsPanel = h('aside', { class: 'panel statspanel' }, h('h2', {}, 'ESTATÍSTICAS'), ...STATS.map(statRow), h('p', { class: 'desc' }, def.description),
    h('div', { class: 'levelbox' }, h('small', {}, 'Nível da Nave'), h('div', { class: 'lv' }, h('b', {}, `Lv. ${v.st.level}`), h('span', {}, `${v.st.xp} / ${need} EXP`)),
      h('div', { class: 'xp' }, h('i', { style: `width:${Math.min(100, (v.st.xp / need) * 100)}%` }))));

  // ---- barra de personalização
  const tabs = h('div', { class: 'cats' }, ...CATEGORIES.map((k) => h('button', { class: `cat${k === cat ? ' on' : ''}`, 'data-cat': k, onclick: () => { c.ui.category = k; c.ui.sel = null; c.rerender(); } }, CATEGORY_LABEL[k])));
  const cards = h('div', { class: 'cards' }, ...list.map((e) => {
    const pd = getPart(e.defId)!, locked = !e.uid && s.player.level < pd.requiredPlayerLevel;
    return h('button', { class: `card r-${pd.rarity}${e.key === c.ui.sel ? ' sel' : ''}${e.here ? ' eq' : ''}${locked ? ' locked' : ''}`, 'data-card': e.key, onclick: () => { c.ui.sel = e.key; c.rerender(); } },
      h('img', { src: c.thumbs?.part(e.defId, def) || null, alt: '' }), h('b', {}, pd.name),
      h('small', {}, e.uid ? `Nv ${e.level}` : locked ? `🔒 Piloto Nv ${pd.requiredPlayerLevel}` : `⬡ ${fmt(pd.price)}`),
      e.here && h('span', { class: 'tag' }, 'EQUIPADA'), e.elsewhere && h('span', { class: 'tag alt' }, e.elsewhere));
  }));

  let detail: HTMLElement = h('aside', { class: 'panel detail' }, h('p', { class: 'desc' }, 'Sem peças nesta categoria.'));
  if (sel && selDef) {
    const max = partMaxLevel(selDef.rarity), cost = sel.uid ? upgradeCost(selDef, sel.level) : 0;
    const cur = slots.find((x) => sel.uid && v.st.loadout[x.id] === sel.uid);
    const acts: Child[] = [];
    if (sel.uid) {
      if (sel.here) {
        acts.push(h('button', { class: 'btn', disabled: true }, 'Equipada ✓'));
        if (cur && !cur.required) acts.push(h('button', { class: 'btn', 'data-act': 'unequip', onclick: () => exec(c, (x) => unequipPart(x, def.id, cur.id)) }, 'Desequipar'));
      } else if (sel.elsewhere) acts.push(h('button', { class: 'btn', disabled: true }, `Em uso: ${sel.elsewhere}`));
      else if (!v.owned) acts.push(h('button', { class: 'btn', disabled: true }, 'Nave bloqueada'));
      else for (const sl of slots) acts.push(h('button', { class: 'btn primary', 'data-act': 'equip', onclick: () => exec(c, (x) => equipPart(x, def.id, sl.id, sel.uid!), 'Peça equipada') }, slots.length > 1 ? `Equipar (${sl.label})` : 'Equipar'));
      acts.push(h('button', { class: 'btn gold', 'data-act': 'upgrade', disabled: sel.level >= max || s.player.credits < cost, onclick: () => exec(c, (x) => upgradePart(x, sel.uid!), 'Peça melhorada') },
        sel.level >= max ? 'Nível máximo' : `Melhorar ⬡ ${fmt(cost)}`));
    } else {
      const lock = s.player.level < selDef.requiredPlayerLevel;
      acts.push(h('button', {
        class: 'btn gold', 'data-act': 'buy', disabled: lock || s.player.credits < selDef.price, title: lock ? `Requer piloto Nv ${selDef.requiredPlayerLevel}` : '',
        onclick: () => { if (exec(c, (x) => buyPart(x, selDef.id), 'Peça comprada')) c.ui.sel = `i:${c.game.state.parts.at(-1)!.uid}`; c.rerender(); }
      },
        lock ? `🔒 Piloto Nv ${selDef.requiredPlayerLevel}` : `Comprar ⬡ ${fmt(selDef.price)}`));
    }
    detail = h('aside', { class: 'panel detail' }, h('h3', {}, selDef.name), h('div', { class: `chip r-${selDef.rarity}` }, `${RARITY_LABEL[selDef.rarity]} · Nv ${sel.level}/${max}`),
      h('p', { class: 'desc' }, selDef.description),
      ...STATS.filter((k) => selDef.profile[k]).map((k) => { const val = Math.round(partContribution(selDef, sel.level)[k]); return h('div', { class: `eff ${val > 0 ? 'up' : 'dn'}` }, h('span', {}, STAT_LABEL[k]), h('b', {}, `${val > 0 ? '+' : ''}${val}`)); }),
      selDef.effect && h('p', { class: 'fx' }, `✦ ${selDef.effect.description}`), h('div', { class: 'acts' }, ...acts));
  }

  const build = h('section', { class: 'build' }, tabs, h('div', { class: 'buildrow' }, cards, detail));
  const cta = h('footer', { class: 'cta' }, h('span', { class: 'tag-line' }, 'Personalize sua nave e leve-a à vitória!'),
    h('button', { class: 'go', disabled: true, title: 'A corrida chega na etapa 3' }, 'INICIAR CORRIDA ▸'), h('small', { class: 'soon' }, 'corrida: etapa 3'));
  return { el: h('div', { class: 'hangar' }, ships, stage, statsPanel, build, cta), stage };
}
