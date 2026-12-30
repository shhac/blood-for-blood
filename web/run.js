// A run through the vessels: what they're called, who waits in them, and which come next.
// Numbers match the constants in ../duel/vessel.blood and ../duel/gifts.blood.
import { recallAll, remember } from './memory.js';

export const SKIN = 11, BONE = 12, LUNGS = 13, ARTERY = 14, STOMACH = 15, EYE = 16, BRAIN = 17, BASIN = 0, DRAIN = 1, CENTRIFUGE = 4, STAR = 5, CRADLE = 6, HEART_VESSEL = 7, DISH = 8, SYRINGE = 9, WOUND = 10;
// `skill` runs from 0 to 100. See tools/balance.ps1 for how a casual player fares in each. Heal a site in fewer than
// `gold` seconds and it turns gold on the body.
export const VESSELS = [
  { name: 'Basin', skill: 40, rule: '' },
  { name: 'Drain', skill: 80, rule: 'Stay clear. The hole drains your blood too' },
  { name: 'Hourglass', skill: 45, rule: 'Blood runs to one bulb, then back again' },
  { name: 'Sieve', skill: 92, rule: 'The pegs break up shots. Fire through the gaps' },
  { name: 'Centrifuge', skill: 40, rule: 'Ride the rim for speed. Shots curve' },
  { name: 'Star', skill: 64, rule: 'Blood pools in the arms. Lit arms flush it out' },
  { name: 'Cradle', skill: 72, rule: 'It rocks. Let the blood come to you' },
  { name: 'Heart', skill: 70, rule: 'Valves open on the beat. The outer passages stay open' },
  { name: 'The dish', skill: 0, rule: 'Smash or shoot a jar to keep what’s inside' },
  { name: 'Syringe', skill: 65, rule: 'The plunger closes in. Mind the needle' },
  { name: 'Wound', skill: 60, rule: 'Spilled blood sets hard. Shoot through it' },
  { name: 'Skin', skill: 0, gold: 22, rule: 'Sew up both cuts before the germs get in' },
  { name: 'Bone', skill: 0, gold: 26, rule: 'Put the pieces back before the germs get in' },
  { name: 'Lungs', skill: 0, gold: 26, rule: 'Fill the air sacs before the germs get in' },
  { name: 'Artery', skill: 0, gold: 22, rule: 'Smash the lumps before the germs get in' },
  { name: 'Stomach', skill: 0, gold: 20, rule: 'Cover the raw patches before the germs get in' },
  { name: 'Eye', skill: 0, gold: 18, rule: 'Pull out the splinters before the germs get in' },
  { name: 'Brain', skill: 0, gold: 20, rule: 'Light every nerve before the germs get in' },
];
/// The sites of the body, in the order you visit them.
export const SITES = [SKIN, BONE, LUNGS, ARTERY, STOMACH, EYE, BRAIN], isSite = (v) => SITES.includes(v);
/// The ones where the view follows you. They drain through holes in the floor instead of tipping.
export const BIG = [CENTRIFUGE, STAR, HEART_VESSEL, WOUND];
// What the jars hold: what one does, then what having two does. `lunge` and `bite` are the same for whoever has a
// proboscis or teeth in place of a shot. Rivals only ever bring the ones with `theirs`.
export const GIFTS = [
  { name: 'Ram’s horn', art: 'relic-ram', does: ['Faster run-ups. Smashes steal 15%, not 10%', 'Even faster run-ups. Smashes steal 20%, not 15%'], theirs: 'it gets up to speed sooner and its smashes steal more' },
  { name: 'Scab', art: 'relic-scab', does: ['Clot faster. A full clot throws a shot back', 'Clot even faster, and throw shots back twice as often'] },
  { name: 'Tithe', art: 'relic-tithe', does: ['A share of the blood you knock loose swims to you', 'Twice the share of blood you knock loose swims to you'], lunge: ['Extra blood leaks to you while you’re stuck in', 'Twice as much extra blood leaks to you while you’re stuck in'], theirs: 'some of the blood it knocks loose swims to it' },
  { name: 'Splinter', art: 'relic-splinter', does: ['Full charges knock extra blood loose', 'Full charges knock even more blood loose'], lunge: ['If it breaks, the tip stays in and keeps them bleeding', 'If it breaks, the tip keeps them bleeding twice as long'], bite: ['Snaps leave a fang in that keeps them bleeding', 'The fang you leave in keeps them bleeding twice as long'] },
  { name: 'Backdraft', art: 'relic-backdraft', does: ['Harder shots, with enough recoil to smash with', 'Even harder shots, and even more recoil'], lunge: ['Drag whoever you’re stuck in about more easily', 'Drag whoever you’re stuck in about even more easily'], bite: ['Snaps throw you further and bite harder', 'Snaps throw you even further and bite even harder'], theirs: 'its shots hit harder and throw it back further' },
  { name: 'Thirst', art: 'relic-thirst', does: ['Soak up loose blood from 25% further away', 'Soak up loose blood from 50% further away'], theirs: 'it soaks up loose blood from 25% further away' },
  { name: 'Second heart', art: 'relic-second', does: ['Down to 40 drops, it pulls 150 back. Once a duel', 'Down to 40 drops, it pulls 150 back. Twice a duel'] },
  { name: 'Callus', art: 'relic-callus', does: ['After a shot hurts you, the next takes a third less', 'After a shot hurts you, the next two take a third less'] },
  { name: 'Leech', art: 'relic-leech', does: ['Drink from any pool you’re touching', 'Drink twice as fast from any pool you’re touching'] },
  { name: 'Twin', art: 'relic-twin', does: ['Split into two hearts that share a score. The other fights for you', 'Your other heart fights much better'] },
  { name: 'Proboscis', art: 'relic-proboscis', does: ['Lunge instead of shooting. Stay stuck in to drink, and drag them about', 'Drink faster, with a grip twice as hard to shake'], bite: ['Lunge instead of snapping. Stay stuck in to drink, and drag them about', 'Drink faster, with a grip twice as hard to shake'] },
  { name: 'Bloodhound', art: 'relic-bloodhound', does: ['Your shots bend towards a heart near their path', 'Your shots bend twice as hard towards a heart'], lunge: ['Your lunges bend towards a heart, and go round corners without breaking', 'Your lunges bend twice as hard, and go round corners without breaking'], bite: ['Your jaw turns towards hearts by itself', 'Your jaw turns towards hearts from twice as far away'] },
  { name: 'Acid', art: 'relic-acid', does: ['Leave a trail of acid that burns rivals’ blood loose', 'Your acid burns harder and lasts longer'] },
  { name: 'Teeth', art: 'relic-teeth', does: ['Bite instead of shooting. Your fangs grow where you aim, and eat whoever they touch', 'A wider jaw, with bites a third as big again'], lunge: ['Fangs eat whoever touches you, and your lunge bites as it goes in', 'A wider jaw, with bites a third as big again'] },
];
const GIFT_MOST = 2;
export const RAM = 0, BACKDRAFT = 4, LEECH = 8, PROBOSCIS = 10, HOUND = 11, ACID = 12, TEETH = 13;
/// What having `n` of a power-up does for whoever has these `gifts`.
export function whatItDoes(kind, n, gifts) {
  const { does, lunge = does, bite = does } = GIFTS[kind];
  return (kind !== PROBOSCIS && gifts[PROBOSCIS] ? lunge : kind !== TEETH && gifts[TEETH] ? bite : does)[n - 1];
}
/// Your second heart's place in the duel, after you and the three rivals. Only the Twin jar gives you one.
export const TWIN = 4;
// What you get if you leave the jars alone. `worth` is the same as THICK_WORTH in ../duel/gifts.blood.
export const THICK = { worth: 1.15, does: 'Your blood counts for 15% more and is harder to knock loose' };
// The four humours, numbered as in ../duel/humour.blood. You start as blood and the rivals are the other
// three, until you've opened one of those to play as. `hint` is said to whoever is playing as it, and `inside` is
// its colour inside a tube.
export const HUMOURS = [
  { name: 'Blood', art: 'heart-you', does: 'Good at everything, best at nothing', hint: '', light: '#ffb9b4', ring: '#ff4552', edge: [255, 69, 82], inside: [0.62, 0.015, 0.04], halo: 'rgb(40 0 6 / .75)', vial: 'linear-gradient(#ff5562, #d0142a 45%, #8d0013)' },
  { name: 'Black bile', art: 'heart-rival', does: 'Hard to hurt, and its smashes steal more. Swims slowly', hint: 'You’re hard to hurt but slow. Smash into them', light: '#cdb8ff', ring: '#a874ff', edge: [88, 44, 190], inside: [0.10, 0.065, 0.19], halo: 'rgb(120 80 230 / .38)', vial: 'linear-gradient(#5b4a86, #0c0a0f 50%)' },
  { name: 'Yellow bile', art: 'heart-yellow', does: 'Charges faster and hits harder. Bleeds more when it’s hit', hint: 'You charge fast and hit hard, but bleed easily', light: '#ffd98a', ring: '#ffb52e', edge: [236, 142, 0], inside: [0.95, 0.53, 0.03], halo: 'rgb(60 28 0 / .6)', vial: 'linear-gradient(#ffd66b, #c07a08 50%, #7a4600)' },
  { name: 'Phlegm', art: 'heart-phlegm', does: 'Soaks up loose blood from further away. Weaker shots', hint: 'You soak up blood from further away, but your shots are weaker', light: '#b4e8f6', ring: '#4cc4ea', edge: [18, 132, 190], inside: [0.07, 0.46, 0.68], halo: 'rgb(0 28 48 / .6)', vial: 'linear-gradient(#a9dcea, #2a7a9c 50%, #0e4a66)' },
];
export const RED = 0;
/// The order they open in. Every win opens one more.
const OPENS = [RED, 2, 3, 1];
/// Who's who when you're this humour: you, the three rivals and your twin. Blood takes the place you left.
export const cast = (you) => [
  { ...HUMOURS[you], kind: you, name: 'You', light: '#fff1dc' },
  ...[1, 2, 3].map((p) => p === you ? RED : p).map((kind) => ({ ...HUMOURS[kind], kind })),
  { ...HUMOURS[you], kind: you, name: 'Your twin' },
];
const SMALL = [DRAIN, 2, 3, SYRINGE], WIDE = [CENTRIFUGE, STAR, CRADLE, WOUND];
/// Where each duel can happen: the Basin, one rival, two rivals twice over, then the Heart.
export const TIERS = [[BASIN], SMALL, WIDE, WIDE, [HEART_VESSEL]], LAST = TIERS.length - 1;

