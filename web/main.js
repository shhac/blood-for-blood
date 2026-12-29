// Runs the match: input in, 60 fixed steps a second through the Blood module, pictures and sound out.
// All the rules live in ../duel/*.blood.
import { makeRenderer, WIDTH, HEIGHT } from './render.js';
import { makeSound } from './sound.js';
import { fontReady, writeTitle } from './title.js';
import { BASIN, HEART_VESSEL, SIDES, VESSELS, newRun, nextUp, portrait } from './run.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 60;
const HEART = { x: 0, y: 1, vx: 2, vy: 3, charge: 4, held: 5, active: 6, aimX: 7, aimY: 8, clashWait: 9, dealt: 10, fed: 11, strikes: 12, spoiled: 13, clot: 14, rush: 15 };
const MATCH = { time: 0, phase: 1, winner: 2, jets: 3, hits: 4, heartHits: 5, absorbed: 6, clashes: 7, clashX: 8, clashY: 9, shot: 10, depth: 11, knock: 12, cost: 13, swing: 14, squeeze: 15, beats: 16, pipes: 17, gates: 18, gone: 19, choice: 20, poured: 21, pending: 22, smashes: 23, smasher: 24, torn: 25, filled: 26 };
const CARRY_MAX = 620;
const HEAD_ON = 9; // The same as HEAD_ON in ../duel/rules.blood.
const PLAYING = 0, FINISHED = 1, TIPPING = 2, ARRIVING = 3;
// What the forecast says about your shot, from ../duel/forecast.blood.
const MISS = 0, FEEDS = 1, PAYS = 2, HEART_SHOT = 3;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const touchy = matchMedia('(hover: none) and (pointer: coarse)');
const query = new URLSearchParams(location.search);

const liquid = $('liquid'), marks = $('marks'), pen = marks.getContext('2d');
const sound = makeSound();
let blood, world, spare, drops, arrays, renderer;
let land = { wide: WIDTH, high: HEIGHT, cols: 0, rows: 0 };

// ── The Blood module ─────────────────────────────────────────────────────────────────────────
async function load() {
  const bytes = await (await fetch('duel.wasm')).arrayBuffer();
  blood = (await WebAssembly.instantiate(bytes, {})).instance.exports;
  blood.__wasm_call_ctors?.();
  drops = blood.duel_drops();
  world = blood.blood_alloc(blood.duel_size(), 16) >>> 0;
  spare = blood.blood_alloc(blood.duel_size(), 16) >>> 0;
  if (!world || !spare) throw new Error('Not enough memory for the match.');
}
// The first arrays in the Blood `World` struct, read in place: x, y, vx, vy, flight, owner, then the walls.
function views() {
  const { buffer } = blood.memory;
  if (arrays?.[0].buffer !== buffer) {
    arrays = [0, 1, 2, 3, 4].map((i) => new Float32Array(buffer, world + i * drops * 4, drops));
    arrays.push(new Uint8Array(buffer, world + 5 * drops * 4, drops));
  }
  return arrays;
}
/// How big a vessel's world is, and its grid of distances to the wall.
function survey(w) {
  const [wide, high, cols, rows] = [0, 1, 2, 3].map((f) => blood.duel_land(w, f));
  return { land: { wide, high, cols, rows }, field: new Float32Array(blood.memory.buffer, w + 21 * drops, cols * rows) };
}
const heart = (side, field) => blood.duel_heart(world, side, field);
const match = (field) => blood.duel_match(world, field);
// Who's in this duel, and which of them are still in it. You're always 0.
let rivals = [1];
const living = () => rivals.filter((p) => heart(p, HEART.active));
const strongest = () => rivals.reduce((a, b) => heart(b, HEART.held) > heart(a, HEART.held) ? b : a);
/// The rival to aim at: the closest one you can see, if you can see any.
const nearest = () => living().sort((a, b) => onScreen(b) - onScreen(a) || away(a) - away(b))[0] ?? rivals[0];
const away = (p) => Math.hypot(heart(p, HEART.x) - heart(0, HEART.x), heart(p, HEART.y) - heart(0, HEART.y));

// ── Screen ───────────────────────────────────────────────────────────────────────────────────
const view = { x: 0, y: 0, scale: 1, turned: false, tilt: 0, light: [-0.65, -0.76] };
let base = { x: 0, y: 0 }, dpr = 1, sharpness = 2;
// Some vessels are bigger than the screen, so the picture follows you: `x` and `y` are right of and
// below the vessel's middle, and the rest is the part of the screen between the scores and your thumbs.
const camera = { roams: false, x: 0, y: 0, top: 0, foot: 0, side: 0, midX: 0, midY: 0 };
/// How much of a big vessel fits across the screen's shorter side.
const CLOSE = 150;
function resize() {
  dpr = Math.min(devicePixelRatio || 1, sharpness);
  for (const c of [liquid, marks]) {
    c.width = Math.round(innerWidth * dpr);
    c.height = Math.round(innerHeight * dpr);
  }
  // On a tall screen the basin turns on its side, with you at the bottom.
  view.turned = innerHeight > innerWidth;
  const short = !view.turned && innerHeight <= 480, thumbs = view.turned && touchy.matches;
  const top = ($('hud').getBoundingClientRect().bottom + 8) * dpr, side = (thumbs ? 8 : 18) * dpr;
  // Upright on a phone, the thumbs get the space below the basin.
  const foot = (thumbs ? 146 : short ? 30 : 50) * dpr;
  Object.assign(camera, { top, foot, side, lift: thumbs ? 0.12 : 0.5, midX: liquid.width / 2, midY: (top + liquid.height - foot) / 2 });
  frame();
  if ($('spouts').childElementCount) offerSpouts();
  if (!renderer || (screen !== 'title' && screen !== 'loading')) return;
  // The title is written into the basin itself, and the page's words go underneath it.
  const kind = view.turned ? 'tall' : short ? 'banner' : 'poster';
  if (title.kind !== kind) { title.page = writeTitle(view.turned, short); title.kind = kind; renderer.write(title.page); }
  const px = (v) => `${v / dpr}px`, down = view.turned ? WIDTH : HEIGHT;
  $('title').style.setProperty('--below', px(base.y + title.page.below * view.scale));
  $('title').style.setProperty('--u', px(view.scale));
  $('title').style.setProperty('--foot', px(base.y + (down + 8) * view.scale));
}
/// How far right and below the vessel reaches, as you see it.
const spread = () => view.turned ? [land.high, land.wide] : [land.wide, land.high];
/// Fits the vessel to the screen, or puts the camera on you if it's too big for that.
function frame() {
  const [across, down] = spread(), { top, foot, side, midX, midY } = camera;
  if (!camera.roams) {
    view.scale = Math.min((liquid.width - side * 2) / (across + 14), (liquid.height - top - foot) / (down + 14));
    base = { x: (liquid.width - across * view.scale) / 2, y: top + (liquid.height - top - foot - down * view.scale) * camera.lift };
    return;
  }
  const close = Math.min(liquid.width, liquid.height) / CLOSE, all = Math.min((liquid.width - side * 2) / (across + 24), (liquid.height - top - foot) / (down + 24));
  // Once the Heart is yours, it pulls back to show you all of it.
  const back = conquered < 0 || calm.matches ? 0 : Math.min(1, conquered / 300);
  view.scale = close * (all / close) ** (back * back * (3 - 2 * back));
  // It stops at the rim, so you never look at more table than you need to.
  const hold = (v, half, before, after) => {
    const lo = -half - 12 + before / view.scale, hi = half + 12 - after / view.scale;
    return lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v));
  };
  camera.x = hold(camera.x, across / 2, midX - side, liquid.width - side - midX);
  camera.y = hold(camera.y, down / 2, midY - top, liquid.height - foot - midY);
  base = { x: midX - (across / 2 + camera.x) * view.scale, y: midY - (down / 2 + camera.y) * view.scale };
}
/// Moves the camera after you, looking a little way ahead: where you're going, or aiming if you're charging.
function follow(dt) {
  if (!camera.roams) return;
  const ahead = (x, y, much) => { const [a, b] = view.turned ? [y, -x] : [x, y]; return [a * much, b * much]; };
  const [x, y] = view.turned ? [heart(0, HEART.y) - land.high / 2, land.wide / 2 - heart(0, HEART.x)] : [heart(0, HEART.x) - land.wide / 2, heart(0, HEART.y) - land.high / 2];
  const ax = heart(0, HEART.aimX), ay = heart(0, HEART.aimY), charge = heart(0, HEART.charge);
  const [vx, vy] = ahead(heart(0, HEART.vx), heart(0, HEART.vy), 0.24), [lx, ly] = ahead(ax, ay, (26 * charge) / (Math.hypot(ax, ay) || 1));
  const k = dt < 0 ? 1 : 1 - Math.exp(-dt * 4.5);
  camera.x += (x + vx + lx - camera.x) * k;
  camera.y += (y + vy + ly - camera.y) * k;
  frame();
}
/// The part of the world on screen, as a corner and a size, with `spare` units round it.
function inSight(spare) {
  const [ax, ay] = toWorld(0, 0), [bx, by] = toWorld(liquid.width, liquid.height);
  return [Math.min(ax, bx) - spare, Math.min(ay, by) - spare, Math.abs(ax - bx) + spare * 2, Math.abs(ay - by) + spare * 2];
}
const onScreen = (p) => { const [x, y] = toScreen(heart(p, HEART.x), heart(p, HEART.y)), r = view.scale * 4; return x > -r && y > camera.top - r && x < liquid.width + r && y < liquid.height + r; };
const title = { kind: '', page: null, amount: 0 };
// If frames keep coming late, draw fewer pixels. If that doesn't help, put them back and leave it.
const pace = { lag: STEP, late: 0, before: 0, trial: 0, done: false };
function keepPace(dt) {
  if (pace.done || dt > 0.25) return;
  pace.lag += (dt - pace.lag) * 0.05;
  if (pace.before) {
    if ((pace.trial += dt) < 2) return;
    if (pace.lag > pace.before * 0.9) { sharpness = Math.min(2, sharpness / 0.7); pace.done = true; resize(); }
    pace.before = pace.trial = pace.late = 0;
    return;
  }
  pace.late = pace.lag > 1 / 48 ? pace.late + dt : 0;
  if (pace.late < 1.5) return;
  if (dpr <= 1) { pace.done = true; return; }
  pace.before = pace.lag;
  sharpness = Math.max(1, dpr * 0.7);
  resize();
}
// The vessel can rock about its middle, so both directions go through the tilt.
const lean = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/// A place right of and below the middle of the vessel, in its own units, to one on screen.
const fromMiddle = (right, below) => {
  const [x, y] = view.tilt ? lean(right, below, view.tilt) : [right, below];
  const [across, down] = spread();
  return [view.x + (across / 2 + x) * view.scale, view.y + (down / 2 + y) * view.scale];
};
const toScreen = (x, y) => view.turned ? fromMiddle(y - land.high / 2, land.wide / 2 - x) : fromMiddle(x - land.wide / 2, y - land.high / 2);
const toWorld = (sx, sy) => {
  const [across, down] = spread(), x = (sx - view.x) / view.scale - across / 2, y = (sy - view.y) / view.scale - down / 2;
  const [right, below] = view.tilt ? lean(x, y, -view.tilt) : [x, y];
  return view.turned ? [land.wide / 2 - below, land.high / 2 + right] : [land.wide / 2 + right, land.high / 2 + below];
};
view.toWorld = toWorld;
/// Turns a direction on screen into one in the vessel.
const turnIn = (x, y) => { const [a, b] = view.tilt ? lean(x, y, -view.tilt) : [x, y]; return view.turned ? [-b, a] : [a, b]; };
const turnOut = (x, y) => { const [a, b] = view.turned ? [y, -x] : [x, y]; return view.tilt ? lean(a, b, view.tilt) : [a, b]; };

