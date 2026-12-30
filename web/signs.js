// The signs over the ways out of a vessel and over the jars.
import { DISH, GIFTS, portrait, THICK, VESSELS } from './run.js';
import { $, touchy } from './page.js';
import { blood, HEART, MATCH, match, sides, spare, survey, views, world } from './match.js';
import { game, run } from './state.js';
import { camera, dpr, fromMiddle, toScreen, view } from './camera.js';
import { portraits } from './art.js';

/// A sign over each spout: what the next vessel looks like, and who's waiting in it.
export function offerSpouts() {
  const u = view.scale / dpr, apart = view.turned ? 42 : 62, two = run.exits.length > 1, floor = match(MATCH.holes) > 0;
  $('spouts').replaceChildren(...run.exits.map(({ to: v, thick }, n) => {
    if (thick || v === DISH) {
      const [art, name, rule] = thick ? ['thick', 'Thick blood', `No jar. ${THICK.does}`] : ['jar', 'The jars', 'Break one. Its power lasts the whole run'];
      const picture = new Image(), el = card(n, name, rule);
      picture.src = thick ? 'art/thick.svg' : `art/${art}.webp`;
      picture.alt = '';
      el.classList.add('way');
      el.prepend(picture);
      if (floor) { el.classList.add('hole'); el.style.width = `${Math.min(170, innerWidth * 0.36)}px`; return el; }
      const [x, y] = fromMiddle(0, view.turned ? -58 : -30);
      Object.assign(el.style, { left: `${x / dpr}px`, top: `${y / dpr}px`, width: `${(view.turned ? 84 : 96) * u}px` });
      return el;
    }
    blood.duel_start(spare, 1, v, run.carried, 50, view.turned ? 1 : 0, 0, 0);
    views();
    const { land: size } = survey(spare);
    const who = sides.map((_, p) => p).filter((p) => blood.duel_heart(spare, p, HEART.active)).map((p) => ({ x: blood.duel_heart(spare, p, HEART.x), y: blood.duel_heart(spare, p, HEART.y), img: portraits(p)[0] }));
    const picture = portrait((x, y) => blood.duel_wall(spare, x, y), size, who, view.turned, 2 * dpr), el = card(n, VESSELS[v].name, VESSELS[v].rule);
    const [x, y] = fromMiddle(two ? (n ? apart : -apart) : 0, view.turned ? -78 : -36);
    el.style.left = `${x / dpr}px`;
    el.style.top = `${y / dpr}px`;
    el.style.width = `${(view.turned ? 76 : 112) * u}px`;
    el.prepend(picture);
    return el;
  }));
  placeSigns();
}
/// A sign you can tap to be taken there.
function card(n, title, text) {
  const el = document.createElement('button'), name = document.createElement('b'), rule = document.createElement('small');
  name.textContent = title;
  rule.textContent = text;
  el.type = 'button';
  el.className = 'spout';
  el.append(name, rule);
  el.onclick = () => { game.going = n + 1; for (const other of $('spouts').children) other.classList.toggle('picked', other === el); };
  return el;
}
/// Signs over holes in the floor stay with them. While a hole is off screen, its sign waits at the edge
/// and points the way.
export function placeSigns() {
  if (!match(MATCH.holes)) return;
  [...$('spouts').children].forEach((el, n) => {
    const at = toScreen(blood.duel_hole(world, n, 0), blood.duel_hole(world, n, 1)).map((v) => v / dpr), w = el.offsetWidth / 2, h = el.offsetHeight / 2;
    const lift = (20 * view.scale) / dpr + h + 12, low = innerHeight - (view.turned && touchy.matches ? 172 : 66) - h, high = camera.top / dpr + h + 6;
    const x = Math.max(w + 28, Math.min(innerWidth - w - 28, at[0])), y = Math.max(high, Math.min(low, at[1] - lift)), off = Math.hypot(x - at[0], y + lift - at[1]) > 30;
    el.classList.toggle('far', off);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    const way = Math.atan2(at[1] - y, at[0] - x);
    el.style.setProperty('--way', `${way}rad`);
    el.style.setProperty('--reach', `${Math.min(w / Math.abs(Math.cos(way)), h / Math.abs(Math.sin(way))) + 13}px`);
  });
}
/// A sign over each jar: what's in it, and what it does for you now.
export function offerJars() {
  const u = view.scale / dpr;
  game.going = 0;
  $('spouts').replaceChildren(...run.jars.map((kind, n) => {
    const { name, does } = GIFTS[kind], had = run.gifts[kind], el = card(n, name, does[had]);
    el.classList.add('label');
    if (had) el.classList.add('twice');
    const [x, y] = fromMiddle((n ? 1 : -1) * (view.turned ? 42 : 62), view.turned ? -49 : -38);
    Object.assign(el.style, { left: `${x / dpr}px`, top: `${y / dpr}px`, width: `${(view.turned ? 80 : 92) * u}px` });
    return el;
  }));
}
