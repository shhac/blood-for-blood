// Builds the strips and discs that render.js draws over the liquid: the proboscis and everything about it.
// Places are in the world, and widths in its units.
import { VEIN_FLOATS } from './shaders.js';

/// What a strip or a disc can be. The shader in shaders.js draws each its own way.
const KINDS = { root: -1, tube: 0, drop: 1, hole: 2, glow: 3, flake: 4, gash: 5, wave: 6, tongue: 7, cut: 8, germ: 9, thread: 10, sac: 11, shard: 12, lump: 13, splinter: 14, nerve: 15, spark: 16, arm: 17 };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/// Every corner drawn this frame, one after another. It's kept from frame to frame, and only ever grows.
let corners = new Float32Array(1 << 16);
/// A fresh set. `toScreen` and `toWorld` are the page's, and `yours` is the colour of your blood.
export function weave(toScreen, toWorld, scale, yours) {
  const reach = 1.25; // A strip is drawn wider than itself, for its shadow.
  let used = 0;
  const put = (...list) => {
    if (used + list.length * VEIN_FLOATS > corners.length) { const more = new Float32Array(corners.length * 2); more.set(corners); corners = more; }
    for (const c of list) { for (let i = 0; i < VEIN_FLOATS; i++) corners[used + i] = c[i]; used += VEIN_FLOATS; }
  };
  /// A tube along `points`. `at(from, left)` says what it's like some way along, with this much of it left:
  /// `half` its width, and how `full` and `bony` it is, with the `tint` of what's inside. `what` picks one of KINDS.
  const strip = (points, at, { tight = 0, horn = 0, reel = 0, fade = 1, what = 'tube' } = {}) => {
    const seen = points.map(([x, y]) => toScreen(x, y)), n = points.length - 1, far = [0];
    for (let i = 1; i <= n; i++) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const rows = seen.map(([x, y], i) => {
      const [ax, ay] = seen[Math.max(0, i - 2)], [bx, by] = seen[Math.min(n, i + 2)], l = Math.hypot(bx - ax, by - ay) || 1;
      const nx = -(by - ay) / l, ny = (bx - ax) / l, { half, full = 0, bone = 0, tint = yours } = at(far[i], far[n] - far[i]);
      return [-reach, reach].map((s) => {
        const px = x + nx * half * s * scale, py = y + ny * half * s * scale;
        return [px, py, ...toWorld(px, py), s, far[i], nx, ny, full, bone, tight, horn, KINDS[what], reel, fade, half, ...tint];
      });
    });
    for (let i = 0; i < n; i++) { const [a, b] = rows[i], [c, d] = rows[i + 1]; put(a, b, c, c, b, d); }
  };
  /// A drop, which can be `long` in the direction it's going, a 'hole' in somebody's
  /// blood, a 'glow', or a 'wave' running out through whatever's there. `high` lifts it off its shadow.
  const disc = (x, y, r, { tint = yours, fade = 1, what = 'drop', to = [1, 0], long = 1, seed = 0, life = 0, high = 0 } = {}) => {
    const [cx, cy] = toScreen(x, y), [tx, ty] = toScreen(x + to[0], y + to[1]), l = Math.hypot(tx - cx, ty - cy) || 1, ax = (tx - cx) / l, ay = (ty - cy) / l;
    const corner = ([u, v]) => { const a = u * r * scale * long, b = (v * r * scale) / Math.sqrt(long), px = cx + ax * a - ay * b, py = cy + ay * a + ax * b; return [px, py, ...toWorld(px, py), u, v, ax, ay, seed, life, 0, high, KINDS[what], 0, fade, r, ...tint]; };
    const [a, b, c, d] = [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].map(corner);
    put(a, b, c, c, b, d);
  };
  /// A chip of horn, turning over about the line across `to`. `seed` cuts its shape, `long` stretches it along
  /// that line, and `high` is how far up it is.
  const flake = (x, y, r, { to, turn, seed, long = 1, high = 0, fade = 1 }) => {
    const [cx, cy] = toScreen(x, y), [tx, ty] = toScreen(x + to[0], y + to[1]), l = Math.hypot(tx - cx, ty - cy) || 1, ax = (tx - cx) / l, ay = (ty - cy) / l, c = Math.cos(turn), s = Math.sin(turn);
    // Edge on, it still has some thickness to it.
    const flat = Math.max(Math.abs(c), 0.16) * r * scale, up = high * 1.3 * scale;
    const [a, b, d, e] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => { const px = cx + ax * u * flat - ay * v * r * long * scale, py = cy + ay * u * flat + ax * v * r * long * scale - up; return [px, py, ...toWorld(px, py), u, v, ax, ay, seed, c, s, high, KINDS.flake, 0, fade, r, 0, 0, 0]; });
    put(a, b, d, d, b, e);
  };
  return { flake, done: () => corners.subarray(0, used), strip, disc };
}