// ── Input: keyboard and mouse, two thumbs, or a gamepad ──────────────────────────────────────
const keys = new Set();
const mouse = { x: 0, y: 0, down: false, used: false };
const sticks = { left: null, right: null };
const MOVES = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
let lastAim = [1, 0], padFire = false, padMenu = false;

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code in MOVES || (e.code === 'Space' && live())) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Escape' || e.code === 'KeyP') { if (live()) pause(); else if (screen === 'paused') resume(); }
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyR' && screen === 'result') $('again').click();
});
addEventListener('keyup', (e) => keys.delete(e.code));
marks.addEventListener('contextmenu', (e) => e.preventDefault());
marks.addEventListener('pointerdown', (e) => {
  marks.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch') {
    const side = e.clientX < innerWidth / 2 ? 'left' : 'right';
    if (!sticks[side]) sticks[side] = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
  } else if (e.button === 0) { mouse.down = true; moveMouse(e); }
});
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch') { moveMouse(e); return; }
  for (const s of Object.values(sticks)) if (s?.id === e.pointerId) { s.x = e.clientX - s.x0; s.y = e.clientY - s.y0; }
});
const lift = (e) => {
  if (e.pointerType !== 'touch') { mouse.down = false; return; }
  for (const side in sticks) if (sticks[side]?.id === e.pointerId) sticks[side] = null;
};
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
function moveMouse(e) { mouse.x = e.clientX * dpr; mouse.y = e.clientY * dpr; mouse.used = true; }
function dropInput() { keys.clear(); mouse.down = false; sticks.left = sticks.right = null; }

function readInput() {
  let mx = 0, my = 0, fire = mouse.down || keys.has('Space');
  for (const k of keys) if (MOVES[k]) { mx += MOVES[k][0]; my += MOVES[k][1]; }
  const hx = heart(0, HEART.x), hy = heart(0, HEART.y);
  let aim = null;
  if (mouse.used) { const [wx, wy] = toWorld(mouse.x, mouse.y); aim = [wx - hx, wy - hy]; }
  if (sticks.left) { mx = sticks.left.x / 46; my = sticks.left.y / 46; }
  if (sticks.right) {
    fire = true;
    const s = sticks.right;
    // A plain press aims at the nearest rival; dragging takes over.
    aim = Math.hypot(s.x, s.y) > 14 ? turnIn(s.x, s.y) : [heart(nearest(), HEART.x) - hx, heart(nearest(), HEART.y) - hy];
  }
  const pad = navigator.getGamepads?.().find((p) => p?.connected && p.axes.length >= 4);
  if (pad) {
    const [lx, ly, rx, ry] = pad.axes;
    if (Math.hypot(lx, ly) > 0.18) { mx = lx; my = ly; }
    if (Math.hypot(rx, ry) > 0.3) { aim = turnIn(rx, ry); mouse.used = false; }
    padFire = pad.buttons[7]?.value > 0.3 || pad.buttons[5]?.pressed;
    fire ||= padFire;
  }
  if (aim && Math.hypot(...aim) > 1) lastAim = aim;
  const m = Math.max(Math.hypot(mx, my), 1);
  const [ix, iy] = turnIn(mx / m, my / m);
  return { ix, iy, ax: lastAim[0], ay: lastAim[1], fire: fire ? 1 : 0 };
}
function padMenus() {
  const pad = navigator.getGamepads?.().find((p) => p?.connected);
  const on = !!(pad && (pad.buttons[0]?.pressed || pad.buttons[9]?.pressed));
  if (on && !padMenu) {
    if (screen === 'title') begin();
    else if (screen === 'result') $('again').click();
    else if (screen === 'paused') resume();
    else if (pad.buttons[9]?.pressed) pause();
  }
  padMenu = on;
}

