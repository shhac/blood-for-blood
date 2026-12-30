// What a blow leaves behind, for the renderer to lay over the liquid: waves, flying drops, gashes and chips of callus.
import { ease } from './veins.js';
import { blood, bloodNear, drops, heart, HEART, rivals, sides, views, world } from './match.js';
import { nearest } from './camera.js';

export const splashes = [];
export const spray = [];
/// Flings drops out from a place, towards `way` give or take `wide`.
export function spatter(x, y, way, wide, n, tints, fast) {
  for (let i = 0; i < n; i++) {
    const a = way + (Math.random() - 0.5) * wide, v = fast * (0.1 + 1.05 * Math.random());
    const out = 11 * Math.random();
    spray.push({ x: x + Math.cos(a) * out, y: y + Math.sin(a) * out, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.0 + 3.0 * Math.random() ** 3, age: 0, life: 0.35 + 0.3 * Math.random(), tint: tints[i % tints.length] });
  }
}
/// Blood torn loose by a smash, thrown up and back over whoever landed it, towards `way`.
export function tearUp(x, y, way, from) {
  spatter(x, y, way, 2.9, 22, [sides[from].inside], 230);
  const tongues = Array.from({ length: 11 }, (_, i) => ({ a: way + (i - 5) * 0.29 + (Math.random() - 0.5) * 0.3, long: 20 + 38 * Math.random() ** 1.4, wide: 1.7 + Math.random() * 1.5, bend: (Math.random() - 0.5) * 9, seed: Math.random() * 20 }));
  // None of them reaches past a wall.
  for (const q of tongues) { let l = 6; while (l < q.long + 7 && blood.duel_wall(world, x + Math.cos(q.a) * l, y + Math.sin(q.a) * l) < -2) l += 3; q.long = Math.min(q.long, l - 9); }
  splashes.push({ x, y, age: 0, smash: true, from, tongues });
}
/// Waves running out through the pools from a blow, and the tongues of blood a smash throws up.
export function drawSplashes(strip, disc) {
  for (const s of splashes) {
    const t = s.age / 0.45;
    if (t < 0 || t >= 1 || s.broken) continue;
    if (!s.smash) { disc(s.x, s.y, 9 + 62 * (1 - (1 - t) ** 2.4), { what: 'wave', fade: (1 - t) ** 1.2 }); continue; }
    for (const q of s.tongues) {
      if (q.long < 6) continue;
      // A thread with a bead on the end. The tip races ahead, then the root lets go and follows it.
      const tip = 7 + q.long * (1 - (1 - t) ** 2.4), root = 5 + q.long * 0.86 * t ** 1.7, ux = Math.cos(q.a), uy = Math.sin(q.a);
      strip(Array.from({ length: 15 }, (_, i) => { const k = i / 14, l = root + (tip - root) * k, off = Math.sin(k * 2.4) * q.bend * t; return [s.x + ux * l - uy * off, s.y + uy * l + ux * off]; }),
        (far, left) => { const k = far / (far + left || 1); return { half: 0.3 + q.wide * (1 - t) ** 0.6 * (1.15 * (1 - k) ** 1.3 * Math.min(1, 0.3 + far / 3) + 0.62 * Math.exp(-(((left - 2.2) / 1.9) ** 2)) + 0.12), full: q.seed, tint: sides[s.from].inside }; }, { what: 'tongue', fade: 1 - ease(0.6, 0.95, t) });
    }
  }
}
/// A bite tears their blood open. A snap rakes five long gashes back towards the jaw, and a chew leaves two
/// small ones. They well open, then the blood closes over them.
export const gashes = [];
export function maul(x, y, way, hard) {
  const foe = bloodNear(x, y, rivals) ?? nearest();
  const across = hard ? [-15, -7.5, 0, 7.5, 15] : [-3.5, 3.5], wx = Math.cos(way), wy = Math.sin(way);
  for (const off of across) {
    // The jaw's middle reaches furthest in, and drops of what it bit fly off each tooth.
    const from = hard ? 27 - off * off * 0.045 + Math.random() * 4 : 8, long = hard ? 34 - off * off * 0.05 + Math.random() * 6 : 10;
    spatter(x - wy * off, y + wx * off, way + Math.PI + off * 0.03, 1.5, hard ? 4 : 2, [sides[foe].inside], hard ? 165 : 85);
    gashes.push({ x: x - heart(foe, HEART.x), y: y - heart(foe, HEART.y), foe, way, off, from, long, wide: hard ? 3.3 + Math.random() * 0.9 : 2.0, bend: (Math.random() - 0.5) * 5, seed: Math.random() * 30, age: hard ? -0.08 : 0, life: hard ? 0.95 + Math.random() * 0.25 : 0.5 });
  }
}
export function drawGashes(strip, dt) {
  for (let i = gashes.length - 1; i >= 0; i--) {
    const g = gashes[i], k = (g.age += dt) / g.life;
    if (k >= 1 || !heart(g.foe, HEART.active)) { gashes.splice(i, 1); continue; }
    if (k <= 0) continue;
    // It's torn from the far end back, and heals from both ends in.
    const pull = 1 - (1 - Math.min(1, g.age / 0.13)) ** 2, shut = ease(0.35, 1, k), wx = Math.cos(g.way), wy = Math.sin(g.way), ox = heart(g.foe, HEART.x) + g.x, oy = heart(g.foe, HEART.y) + g.y, long = g.long * pull * (1 - 0.35 * shut);
    if (long < 2) continue;
    const points = Array.from({ length: 13 }, (_, n) => { const t = n / 12, l = g.from - g.long * 0.175 * shut - long * t, o = g.off * (1 - 0.3 * t) + Math.sin(t * Math.PI) * g.bend * 0.5; return [ox + wx * l - wy * o, oy + wy * l + wx * o]; });
    strip(points, (far, left) => { const t = far / (far + left || 1); return { half: 0.2 + g.wide * Math.sin(Math.PI * t ** 0.7) ** 0.8 * (1 - 0.75 * shut), full: g.seed, tint: sides[g.foe].inside }; }, { what: 'gash', fade: 1 - ease(0.7, 1, k) });
  }
}
/// A shot has cracked the callus round `p`, so chips of it break off the rim: most where the shot came in,
/// and from all the way round if it was the last of it.
export const flakes = [];
export function flakeOff(p, last) {
  const [px, py, , , flight, owner, cut] = views(), hx = heart(p, HEART.x), hy = heart(p, HEART.y), BINS = 40, rim = Array(BINS).fill(null);
  let ix = 0, iy = 0;
  for (let i = 0; i < drops; i++) {
    const dx = px[i] - hx, dy = py[i] - hy, d = Math.hypot(dx, dy);
    if (d > 110 || d < 1) continue;
    if (flight[i] > 0) { ix += dx / d; iy += dy / d; continue; }
    if (owner[i] !== p + 1 || cut[i] > 0) continue;
    const b = Math.floor((Math.atan2(dy, dx) / 6.2832 + 0.5) * BINS) % BINS;
    if (!rim[b] || d > rim[b].d) rim[b] = { x: px[i], y: py[i], d };
  }
  if (Math.hypot(ix, iy) < 2) { const q = nearest(); ix = heart(q, HEART.x) - hx; iy = heart(q, HEART.y) - hy; }
  const hit = Math.atan2(iy, ix);
  for (const at of rim) {
    if (!at || at.d < 14) continue;
    const way = Math.atan2(at.y - hy, at.x - hx), facing = 0.5 + 0.5 * Math.cos(way - hit), many = facing ** 3 * 1.0 + (last ? 0.38 : 0.05);
    for (let n = Math.floor(many + Math.random()); n > 0; n--) {
      const a = way + (Math.random() - 0.5) * 1.3, to = [Math.cos(a), Math.sin(a)], most = 7 + (12 + 22 * facing) * Math.random();
      // It comes down before it gets to a wall.
      let far = 0;
      while (far < most && blood.duel_wall(world, at.x + to[0] * (far + 3), at.y + to[1] * (far + 3)) < -3) far += 3;
      flakes.push({ x: at.x, y: at.y, to, far: Math.min(far, most), age: -0.05 * Math.random(), air: 0.34 + most * 0.009, stay: 0.8 + 0.7 * Math.random(), r: 2.6 + 2.6 * Math.random() ** 1.5, long: 1.1 + 0.9 * Math.random(), seed: Math.random() * 40, spin: (2 + Math.floor(Math.random() * 4)) * Math.PI });
    }
  }
}
/// They tumble through the air, drop flat, lie there a moment and sink.
export function drawFlakes(flake, dt, still) {
  for (let i = flakes.length - 1; i >= 0; i--) {
    const f = flakes[i], t = Math.min(1, Math.max(0, f.age += dt) / f.air), over = (f.age - f.air) / f.stay, go = f.far * (1 - (1 - t) ** 2);
    if (over >= 1) { flakes.splice(i, 1); continue; }
    const sunk = ease(0.55, 1, over);
    flake(f.x + f.to[0] * go, f.y + f.to[1] * go, f.r * (1 - 0.25 * sunk), { to: f.to, turn: f.spin * t * still + (1 - t) * 0.3, seed: f.seed, long: f.long, high: 9 * 4 * t * (1 - t) * still, fade: 1 - sunk });
  }
}
/// Drops in the air, slowing down as they fly.
export function drawSpray(disc, dt) {
  for (const s of spray) {
    s.age += dt;
    const k = s.age / s.life, go = (1 - Math.exp(-5 * s.age)) / 5;
    if (k < 1) disc(s.x + s.vx * go, s.y + s.vy * go, s.r * (1 - 0.45 * k), { tint: s.tint, fade: 1 - ease(0.7, 1, k), to: [s.vx, s.vy], long: 1 + 0.45 * Math.exp(-6 * s.age) });
  }
  while (spray[0]?.age > 0.7) spray.shift();
}
