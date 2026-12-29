// A run through the vessels: what they're called, who waits in them, and which come next.
// Numbers match the constants in ../duel/vessel.blood and ../duel/gifts.blood.
export const BASIN = 0, DRAIN = 1, CENTRIFUGE = 4, STAR = 5, CRADLE = 6, HEART_VESSEL = 7, DISH = 8;
// `skill` runs from 0 to 100. See tools/balance.ps1 for how a casual player fares in each.
export const VESSELS = [
  { name: 'Basin', skill: 45, rule: '' },
  { name: 'Drain', skill: 80, rule: 'Loose blood runs away down the hole. Keep your distance' },
  { name: 'Hourglass', skill: 45, rule: 'Blood runs to one bulb, then the glass turns' },
  { name: 'Sieve', skill: 92, rule: 'The pegs break up shots. Fire through the gaps' },
  { name: 'Centrifuge', skill: 40, rule: 'Ride the rim for speed, or cut through the drum' },
  { name: 'Star', skill: 64, rule: 'Blood gathers in the arms. When one lights up, it’s about to flush' },
  { name: 'Cradle', skill: 78, rule: 'It rocks. Let the blood come to you' },
  { name: 'Heart', skill: 36, rule: 'Every beat sweeps you through the valves. The side passages never shut' },
  { name: 'The dish', skill: 0, rule: 'Take a run at the jar you want, or shoot it' },
];
/// The ones where the view follows you. They drain through holes in the floor instead of tipping.
export const BIG = [CENTRIFUGE, STAR, HEART_VESSEL];
// What the jars hold: what one does, then what a second one changes.
export const GIFTS = [
  { name: 'Ram’s horn', art: 'relic-ram', does: ['Quicker run-ups, and smashes tear away half as much again', 'Run-ups are quicker still, and smashes tear away double'] },
  { name: 'Scab', art: 'relic-scab', does: ['You clot faster, and a full clot throws a shot back', 'You clot faster still, and throw shots back twice as often'] },
  { name: 'Leech', art: 'relic-leech', does: ['Some of the blood you knock loose swims to you', 'Twice as much of the blood you knock loose swims to you'] },
  { name: 'Splinter', art: 'relic-splinter', does: ['Full shots burst where they hit', 'Full shots burst twice as hard'] },
  { name: 'Backdraft', art: 'relic-backdraft', does: ['Shots hit harder and throw you back, hard enough to ram with', 'Shots hit harder still, and throw you back further'] },
  { name: 'Thirst', art: 'relic-thirst', does: ['You drink loose blood from further away', 'You drink loose blood from half as far away again'] },
  { name: 'Second heart', art: 'relic-second', does: ['Nearly drained, you come back once each duel', 'Nearly drained, you come back twice each duel'] },
];
export const GIFT_MOST = 2;
// You're blood. The rivals are the other three humours, each in its own colour.
export const SIDES = [
  { name: 'You', art: 'heart-you', light: '#fff1dc', ring: '#ff4552', edge: [255, 69, 82], halo: 'rgb(40 0 6 / .75)' },
  { name: 'Black bile', art: 'heart-rival', light: '#cdb8ff', ring: '#a874ff', edge: [88, 44, 190], halo: 'rgb(120 80 230 / .38)', vial: 'linear-gradient(#5b4a86, #0c0a0f 50%)' },
  { name: 'Yellow bile', art: 'heart-yellow', light: '#ffd98a', ring: '#ffb52e', edge: [236, 142, 0], halo: 'rgb(60 28 0 / .6)', vial: 'linear-gradient(#ffd66b, #c07a08 50%, #7a4600)' },
  { name: 'Phlegm', art: 'heart-phlegm', light: '#b4e8f6', ring: '#4cc4ea', edge: [18, 132, 190], halo: 'rgb(0 28 48 / .6)', vial: 'linear-gradient(#a9dcea, #2a7a9c 50%, #0e4a66)' },
];
const TIERS = [[], [1, 2, 3], [4, 5, 6]];

/// A fresh run. `?vessel=5&carry=400` starts one part of the way along, for trying things out.
/// `&gifts=0010200` hands out power-ups, one digit each.
export function newRun(query) {
  const vessel = Math.min(DISH, Math.max(0, Number(query?.get('vessel')) || BASIN));
  const stage = vessel === HEART_VESSEL ? 3 : Math.max(0, TIERS.findIndex((t) => t.includes(vessel)));
  return { stage, vessel, carried: Number(query?.get('carry')) || 500, retry: true, again: false, path: vessel === DISH ? [0] : [...[0, 1, 4].slice(0, stage), vessel], exits: [], jars: [], gifts: GIFTS.map((_, k) => Math.min(GIFT_MOST, Number(query?.get('gifts')?.[k]) || 0)) };
}
/// The vessels on offer after this one: two of three, then the Heart.
export function nextUp(run) {
  if (run.stage >= 2) return [HEART_VESSEL];
  const pool = [...TIERS[run.stage + 1]];
  pool.splice(Math.floor(Math.random() * pool.length), 1);
  return Math.random() < 0.5 ? pool : pool.reverse();
}

/// Two different power-ups you can still use.
export function twoJars(run) {
  const left = GIFTS.map((_, k) => k).filter((k) => run.gifts[k] < GIFT_MOST);
  return [0, 1].map(() => left.splice(Math.floor(Math.random() * left.length), 1)[0]);
}

/// A small picture of a vessel with everyone where they'll start. `wall` says how far a place is from the wall.
export function portrait(wall, land, who, turned, sharp) {
  // `across` and `down` are the size of the world as it's seen, with room for the rim.
  const [across, down] = (turned ? [land.high, land.wide] : [land.wide, land.high]).map((v) => v + 20);
  const k = (Math.min(1.2, sharp * 0.4) * 320) / Math.max(across, down), rim = (Math.max(across, down) / 340) * 8, canvas = document.createElement('canvas');
  canvas.width = Math.round(across * k);
  canvas.height = Math.round(down * k);
  const pen = canvas.getContext('2d'), image = pen.createImageData(canvas.width, canvas.height), px = image.data;
  const place = (sx, sy) => turned ? [land.wide + 10 - sy / k, sx / k - 10] : [sx / k - 10, sy / k - 10];
  const step = (d) => Math.max(0, Math.min(1, 0.5 - d * k));
  for (let y = 0, i = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++, i += 4) {
    const d = wall(...place(x, y)), inside = step(d), edge = step(d - rim), gilt = step(Math.abs(d - rim * 0.62) - rim * 0.15);
    const lit = 0.9 - Math.max(0, Math.min(1, (d + 14) / 14)) * 0.16;
    const c = [250 * lit, 240 * lit, 226 * lit].map((v, n) => v * inside + [120, 78, 52][n] * (1 - inside));
    [212, 160, 72].forEach((v, n) => { px[i + n] = c[n] * (1 - gilt) + v * gilt; });
    px[i + 3] = 255 * edge;
  }
  pen.putImageData(image, 0, 0);
  for (const { x, y, img } of who) {
    const [sx, sy] = turned ? [(y + 10) * k, (land.wide + 10 - x) * k] : [(x + 10) * k, (y + 10) * k], size = (46 * k * rim) / 8;
    if (img.naturalWidth) pen.drawImage(img, sx - size / 2, sy - size / 2, size, size);
  }
  return canvas;
}
