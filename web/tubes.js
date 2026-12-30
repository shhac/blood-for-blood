// The proboscis, a leech's roots and everything else the renderer lays over the liquid.
import { ease, proboscis, taproot, weave } from './veins.js';
import { BACKDRAFT, isSite, LEECH, PROBOSCIS, RAM, TWIN } from './run.js';
import { calm } from './page.js';
import { blood, drops, heart, HEART, MATCH, match, PLAYING, rivals, sides, tube, views, world } from './match.js';
import { game, run, site } from './state.js';
import { pace, toScreen, toWorld, view } from './camera.js';
import { drawFlakes, drawGashes, drawSplashes, spatter, spray } from './gore.js';

/// `n + 1` even steps along a path, with its corners rounded off.
function trace(path, n) {
  const long = path.slice(1).map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1])), all = long.reduce((s, d) => s + d, 0);
  let line = Array.from({ length: n + 1 }, (_, i) => {
    let at = (all * i) / n, k = 0;
    while (k < long.length - 1 && at > long[k]) at -= long[k++];
    const t = Math.min(at / (long[k] || 1), 1);
    return path[k].map((v, a) => v + (path[k + 1][a] - v) * t);
  });
  if (path.length > 2) for (let pass = 0; pass < 6; pass++) line = line.map((v, i) => (i && i < n ? v.map((c, a) => (line[i - 1][a] + c * 2 + line[i + 1][a]) / 4) : v));
  return line;
}
/// The proboscis, from your heart to its needle: a glassy vein you can see their blood run down. It sags
/// when they swim at you, goes thin, straight and pale as it's pulled, and pinches when it's about to break.
/// `gulps` are swallows on their way down each one, and `drunkTo` how far their blood has come. `lines` is
/// where each one last lay, and `broken` the halves left in somebody.
export const gulps = { 0: [], [TWIN]: [] }, drunkTo = { 0: 0, [TWIN]: 0 }, lines = {}, broken = [];
/// It breaks at the pinch: both ends whip back, and what was in it goes everywhere.
export function breakTube(p) {
  const was = lines[p];
  if (!was) return;
  broken.push({ ...was, age: 0, p });
  const [x, y] = was.spine[Math.round(was.spine.length * 0.52)], [ax, ay] = was.spine[0], [bx, by] = was.spine.at(-1), way = Math.atan2(by - ay, bx - ax);
  spatter(x, y, way, 1.5, 9, [sides[was.foe].inside, sides[was.foe].inside, sides[0].inside], 120);
  spatter(x, y, way + Math.PI, 1.5, 9, [sides[0].inside, sides[0].inside, sides[was.foe].inside], 120);
}
/// The leech at work: roots that grow out of your blood into a rival's wherever the two of you touch.
const roots = [];
function leeches(strip, now, still, dt) {
  const leech = run.gifts[LEECH];
  if (!leech || match(MATCH.phase) !== PLAYING) { roots.length = 0; return; }
  const [px, py, , , flight, owner] = views(), unit = (a, b) => { const m = Math.hypot(a, b) || 1; return [a / m, b / m]; };
  for (let n = 0; n < 12; n++) {
    const on = blood.duel_vein(world, n, 3);
    if (on <= 0.05) { roots[n] = null; continue; }
    const foe = blood.duel_vein(world, n, 2), x = blood.duel_vein(world, n, 0), y = blood.duel_vein(world, n, 1);
    // It's as big as the blood behind it: a few drops lost in someone's pool don't grow much.
    let near = 0, mx = 0, my = 0;
    for (let i = 0; i < drops; i++) if ((owner[i] === 1 || owner[i] === TWIN + 1) && flight[i] <= 0 && Math.abs(px[i] - x) < 12 && Math.abs(py[i] - y) < 12 && blood.duel_wall(world, (px[i] + x) / 2, (py[i] + y) / 2) < 0) { near++; mx += px[i]; my += py[i]; }
    // Away from that blood and towards their heart, so it goes in and not along the edge.
    const [ax, ay] = unit(heart(foe, HEART.x) - x, heart(foe, HEART.y) - y), [bx, by] = near ? unit(x - mx / near, y - my / near) : [0, 0], to = unit(ax * 0.7 + bx, ay * 0.7 + by);
    // The front it holds on to jumps from drop to drop, so the root eases after it.
    const r = roots[n] ??= { x, y, to, long: 0, size: 0 }, soon = 1 - Math.exp(-9 * dt);
    r.x += (x - r.x) * soon; r.y += (y - r.y) * soon; r.size += (ease(2, 12, near) - r.size) * soon;
    r.to = r.to.map((v, i) => v + (to[i] - v) * soon * 0.5);
    const way = Math.atan2(r.to[1], r.to[0]) + Math.sin(n * 2.4) * 0.5, most = (17 + (n % 3) * 5) * (0.85 + 0.15 * leech);
    // It stops short of any wall in its way.
    let room = 0;
    while (room < most && blood.duel_wall(world, r.x + Math.cos(way) * (room + 2.5), r.y + Math.sin(way) * (room + 2.5)) < -2) room += 2.5;
    r.long = room < r.long ? room : r.long + (Math.min(room, most) - r.long) * soon;
    const long = r.long * on * r.size;
    if (long > 4) taproot(strip, sides[0].inside, sides[foe].inside, { x: r.x - Math.cos(way) * 9, y: r.y - Math.sin(way) * 9, way, long: long + 9, tail: 9, thick: (1.6 + 0.4 * leech) * (0.5 + 0.5 * r.size), n, now, still });
  }
}
/// Everything the renderer lays over the liquid.
export function veins(back, dt) {
  const { done, strip, disc, flake } = weave(toScreen, toWorld, view.scale, sides[0].inside), now = performance.now() / 1000, still = calm.matches ? 0 : 1;
  if (game.demo) return done();
  leeches(strip, now, still, dt);
  if (isSite(run.vessel)) site.draw(strip, disc, dt);
  drawSplashes(strip, disc);
  drawGashes(strip, dt);
  drawFlakes(flake, dt, still);
  for (const p of [0, TWIN]) {
    gulps[p] = gulps[p].map((g) => g - dt / 0.42).filter((g) => g > 0);
    const state = run.gifts[PROBOSCIS] ? tube(p, 0) : 0, latched = state === 2;
    drunkTo[p] = latched ? Math.min(1, drunkTo[p] + dt / 0.3) : state === 3 ? Math.max(0, drunkTo[p] - dt / 0.25) : 0;
    if (!state) { gulps[p].length = 0; delete lines[p]; continue; }
    const foe = tube(p, 5), strain = latched ? tube(p, 3) : 0, drift = latched ? back : 0;
    const root = [heart(p, HEART.x) - heart(p, HEART.vx) * back, heart(p, HEART.y) - heart(p, HEART.vy) * back], tip = [tube(p, 1) - heart(foe, HEART.vx) * drift, tube(p, 2) - heart(foe, HEART.vy) * drift];
    // With a bloodhound it can go round corners, so it's a path, not a line.
    let path = [root];
    for (let k = 0; k < tube(p, 7); k++) path.push([blood.duel_kink(world, p, k, 0), blood.duel_kink(world, p, k, 1)]);
    path.push(tip);
    // After a break, all you get back is your half.
    const lost = state === 3 && broken.find((b) => b.p === p && b.age < 0.6), N = 48;
    let line = trace(path, N), long = line.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - line[i][0], y - line[i][1]), 0);
    if (lost && long > lost.long * 0.52) { path = line.slice(0, Math.max(2, Math.round((N * lost.long * 0.52) / long))); line = trace(path, N); long = line.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - line[i][0], y - line[i][1]), 0); }
    if (long < 9) continue;
    const tight = Math.max(0, (strain - 0.45) / 0.55), jolt = latched ? tube(p, 6) : 0;
    const wave = Math.min(1, long / 70) * (state === 1 ? 1.6 : state === 3 ? 6 : 5 * (1 - tight) ** 1.5 + 0.3), pace = latched ? 2.6 : 15;
    const spine = line.map(([x, y], i) => {
      const t = i / N, hold = Math.sin(t * Math.PI), [ax, ay] = line[Math.max(0, i - 1)], [bx, by] = line[Math.min(N, i + 1)], m = Math.hypot(bx - ax, by - ay) || 1;
      const off = hold * (Math.sin(t * 6 - now * pace + p) * wave + still * Math.min(1, long / 90) * (Math.sin(now * 95 + t * 11) * 0.9 * tight + Math.sin(t * 11 - now * 42) * 6 * jolt * jolt));
      return [x - (by - ay) / m * off, y + (bx - ax) / m * off];
    });
    const [ex, ey] = spine[N - 3], way = Math.atan2(tip[1] - ey, tip[0] - ex), ux = Math.cos(way), uy = Math.sin(way);
    if (latched) {
      disc(...tip, 11 + Math.sin(now * 13) * 0.7, { what: 'hole' });
      // A leech puts down roots.
      const leech = run.gifts[LEECH], grown = drunkTo[p];
      for (let k = 0; leech && k < 3 + leech; k++) {
        const far = (15 + ((k * 7) % 5) * 2.4) * (0.7 + 0.2 * leech) * grown;
        if (far > 2) taproot(strip, sides[0].inside, sides[foe].inside, { x: tip[0], y: tip[1], way: way + (k - 1 - leech / 2) * 0.72, long: far, thick: 1.5, n: k + p, now, still });
      }
    }
    if (run.gifts[BACKDRAFT]) for (let i = 2; i < N - 8; i += 3) disc(...spine[i], 13, { what: 'glow', tint: [1, 0.36, 0.05], fade: 0.15 + 0.04 * Math.sin(now * 9 + i) });
    const pull = latched && run.gifts[RAM] && heart(p, HEART.vx) * ux + heart(p, HEART.vy) * uy > 14 ? 1 : 0;
    strip(spine, proboscis(sides[0].inside, sides[foe].inside, { long, tight, strain, front: drunkTo[p], gulps: gulps[p], torn: !!lost }), { tight, horn: heart(p, HEART.callus) > 0 ? 1 : 0, reel: pull });
    if (latched) lines[p] = { spine, long, foe };
  }
  for (const b of broken) {
    b.age += dt;
    // The other half springs back into whoever it's in.
    const k = Math.min(1, b.age / 0.42), from = Math.round(b.spine.length * (0.52 + 0.40 * k * k)), rest = b.spine.slice(from).reverse();
    if (k >= 1 || rest.length < 3) continue;
    const whip = rest.map(([x, y], i) => { const t = i / rest.length, off = still * Math.sin(t * 7 + b.age * 50) * 7 * (1 - k) * t; return [x + off, y - off * 0.6]; });
    strip(whip.reverse(), proboscis(sides[0].inside, sides[b.foe].inside, { long: b.long, front: 0.9 }), { fade: 1 - k ** 3 });
  }
  while (broken[0]?.age > 0.7) broken.shift();
  for (const s of spray) {
    s.age += dt;
    const k = s.age / s.life, go = (1 - Math.exp(-5 * s.age)) / 5;
    if (k < 1) disc(s.x + s.vx * go, s.y + s.vy * go, s.r * (1 - 0.45 * k), { tint: s.tint, fade: 1 - ease(0.7, 1, k), to: [s.vx, s.vy], long: 1 + 0.45 * Math.exp(-6 * s.age) });
  }
  while (spray[0]?.age > 0.7) spray.shift();
  // A splinter left in someone: a broken needle that works its way out as its time runs down.
  for (const q of rivals) {
    const left = blood.duel_barb(world, q, 0);
    if (left <= 0) continue;
    const x = blood.duel_barb(world, q, 1), y = blood.duel_barb(world, q, 2), a = Math.atan2(y - heart(q, HEART.y), x - heart(q, HEART.x)) + Math.sin(now * 21) * 0.10 * still;
    disc(x, y, 8, { what: 'hole', fade: Math.min(1, left / 0.5) });
    strip([-2, 1, 4, 7, 10, 12, 13].map((d) => [x + Math.cos(a) * d, y + Math.sin(a) * d]), (from) => ({ half: from < 14 ? 0.3 + 2.1 * (from / 14) ** 0.7 : 1.1, bone: 1 }), { fade: Math.min(1, left / 0.5) });
  }
  return done();
}