// ── A run: Basin, two choices, then the Heart ───────────────────────────────────────────────
// `play` is a duel. `pour` is everything between two of them.
let screen = 'loading', before = 'play', demo = true, intro = 0, outro = 0;
let run = newRun(), pan = null, going = 0, ruleAge = 0, conquered = -1;
const live = () => screen === 'play' || screen === 'pour';
function show(name) { screen = name; document.body.dataset.screen = name; }
const newSeed = () => query.has('seed') ? Number(query.get('seed')) >>> 0 : (Math.random() * 2 ** 32) >>> 0;
function reset(isDemo, pour) {
  demo = isDemo;
  blood.duel_start(world, newSeed(), run.vessel, run.carried, VESSELS[run.vessel].skill, view.turned ? 1 : 0, pour ? 1 : 0, isDemo ? 1 : 0);
  views();
  const { land: size, field } = survey(world);
  land = size;
  camera.roams = land.wide * land.high > WIDTH * HEIGHT;
  document.body.classList.toggle('roams', camera.roams);
  frame();
  follow(-1);
  renderer.build(field, land);
  rivals = [1, 2, 3].filter((p) => heart(p, HEART.active));
  const each = (f) => SIDES.map((_, p) => f(p));
  seen = { jets: 0, hits: 0, heartHits: 0, absorbed: 0, clashes: 0, smashes: 0, clotted: false, beats: 0, gone: match(MATCH.gone), charge: each(() => 0), spoiled: each(() => 0), since: each(() => 0), active: each((p) => heart(p, HEART.active)), shot: null, quality: MISS };
  steady = each((p) => p === 0 ? run.carried : heart(p, HEART.held));
  fear = each(() => 0);
  floats.length = splashes.length = fallen.length = 0;
  freeze = trauma = flash = outro = spin = going = 0;
  conquered = -1;
  renderer.clean();
  buildScores();
}
function begin() {
  sound.start();
  dropInput();
  run = newRun(query);
  pan = null;
  reset(false, false);
  intro = 2.1;
  ruleAge = 0;
  lesson = run.stage > 0 ? LESSONS.length : learned();
  lessonAge = 0;
  show('play');
  document.activeElement?.blur();
}
/// The duel is won: the vessel tips, and you swim for a spout.
function tip() {
  run.carried = heart(0, HEART.held);
  run.next = nextUp(run);
  blood.duel_tip(world, run.next.length, view.turned ? 1 : 0);
  seen.gone = match(MATCH.gone);
  flow = going = 0;
  gushed = false;
  run.retry = true;
  offerSpouts();
  show('pour');
}
/// Follows your blood down the pipe: the old vessel leaves by the top of the screen.
function leave() {
  const n = match(MATCH.choice) - 1, [x] = toScreen(blood.duel_pipe(world, n, 0), blood.duel_pipe(world, n, 1));
  pan = { t: 0, out: true, x: x - view.x + base.x };
  $('spouts').replaceChildren();
}
/// Swaps in the next vessel while only the pipe is in view, lined up so the blood never breaks.
function arrive() {
  run.vessel = run.next[Math.min(match(MATCH.choice), run.next.length) - 1];
  run.stage++;
  run.path.push(run.vessel);
  reset(false, true);
  const [x] = toScreen(heart(0, HEART.x), heart(0, HEART.y));
  pan = { t: 0, out: false, x: (pan?.x ?? x) - (x - view.x + base.x) };
}
function pause() { if (live()) { before = screen; show('paused'); sound.charging(0); sound.pour(0); $('resume').focus(); } }
function resume() { dropInput(); clock = performance.now(); show(before); $('resume').blur(); }
function finish() {
  const you = heart(0, HEART.held), top = strongest(), them = heart(top, HEART.held), winner = match(MATCH.winner);
  if (winner === 1 && run.vessel !== HEART_VESSEL) { tip(); return; }
  const out = match(MATCH.time) > 0, tied = winner === 0, last = winner === 1;
  $('trophy').src = `art/${SIDES[0].art}${last || tied ? '' : '-cracked'}.webp`;
  $('verdict').textContent = last ? 'The Heart is yours' : tied ? 'Dead even' : out ? 'Bled dry' : 'You lose';
  $('tally').textContent = last
    ? `${run.path.map((v) => VESSELS[v].name).join(', ')}: all won. You finished holding ${you}.`
    : tied ? `You both held ${you}. Fight it again.`
    : `${SIDES[winner - 1].name} held ${them}${out ? '' : ` to your ${you}`} in the ${VESSELS[run.vessel].name}. ${run.stage === 0 ? '' : run.retry ? 'You get one more try with the blood you brought.' : 'That was your second try, so the run is over.'}`;
  const more = !last && (tied || run.retry) && run.stage > 0;
  run.again = more && !tied;
  $('again').textContent = more ? 'Fight again' : last ? 'Play again' : 'Try again';
  $('again').onclick = more ? rematch : begin;
  $('over').hidden = !more;
  show('result');
  $('again').focus({ preventScroll: true });
}
function rematch() {
  sound.start();
  dropInput();
  if (run.again) run.retry = false;
  reset(false, false);
  intro = 1.2;
  ruleAge = 0;
  show('play');
  document.activeElement?.blur();
}
function toggleMute() {
  const on = $('mute').getAttribute('aria-pressed') !== 'true';
  $('mute').setAttribute('aria-pressed', on);
  sound.mute(on);
}
$('start').onclick = $('again').onclick = $('over').onclick = begin;
$('resume').onclick = resume;
$('pause').onclick = () => { $('pause').blur(); pause(); };
$('mute').onclick = () => { toggleMute(); $('mute').blur(); };
addEventListener('blur', () => { dropInput(); if (!query.has('nopause')) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ── First-match hints: each one waits until you've done it ───────────────────────────────────
const LESSONS = [
  { text: () => touchy.matches ? 'Drag with your left thumb to swim' : 'Swim with WASD or the arrow keys', done: (i) => Math.hypot(i.ix, i.iy) > 0.5 && lessonAge > 1.2 },
  { text: () => touchy.matches ? 'Hold your right thumb to charge, let go to fire' : 'Hold the mouse button to charge, let go to fire', done: () => seen.fired },
  { text: () => 'Gold aim means a good shot. Get closer or charge longer', done: () => lessonAge > 5 },
  { text: () => 'Pale blood belongs to nobody. Touch it to soak it up', done: () => lessonAge > 5 },
  { text: () => 'Hit your rival while it charges to spoil the shot', done: () => lessonAge > 5 },
  { text: () => 'Cornered? Fire along the wall to slip away', done: () => lessonAge > 5 },
  { text: () => 'Hold still and your blood clots, so shots do less', done: () => lessonAge > 5 },
  { text: () => 'Take a run-up and smash into a heart to tear blood from it', done: () => lessonAge > 5 },
];
let lesson = 0, lessonAge = 0;
/// How many hints to skip. Someone who learned before clots and smashes only needs the last two.
function learned() {
  try { return localStorage.getItem('bfb-learned-3') ? LESSONS.length : localStorage.getItem('bfb-learned-2') ? LESSONS.length - 2 : 0; } catch { return 0; }
}
function teach(input) {
  lessonAge += STEP;
  if (lesson < LESSONS.length && LESSONS[lesson].done(input)) {
    lesson++;
    lessonAge = 0;
    if (lesson === LESSONS.length) try { localStorage.setItem('bfb-learned-3', '1'); } catch { /* private window */ }
  }
}

// ── Feel: shake, freeze frames, splashes and numbers, all driven by the match's own counters ─
let fear = [0, 0, 0, 0];
let seen, steady, freeze = 0, trauma = 0, flash = 0, beatAt = 0, pulse = 0, sinceBeat = 0, spin = 0;
const floats = [], splashes = [], fallen = [];
/// Sends a number or sign up from a heart, above any that only just left it.
function floatUp(p, what) {
  const fresh = floats.filter((f) => f.p === p && f.age < 0.7).length;
  floats.push({ p, x: heart(p, HEART.x), y: heart(p, HEART.y), lift: 19 + fresh * 12, age: 0, ...what });
}
const buzz = (ms) => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); };
const ear = (x) => Math.max(-1, Math.min(1, (x / WIDTH) * 2 - 1)) * 0.6;
function feel() {
  const loud = !demo;
  const jets = match(MATCH.jets), hits = match(MATCH.hits), heartHits = match(MATCH.heartHits), clashes = match(MATCH.clashes);
  const all = [0, ...rivals];
  for (const p of all) {
    const now = heart(p, HEART.charge), was = seen.charge[p];
    if (now === 0 && was > 0 && jets > seen.jets) {
      if (p === 0) {
        seen.fired = true;
        seen.shot = { age: 0, dealt: heart(0, HEART.dealt), fed: heart(0, HEART.fed), held: rivals.map((q) => heart(q, HEART.held)) };
      }
      trauma = Math.max(trauma, 0.08 + was * 0.16);
      if (loud) sound.jet(was, ear(heart(p, HEART.x)));
    }
    seen.charge[p] = now;
  }
  if (loud) sound.charging(heart(0, HEART.charge));
  // A soft ping and a tick when the shot you're charging turns good.
  const quality = match(MATCH.shot);
  if (loud && quality >= PAYS && seen.quality < PAYS) { sound.good(); buzz(12); }
  seen.quality = quality;
  // How your shot turned out, once it has landed.
  if (seen.shot && (seen.shot.age += STEP) > 0.6) {
    const dealt = heart(0, HEART.dealt) - seen.shot.dealt, fed = heart(0, HEART.fed) - seen.shot.fed;
    const [icon, text] = dealt + fed < 3 ? ['miss', ''] : dealt > fed * 1.2 ? ['burst', `${dealt - fed}`] : ['shield', `+${fed}`];
    // It belongs to whichever rival it cost the most, or gave the most to.
    const change = rivals.map((q, i) => (heart(q, HEART.held) - seen.shot.held[i]) * (icon === 'shield' ? 1 : -1));
    floatUp(icon === 'miss' ? nearest() : rivals[change.indexOf(Math.max(...change))], { text, icon });
    seen.shot = null;
  }
  for (const p of all) {
    if (seen.active[p] && !heart(p, HEART.active)) fall(p);
    seen.active[p] = heart(p, HEART.active);
    const spoiled = heart(p, HEART.spoiled);
    if (spoiled > seen.spoiled[p]) {
      splashes.push({ x: heart(p, HEART.x), y: heart(p, HEART.y), age: 0, broken: true });
      if (loud) sound.spoil(ear(heart(p, HEART.x)));
      if (loud && p === 0) buzz(35);
    }
    seen.spoiled[p] = spoiled;
  }
  const struck = hits - seen.hits, wounds = heartHits - seen.heartHits;
  if (struck > 0) {
    trauma = Math.min(1, trauma + struck * 0.012);
    const p = rivals.find((q) => heart(q, HEART.held) < steady[q]) ?? 0;
    if (loud) sound.splat(Math.min(struck / 10, 1), ear(heart(p, HEART.x)));
  }
  if (wounds > 0) { trauma = Math.min(1, trauma + 0.1); freeze = Math.max(freeze, 0.02); }
  if (clashes > seen.clashes) {
    const x = match(MATCH.clashX), y = match(MATCH.clashY);
    trauma = 1;
    freeze = 0.11;
    flash = 1;
    splashes.push({ x, y, age: 0 });
    if (loud) { sound.clash(ear(x)); buzz(70); }
    if (match(MATCH.smashes) > seen.smashes) {
      const p = match(MATCH.smasher), torn = match(MATCH.torn);
      if (p === HEAD_ON) {
        // Both burst, so blood sprays every way.
        for (const way of [0, Math.PI]) splashes.push({ x, y, age: 0, smash: true, way });
      } else {
        splashes.push({ x, y, age: 0, smash: true, way: Math.atan2(heart(p, HEART.y) - y, heart(p, HEART.x) - x) });
        floatUp(p, { text: `+${torn}`, icon: 'burst' });
        steady[p] += torn;
      }
      freeze = 0.16;
      if (loud) { sound.smash(ear(x)); buzz(110); }
    }
  }
  const clotted = heart(0, HEART.clot) >= 1;
  if (loud && clotted && !seen.clotted) sound.clot();
  Object.assign(seen, { jets, hits, heartHits, clashes, clotted, smashes: match(MATCH.smashes) });
  if (match(MATCH.beats) > seen.beats) {
    seen.beats = match(MATCH.beats);
    pulse = 1;
    sinceBeat = 0;
    trauma = Math.max(trauma, 0.16);
    if (loud) sound.valve(0.4 + 0.6 * (1 - match(MATCH.time) / 90));
  }
  // Bigger swings float up as a number, once they've settled.
  for (const p of all) {
    if (!heart(p, HEART.active)) continue;
    const held = heart(p, HEART.held), change = held - steady[p];
    if (Math.abs(change) < 14) { seen.since[p] = 0; steady[p] += change * 0.02; continue; }
    seen.since[p] += STEP;
    if (seen.since[p] > 0.5) {
      // The rival's losses already show as the result of your shot.
      if (p === 0 || change > 0) floatUp(p, { text: `${change > 0 ? '+' : '−'}${Math.abs(Math.round(change))}`, good: change > 0 });
      steady[p] = held;
      seen.since[p] = 0;
    }
  }
}
/// A heart that's out cracks and sinks where it was.
function fall(p) { fallen.push({ p, x: heart(p, HEART.x), y: heart(p, HEART.y), age: 0 }); }
function heartbeat(dt) {
  // From 0, safe, to 1, about to lose: nearly drained, or behind with the clock running out.
  const all = [0, ...rivals], held = SIDES.map((_, p) => heart(p, HEART.held)), left = match(MATCH.time);
  for (const p of all) {
    const behind = Math.max(...all.filter((q) => q !== p).map((q) => held[q])) - held[p];
    const low = (200 - held[p]) / 170, losing = (behind / 500) * 0.6, late = left < 20 && behind > 0 ? 0.55 + 0.45 * (1 - left / 20) : 0;
    const now = match(MATCH.phase) ? 0 : Math.min(1, Math.max(0, low, losing, late));
    fear[p] += (now - fear[p]) * Math.min(1, dt * 5);
  }
  pulse = Math.max(0, pulse - dt * 3.2);
  sinceBeat += dt;
  beatAt -= dt;
  // The Heart keeps its own time.
  if (beatAt <= 0 && (run.vessel !== HEART_VESSEL || demo || !live() || match(MATCH.phase) !== PLAYING)) {
    beatAt = 1.05 - fear[0] * 0.62;
    pulse = 1;
    sinceBeat = 0;
    if (!demo && screen === 'play') sound.beat(fear[0]);
  }
}