/// How long the needle on the end of a tube this long is.
const needle = (long) => Math.min(18, long * 0.34);
/// A tube from your heart, or your twin's, to its needle. `front` is how far their blood has come down it, from 0 to 1, and
/// `gulps` are the places along it of swallows on their way. A `torn` one has lost its needle.
export function proboscis(yours, theirs, { long, tight = 0, strain = 0, front = 0, gulps = [], torn = false }) {
  // However short the tube, a gulp is a bead in it and not a thorn.
  const tip = torn ? 0 : needle(long), swell = Math.max(0.05, 5.5 / long);
  return (from, left) => {
    const t = from / (long || 1);
    if (left < tip) return { half: 2.5 * (left / tip) ** 0.72 + 0.12, bone: 1, full: 0 };
    const gulp = gulps.reduce((s, g) => s + Math.exp(-(((t - g) / swell) ** 2)), 0), wide = (6.0 - 1.0 * t) * (1.12 - 0.40 * tight) + 2.6 * Math.min(gulp, 1.2) * Math.min(1, long / 75);
    // It pinches in the middle just before it breaks.
    const pinch = 1 - 0.66 * ease(0.70, 1, strain) * Math.exp(-(((t - 0.52) / 0.10) ** 2)), joint = ease(tip, tip + 9, left);
    const half = (torn ? wide * (0.25 + 0.75 * ease(0, 9, left)) : 2.7 + (wide - 2.7) * joint) * pinch;
    return { half, full: 1 - t <= front ? Math.min(0.88, 0.60 + 0.28 * gulp) : 0, tint: mix(yours, theirs, ease(0.02, 0.34, t)) };
  };
}

/// Where a leech's root runs from the edge of your blood: a stem and the forks off it, each with how far along
/// the whole root it starts. `n` makes each one its own shape, and `now` keeps them creeping about.
function branches(x, y, way, long, tail, n, now) {
  const run = (sx, sy, a, l, phase) => Array.from({ length: 11 }, (_, i) => {
    const t = i / 10, off = (Math.sin(t * 4.2 + phase + now * 1.5) * 0.15 + Math.sin(t * 9 + phase * 2.3 - now * 1.1) * 0.045) * t * l;
    return [sx + Math.cos(a) * l * t - Math.sin(a) * off, sy + Math.sin(a) * l * t + Math.cos(a) * off];
  });
  const stem = run(x, y, way, long, n * 1.7), hand = n % 2 ? 1 : -1;
  const fork = (from, before, l, at, turn, share, k) => ({ line: run(...from[at], way + turn * hand, l * share, n * 2.9 + k), before: before + (l * at) / 10, long: l * share, thick: share });
  // The forks come off past the tail.
  const past = (t) => Math.round(10 * (tail / long + t * (1 - tail / long)));
  const one = fork(stem, 0, long, past(0.35), 0.80, 0.56 * (1 - tail / long * 0.6), 1), two = fork(stem, 0, long, past(0.6), -0.72, 0.46 * (1 - tail / long * 0.6), 2), twig = fork(one.line, one.before, one.long, 5, 0.15, 0.55, 3);
  // The stem goes last, to cover where the others join it.
  return [{ ...twig, thick: 0.34 }, one, two, { line: stem, before: 0, long, thick: 1 }];
}
/// A leech's root of `yours`, drinking `theirs`, with this much `tail` back in your own blood: a bead of it runs in from every tip at once, back to where the root starts.
export function taproot(strip, yours, theirs, { x, y, way, long, thick, n, now, tail = 0, fade = 1, still = 1 }) {
  const bead = long * 1.12 * (1 - ((now * 1.1 + n * 0.37) % 1));
  for (const b of branches(x, y, way, long, tail, n, now * still)) {
    strip(b.line, (from, left) => {
      const gulp = still * Math.exp(-(((b.before + from - bead) / 2.4) ** 2)), girth = thick * b.thick ** 0.6;
      // Fat where it leaves your blood, down to a hair at the tip, and round behind.
      return { half: 0.22 + girth * (left / (from + left || 1)) ** 0.75 * (1 + 0.5 * gulp) * (b.before ? 1 : Math.sqrt(ease(-0.4, 5, from))) + (b.before ? 0 : thick * 0.6 * Math.exp(-(((from - tail) / 3) ** 2))), full: 0.95, tint: mix(yours.map((v) => Math.min(1, v * 1.25 + 0.02)), theirs, 0.9 * gulp) };
    }, { what: 'root', fade });
  }
}
