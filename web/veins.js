// Builds the strips and discs that render.js draws over the liquid: the proboscis and everything about it.
// Places are in the world, and widths in its units.
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/// The colour of each side's blood inside a tube: yours, the three rivals' and your twin's.
export const INSIDE = [[0.62, 0.015, 0.04], [0.10, 0.065, 0.19], [0.95, 0.53, 0.03], [0.07, 0.46, 0.68], [0.62, 0.015, 0.04]];

/// A fresh set. `toScreen` and `toWorld` are the page's.
export function weave(toScreen, toWorld, scale) {
  const reach = 1.25; // A strip is drawn wider than itself, for its shadow.
  const out = [];
  /// A tube along `points`. `at(from, left)` says what it's like some way along, with this much of it left:
  /// `half` its width, and how `full` and `bony` it is, with the `tint` of what's inside.
  const strip = (points, at, { tight = 0, horn = 0, reel = 0, fade = 1, kind = 0 } = {}) => {
    const seen = points.map(([x, y]) => toScreen(x, y)), n = points.length - 1, far = [0];
    for (let i = 1; i <= n; i++) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const rows = seen.map(([x, y], i) => {
      const [ax, ay] = seen[Math.max(0, i - 2)], [bx, by] = seen[Math.min(n, i + 2)], l = Math.hypot(bx - ax, by - ay) || 1;
      const nx = -(by - ay) / l, ny = (bx - ax) / l, { half, full = 0, bone = 0, tint = INSIDE[0] } = at(far[i], far[n] - far[i]);
      return [-reach, reach].map((s) => {
        const px = x + nx * half * s * scale, py = y + ny * half * s * scale;
        return [px, py, ...toWorld(px, py), s, far[i], nx, ny, full, bone, tight, horn, kind, reel, fade, half, ...tint];
      });
    });
    for (let i = 0; i < n; i++) { const [a, b] = rows[i], [c, d] = rows[i + 1]; out.push(...a, ...b, ...c, ...c, ...b, ...d); }
  };
  /// A drop, which can be `long` in the direction it's going, a 'hole' in somebody's blood, or a 'glow'.
  const disc = (x, y, r, { tint = INSIDE[0], fade = 1, what = 'drop', to = [1, 0], long = 1 } = {}) => {
    const [cx, cy] = toScreen(x, y), [tx, ty] = toScreen(x + to[0], y + to[1]), l = Math.hypot(tx - cx, ty - cy) || 1, ax = (tx - cx) / l, ay = (ty - cy) / l, kind = { drop: 1, hole: 2, glow: 3 }[what];
    const corner = ([u, v]) => { const a = u * r * scale * long, b = (v * r * scale) / Math.sqrt(long), px = cx + ax * a - ay * b, py = cy + ay * a + ax * b; return [px, py, ...toWorld(px, py), u, v, ax, ay, 0, 0, 0, 0, kind, 0, fade, r, ...tint]; };
    const [a, b, c, d] = [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].map(corner);
    out.push(...a, ...b, ...c, ...c, ...b, ...d);
  };
  return { out, strip, disc };
}

/// How long the needle on the end of a tube this long is.
const needle = (long) => Math.min(18, long * 0.34);
/// A tube from a heart to its needle. `front` is how far their blood has come down it, from 0 to 1, and
/// `gulps` are the places along it of swallows on their way. A `torn` one has lost its needle.
export function proboscis(theirs, { long, tight = 0, strain = 0, front = 0, gulps = [], torn = false }) {
  // However short the tube, a gulp is a bead in it and not a thorn.
  const tip = torn ? 0 : needle(long), swell = Math.max(0.05, 5.5 / long);
  return (from, left) => {
    const t = from / (long || 1);
    if (left < tip) return { half: 2.5 * (left / tip) ** 0.72 + 0.12, bone: 1, full: 0 };
    const gulp = gulps.reduce((s, g) => s + Math.exp(-(((t - g) / swell) ** 2)), 0), wide = (6.0 - 1.0 * t) * (1.12 - 0.40 * tight) + 2.6 * Math.min(gulp, 1.2) * Math.min(1, long / 75);
    // It pinches in the middle just before it breaks.
    const pinch = 1 - 0.66 * ease(0.70, 1, strain) * Math.exp(-(((t - 0.52) / 0.10) ** 2)), joint = ease(tip, tip + 9, left);
    const half = (torn ? wide * (0.25 + 0.75 * ease(0, 9, left)) : 2.7 + (wide - 2.7) * joint) * pinch;
    return { half, full: 1 - t <= front ? Math.min(0.88, 0.60 + 0.28 * gulp) : 0, tint: mix(INSIDE[0], theirs, ease(0.02, 0.34, t)) };
  };
}