const inVessel = (x, y) => blood.duel_wall(world, x, y) < -1;

// ── Drawing on top of the liquid ─────────────────────────────────────────────────────────────
const load1 = (src) => { const i = new Image(); i.src = `art/${src}.webp`; return i; };
const ART = SIDES.map(({ art }) => [load1(art), load1(`${art}-cracked`)]);

function outlined(path, fill, size) {
  pen.lineJoin = pen.lineCap = 'round';
  pen.beginPath();
  path();
  pen.strokeStyle = '#1b0d10';
  pen.lineWidth = size * 0.42;
  pen.stroke();
  if (fill.solid) { pen.fillStyle = fill.color; pen.fill(); }
  pen.strokeStyle = fill.color;
  pen.lineWidth = size * 0.16;
  pen.stroke();
}
/// Small signs that say what words would: a miss, a shield, a burst, a heart.
function sign(kind, x, y, r, color) {
  pen.save();
  pen.translate(x, y);
  if (kind === 'miss') outlined(() => { pen.moveTo(-r * 0.6, -r * 0.6); pen.lineTo(r * 0.6, r * 0.6); pen.moveTo(r * 0.6, -r * 0.6); pen.lineTo(-r * 0.6, r * 0.6); }, { color }, r);
  if (kind === 'shield') outlined(() => {
    pen.moveTo(0, -r); pen.lineTo(r * 0.8, -r * 0.65);
    pen.quadraticCurveTo(r * 0.85, r * 0.45, 0, r); pen.quadraticCurveTo(-r * 0.85, r * 0.45, -r * 0.8, -r * 0.65);
    pen.closePath();
  }, { color, solid: true }, r);
  if (kind === 'burst') outlined(() => {
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, d = i % 2 ? r * 0.5 : r * 1.05; pen.lineTo(Math.sin(a) * d, -Math.cos(a) * d); }
    pen.closePath();
  }, { color, solid: true }, r);
  if (kind === 'heart') outlined(() => {
    pen.moveTo(0, r * 0.95);
    pen.bezierCurveTo(-r * 1.4, 0, -r * 0.95, -r * 1.1, 0, -r * 0.4);
    pen.bezierCurveTo(r * 0.95, -r * 1.1, r * 1.4, 0, 0, r * 0.95);
  }, { color, solid: true }, r);
  pen.restore();
}
const CENTRIFUGE = 4, CRADLE = 6, BEND = 1.15; // The same as BEND in ../duel/currents.blood.
const SHOTS = [
  { color: '#a79c96', icon: 'miss' },
  { color: '#ff9c98', icon: 'shield' },
  { color: '#ffc65a', icon: 'burst' },
  { color: '#ffc65a', icon: 'heart' },
];