/// Everywhere a mode can take you, soonest first, starting with the dish in Bad Blood.
export const ahead = (mode) => mode === 'body' ? SITES : [DISH, ...new Set(TIERS.flat())];

/// What you've done on a run so far. `drained` is whether you ended the last duel by leaving nobody else in it.
export const noDeeds = () => ({ hearts: 0, smashes: 0, seconds: 0, shots: 0, lost: 0, drained: false });
/// Harder ways to win a run. Each reads on from "a win with".
export const FEATS = [
  { name: 'no shots fired', did: (run) => !run.did.shots },
  { name: 'no jars broken', did: (run) => run.gifts.every((n) => !n) },
  { name: 'no duels lost', did: (run) => !run.did.lost },
  { name: 'nobody left standing', did: (run) => run.did.drained },
  { name: 'less than five minutes gone', did: (run) => run.did.seconds < 300 },
];
/// A fresh run. `?vessel=5&carry=400` starts one part of the way along, for trying things out.
/// `&gifts=00102000000000` hands out power-ups, one digit each, `&thick=1` thickens your blood and `&as=2`
/// makes you one of the other humours.
export function newRun(query) {
  const vessel = query?.has('body') ? { bone: BONE, lungs: LUNGS, artery: ARTERY, stomach: STOMACH, eye: EYE, brain: BRAIN }[query.get('body')] ?? SKIN : Math.min(WOUND, Math.max(0, Number(query?.get('vessel')) || BASIN));
  const stage = Math.max(0, TIERS.findIndex((t) => t.includes(vessel)));
  return { stage, vessel, heart: Math.min(HUMOURS.length - 1, Math.max(RED, Number(query?.get('as')) || RED)), carried: Number(query?.get('carry')) || 500, retry: true, again: false, thick: query?.get('thick') === '1', path: vessel === DISH ? [0] : [...[BASIN, DRAIN, CENTRIFUGE, STAR].slice(0, stage), vessel], exits: [], jars: [], did: noDeeds(), trial: !!query?.has('vessel') || !!query?.has('body'), healing: 0, healed: [], golds: [], alone: false, gifts: GIFTS.map((_, k) => Math.min(GIFT_MOST, Number(query?.get('gifts')?.[k]) || 0)) };
}
/// Minutes and seconds.
export const span = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/// Your record: runs, wins, how far you've been and your fastest win, then the wins and fastest win of each humour.
function record() {
  const had = { runs: 0, wins: 0, far: 0, fast: 0, feats: [], ...recallAll('record') };
  // Before there were other hearts to play as, every win was blood's.
  had.as = HUMOURS.map((_, k) => ({ wins: 0, fast: 0, ...(had.as?.[k] ?? (k === RED && { wins: had.wins, fast: had.fast })) }));
  return had;
}
/// The hearts there are to play as, in the order they open, with whether each is open yet and how it has done.
export function hearts() {
  const { wins, as } = record();
  return OPENS.map((kind, n) => ({ kind, open: n <= wins, ...as[kind] }));
}
/// The next heart you'd open, or nothing if you have them all.
export const unopened = () => hearts().find((h) => !h.open)?.kind;
/// The harder ways to win, with whether you've done each.
export function feats() {
  const { feats: done } = record();
  return FEATS.map(({ name }, n) => ({ name, done: done.includes(n) }));
}
/// Adds a finished run to your record, and says what's worth saying about it. `best` is true when it beat
/// something, `opened` is the heart that a win has just opened, and `firsts` are the feats it's the first win with.
export function keep(run, won) {
  const had = record(), next = unopened(), time = Math.floor(run.did.seconds), reached = VESSELS[run.vessel].name, mine = had.as[run.heart];
  const quickest = (fast) => Math.min(fast || Infinity, time);
  const now = { runs: had.runs + 1, wins: had.wins + (won ? 1 : 0), far: Math.max(had.far, run.stage), fast: won ? quickest(had.fast) : had.fast, as: had.as.map((a, k) => won && k === run.heart ? { wins: a.wins + 1, fast: quickest(a.fast) } : a) };
  const did = won ? FEATS.flatMap((f, n) => f.did(run) && !had.feats.includes(n) ? [n] : []) : [], firsts = did.map((n) => FEATS[n].name);
  now.feats = [...had.feats, ...did];
  if (!run.trial) remember('record', now);
  const opened = won && !run.trial ? next : undefined, wins = `${now.wins} ${now.wins === 1 ? 'win' : 'wins'} in ${now.runs} ${now.runs === 1 ? 'run' : 'runs'}`;
  const said = (best, text) => ({ best, text, opened, firsts });
  if (won && !had.wins) return said(true, `Your first win. The time to beat is ${span(time)}`);
  if (won && !mine.wins) return said(true, `Your first win as ${HUMOURS[run.heart].name.toLowerCase()}, in ${span(time)}. ${wins}`);
  if (won && time < had.fast) return said(true, `Your fastest win, by ${span(had.fast - time)}. ${wins}`);
  if (had.wins) return said(false, `Your fastest win is ${span(had.fast)}. ${wins}`);
  if (run.stage > had.far) return said(true, `The ${reached} is the furthest you’ve been`);
  return said(false, run.stage === had.far ? `You’ve been this far before, but no further. That was run ${now.runs}` : `You’ve been as far as duel ${had.far + 1} of ${TIERS.length}. That was run ${now.runs}`);
}
/// Your best times in New Blood, in seconds: `sites` has each site's under its number, and `body` is the whole body's.
export function healing() {
  const had = recallAll('healing');
  return { sites: { ...had?.sites }, body: had?.body ?? 0 };
}
export const isGold = (site, time) => time < VESSELS[site].gold;
/// Notes a time for a site, or for the whole body if there's no `site`. Returns the best before it, or nothing.
export function keepTime(time, site) {
  const had = healing(), was = site ? had.sites[site] : had.body;
  if (was && was <= time) return was;
  remember('healing', site ? { ...had, sites: { ...had.sites, [site]: time } } : { ...had, body: time });
  return was || undefined;
}
/// The vessels on offer after this one: two you haven't been to, then the Heart.
export function nextUp(run) {
  const pool = TIERS[Math.min(run.stage + 1, LAST)].filter((v) => !run.path.includes(v));
  while (pool.length > 2) pool.splice(Math.floor(Math.random() * pool.length), 1);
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
