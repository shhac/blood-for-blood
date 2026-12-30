// Writes the title as a height map of liquid, which the renderer then lights like any other blood:
// your red in the red channel, the rival's black in green, and blood that's nobody's in blue.
import { WIDTH, HEIGHT } from './shaders.js';

const FINE = 3, W = WIDTH * FINE, H = HEIGHT * FINE;
const FONT = '"Bodoni Moda", "Bodoni MT", Didot, Georgia, serif';
export const fontReady = () => document.fonts.load(`italic 700 80px "Bodoni Moda"`, 'Blood for').catch(() => {});

// Sizes and places are in basin units as you see them. `below` is where the page's own text can start.
const LAYOUTS = {
  poster: { below: 131, words: [['Blood', 24, 60, 158, 0], ['for', 194, 60, 40, 0], ['Blood', 296, 118, 158, 1]] },
  banner: { below: 78, words: [['Blood', 20, 62, 116, 0], ['for', 142, 62, 34, 0], ['Blood', 300, 62, 116, 1]] },
  tall: { below: 186, words: [['Blood', 14, 76, 140, 0], ['for', 68, 108, 42, 0], ['Blood', 166, 162, 140, 1]] },
};
// Splashes around each word: x and y from its middle, then size.
const SPLASHES = [
  [[-0.56, 0.30, 2.6], [-0.60, 0.42, 1.5], [-0.30, 0.50, 1.8], [0.10, -0.62, 1.4], [0.18, 0.44, 1.2]],
  [],
  [[0.55, -0.34, 2.4], [0.60, -0.20, 1.4], [0.24, 0.46, 2.0], [0.30, 0.56, 1.2], [-0.42, 0.44, 1.5]],
];

/// Distance to the edge of the drawn shape, positive inside it. Two sweeps each way are close enough.
function edgeDistance(alpha, W, H) {
  const run = (inside) => {
    const d = new Float32Array(W * H);
    for (let i = 0; i < d.length; i++) {
      // Half-covered pixels say how far through them the edge runs, which keeps slopes from stepping.
      const a = alpha[i * 4 + 3] / 255 - 0.5, v = inside ? a : -a;
      d[i] = v >= 0.5 ? 1e4 : Math.max(0, v);
    }
    const near = (i, j, step) => { const v = d[j] + step; if (v < d[i]) d[i] = v; };
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) { near(i, i - 1, 1); near(i, i - W, 1); near(i, i - W - 1, 1.414); near(i, i - W + 1, 1.414); }
    for (let y = H - 2; y > 0; y--) for (let x = W - 2, i = y * W + x; x > 0; x--, i--) { near(i, i + 1, 1); near(i, i + W, 1); near(i, i + W + 1, 1.414); near(i, i + W - 1, 1.414); }
    return d;
  };
  const inside = run(true), outside = run(false);
  for (let i = 0; i < inside.length; i++) inside[i] = (inside[i] - outside[i]) / FINE;
  return inside;
}
function soften(map, W, H, reach) {
  const across = (from, to, count, length, step, stride) => {
    for (let n = 0; n < count; n++) {
      const start = n * stride, at = (k) => from[start + Math.max(0, Math.min(length - 1, k)) * step];
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += at(k);
      for (let k = 0; k < length; k++) { to[start + k * step] = sum / (reach * 2 + 1); sum += at(k + reach + 1) - at(k - reach); }
    }
  };
  const other = new Float32Array(map.length);
  for (let i = 0; i < 2; i++) { across(map, other, H, W, 1, W); across(other, map, W, H, W, 1); }
}

export function writeTitle(turned, short) {
  const { below, words } = turned ? LAYOUTS.tall : short ? LAYOUTS.banner : LAYOUTS.poster;
  const page = document.createElement('canvas');
  page.width = W;
  page.height = H;
  const ink = page.getContext('2d', { willReadFrequently: true });
  const data = new Float32Array(W * H * 4), hearts = [];
  words.forEach(([text, x, y, wide, fromRight], n) => {
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, W, H);
    // On a tall screen the basin is turned, so the writing turns with it.
    if (turned) ink.setTransform(0, FINE, -FINE, 0, W, 0); else ink.setTransform(FINE, 0, 0, FINE, 0, 0);
    ink.font = `italic 700 100px ${FONT}`;
    const size = (100 * wide) / ink.measureText(text).width;
    ink.font = `italic 700 ${size}px ${FONT}`;
    ink.textAlign = fromRight ? 'right' : 'left';
    ink.lineJoin = 'round';
    // Liquid can't hold a hairline, so thin strokes get some body.
    ink.lineWidth = 1.5;
    ink.fillText(text, x, y);
    ink.strokeText(text, x, y);
    const mx = x + (fromRight ? -wide / 2 : wide / 2), my = y - size * 0.34;
    for (const [dx, dy, r] of SPLASHES[n]) {
      const sx = mx + dx * wide;
      if (sx < 12 || sx > (turned ? HEIGHT : WIDTH) - 12) continue;
      ink.beginPath(); ink.arc(sx, my + dy * size, (r * wide) / 140, 0, 7); ink.fill();
    }
    if (n !== 1) hearts.push(turned ? [WIDTH - my, mx] : [mx, my]);
    // Only the patch the word covers needs working out.
    const left = (fromRight ? x - wide : x) - 26, top = y - size * 1.05, wideBox = wide + 52, highBox = size * 1.45;
    const box = turned ? [WIDTH - top - highBox, left, highBox, wideBox] : [left, top, wideBox, highBox];
    const x0 = Math.max(0, Math.floor(box[0] * FINE)), y0 = Math.max(0, Math.floor(box[1] * FINE));
    const w = Math.min(W, Math.ceil((box[0] + box[2]) * FINE)) - x0, h = Math.min(H, Math.ceil((box[1] + box[3]) * FINE)) - y0;
    const depth = edgeDistance(ink.getImageData(x0, y0, w, h).data, w, h);
    soften(depth, w, h, 2);
    // Steep at the lip and nearly flat on top, as a puddle is.
    for (let i = 0; i < depth.length; i++) depth[i] = depth[i] > 0 ? 0.62 + 1.9 * (1 - Math.exp(-depth[i] / 1.5)) : Math.max(0, 0.62 + depth[i] * 0.9);
    soften(depth, w, h, 2);
    const channel = n === 0 ? 0 : n === 1 ? 2 : 1;
    for (let i = 0; i < depth.length; i++) data[((y0 + Math.floor(i / w)) * W + x0 + (i % w)) * 4 + channel] += depth[i];
  });
  return { data, w: W, h: H, hearts, below };
}