function drawAim(p, x, y, ax, ay, charge) {
  const u = view.scale, hx = heart(p, HEART.x), hy = heart(p, HEART.y), [wx, wy] = turnIn(ax, ay);
  const shot = p === 0 ? SHOTS[match(MATCH.shot)] : null, good = p === 0 && match(MATCH.shot) >= PAYS;
  const color = shot ? shot.color : SIDES[p].light;
  // Your line stops where the forecast says the jet will. The rival's just shows where it's aiming.
  const reach = p === 0 ? match(MATCH.depth) : (215 + 175 * charge) * (0.5 + 0.4 * charge) * 0.72;
  const bends = run.vessel === CENTRIFUGE;
  let end = 14, at = [x + ax * end * u, y + ay * end * u], way = [ax, ay];
  for (let d = 14; d < Math.max(reach, 20); d += good ? 6 : 7) {
    // In the Centrifuge the whole line curves with the spin, as the shot will.
    const k = Math.min((0.7 * d) / (215 + 175 * charge), 0.9), a = bends ? BEND * match(MATCH.swing) * (k + k * k / 2 + k ** 3 / 3) / 1.4 : 0;
    const [bx, by] = lean(wx, wy, a), [px, py] = toScreen(hx + bx * d, hy + by * d);
    if (!inVessel(hx + bx * d, hy + by * d)) break;
    end = d;
    at = [px, py];
    way = turnOut(bx, by);
    pen.globalAlpha = p === 0 ? 1 : (1 - d / reach) * 0.95;
    pen.fillStyle = color;
    pen.strokeStyle = '#1b0d10';
    pen.lineWidth = u * 0.4;
    pen.beginPath();
    pen.arc(px, py, u * (good ? 1.7 : 0.85 + charge * 0.4), 0, 7);
    pen.stroke();
    pen.fill();
  }
  pen.globalAlpha = 1;
  if (shot) {
    const beat = good && !calm.matches ? 1 + Math.sin(performance.now() / 70) * 0.09 : 1;
    sign(shot.icon, at[0] + way[0] * 9 * u, at[1] + way[1] * 9 * u, Math.max(u * 5, 9 * dpr) * beat, color);
  }
  const r = u * 13;
  pen.lineCap = 'butt';
  pen.lineWidth = u * 2.3;
  pen.strokeStyle = 'rgb(10 5 8 / .6)';
  pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.stroke();
  pen.lineWidth = u * 1.7;
  pen.strokeStyle = color;
  pen.beginPath(); pen.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); pen.stroke();
}
/// Holding fewer than this, a heart cracks. Rivals in a crowd start with less, so for them it's lower.
const WEAK = 170;
function drawHeart(p, back) {
  if (!heart(p, HEART.active) || (p > 0 && conquered >= 0)) return;
  const u = view.scale, charge = heart(p, HEART.charge), held = heart(p, HEART.held), now = performance.now();
  const vx = heart(p, HEART.vx), vy = heart(p, HEART.vy);
  const [x, y] = toScreen(heart(p, HEART.x) - vx * back, heart(p, HEART.y) - vy * back);
  let [ax, ay] = turnOut(heart(p, HEART.aimX), heart(p, HEART.aimY));
  const a = Math.hypot(ax, ay) || 1;
  drawRush(p, x, y);
  if (charge > 0) drawAim(p, x, y, ax / a, ay / a, charge);
  drawClot(p, x, y);
  // Below this, a heart is close to being drained: it cracks, shakes and shows what's left.
  const failing = Math.min(1, Math.max(0, (WEAK - held) / 50));
  if (failing > 0 && charge <= 0 && match(MATCH.phase) === PLAYING) {
    const left = Math.max(0, (held - 12) / (WEAK - 12));
    pen.lineCap = 'round';
    pen.lineWidth = u * 1.7;
    pen.globalAlpha = failing;
    pen.strokeStyle = 'rgb(10 5 8 / .6)';
    pen.beginPath(); pen.arc(x, y, u * 13, 0, 7); pen.stroke();
    pen.strokeStyle = SIDES[p].ring;
    pen.beginPath(); pen.arc(x, y, u * 13, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); pen.stroke();
    pen.globalAlpha = 1;
  }
  const throb = pulse * (0.07 + (fear[p] || 0) * 0.10);
  const tremble = calm.matches ? 0 : (charge >= 1 ? 0.4 : 0) + failing * 0.45;
  const size = Math.max(u * 19, 30 * dpr) * (1 + throb - charge * 0.12);
  pen.save();
  pen.translate(x + Math.sin(now / 15 + p) * u * tremble, y + Math.cos(now / 19) * u * tremble * 0.6);
  pen.rotate(Math.max(-0.35, Math.min(0.35, turnOut(vx, vy)[0] * 0.0025)));
  // A soft dark halo lifts the heart off its own blood.
  const halo = pen.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.68);
  halo.addColorStop(0, SIDES[p].halo);
  halo.addColorStop(1, 'rgb(0 0 0 / 0)');
  pen.fillStyle = halo;
  pen.beginPath(); pen.arc(0, 0, size * 0.68, 0, 7); pen.fill();
  for (const [img, alpha] of [[ART[p][0], 1], [ART[p][1], failing]]) {
    if (alpha <= 0 || !img.complete || !img.naturalWidth) continue;
    pen.globalAlpha = alpha;
    pen.drawImage(img, -size / 2, -size / 2, size, size);
  }
  if (heart(p, HEART.clashWait) > 0.75) {
    pen.globalAlpha = 0.6;
    pen.globalCompositeOperation = 'lighter';
    pen.drawImage(ART[p][0], -size / 2, -size / 2, size, size);
  }
  pen.restore();
  if (p === 0 && !demo && charge <= 0) {
    // This one is you, all match long.
    const top = y - size * 0.72 - (calm.matches ? 0 : Math.abs(Math.sin(now / 330)) * u * 1.6), s = Math.max(u * 2.7, 5 * dpr);
    outlined(() => { pen.moveTo(x - s, top - s * 0.9); pen.lineTo(x + s, top - s * 0.9); pen.lineTo(x, top + s * 0.3); pen.closePath(); }, { color: '#fff1dc', solid: true }, s);
  }
}
/// Blood setting round a heart that holds still: plates that grow until they meet.
function drawClot(p, x, y) {
  const clot = heart(p, HEART.clot), u = view.scale;
  if (clot < 0.08 || match(MATCH.phase) !== PLAYING) return;
  const r = u * (17.5 - clot), span = (Math.PI / 3) * (0.2 + 0.68 * clot);
  pen.lineCap = 'butt';
  for (const [w, c] of [[2.6, 'rgb(20 8 10 / .7)'], [1.5, SIDES[p].light]]) {
    pen.lineWidth = u * w;
    pen.strokeStyle = c;
    pen.globalAlpha = 0.25 + 0.65 * clot;
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + (1 - clot) * 0.7; pen.beginPath(); pen.arc(x, y, r, a - span / 2, a + span / 2); pen.stroke(); }
  }
  pen.globalAlpha = 1;
}
/// Streaks behind a heart with enough of a run-up to smash whoever it hits.
function drawRush(p, x, y) {
  const rush = (heart(p, HEART.rush) - 0.35) / 0.65, u = view.scale;
  const [vx, vy] = turnOut(heart(p, HEART.vx), heart(p, HEART.vy)), v = Math.hypot(vx, vy);
  if (rush <= 0 || v < 1) return;
  const ux = vx / v, uy = vy / v;
  pen.lineCap = 'round';
  for (const [w, c] of [[2.4, 'rgb(20 8 10 / .55)'], [1.2, SIDES[p].light]]) {
    pen.strokeStyle = c;
    pen.lineWidth = u * w;
    pen.globalAlpha = 0.85 * rush;
    pen.beginPath();
    for (const [off, long] of [[0, 1], [-6, 0.62], [6, 0.62]]) {
      const from = 13 - Math.abs(off) * 0.3, to = from + 15 * long * rush;
      pen.moveTo(x - (ux * from - uy * off) * u, y - (uy * from + ux * off) * u);
      pen.lineTo(x - (ux * to - uy * off) * u, y - (uy * to + ux * off) * u);
    }
    pen.stroke();
  }
  pen.globalAlpha = 1;
}
/// A blur at the edge of the screen for each rival that's past it: which way, whose, and how close. It
/// throbs with their heart and flares when they're charging.
function drawEdges() {
  if (!camera.roams || match(MATCH.phase) !== PLAYING || conquered >= 0) return;
  const W = marks.width, H = marks.height, short = Math.min(W, H), { midX, midY, top } = camera;
  for (const p of living()) {
    if (onScreen(p)) continue;
    const [x, y] = toScreen(heart(p, HEART.x), heart(p, HEART.y)), dx = x - midX, dy = y - midY;
    const near = Math.max(0, Math.min(1, 1.2 - Math.hypot(dx, dy) / view.scale / 330)), charge = heart(p, HEART.charge);
    // Where the line from the middle of the screen to them crosses its edge.
    const k = Math.min(dx > 0 ? (W - midX) / dx : dx < 0 ? -midX / dx : 9, dy > 0 ? (H - midY) / dy : dy < 0 ? (top - midY) / dy : 9);
    const ex = midX + dx * k, ey = midY + dy * k, r = short * (0.16 + 0.17 * near + 0.05 * charge) * (1 + pulse * 0.10);
    const glow = pen.createRadialGradient(ex, ey, 0, ex, ey, r), [a, b, c] = SIDES[p].edge;
    for (const [at, alpha] of [[0, 0.95], [0.25, 0.70], [0.55, 0.26], [1, 0]]) glow.addColorStop(at, `rgb(${a} ${b} ${c} / ${Math.min(1, alpha * (0.6 + 0.4 * near + 0.3 * charge))})`);
    pen.fillStyle = glow;
    pen.fillRect(ex - r, ey - r, r * 2, r * 2);
  }
}
/// Before the round starts, everything goes dark except your heart.
function spotlight() {
  if (demo || intro <= 0.6 || run.stage > 0) return;
  const u = view.scale, [x, y] = toScreen(heart(0, HEART.x), heart(0, HEART.y)), k = Math.min(1, (intro - 0.6) / 0.25);
  const shade = pen.createRadialGradient(x, y, u * 36, x, y, u * 62);
  shade.addColorStop(0, 'rgb(12 5 7 / 0)');
  shade.addColorStop(1, `rgb(12 5 7 / ${0.84 * k})`);
  pen.fillStyle = shade;
  pen.fillRect(0, 0, marks.width, marks.height);
  pen.globalAlpha = k;
  const size = Math.max(u * 24, 40 * dpr);
  pen.font = `italic 700 ${size}px "Bodoni Moda", Georgia, serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#fff1dc';
  pen.fillText('You', x, y - u * 46 - size * 0.3);
  pen.textBaseline = 'alphabetic';
  pen.globalAlpha = 1;
}
/// The parts of the vessel that move, for the renderer.
function works() {
  const list = (n, count, get) => Array.from({ length: n }, (_, i) => Array.from({ length: count }, (_, f) => get(world, i, f)));
  const gates = list(match(MATCH.gates), 5, blood.duel_gate);
  return {
    vessel: run.vessel, squeeze: match(MATCH.squeeze), spin, down: view.turned ? [-1, 0] : [0, 1],
    pipes: list(match(MATCH.pipes), 4, blood.duel_pipe).flat(), gates: gates.flatMap((g) => g.slice(0, 4)), gap: gates.map((g) => g[4]),
  };
}
function drawPads() {
  if (!touchy.matches) return;
  const upright = view.turned, y = upright ? innerHeight - 72 : innerHeight * 0.68, now = performance.now();
  for (const [side, at, fresh] of [['left', upright ? 0.19 : 0.1, 0], ['right', upright ? 0.81 : 0.9, 1]]) {
    const s = sticks[side], cx = (s ? s.x0 : innerWidth * at) * dpr, cy = (s ? s.y0 : y) * dpr, r = 46 * dpr;
    // The pad you haven't used yet pulses and shows the move with a ghost thumb.
    const teaching = !s && lesson === fresh && intro <= 0, wave = (Math.sin(now / 300) + 1) / 2;
    pen.globalAlpha = s ? 1 : teaching ? 0.7 + wave * 0.3 : 0.55;
    pen.lineWidth = 2 * dpr;
    pen.strokeStyle = teaching ? '#ffc65a' : 'rgb(239 230 218 / .75)';
    pen.fillStyle = 'rgb(19 10 11 / .45)';
    pen.beginPath(); pen.arc(cx, cy, r, 0, 7); pen.fill(); pen.stroke();
    const d = s ? Math.min(Math.hypot(s.x, s.y), 46) * dpr : teaching && side === 'left' ? 20 * dpr * Math.sin(now / 420) : 0;
    const a = s ? Math.atan2(s.y, s.x) : 0, tx = cx + Math.cos(a) * d, ty = cy + Math.sin(a) * d;
    const thumb = (teaching && side === 'right' ? 17 + wave * 7 : 20) * dpr;
    if (side === 'right') {
      const charge = heart(0, HEART.charge);
      if (charge > 0) { pen.strokeStyle = SHOTS[match(MATCH.shot)].color; pen.lineWidth = 6 * dpr; pen.beginPath(); pen.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); pen.stroke(); }
    }
    pen.fillStyle = 'rgb(239 230 218 / .92)';
    pen.beginPath(); pen.arc(tx, ty, thumb, 0, 7); pen.fill();
    pen.strokeStyle = '#3a1218';
    pen.lineWidth = 2.2 * dpr;
    pen.lineCap = pen.lineJoin = 'round';
    const q = 9 * dpr;
    pen.beginPath();
    if (side === 'left') for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      pen.moveTo(tx, ty); pen.lineTo(tx + ex * q, ty + ey * q);
      pen.moveTo(tx + ex * q * 0.6 - ey * q * 0.35, ty + ey * q * 0.6 - ex * q * 0.35);
      pen.lineTo(tx + ex * q, ty + ey * q);
      pen.lineTo(tx + ex * q * 0.6 + ey * q * 0.35, ty + ey * q * 0.6 + ex * q * 0.35);
    } else {
      pen.arc(tx, ty, q * 0.6, 0, 7);
      for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { pen.moveTo(tx + ex * q * 0.6, ty + ey * q * 0.6); pen.lineTo(tx + ex * q * 1.15, ty + ey * q * 1.15); }
    }
    pen.stroke();
    pen.globalAlpha = 1;
  }
}
function drawMarks(back, dt) {
  const u = view.scale;
  pen.clearRect(0, 0, marks.width, marks.height);
  for (const s of splashes) {
    s.age += dt;
    const t = s.age / 0.45, [x, y] = toScreen(s.x, s.y);
    if (t >= 1) continue;
    pen.globalAlpha = (1 - t) * 0.95;
    pen.lineCap = 'butt';
    if (s.broken) {
      // The charge ring snaps into pieces.
      pen.strokeStyle = '#ffd9d2';
      pen.lineWidth = u * 2 * (1 - t);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + t; pen.beginPath(); pen.arc(x, y, u * (13 + 15 * t), a, a + 0.6 * (1 - t)); pen.stroke(); }
    } else if (s.smash) {
      // Torn blood sprays back over whoever landed it.
      pen.strokeStyle = '#ffc65a';
      pen.lineWidth = u * 2.6 * (1 - t);
      const way = Math.atan2(...turnOut(Math.cos(s.way), Math.sin(s.way)).reverse());
      pen.beginPath();
      for (let i = -3; i <= 3; i++) {
        const a = way + i * 0.38, near = 12 + 26 * t, far = near + (i % 2 ? 13 : 20) * (1 - t * 0.6);
        pen.moveTo(x + Math.cos(a) * near * u, y + Math.sin(a) * near * u);
        pen.lineTo(x + Math.cos(a) * far * u, y + Math.sin(a) * far * u);
      }
      pen.stroke();
    } else {
      pen.strokeStyle = '#fff6ee';
      pen.lineWidth = u * 3 * (1 - t);
      pen.beginPath(); pen.arc(x, y, u * (8 + 46 * (1 - (1 - t) ** 3)), 0, 7); pen.stroke();
    }
  }
  pen.globalAlpha = 1;
  for (const f of fallen) {
    f.age += dt;
    const t = f.age / 0.8, [x, y] = toScreen(f.x, f.y), size = Math.max(u * 19, 30 * dpr) * (1 - t * 0.55), img = ART[f.p][1];
    if (t >= 1 || !img.naturalWidth) continue;
    pen.globalAlpha = 1 - t * t;
    pen.save();
    pen.translate(x, y);
    pen.rotate(t * 0.5);
    pen.drawImage(img, -size / 2, -size / 2, size, size);
    pen.restore();
  }
  pen.globalAlpha = 1;
  drawEdges();
  for (const p of rivals) drawHeart(p, back);
  drawHeart(0, back);
  if (!demo) for (const f of floats) {
    f.age += dt;
    const t = f.age / 1.2;
    if (t >= 1) continue;
    const [x, y0] = toScreen(f.x, f.y), size = Math.max(u * 10, 21 * dpr);
    // They rise clear of the heart, whichever way the basin is turned.
    const y = Math.max(view.y + size, y0 - u * (f.lift + (1 - (1 - t) ** 2) * 11));
    const color = f.icon === 'burst' ? '#ffc65a' : f.icon ? '#d9ccc4' : f.p > 0 ? SIDES[f.p].light : f.good ? '#fff6ee' : '#ff7b7f';
    pen.globalAlpha = Math.min(1, (1 - t) * 2.2);
    pen.font = `italic 700 ${size}px "Bodoni Moda", Georgia, serif`;
    pen.textAlign = 'center';
    pen.lineJoin = 'round';
    pen.fillStyle = color;
    const wide = f.text ? pen.measureText(f.text).width : 0, shift = f.icon && f.text ? size * 0.5 : 0;
    if (f.icon) sign(f.icon, x - (f.text ? wide / 2 + size * 0.08 : 0), y - size * 0.32, size * 0.42, color);
    // A dark edge, then a thin one in the text's own colour to thicken Bodoni's hairlines.
    for (const [w, c] of [[0.24, '#130a0b'], [0.05, color]]) { pen.lineWidth = size * w; pen.strokeStyle = c; pen.strokeText(f.text, x + shift, y); }
    pen.fillText(f.text, x + shift, y);
  }
  pen.globalAlpha = 1;
  while (floats[0]?.age > 1.2) floats.shift();
  while (splashes[0]?.age > 0.45) splashes.shift();
  while (fallen[0]?.age > 0.8) fallen.shift();
  if (!live() || pan) return;
  spotlight();
  drawPads();
  if (mouse.used && !touchy.matches && intro <= 0.6) {
    const r = 9 * dpr, tone = heart(0, HEART.charge) > 0 ? SHOTS[match(MATCH.shot)].color : '#fff6ee';
    for (const [w, c] of [[4.5, '#130a0b'], [2, tone]]) {
      pen.lineWidth = w * dpr;
      pen.strokeStyle = c;
      pen.beginPath(); pen.arc(mouse.x, mouse.y, r, 0, 7);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { pen.moveTo(mouse.x + dx * r * 0.7, mouse.y + dy * r * 0.7); pen.lineTo(mouse.x + dx * r * 1.6, mouse.y + dy * r * 1.6); }
      pen.stroke();
    }
  }
}
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
/// One heart and number for each rival, one length of the vial for everyone, and the run so far.
function buildScores() {
  const crown = document.querySelector('.you .crown');
  $('rivals').replaceChildren(...rivals.map((p) => {
    const el = document.createElement('div'), img = new Image(), b = document.createElement('b'), name = document.createElement('span');
    el.className = 'score rival';
    img.src = `art/${SIDES[p].art}.webp`;
    img.alt = SIDES[p].name;
    b.id = `held-${p}`;
    name.textContent = SIDES[p].name;
    el.append(crown.cloneNode(true), b, name, img);
    return el;
  }));
  $('rivals').dataset.count = rivals.length;
  $('vial').replaceChildren(...['you', 'loose', 'empty', ...rivals].map((k) => {
    const i = document.createElement('i');
    i.id = `vial-${k}`;
    if (SIDES[k]) i.style.background = SIDES[k].vial;
    return i;
  }));
  $('route').replaceChildren(...[0, 1, 2, 3].map((n) => {
    const li = document.createElement('li');
    li.className = n < run.stage ? 'done' : n === run.stage ? 'here' : '';
    li.innerHTML = n === 3 ? '<svg viewBox="0 0 24 24"><path d="M12 21C4 14 3 10.500 3 8a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 2.500-1 6-9 13z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/></svg>';
    li.title = run.path[n] === undefined ? 'Still to come' : VESSELS[run.path[n]].name;
    return li;
  }));
}
/// A sign over each spout: what the next vessel looks like, and who's waiting in it.
function offerSpouts() {
  const u = view.scale / dpr, apart = view.turned ? 42 : 62, two = run.next.length > 1;
  $('spouts').replaceChildren(...run.next.map((v, n) => {
    const el = document.createElement('button'), name = document.createElement('b'), rule = document.createElement('small');
    blood.duel_start(spare, 1, v, run.carried, 50, view.turned ? 1 : 0, 0, 0);
    views();
    const { land: size, field } = survey(spare);
    const who = SIDES.map((_, p) => p).filter((p) => blood.duel_heart(spare, p, HEART.active)).map((p) => ({ x: blood.duel_heart(spare, p, HEART.x), y: blood.duel_heart(spare, p, HEART.y), img: ART[p][0] }));
    const picture = portrait(field, size, who, view.turned, 2 * dpr);
    name.textContent = VESSELS[v].name;
    rule.textContent = VESSELS[v].rule;
    el.type = 'button';
    el.className = 'spout';
    const [x, y] = fromMiddle(two ? (n ? apart : -apart) : 0, view.turned ? -78 : -36);
    el.style.left = `${x / dpr}px`;
    el.style.top = `${y / dpr}px`;
    el.style.width = `${(view.turned ? 76 : 112) * u}px`;
    el.append(picture, name, rule);
    el.onclick = () => { going = n + 1; for (const other of $('spouts').children) other.classList.toggle('picked', other === el); };
    return el;
  }));
}
function hud() {
  const you = heart(0, HEART.held), top = strongest(), them = heart(top, HEART.held), left = Math.ceil(match(MATCH.time)), phase = match(MATCH.phase);
  // While you're between vessels, it says what you're taking with you.
  put($('held-you'), String(phase === TIPPING ? Math.min(run.carried, CARRY_MAX) : you));
  put($('clock'), `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  const lead = you - them, fighting = phase === PLAYING;
  $('clock').classList.toggle('late', fighting && left <= 20 && lead < 0);
  const mark = (el, ahead, held, out) => {
    el.classList.toggle('leads', ahead);
    el.classList.toggle('failing', fighting && held < WEAK && !out);
    el.classList.toggle('out', out);
  };
  mark(document.querySelector('.score.you'), lead > 20, you, false);
  const total = match(MATCH.filled);
  let held = you;
  rivals.forEach((p, i) => {
    const has = conquered >= 0 ? 0 : heart(p, HEART.held), out = !has || !heart(p, HEART.active);
    held += has;
    put($(`held-${p}`), String(has));
    mark($('rivals').children[i], p === top && lead < -20, has, out);
    $(`vial-${p}`).style.width = `${(has / total) * 100}%`;
  });
  const fright = screen === 'play' && !demo && fighting ? Math.max(0, fear[0] - 0.35) / 0.65 : 0;
  $('danger').style.opacity = (fright * (calm.matches ? 0.7 : 0.45 + 0.55 * pulse)).toFixed(3);
  $('vial-you').style.width = `${(you / total) * 100}%`;
  $('vial-loose').style.width = `${(Math.max(0, total - held - match(MATCH.gone)) / total) * 100}%`;
  const playing = screen === 'play';
  let call = '', small = false;
  if (playing && intro > 0) call = intro > 0.6 ? '' : 'Bleed';
  else if (playing && outro > 0) call = match(MATCH.winner) === 1 ? (run.vessel === HEART_VESSEL ? '' : 'Yours') : match(MATCH.time) > 0 ? 'Drained' : 'Time';
  else if (playing && left <= 3 && left > 0) call = String(left);
  else if (screen === 'pour' && phase === ARRIVING && !pan?.out) { call = VESSELS[run.vessel].name; small = true; }
  if (call) put($('call'), call);
  $('call').classList.toggle('show', !!call);
  if (call) $('call').classList.toggle('small', small);
  // Trouble comes before lessons.
  let hint = '', urgent = false;
  if (playing && intro <= 0 && outro <= 0) {
    if (you < WEAK) { hint = 'Nearly drained! Soak up pale blood'; urgent = true; }
    else if (left <= 20 && lead < 0) { hint = `${-lead} behind. Hit now, you hit harder when losing`; urgent = true; }
    else hint = LESSONS[lesson]?.text() ?? (ruleAge < 9 ? VESSELS[run.vessel].rule : '');
  } else if (screen === 'pour' && !pan) {
    if (phase === TIPPING && match(MATCH.choice) === 0) hint = run.next.length > 1 ? 'Swim down the spout you want' : 'Swim down to the Heart';
    else if (phase === ARRIVING) hint = VESSELS[run.vessel].rule;
  }
  document.body.classList.toggle('filling', screen === 'pour' && (phase === ARRIVING || !!pan));
  // Signs turn see-through while your heart is behind them.
  if ($('spouts').childElementCount) {
    const [x, y] = toScreen(heart(0, HEART.x), heart(0, HEART.y));
    for (const el of $('spouts').children) { const r = el.getBoundingClientRect(); el.classList.toggle('over', x / dpr > r.left - 14 && x / dpr < r.right + 14 && y / dpr > r.top - 14 && y / dpr < r.bottom + 14); }
  }
  $('hint').classList.toggle('urgent', urgent);
  if (hint) put($('hint'), hint);
  $('hint').classList.toggle('show', !!hint);
}

