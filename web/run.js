// A run through the vessels: what they're called, who waits in them, and which come next.
// Numbers match the constants in ../duel/vessel.blood.
import { WIDTH, HEIGHT, WALL } from './render.js';

export const BASIN = 0, HEART_VESSEL = 7;
// `skill` runs from 0 to 100. See tools/balance.ps1 for how a casual player fares in each.
export const VESSELS = [
  { name: 'Basin', skill: 45, rule: '' },
  { name: 'Drain', skill: 60, rule: 'Loose blood runs away down the hole. Keep your distance' },
  { name: 'Hourglass', skill: 65, rule: 'Blood runs to one bulb, then the glass turns' },
  { name: 'Sieve', skill: 80, rule: 'The pegs break up shots. Fire through the gaps' },
  { name: 'Centrifuge', skill: 45, rule: 'Everything flies to the rim, and shots bend with the spin' },
  { name: 'Star', skill: 80, rule: 'Blood seeps into the points. So can you, and they’re dead ends' },
  { name: 'Cradle', skill: 55, rule: 'It rocks. Let the blood come to you' },
  { name: 'Heart', skill: 62, rule: 'Every beat opens the valves. Go with the flow' },
];
// You're blood. The rivals are the other three humours, each in its own colour.
export const SIDES = [
  { name: 'You', art: 'heart-you', light: '#fff1dc', ring: '#ff4552', halo: 'rgb(40 0 6 / .75)' },
  { name: 'Black bile', art: 'heart-rival', light: '#cdb8ff', ring: '#a874ff', halo: 'rgb(120 80 230 / .38)', vial: 'linear-gradient(#5b4a86, #0c0a0f 50%)' },
  { name: 'Yellow bile', art: 'heart-yellow', light: '#ffd98a', ring: '#ffb52e', halo: 'rgb(60 28 0 / .6)', vial: 'linear-gradient(#ffd66b, #c07a08 50%, #7a4600)' },
  { name: 'Phlegm', art: 'heart-phlegm', light: '#b4e8f6', ring: '#4cc4ea', halo: 'rgb(0 28 48 / .6)', vial: 'linear-gradient(#a9dcea, #2a7a9c 50%, #0e4a66)' },
];
const TIERS = [[], [1, 2, 3], [4, 5, 6]];

/// A fresh run. `?vessel=5&carry=400` starts one part of the way along, for trying things out.
export function newRun(query) {
  const vessel = Math.min(HEART_VESSEL, Math.max(0, Number(query?.get('vessel')) || BASIN));
  const stage = vessel === HEART_VESSEL ? 3 : Math.max(0, TIERS.findIndex((t) => t.includes(vessel)));
  return { stage, vessel, carried: Number(query?.get('carry')) || 500, retry: true, again: false, path: [...[0, 1, 4].slice(0, stage), vessel], next: [] };
}
/// The vessels on offer after this one: two of three, then the Heart.
export function nextUp(run) {
  if (run.stage >= 2) return [HEART_VESSEL];
  const pool = [...TIERS[run.stage + 1]];
  pool.splice(Math.floor(Math.random() * pool.length), 1);
  return Math.random() < 0.5 ? pool : pool.reverse();
}

/// A small picture of a vessel from its grid of distances, with everyone where they'll start.
export function portrait(field, who, turned, sharp) {
  const at = (x, y) => {
    const gx = Math.min(WALL.cols - 1.01, Math.max(0, (x + WALL.pad) / WALL.pitch)), gy = Math.min(WALL.rows - 1.01, Math.max(0, (y + WALL.pad) / WALL.pitch));
    const c = Math.floor(gx), r = Math.floor(gy), fx = gx - c, fy = gy - r, i = r * WALL.cols + c;
    return (field[i] * (1 - fx) + field[i + 1] * fx) * (1 - fy) + (field[i + WALL.cols] * (1 - fx) + field[i + WALL.cols + 1] * fx) * fy;
  };
  const long = 340, short = 200, k = (Math.min(1.2, sharp * 0.4) * 320) / long, canvas = document.createElement('canvas');
  canvas.width = Math.round((turned ? short : long) * k);
  canvas.height = Math.round((turned ? long : short) * k);
  const pen = canvas.getContext('2d'), image = pen.createImageData(canvas.width, canvas.height), px = image.data;
  const place = (sx, sy) => turned ? [WIDTH + 10 - sy / k, sx / k - 10] : [sx / k - 10, sy / k - 10];
  const step = (d) => Math.max(0, Math.min(1, 0.5 - d * k));
  for (let y = 0, i = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++, i += 4) {
    const d = at(...place(x, y)), inside = step(d), rim = step(d - 8), gilt = step(Math.abs(d - 5) - 1.2);
    const lit = 0.9 - Math.max(0, Math.min(1, (d + 14) / 14)) * 0.16;
    const c = [250 * lit, 240 * lit, 226 * lit].map((v, n) => v * inside + [120, 78, 52][n] * (1 - inside));
    [212, 160, 72].forEach((v, n) => { px[i + n] = c[n] * (1 - gilt) + v * gilt; });
    px[i + 3] = 255 * rim;
  }
  pen.putImageData(image, 0, 0);
  for (const { x, y, img } of who) {
    const [sx, sy] = turned ? [(y + 10) * k, (WIDTH + 10 - x) * k] : [(x + 10) * k, (y + 10) * k], size = 46 * k;
    if (img.naturalWidth) pen.drawImage(img, sx - size / 2, sy - size / 2, size, size);
  }
  return canvas;
}