// ── The loop ─────────────────────────────────────────────────────────────────────────────────
let clock = 0, owed = 0;
function step() {
  if (screen === 'play' && !demo) {
    if (intro > 0) { intro -= STEP; return; }
    const i = readInput();
    blood.duel_input(world, i.ix, i.iy, i.ax, i.ay, i.fire);
    teach(i);
  }
  if (screen === 'pour') { between(); return; }
  ruleAge += STEP;
  blood.duel_frame(world);
  feel();
  if (conquered >= 0) conquer();
  if (match(MATCH.phase) === PLAYING) return;
  if (demo) { reset(true, false); return; }
  if (screen !== 'play') return;
  if (outro === 0) {
    const won = match(MATCH.winner) === 1, last = won && run.vessel === HEART_VESSEL;
    outro = last ? 1.6 : won ? 0.8 : 1.6;
    if (last) { conquered = 0; for (const p of living()) fall(p); }
    trauma = 0.6;
    sound.charging(0);
    sound.bell(match(MATCH.winner) === 1);
  }
  outro -= STEP;
  if (outro <= 0) { outro = 0; finish(); }
}
let flow = 0, gushed = false;
/// One step of the pour: you swim for a spout, fall down it, and fill the next vessel.
function between() {
  const phase = match(MATCH.phase);
  if (phase === TIPPING) {
    const i = readInput();
    if (Math.hypot(i.ix, i.iy) > 0.3) going = 0;
    blood.duel_input(world, i.ix, i.iy, i.ax, i.ay, 0);
    if (going) blood.duel_go(world, going);
  }
  blood.duel_frame(world);
  // The slurping follows how much blood is on its way out of one vessel or into the next.
  const gone = match(MATCH.gone), was = flow;
  flow += (Math.min(1, Math.abs(gone - seen.gone) / 8) - flow) * 0.12;
  seen.gone = gone;
  if (flow > 0.35) gushed = true;
  const dry = gushed && flow < 0.12 && flow < was;
  if (dry) gushed = false;
  sound.pour(flow, dry);
  if (phase === TIPPING && !pan && match(MATCH.poured) > 0.3) leave();
  if (phase === ARRIVING && match(MATCH.phase) === PLAYING) {
    steady[0] = heart(0, HEART.held);
    sound.pour(0);
    intro = 0.6;
    ruleAge = 0;
    pan = null;
    show('play');
  }
}
/// The last duel is won, so every drop in the Heart turns to yours, spreading out from you.
function conquer() {
  conquered += STEP * (camera.roams ? 280 : 130);
  const [x, y, , , , owner] = views(), hx = heart(0, HEART.x), hy = heart(0, HEART.y);
  for (let i = 0; i < drops; i++) if (owner[i] < 5 && owner[i] !== 1 && Math.hypot(x[i] - hx, y[i] - hy) < conquered) owner[i] = 1;
}
/// Moves the camera down the pipe. Returns how far the picture has slid.
function slide(dt) {
  if (!pan) return [0, 0];
  pan.t += dt / (calm.matches ? 0.001 : pan.out ? 0.75 : 0.85);
  const tall = spread()[1] * view.scale, rim = 24 * view.scale;
  if (pan.out) {
    if (pan.t >= 1) { arrive(); return slide(0); }
    return [0, -(base.y + tall + rim) * pan.t ** 2];
  }
  const left = Math.max(0, 1 - pan.t) ** 3;
  if (pan.t >= 1) pan = null;
  return [(pan?.x ?? 0) * left, (liquid.height - base.y + rim) * left];
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - clock) / 1000, 0.1);
  keepPace((now - clock) / 1000);
  clock = now;
  padMenus();
  const still = screen === 'paused';
  if (!still) {
    if (freeze > 0) freeze -= dt;
    // The last moments of a round play out in slow motion.
    else owed = Math.min(owed + dt * (outro > 0 ? 0.35 : 1), STEP * 4);
    while (owed >= STEP) { owed -= STEP; if (!(screen === 'title' && calm.matches)) step(); }
    heartbeat(dt);
    spin += match(MATCH.swing) * dt * 1.1;
    trauma = Math.max(0, trauma - dt * 1.7);
    flash = Math.max(0, flash - dt * 5);
  }
  // A practice match plays under the title. The title wells up on arrival and drains away when a duel starts.
  title.amount = Math.min(1, Math.max(0, title.amount + (screen === 'title' ? dt / 1.3 : -dt / 0.55)));
  const back = STEP - Math.min(owed, STEP);
  const shake = calm.matches || still ? 0 : trauma * trauma * view.scale * 5 * (demo ? 0.3 : 1);
  follow(still ? 0 : dt);
  const [across, down] = slide(still ? 0 : dt);
  view.x = base.x + Math.sin(now * 0.071) * shake + across;
  view.y = base.y + Math.sin(now * 0.093 + 2) * shake + down;
  view.tilt = run.vessel === CRADLE && !calm.matches && match(MATCH.phase) !== TIPPING ? match(MATCH.swing) * 0.055 : 0;
  view.light = turnIn(-0.65, -0.76);
  view.seen = camera.roams ? inSight(14) : null;
  if (camera.roams) { const [x, y, w, h] = inSight(0); blood.duel_view(world, x + w / 2, y + h / 2, w / 2, h / 2); }
  const onTitle = screen === 'title', beating = calm.matches ? 0 : 0.34;
  const amount = calm.matches ? +onTitle : 1 - (1 - title.amount) ** 2;
  const rings = SIDES.flatMap((_, p) => [heart(p, HEART.x), heart(p, HEART.y), sinceBeat, heart(p, HEART.active) * beating]);
  renderer.draw(views(), back, view, calm.matches || onTitle ? 0 : flash, still || freeze > 0, rings, {
    amount, veil: 0.7 * (onTitle ? amount : amount ** 4), draining: !onTitle, time: calm.matches ? 0 : now / 1000,
    hearts: title.page.hearts.flatMap((at) => [...at, sinceBeat, beating]),
  }, works());
  drawMarks(back, still ? 0 : dt);
  hud();
}

try {
  renderer = makeRenderer(liquid);
  if (!renderer) throw new Error('This game needs WebGL 2, which this browser has turned off or doesn’t support.');
  await Promise.all([load(), fontReady()]);
  document.body.classList.add('inked');
  addEventListener('resize', resize);
  resize();
  reset(true, false);
  show('title');
  $('start').focus({ preventScroll: true });
  // For tests and for poking at the match from the console.
  window.duel = { heart, match, HEART, MATCH, views, begin, slot: () => run, run: (n) => { while (n-- > 0) step(); }, get screen() { return screen; } };
  clock = performance.now();
  requestAnimationFrame(loop);
} catch (e) {
  show('title');
  document.querySelector('#title .pitch').textContent = `The duel couldn’t start. ${e.message}`;
  $('start').hidden = true;
}
