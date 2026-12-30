// Runs the match: input in, 60 fixed steps a second through the Blood module, pictures and sound out.
// All the rules live in ../duel/*.blood.
import { makeRenderer, WIDTH, HEIGHT } from './render.js';
import { makeSound } from './sound.js';
import { makePractice } from './practice.js';
import { makeSite } from './site.js';
import { makeBody } from './body.js';
import { fontReady, writeTitle } from './title.js';
import { ease, proboscis, taproot, weave } from './veins.js';
import { keep, span, SITES, isSite, SKIN, BONE, ARTERY, STOMACH, EYE, BRAIN, BASIN, ACID, BACKDRAFT, BIG, CENTRIFUGE, CRADLE, DISH, DRAIN, GIFTS, HEART_VESSEL, HOUND, LAST, LEECH, PROBOSCIS, RAM, STAR, SYRINGE, TEETH, THICK, TIERS, TWIN, VESSELS, WOUND, HUMOURS, RED, cast, hearts, unopened, newRun, nextUp, portrait, twoJars } from './run.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 60;
const HEART = { x: 0, y: 1, vx: 2, vy: 3, charge: 4, held: 5, active: 6, aimX: 7, aimY: 8, clashWait: 9, dealt: 10, fed: 11, strikes: 12, spoiled: 13, clot: 14, rush: 15, crust: 16, spares: 17, callus: 18, struck: 19 };
const MATCH = { time: 0, phase: 1, winner: 2, jets: 3, hits: 4, heartHits: 5, absorbed: 6, clashes: 7, clashX: 8, clashY: 9, shot: 10, depth: 11, knock: 12, cost: 13, swing: 14, squeeze: 15, beats: 16, pipes: 17, gates: 18, gone: 19, choice: 20, poured: 21, pending: 22, smashes: 23, smasher: 24, torn: 25, filled: 26, turned: 27, arm: 28, warn: 29, flushing: 30, surge: 31, holes: 32, broken: 33, parries: 34, parried: 35, revivals: 36, revived: 37, press: 38, stroke: 39, needle: 40, cracks: 41, drunk: 42, parted: 43, carriedOn: 44, shared: 45, lunges: 46, latches: 47, snaps: 48, snapper: 49, sucked: 50, nose: 51, burnt: 52, snapped: 53, bites: 54, biter: 55, bitten: 56, biteX: 57, biteY: 58, knitted: 59, burst: 60, gotIn: 61, shut: 62, snags: 63, puffs: 64, places: 65, knocks: 66, knockBy: 67, gripped: 68, spark: 69, sparkFrom: 70, parked: 71, rushing: 72 };
const CARRY_MAX = 620;
const HEAD_ON = 9; // The same as HEAD_ON in ../duel/rules.blood.
const PLAYING = 0, FINISHED = 1, TIPPING = 2, ARRIVING = 3, RESTING = 4;
// What the forecast says about your shot, from ../duel/forecast.blood.
const MISS = 0, FEEDS = 1, PAYS = 2, HEART_SHOT = 3, SHARES = 4;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const touchy = matchMedia('(hover: none) and (pointer: coarse)');
const query = new URLSearchParams(location.search);

const liquid = $('liquid'), marks = $('marks'), pen = marks.getContext('2d');
const sound = makeSound();
let blood, world, spare, drops, arrays, renderer;
let land = { wide: WIDTH, high: HEIGHT, cols: 0, rows: 0 };

// ── The Blood module ─────────────────────────────────────────────────────────────────────────
/// An error whose message is fit to show a player.
const plain = (text) => Object.assign(new Error(text), { plain: true });
async function load() {
  const bytes = await (await fetch('duel.wasm')).arrayBuffer();
  blood = (await WebAssembly.instantiate(bytes, {})).instance.exports;
  blood.__wasm_call_ctors?.();
  drops = blood.duel_drops();
  world = blood.blood_alloc(blood.duel_size(), 16) >>> 0;
  spare = blood.blood_alloc(blood.duel_size(), 16) >>> 0;
  if (!world || !spare) throw plain('There isn’t enough memory. Close some tabs and refresh the page.');
}
// The first arrays in the Blood `World` struct, read in place: x, y, vx, vy, flight, owner, then the walls,
// then how long each drop has been cut off.
const WALLS = 81426; // Two bytes each, counting 64ths of a unit.
function views() {
  const { buffer } = blood.memory;
  if (arrays?.[0].buffer !== buffer) {
    arrays = [0, 1, 2, 3, 4].map((i) => new Float32Array(buffer, world + i * drops * 4, drops));
    arrays.push(new Uint8Array(buffer, world + 5 * drops * 4, drops));
    arrays.push(new Float32Array(buffer, world + 21 * drops + WALLS * 2, drops));
  }
  return arrays;
}
/// How big a vessel's world is, and its grid of distances to the wall.
function survey(w) {
  const [wide, high, cols, rows] = [0, 1, 2, 3].map((f) => blood.duel_land(w, f));
  return { land: { wide, high, cols, rows }, field: Float32Array.from(new Int16Array(blood.memory.buffer, w + 21 * drops, cols * rows), (v) => v / 64) };
}
const heart = (side, field) => blood.duel_heart(world, side, field);
const match = (field) => blood.duel_match(world, field);
// Who's in this duel, and which of them are still in it. You're always 0.
let rivals = [1];
/// What each side is made of, by number: you, the rivals and your twin.
let sides = cast(RED);
/// Puts everyone in their colours for whichever humour you are.
function dress(kind) {
  sides = cast(kind);
  document.body.style.setProperty('--you', sides[0].ring);
  document.querySelector('.you img').src = `art/${sides[0].art}.webp`;
}
/// What you hold altogether: with a twin, you share a score.
const yours = () => heart(0, HEART.held) + heart(TWIN, HEART.held);
const twinned = () => heart(TWIN, HEART.active) > 0;
/// The proboscis a side has out: 0 what it's doing (1 going out, 2 in someone, 3 coming home), 1 and 2 its
/// tip, 3 how close it is to breaking, 4 whether it's in a heart, 5 whose.
const jaw = (p, field) => blood.duel_jaw(world, p, field);
const tube = (p, field) => blood.duel_tube(world, p, field);
const living = () => rivals.filter((p) => heart(p, HEART.active));
const strongest = () => !rivals.length ? 1 : rivals.reduce((a, b) => heart(b, HEART.held) > heart(a, HEART.held) ? b : a);
/// The rival to aim at: the closest one you can see, if you can see any.
const nearest = () => living().sort((a, b) => onScreen(b) - onScreen(a) || away(a) - away(b))[0] ?? rivals[0];
/// What a plain press aims at: the nearest rival, or the nearer jar.
const target = () => {
  if (rivals.length) return [heart(nearest(), HEART.x), heart(nearest(), HEART.y)];
  if (isSite(run.vessel)) return site.target();
  const at = [0, 1].map((k) => [blood.duel_jar(world, k, 0), blood.duel_jar(world, k, 1)]), far = ([x, y]) => Math.hypot(x - heart(0, HEART.x), y - heart(0, HEART.y));
  return far(at[0]) < far(at[1]) ? at[0] : at[1];
};
const away = (p) => Math.hypot(heart(p, HEART.x) - heart(0, HEART.x), heart(p, HEART.y) - heart(0, HEART.y));

// ── Screen ───────────────────────────────────────────────────────────────────────────────────
const view = { x: 0, y: 0, scale: 1, turned: false, tilt: 0, light: [-0.65, -0.76] };
let base = { x: 0, y: 0 }, dpr = 1, sharpness = 2;
// Some vessels are bigger than the screen, so the picture follows you: `x` and `y` are right of and
// below the vessel's middle, and the rest is the part of the screen between the scores and your thumbs.
const camera = { roams: false, x: 0, y: 0, top: 0, foot: 0, side: 0, midX: 0, midY: 0, pull: 0 };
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
  if ($('spouts').childElementCount) { if ($('spouts').firstChild.classList.contains('label')) offerJars(); else offerSpouts(); }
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
  // Skin has no edge to show, so it fills the screen, however wide, and the picture stops before the end of it.
  const sheet = isSite(run.vessel);
  if (sheet) {
    const rest = foot > 100 * dpr ? foot * 0.55 : 0;
    view.scale = Math.max(Math.min(liquid.width, liquid.height) / 205, liquid.width / across, (liquid.height - top - rest) / down);
    const keep = (v, half, before, after) => Math.max(-half + before / view.scale, Math.min(half - after / view.scale, v));
    camera.x = keep(camera.x, across / 2, midX, liquid.width - midX);
    camera.y = keep(camera.y, down / 2, midY - top, liquid.height - rest - midY);
    base = { x: midX - (across / 2 + camera.x) * view.scale, y: midY - (down / 2 + camera.y) * view.scale };
    return;
  }
  const close = Math.min(liquid.width, liquid.height) / CLOSE, all = Math.min((liquid.width - side * 2) / (across + 24), (liquid.height - top - foot) / (down + 24));
  // Once the Heart is yours, it pulls back to show you all of it.
  const back = conquered < 0 || calm.matches ? camera.pull : Math.min(1, conquered / 300);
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
  // While a big vessel drains, you see further, to find your way to the holes.
  const far = screen === 'pour' && match(MATCH.holes) > 0 ? 0.62 : 0;
  camera.pull += (far - camera.pull) * (dt < 0 ? 1 : 1 - Math.exp(-dt * 2.2));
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
let lastAim = [1, 0], padFire = false, padHeld = new Set(), padAt = -1e9;

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  // On a menu, the arrows go between the choices, though left and right move a slider you're on.
  if (!live()) { if (/^Arrow/.test(e.code) && !(document.activeElement?.type === 'range' && /Left|Right/.test(e.code))) { e.preventDefault(); choose(/Down|Right/.test(e.code) ? 1 : -1); return; } }
  else if (e.code in MOVES || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Escape' || e.code === 'KeyP') { if (live()) pause(); else if (screen === 'paused') resume(); }
  if (e.code === 'Escape' && screen === 'hearts') home();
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
    aim = Math.hypot(s.x, s.y) > 14 ? turnIn(s.x, s.y) : target().map((v, i) => v - (i ? hy : hx));
  }
  const pad = navigator.getGamepads?.().find((p) => p?.connected && p.axes.length >= 4);
  if (pad) {
    const [lx, ly, rx, ry] = pad.axes;
    if (Math.hypot(lx, ly) > 0.18) { mx = lx; my = ly; }
    if (Math.hypot(rx, ry) > 0.3) { aim = turnIn(rx, ry); mouse.used = false; }
    padFire = pad.buttons[7]?.value > 0.3 || pad.buttons[5]?.pressed;
    fire ||= padFire;
    if (padFire || Math.hypot(lx, ly) > 0.18) padAt = performance.now();
  }
  if (aim && Math.hypot(...aim) > 1) lastAim = aim;
  const m = Math.max(Math.hypot(mx, my), 1);
  const [ix, iy] = turnIn(mx / m, my / m);
  return { ix, iy, ax: lastAim[0], ay: lastAim[1], fire: fire ? 1 : 0 };
}
/// What there is to pick on the menu that's up.
const choices = () => [...document.querySelectorAll(`#${screen} :is(button, input)`)].filter((el) => el.getClientRects().length);
function choose(by) {
  const all = choices(), at = all.indexOf(document.activeElement);
  all[at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length]?.focus({ focusVisible: true });
}
/// Menus on a gamepad: the stick or the arrows pick, A presses and Start pauses.
function padMenus() {
  const pad = navigator.getGamepads?.().find((p) => p?.connected), was = padHeld, down = (n) => !!pad?.buttons[n]?.pressed;
  const [x, y] = pad?.axes ?? [0, 0];
  padHeld = new Set(Object.entries({ a: down(0), b: down(1), start: down(9), up: down(12) || y < -0.6, down: down(13) || y > 0.6, left: down(14) || x < -0.6, right: down(15) || x > 0.6 }).filter(([, on]) => on).map(([k]) => k));
  const now = (k) => padHeld.has(k) && !was.has(k);
  if (live()) { if (now('start')) pause(); return; }
  if (screen === 'loading' || document.body.classList.contains('going')) return;
  if (screen === 'paused' && (now('b') || now('start'))) { resume(); return; }
  if (screen === 'hearts' && now('b')) { home(); return; }
  if (now('up')) choose(-1);
  if (now('down')) choose(1);
  const at = choices().find((el) => el === document.activeElement), by = now('right') - now('left');
  if (by && at?.type === 'range') { at[by > 0 ? 'stepUp' : 'stepDown'](); at.dispatchEvent(new Event('input')); at.dispatchEvent(new Event('change')); } else if (by) choose(by);
  if (now('a') || now('start')) { if (!at) choose(1); else if (at.type !== 'range') at.click(); }
}

// ── A run: Basin, two choices, then the Heart, with a dish of jars after each win ────────────
// `play` is a duel, `room` is the dish and `pour` is any way from one vessel to the next.
let screen = 'loading', before = 'play', demo = true, intro = 0, outro = 0;
let run = newRun(), pan = null, going = 0, ruleAge = 0, conquered = -1, cappedUntil = 0, givenUntil = 0, glory = 0, shell = 0, twinShell = 0, carriedUntil = 0, chords = 0, prize = null;
// How far your heart is out of the syringe, and whether it's drawing you up: 1 as the needle comes down, then 2 or more.
let tucked = 1, drawing = 0, ran = 0;
const live = () => screen === 'play' || screen === 'pour' || screen === 'room';
function show(name) {
  screen = name;
  document.body.dataset.screen = name;
  if (name !== 'play' && name !== 'room') sound.calm();
}
const newSeed = () => query.has('seed') ? Number(query.get('seed')) >>> 0 : (Math.random() * 2 ** 32) >>> 0;
function reset(isDemo, pour) {
  demo = isDemo;
  blood.duel_start(world, newSeed(), run.vessel, run.carried, VESSELS[run.vessel].skill, view.turned ? 1 : 0, pour ? 1 : 0, isDemo ? 1 : 0);
  if (!isDemo && run.heart) blood.duel_become(world, run.heart);
  if (!isDemo) run.gifts.forEach((n, k) => { if (n) blood.duel_give(world, 0, k, n); });
  if (!isDemo && run.thick) blood.duel_thicken(world, 0);
  if (!isDemo && run.practice) blood.duel_practice(world);
  document.body.classList.toggle('practising', !isDemo && !!run.practice);
  dress(isDemo ? RED : run.heart);
  views();
  const { land: size, field } = survey(world);
  land = size;
  camera.roams = land.wide * land.high > WIDTH * HEIGHT;
  camera.pull = 0;
  document.body.classList.toggle('roams', camera.roams);
  document.body.classList.toggle('resting', run.vessel === DISH);
  document.body.classList.toggle('site', isSite(run.vessel));
  frame();
  follow(-1);
  renderer.build(field, land);
  rivals = [1, 2, 3].filter((p) => heart(p, HEART.active));
  const each = (f) => sides.map((_, p) => f(p));
  seen = { knocks: 0, jets: 0, hits: 0, heartHits: 0, absorbed: 0, clashes: 0, smashes: 0, clotted: false, beats: 0, warned: false, parries: 0, revivals: 0, cracks: 0, drunk: 0, burst: 0, knitted: 0, gotIn: 0, snags: 0, puffs: 0, parted: 0, carriedOn: 0, shared: 0, lunges: 0, latches: 0, snaps: 0, sucked: 0, burnt: 0, snapped: 0, bites: 0, creaked: 0, jolt: 0, at: [0, 0], callus: 0, twinCallus: 0, hurt: 0, gone: match(MATCH.gone), charge: each(() => 0), spoiled: each(() => 0), struck: each((p) => heart(p, HEART.struck)), landed: 0, rung: {}, since: each(() => 0), active: each((p) => heart(p, HEART.active)), shot: null, pays: false };
  steady = each((p) => p === 0 ? run.carried * (run.thick ? THICK.worth : 1) : heart(p, HEART.held));
  fear = each(() => 0);
  floats.length = splashes.length = fallen.length = shards.length = broken.length = spray.length = flakes.length = gashes.length = 0;
  prize = null;
  freeze = trauma = flash = outro = going = drawing = ran = 0;
  tucked = 1;
  body.stop();
  conquered = -1;
  chords = 0;
  document.body.classList.remove('won');
  sound.hush();
  renderer.clean();
  buildScores();
}
/// Starts one of the three modes: 'battle' is Bad Blood, 'body' is New Blood and 'practice' is First Blood.
/// Someone who has never played gets the practice round before their first battle. `as` is the humour to fight
/// as. The other two modes are always blood's.
function begin(mode, as) {
  sound.start();
  dropInput();
  run = newRun(mode === 'practice' ? undefined : query);
  // The address can pick a vessel or a site, but only for the mode it belongs to.
  if (isSite(run.vessel) !== (mode === 'body')) run = newRun();
  if (mode === 'body' && !isSite(run.vessel)) run.vessel = SITES[0];
  run.mode = mode;
  run.heart = mode === 'battle' ? as ?? run.heart : RED;
  pan = null;
  $('spouts').replaceChildren();
  if (run.vessel === DISH) { run.jars = twoJars(run); reset(false, true); show('pour'); return; }
  if (isSite(run.vessel)) { body.fetch(); travel(run.vessel); return; }
  run.practice = mode === 'practice' || (!practised() && !run.trial && run.vessel === BASIN);
  $('skip').textContent = leaving();
  square();
  if (run.practice) practice.start();
}
/// Which heart to fight with, once there's more than one open. It comes back to the one you last picked.
let picked = RED;
function battle() {
  if (hearts().filter((h) => h.open).length < 2 || query.has('as')) { begin('battle'); return; }
  $('rack').replaceChildren(...hearts().map(({ kind, open, wins, fast }) => {
    const el = document.createElement(open ? 'button' : 'div'), img = new Image(), name = document.createElement('b'), does = document.createElement('span'), won = document.createElement('small');
    img.src = `art/${HUMOURS[kind].art}.webp`;
    img.alt = '';
    name.textContent = HUMOURS[kind].name;
    does.textContent = open ? HUMOURS[kind].does : kind === unopened() ? 'Win once more to open' : 'Still locked';
    won.textContent = !open ? '' : wins ? `${wins} ${wins === 1 ? 'win' : 'wins'}, best ${span(fast)}` : 'No wins yet';
    won.classList.toggle('crowned', wins > 0);
    el.className = open ? 'heart' : 'heart shut';
    el.style.setProperty('--ring', HUMOURS[kind].ring);
    el.append(img, name, does, won);
    if (open) { el.type = 'button'; el.dataset.kind = kind; el.onclick = () => { picked = kind; begin('battle', kind); }; }
    return el;
  }));
  sound.start();
  show('hearts');
  ($('rack').querySelector(`[data-kind="${picked}"]`) ?? $('rack').firstChild).focus({ preventScroll: true });
}
/// You and your rival square up for the first duel, or to practise for it.
function square() {
  reset(false, false);
  intro = 2.1;
  ruleAge = 0;
  lesson = run.stage > 0 || isSite(run.vessel) ? LESSONS.length : learned();
  site.start();
  lessonAge = 0;
  show('play');
  document.activeElement?.blur();
}
// ── The body ─────────────────────────────────────────────────────────────────────────────────
const body = makeBody($);
/// How the syringe leans, and how big it is, over your heart and over the picture of the body.
const lying = () => view.turned ? { high: innerHeight * 0.80, turn: 15 } : { high: innerHeight * 0.80, turn: 36 };
const small = () => ({ high: innerHeight * (innerWidth > innerHeight ? 0.62 : 0.44), turn: 24 });
const overHeart = () => { const [x, y] = toScreen(heart(0, HEART.x), heart(0, HEART.y)); return { x: x / dpr, y: y / dpr, ...lying() }; };
/// Off the screen, back the way the needle points.
const outOf = (at, by = 1.1) => ({ ...at, x: at.x + Math.sin(at.turn * Math.PI / 180) * at.high * by, y: at.y - Math.cos(at.turn * Math.PI / 180) * at.high * by });
/// Goes to a site of the body with this much blood, which comes out of the syringe.
function visit(vessel, carried) {
  sound.start();
  dropInput();
  Object.assign(run, { vessel, carried });
  square();
  intro = 2.5;
  blood.duel_syringe(world);
  tucked = 0;
  const speed = calm.matches ? 0.01 : 1;
  body.play([
    { start: () => ({ ...outOf(overHeart()), full: 1 }), to: () => ({ ...outOf(overHeart()), full: 1 }), long: 0.42 * speed, then: () => document.body.classList.remove('diving', 'going') },
    { start: () => ({ ...outOf(overHeart()), full: 1 }), to: () => ({ ...overHeart(), full: 1 }), long: 0.34 * speed, then: () => { sound.jab(); buzz(30); trauma = Math.min(1, trauma + 0.45); } },
    { to: () => ({ ...overHeart(), full: match(MATCH.parked) / run.carried }), until: () => !match(MATCH.parked) || intro <= 0, during: () => { tucked = Math.max(tucked, 1 - match(MATCH.parked) / run.carried); sound.pour(0.75); }, then: () => { tucked = 1; sound.pour(0, true); } },
    { to: () => ({ ...outOf(overHeart()), full: 0 }), long: 0.42 * speed, then: () => body.stop() },
  ]);
}
/// A site is healed, so the needle comes down and draws you up.
function takeUp() {
  drawing = 1;
  tally();
  const speed = calm.matches ? 0.01 : 1, had = Math.max(1, heart(0, HEART.held));
  body.play([
    { start: () => ({ ...outOf(overHeart()), full: 0 }), to: () => ({ ...overHeart(), full: 0 }), long: 0.40 * speed, then: () => { drawing = 2; sound.jab(); buzz(30); trauma = Math.min(1, trauma + 0.35); } },
    // The last few drops can be a long way off, so it doesn't wait for them all.
    { to: () => ({ ...overHeart(), full: 1 - heart(0, HEART.held) / had }), until: () => heart(0, HEART.held) < had * 0.03 || drawing > 2 + 1.9, during: (_, dt) => { drawing += dt; sound.pour(0.85); }, then: () => sound.pour(0, true) },
    { to: () => ({ ...overHeart(), full: 1 }), long: 0.22 * speed, curve: (t) => t, during: (t) => { tucked = 1 - t; } },
    { to: () => ({ ...outOf(overHeart()), full: 1 }), long: 0.38 * speed, then: showBody },
  ]);
}
/// What you did there. The words go up beside the body once the syringe has you.
function tally() {
  const words = site.words(), took = 600 - match(MATCH.time), burst = match(MATCH.burst), next = SITES.find((s) => !run.healed.includes(s) && s !== run.vessel && s > run.vessel);
  run.healing += took;
  run.healed.push(run.vessel);
  run.carried = Math.min(CARRY_MAX, Math.max(350, yours()));
  $('well').textContent = next ? 'Healed' : 'Back to life';
  $('done').textContent = `${words.done} in ${span(took)} and burst ${burst} ${burst === 1 ? 'germ' : 'germs'}.${next || run.healed.length < 2 ? '' : ` The whole body took you ${span(run.healing)}.`}`;
  $('onward').textContent = next ? site.words(next).on : 'Go again';
  $('onward').onclick = next ? () => travel(next) : () => { run = newRun(); run.mode = 'body'; travel(SITES[0]); };
  run.next = next;
}
function showBody() {
  drawing = 0;
  sound.pour(0);
  body.stop();
  body.dive(null);
  body.mark(run.healed, run.next);
  document.body.classList.remove('going');
  show('body');
  // It hangs over where you've just been.
  const here = run.vessel;
  body.play([{ start: () => ({ ...body.spot(here), ...small(), full: 1, show: 0 }), to: () => ({ ...hover(body.spot(here)), full: 1 }), long: 0.5 }, { to: () => ({ ...hover(body.spot(here)), full: 1 }), until: () => false }]);
  if (!run.next) sound.bell(true);
  $('onward').focus({ preventScroll: true });
}
const hover = (at) => ({ ...outOf({ ...at, ...small() }, 0.10) });
/// The syringe carries you over the body to the next site, and in.
function travel(next) {
  sound.start();
  dropInput();
  document.activeElement?.blur();
  const first = screen !== 'body', to = () => ({ ...body.spot(next), ...small(), full: 1 });
  if (calm.matches) { visit(next, run.carried); return; }
  body.dive(null);
  body.mark(run.healed, next);
  $('well').textContent = VESSELS[next].name;
  document.body.classList.add('going');
  show('body');
  const here = first ? null : run.vessel;
  body.play([
    { start: () => first ? { ...outOf(hover(body.spot(next)), 1.3), full: 1 } : { ...hover(body.spot(here)), full: 1 }, to: () => ({ ...hover(body.spot(next)), full: 1 }), long: first ? 1.1 : 1.0, over: first ? 0 : innerHeight * 0.07 },
    { to: () => ({ ...outOf(to(), 0.15), full: 1 }), long: 0.16 },
    { to, long: 0.09, curve: (t) => t, then: () => {
      // The site is ready underneath by the time you're through the skin.
      sound.jab(); buzz(40); body.dive(next); document.body.classList.add('diving'); visit(next, run.carried);
    } },
  ]);
}
/// Practice is over, or you've had enough of it, so this time it counts.
function endPractice() {
  try { localStorage.setItem('bfb-practised', '1'); } catch { /* private window */ }
  sound.start();
  dropInput();
  sound.charging(0);
  if (run.mode === 'practice') { graduate(); return; }
  run.practice = false;
  square();
}
/// You came to practise, so nothing starts until you say so.
function graduate() {
  $('trophy').src = `art/${sides[0].art}.webp`;
  $('verdict').textContent = 'You’re ready';
  $('tally').textContent = 'That’s everything you need. In a real fight, whoever holds the most blood when time runs out wins.';
  $('again').textContent = 'On to Bad Blood';
  $('again').onclick = () => begin('battle');
  $('over').hidden = $('recap').hidden = true;
  $('home').onclick = home;
  sound.bell(true);
  show('result');
  $('again').focus({ preventScroll: true });
}
/// The duel is won or a jar is broken, so the vessel lets you out. A win leads to the jars. A big vessel
/// has a second way out that fills you up instead, and the dish leads on to the next duel.
function tip() {
  const held = yours();
  if (run.vessel === DISH) run.exits = nextUp(run).map((to) => ({ to }));
  else {
    run.exits = [{ to: DISH }];
    if (BIG.includes(run.vessel) && run.stage === LAST - 1) run.exits.splice(Math.random() < 0.5 ? 0 : 1, 0, { to: HEART_VESSEL, thick: true });
  }
  blood.duel_tip(world, run.exits.length, view.turned ? 1 : 0);
  // The Drain owes you some of what it swallowed, and it's yours however fast you leave.
  const owed = match(MATCH.pending);
  run.carried = Math.min(held + owed, CARRY_MAX);
  givenUntil = owed ? clock + 3600 : 0;
  cappedUntil = run.vessel !== DISH && held + owed > CARRY_MAX ? Math.max(clock, givenUntil) + 2600 : 0;
  seen.gone = match(MATCH.gone);
  flow = going = 0;
  gushed = false;
  run.retry = true;
  offerSpouts();
  show('pour');
}
/// Follows your blood down the pipe: the old vessel leaves by the top of the screen.
function leave() {
  if (match(MATCH.holes)) {
    // Down a hole, the whole picture closes in on it.
    const n = match(MATCH.choice) - 1;
    pan = { t: 0, out: true, hole: [blood.duel_hole(world, n, 0), blood.duel_hole(world, n, 1)] };
    $('spouts').replaceChildren();
    return;
  }
  const n = match(MATCH.choice) - 1, [x] = toScreen(blood.duel_pipe(world, n, 0), blood.duel_pipe(world, n, 1));
  pan = { t: 0, out: true, x: x - view.x + base.x };
  $('spouts').replaceChildren();
}
/// Swaps in the next vessel while only the pipe is in view, lined up so the blood never breaks.
function arrive() {
  const { to, thick } = run.exits[Math.min(match(MATCH.choice), run.exits.length) - 1];
  run.vessel = to;
  if (thick) run.thick = true;
  if (to === DISH) run.jars = twoJars(run);
  else { run.stage++; run.path.push(to); }
  reset(false, true);
  const [x] = toScreen(heart(0, HEART.x), heart(0, HEART.y));
  pan = { t: 0, out: false, x: (pan?.x ?? x) - (x - view.x + base.x) };
}
function pause() {
  if (!live()) return;
  before = screen;
  show('paused');
  sound.charging(0);
  sound.pour(0);
  trauma = 0;
  // What you're carrying, spelled out. There's no time to read it in a fight.
  const held = run.heart ? [{ src: `art/${sides[0].art}.webp`, name: HUMOURS[run.heart].name, does: HUMOURS[run.heart].does }] : [];
  held.push(...run.gifts.flatMap((n, k) => n ? [{ src: `art/${GIFTS[k].art}.webp`, name: GIFTS[k].name + (n > 1 ? ' ×2' : ''), does: GIFTS[k].does[n - 1] }] : []));
  if (run.thick) held.push({ src: 'art/thick.svg', name: 'Thick blood', does: THICK.does });
  $('holding').replaceChildren(...held.map(({ src, name, does }) => {
    const li = document.createElement('li'), img = new Image(), text = document.createElement('p'), b = document.createElement('b');
    img.src = src;
    img.alt = '';
    b.textContent = name;
    text.append(b, does);
    li.append(img, text);
    return li;
  }));
  $('holding').hidden = !held.length;
  $('leave').textContent = leaving();
  sure = false;
  $('resume').focus({ preventScroll: true });
}
let sure = false;
const leaving = () => run.practice ? (run.mode === 'practice' ? 'Leave practice' : 'Skip practice') : isSite(run.vessel) ? 'Leave' : 'Leave this run';
/// Back to the title. It ends the run, so it takes two presses.
function abandon() {
  if (run.practice) { skip(); return; }
  if (!sure) { sure = true; $('leave').textContent = isSite(run.vessel) ? 'Press again to leave' : 'Press again to end the run'; return; }
  // Leaving while the Heart is still turning to your blood doesn't lose you the win.
  if (!isSite(run.vessel)) keep(run, conquered >= 0);
  home();
}
/// Practice you were given before a battle leads into it. Practice you chose leads back to the title.
function skip() {
  if (run.mode !== 'practice') { endPractice(); return; }
  sound.charging(0);
  home();
}
/// Back to the title, on the mode you were just playing.
function home() {
  const was = { body: 'heal', practice: 'practise' }[run.mode] ?? 'start';
  run = newRun();
  pan = null;
  $('spouts').replaceChildren();
  document.body.classList.remove('going', 'diving');
  dropInput();
  reset(true, false);
  show('title');
  resize();
  $(was).focus({ preventScroll: true });
}
function resume() { dropInput(); clock = performance.now(); show(before); $('resume').blur(); }
const left = () => { const s = Math.ceil(match(MATCH.time)); return s === 1 ? '1 second' : `${s} seconds`; };
/// Small maps of the vessels you fought in, in order, with how each went. What you never reached stays a drop.
function drawTrail(won) {
  const mark = (path) => `<svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`, drop = $('route').querySelector('svg').outerHTML, end = $('route').lastElementChild.querySelector('svg').outerHTML;
  $('trail').replaceChildren(...TIERS.map((_, n) => {
    const li = document.createElement('li'), v = run.path[n];
    if (n > run.stage || v === undefined) { li.className = 'ahead'; li.innerHTML = n === LAST ? end : drop; li.title = 'Never reached'; return li; }
    blood.duel_start(spare, 1, v, 500, 50, view.turned ? 1 : 0, 0, 0);
    views();
    const { land: size } = survey(spare), fell = n === run.stage && !won;
    li.innerHTML = mark(fell ? 'M6 6l12 12M18 6L6 18' : 'M5 13l5 5L19 7');
    li.prepend(portrait((x, y) => blood.duel_wall(spare, x, y), size, [], view.turned, 1.6 * dpr));
    li.className = fell ? 'fell' : 'won';
    li.title = `${VESSELS[v].name}: ${fell ? 'lost' : 'won'}`;
    return li;
  }));
}
/// The end of a run: where it took you, what you did, and how that compares.
function recap(won) {
  const { hearts: struck, smashes, seconds } = run.did, some = (n, one, many) => `${n} ${n === 1 ? one : many}`, { best, text, opened } = keep(run, won), next = opened ?? unopened();
  drawTrail(won);
  $('did').textContent = [some(struck, 'heart hit', 'heart hits'), some(smashes, 'smash', 'smashes'), `${span(seconds)} of fighting`].join(' · ');
  $('record').textContent = text;
  $('record').classList.toggle('best', best);
  $('opens').hidden = next === undefined;
  if (next === undefined) return;
  const { art, name, ring } = HUMOURS[next];
  $('opens').className = opened === undefined ? 'shut' : '';
  $('opens').style.setProperty('--ring', ring);
  $('opens').querySelector('img').src = `art/${art}.webp`;
  $('opens').querySelector('span').textContent = opened === undefined ? `Win a run to play as ${name.toLowerCase()}` : `${name} is yours to play now`;
  if (opened === undefined) return;
  picked = opened;
  $('again').textContent = `Play as ${name.toLowerCase()}`;
  $('again').onclick = () => begin('battle', opened);
}
function finish() {
  const you = yours(), top = strongest(), them = heart(top, HEART.held), winner = match(MATCH.winner);
  if (isSite(run.vessel)) {
    if (winner === 1) { takeUp(); return; }
    const dry = site.infected() < 1;
    $('trophy').src = `art/${sides[0].art}-cracked.webp`;
    $('verdict').textContent = dry ? 'Bled dry' : 'Infected';
    $('tally').textContent = `${dry ? '' : 'Too many germs got in. '}${site.words().short(site.mended(), site.all())}`;
    $('again').textContent = 'Try again';
    $('again').onclick = () => visit(run.vessel, 500);
    $('over').hidden = $('recap').hidden = true;
    $('home').onclick = home;
    show('result');
    $('again').focus({ preventScroll: true });
    return;
  }
  if (winner === 1 && run.vessel !== HEART_VESSEL) { tip(); return; }
  const out = match(MATCH.time) > 0, tied = winner === 0, last = winner === 1;
  $('trophy').src = `art/${sides[0].art}${last || tied ? '' : '-cracked'}.webp`;
  $('verdict').textContent = last ? 'The Heart is yours' : tied ? 'Dead even' : out ? 'Bled dry' : 'You lose';
  $('tally').textContent = last
    ? `You beat everyone in it and came out with ${you} drops.`
    : tied ? (them ? you === them ? `You and ${sides[top].name} both held ${you} drops.` : `Your rivals tied for first with ${them} drops. You held ${you}.` : 'Nobody had any blood left.')
    : `${sides[winner - 1].name} won the ${VESSELS[run.vessel].name} with ${them} drops.${out ? '' : ` You held ${you}.`} ${run.stage === 0 ? '' : run.retry ? 'You have one more try, with the blood you came in with.' : 'That was your last try.'}`;
  const more = !last && (tied || run.retry) && run.stage > 0;
  run.again = more && !tied;
  $('again').textContent = more ? 'Fight again' : last ? 'Play again' : run.stage ? 'Start a new run' : 'Try again';
  $('again').onclick = more ? rematch : () => begin('battle', run.heart);
  // Whoever loses the first duel might like another go at the basics.
  const basics = !last && !more && run.stage === 0;
  $('over').textContent = basics ? 'Practice first' : 'Start a new run';
  // Giving up on a run ends it too.
  $('over').onclick = () => { if (more) keep(run, false); if (basics) begin('practice'); else begin('battle', run.heart); };
  $('home').onclick = () => { if (more) keep(run, false); home(); };
  $('recap').hidden = more || (!last && run.stage === 0);
  if (!$('recap').hidden) recap(last); else if (basics) keep(run, false);
  $('over').hidden = !more && !basics && hearts().filter((h) => h.open).length < 2;
  if (!more && !basics) { $('over').textContent = 'Choose a heart'; $('over').onclick = battle; }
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
// Your settings, kept for next time.
const prefs = { volume: 100, shake: 100, muted: false };
try { Object.assign(prefs, JSON.parse(localStorage.getItem('bfb-prefs'))); } catch { /* private window, or not ours */ }
function settle() {
  for (const k of ['volume', 'shake']) {
    const n = Number(prefs[k]);
    prefs[k] = Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 100;
    const shown = k === 'volume' && prefs.muted ? 0 : prefs[k];
    $(k).value = shown;
    $(k).style.setProperty('--at', `${shown}%`);
  }
  $('mute').setAttribute('aria-pressed', !!prefs.muted);
  sound.mute(!!prefs.muted);
  sound.volume(prefs.volume / 100);
  try { localStorage.setItem('bfb-prefs', JSON.stringify(prefs)); } catch { /* private window */ }
}
function toggleMute() { prefs.muted = !prefs.muted; settle(); }
$('volume').oninput = () => { prefs.volume = Number($('volume').value); prefs.muted = false; settle(); };
$('volume').onchange = () => sound.good();
$('shake').oninput = () => { prefs.shake = Number($('shake').value); settle(); };
$('shake').onchange = () => { trauma = 0.8; buzz(60); };
$('leave').onclick = abandon;
$('leave').onblur = () => { sure = false; $('leave').textContent = leaving(); };
settle();
/// Whether you've been through the basics before, in practice or in earlier duels.
const practised = () => { try { return !!(localStorage.getItem('bfb-practised') || localStorage.getItem('bfb-learned-3')); } catch { return false; } };
$('start').onclick = battle;
$('unpick').onclick = () => home();
$('heal').onclick = () => begin('body');
$('practise').onclick = () => begin('practice');
$('surface').onclick = () => home();
$('skip').onclick = skip;
$('resume').onclick = resume;
$('pause').onclick = () => { $('pause').blur(); pause(); };
$('mute').onclick = () => { toggleMute(); $('mute').blur(); };
addEventListener('blur', () => { dropInput(); if (!query.has('nopause')) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ── First-match hints: each one waits until you've done it ───────────────────────────────────
const how = (keys, touch, pad) => gamepad ? pad : touchy.matches ? touch : keys;
const site = makeSite({ middle: () => [land.wide / 2, land.high / 2], wired: (s) => blood.duel_wired(world, s), kind: () => run.vessel, spot: (s, f) => blood.duel_stitch(world, s, f), shard: (s, f) => blood.duel_shard(world, s, f), germ: (g, f) => blood.duel_germ(world, g, f), match, heart, HEART, MATCH });
const practice = makePractice({ heart, match, views, how, HEART, MATCH });
// The ones marked `drilled` come up in the practice round.
const LESSONS = [
  { drilled: true, text: () => how('Swim with WASD or the arrow keys', 'Drag with your left thumb to swim', 'Swim with the left stick'), done: (i) => Math.hypot(i.ix, i.iy) > 0.5 && lessonAge > 1.2 },
  { drilled: true, text: () => how('Hold left click to charge. Release to fire', 'Hold on the right to charge. Lift to fire', 'Hold the right trigger to charge. Release to fire'), done: () => seen.fired },
  { drilled: true, text: () => 'Every shot costs you blood', done: () => lessonAge > 4 },
  { text: () => 'Wait for a gold aim. Pink feeds your rival', done: () => lessonAge > 5 },
  { drilled: true, text: () => 'Pale blood is loose. Swim through it to soak it up', done: () => lessonAge > 5 },
  { text: () => 'Hit a charging rival to spoil its shot', done: () => lessonAge > 5 },
  { text: () => 'Cornered? Fire along the wall to slip away', done: () => lessonAge > 5 },
  { text: () => 'Hold still to clot, and shots take less from you', done: () => lessonAge > 5 },
  { drilled: true, text: () => 'Smash into a heart at speed to steal its blood', done: () => lessonAge > 5 },
];
let lesson = 0, lessonAge = 0, gamepad = false;
for (const type of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(type, () => {
  gamepad = [...navigator.getGamepads()].some((p) => p?.connected && p.axes.length >= 4);
  document.body.classList.toggle('gamepad', gamepad);
});
/// What to say as a duel starts: the vessel's rule, then anything about it you haven't met on this run.
function rules() {
  const told = run.told ??= {}, list = [[VESSELS[run.vessel].rule, 8]];
  // The red heart you used to be waits among the rivals.
  const old = run.heart ? rivals.find((p) => sides[p].kind === RED) : undefined;
  if (old !== undefined && (told.old ??= run.vessel) === run.vessel) list.unshift(['Blood is your rival now. It likes to ram', 5]);
  if (run.heart && (told.heart ??= run.vessel) === run.vessel) list.unshift([HUMOURS[run.heart].hint, 7]);
  if (camera.roams && (told.edge ??= run.vessel) === run.vessel) list.push(['A glow at the edge shows where a rival is', 5]);
  if (rivals.length > 1 && (told.many ??= run.vessel) === run.vessel) list.push(['Beat each rival’s score, not their total', 5]);
  if (twinned() && (told.twin ??= run.vessel) === run.vessel) list.unshift(['Your twin fights beside you. Aim at it to share your blood', 6]);
  if (run.gifts[ACID] && (told.acid ??= run.vessel) === run.vessel) list.unshift(['Your trail burns them. Swim across their path', 6]);
  if (run.gifts[TEETH] && (told.teeth ??= run.vessel) === run.vessel) list.unshift([run.gifts[PROBOSCIS] ? 'Your teeth bite whoever you touch or lunge at' : 'Aim your teeth and swim into them. Hold and let go to snap', 7]);
  if (run.gifts[HOUND] && (told.hound ??= run.vessel) === run.vessel) list.unshift([run.gifts[PROBOSCIS] ? 'Your tube bends round corners. Get stuck in, then hide' : run.gifts[TEETH] ? 'Your teeth turn towards the nearest heart by themselves' : 'Aim near a heart and your shot bends towards it', 6]);
  if (run.gifts[PROBOSCIS] && (told.tube ??= run.vessel) === run.vessel) list.unshift(['Release to lunge. Swim to drag them, and press again to let go', 7]);
  let at = ruleAge;
  for (const [text, long] of list) { if (at < long) return text; at -= long; }
  return '';
}
/// How many hints to skip. Someone who learned before clots and smashes only needs the last two.
function learned() {
  try { return localStorage.getItem('bfb-learned-3') ? LESSONS.length : localStorage.getItem('bfb-learned-2') ? LESSONS.length - 2 : 0; } catch { return 0; }
}
function teach(input) {
  if (run.practice) {
    const news = practice.step(STEP);
    if (news === 'over') { endPractice(); return; }
    if (!news) return;
    splashes.push({ x: heart(0, HEART.x), y: heart(0, HEART.y), age: 0 });
    if (news === 'ready') sound.bell(true); else sound.good();
    buzz(20);
    return;
  }
  lessonAge += STEP;
  if (lesson < LESSONS.length && (LESSONS[lesson].done(input) || (LESSONS[lesson].drilled && practised()))) {
    lesson++;
    lessonAge = 0;
    if (lesson === LESSONS.length) try { localStorage.setItem('bfb-learned-3', '1'); } catch { /* private window */ }
  }
}

// ── Feel: shake, freeze frames, splashes and numbers, all driven by the match's own counters ─
let fear = [0, 0, 0, 0];
let seen, steady, freeze = 0, trauma = 0, flash = 0, beatAt = 0, pulse = 0, sinceBeat = 0;
const floats = [], splashes = [], fallen = [];
/// Sends a number or sign up from a heart, above any that only just left it.
function floatUp(p, what) {
  const fresh = floats.filter((f) => f.p === p && f.age < 0.7).length;
  floats.push({ p, x: heart(p, HEART.x), y: heart(p, HEART.y), lift: 19 + fresh * 12, age: 0, ...what });
}
/// Bits of a broken jar, thrown out from where it stood.
const shards = [];
/// Shakes the phone, or the gamepad if that's what you're playing on.
const buzz = (ms) => {
  if (!prefs.shake) return;
  if (performance.now() - padAt < 4000) {
    const hard = Math.min(1, 0.25 + ms / 90) * prefs.shake / 100;
    navigator.getGamepads?.().find((p) => p?.connected)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms * 2.5, strongMagnitude: hard, weakMagnitude: hard * 0.7 }).catch(() => {});
  } else if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms);
};
const ear = (x) => Math.max(-1, Math.min(1, (x / land.wide) * 2 - 1)) * 0.6;
function feel() {
  const loud = !demo;
  const jets = match(MATCH.jets), hits = match(MATCH.hits), heartHits = match(MATCH.heartHits), clashes = match(MATCH.clashes);
  if (match(MATCH.parted) > seen.parted) {
    // Your heart tears in two.
    seen.parted = seen.active[TWIN] = 1;
    for (const p of [0, TWIN]) { steady[p] = heart(p, HEART.held); splashes.push({ x: heart(p, HEART.x), y: heart(p, HEART.y), age: p ? -0.1 : 0 }); }
    trauma = Math.max(trauma, 0.35);
    if (loud) { sound.split(); buzz(40); }
  }
  if (match(MATCH.carriedOn) > seen.carriedOn) {
    // Your heart is gone, so the other one is yours now.
    seen.carriedOn = match(MATCH.carriedOn);
    fallen.push({ p: 0, x: seen.at[0], y: seen.at[1], age: 0 });
    splashes.push({ x: heart(0, HEART.x), y: heart(0, HEART.y), age: 0 }, { x: heart(0, HEART.x), y: heart(0, HEART.y), age: -0.12 });
    seen.active[TWIN] = seen.charge[0] = seen.charge[TWIN] = 0;
    seen.callus = heart(0, HEART.callus); seen.twinCallus = 0;
    seen.shot = null;
    steady[0] = heart(0, HEART.held);
    trauma = 1;
    freeze = 0.14;
    flash = 1;
    carriedUntil = clock + 3400;
    if (loud) { sound.revive(); buzz(140); }
  }
  seen.at = [heart(0, HEART.x), heart(0, HEART.y)];
  const all = twinned() || seen.active[TWIN] ? [0, TWIN, ...rivals] : [0, ...rivals];
  for (const p of all) {
    const now = heart(p, HEART.charge), was = seen.charge[p];
    if (now === 0 && was > 0 && jets > seen.jets) {
      if (p === 0) {
        seen.fired = true;
        practice.fired();
        seen.shot = { age: 0, dealt: heart(0, HEART.dealt), fed: heart(0, HEART.fed), shared: match(MATCH.shared), held: rivals.map((q) => heart(q, HEART.held)) };
      }
      trauma = Math.max(trauma, 0.08 + was * 0.16);
      if (loud) sound.jet(was, ear(heart(p, HEART.x)));
    }
    seen.charge[p] = now;
  }
  // A round can end with a shot still wound up.
  if (loud) sound.charging(match(MATCH.phase) === FINISHED ? 0 : heart(0, HEART.charge));
  // A soft ping and a tick when the shot you're charging turns good.
  const quality = match(MATCH.shot), pays = quality === PAYS || quality === HEART_SHOT;
  // It flickers as you sweep your aim, so it has to have gone for a moment before it counts as new.
  if (pays) {
    if (loud && !seen.pays && clock > (seen.pinged ?? 0) + 180) { seen.pinged = clock; sound.good(); buzz(12); }
    seen.pays = true;
    seen.paidAt = clock;
  } else if (clock > (seen.paidAt ?? 0) + 80) seen.pays = false;
  // How your shot turned out, once it has landed.
  if (seen.shot && (seen.shot.age += STEP) > 0.6) {
    const dealt = heart(0, HEART.dealt) - seen.shot.dealt, fed = heart(0, HEART.fed) - seen.shot.fed;
    const [icon, text] = dealt + fed < 3 ? ['miss', ''] : dealt > fed * 1.2 ? ['burst', `${dealt - fed}`] : ['shield', `+${fed}`];
    // It belongs to whichever rival it cost the most, or gave the most to.
    const change = rivals.map((q, i) => (heart(q, HEART.held) - seen.shot.held[i]) * (icon === 'shield' ? 1 : -1));
    // A shot that fed your twin isn't a miss, and its blood says so by itself.
    if (icon !== 'miss' || match(MATCH.shared) - seen.shot.shared < 3) floatUp(icon === 'miss' ? nearest() : rivals[change.indexOf(Math.max(...change))], { text, icon });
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
  if (struck > 0) trauma = Math.min(1, trauma + struck * 0.012);
  if (wounds > 0) { trauma = Math.min(1, trauma + 0.1); freeze = Math.max(freeze, 0.02); }
  // A shot arrives as a stream of drops, so only the first of them rings out.
  if (isSite(run.vessel)) {
    const burst = match(MATCH.burst), knitted = match(MATCH.knitted), gotIn = match(MATCH.gotIn), snags = match(MATCH.snags);
    if (burst > seen.burst) { const x = match(MATCH.clashX), y = match(MATCH.clashY); splashes.push({ x, y, age: 0 }); spatter(x, y, 0, 3.14, 12, [[0.42, 0.62, 0.10]], 130); if (loud) sound.pop(ear(x)); buzz(20); trauma = Math.min(1, trauma + 0.2); }
    if (knitted > seen.knitted) {
      if (loud) sound.knit(Math.ceil((knitted * 16) / site.all()));
      const small_ = run.vessel === SKIN || run.vessel === STOMACH;
      buzz(small_ ? 12 : 35);
      if (!small_) { splashes.push({ x: match(MATCH.clashX), y: match(MATCH.clashY), age: 0 }); trauma = Math.min(1, trauma + (run.vessel === ARTERY ? 0.5 : 0.28)); }
      if (loud && run.vessel === BONE) sound.clink(1);
      if (loud && run.vessel === ARTERY) sound.smashLump(1);
      if (loud && run.vessel === EYE) sound.snap();
      if (loud && run.vessel === BRAIN) sound.zap(1);
      if (run.vessel === ARTERY) spatter(match(MATCH.clashX), match(MATCH.clashY), 0, 3.14, 14, [[0.93, 0.76, 0.40]], 150);
    }
    const knocks = match(MATCH.knocks);
    if (knocks > seen.knocks) {
      if (run.vessel === ARTERY) { trauma = Math.min(1, trauma + 0.35); freeze = Math.max(freeze, 0.05); buzz(30); splashes.push({ x: match(MATCH.clashX), y: match(MATCH.clashY), age: 0 }); if (loud) sound.smashLump(Math.min(1, match(MATCH.knockBy) / 160)); }
      else if (loud) { if (run.vessel === BRAIN) sound.zap(0); else sound.clink(0); buzz(12); }
    }
    const puffs = match(MATCH.puffs);
    if (puffs > seen.puffs && loud) sound.puff(puffs);
    if (gotIn > seen.gotIn) { if (loud) sound.leech(); buzz(60); trauma = Math.min(1, trauma + 0.35); floats.push({ p: 0, x: match(MATCH.clashX), y: match(MATCH.clashY), lift: 8, age: 0, text: 'Got in', good: false }); }
    if (snags > seen.snags) { site.snag(); if (loud) sound.spoil(0); buzz(35); }
    Object.assign(seen, { knocks, burst, knitted, gotIn, snags, puffs });
  }
  const landed = [0, TWIN].reduce((n, p) => n + heart(p, HEART.strikes), 0);
  for (const p of all) {
    const now = heart(p, HEART.struck), new_ = now > seen.struck[p], mine = p === 0 || p === TWIN;
    if (new_ && loud && clock > (seen.rung[p] ?? 0) && (mine || landed > seen.landed)) {
      seen.rung[p] = clock + 300;
      if (mine) { sound.wound(); buzz(45); } else { sound.strike(ear(heart(p, HEART.x))); buzz(25); run.did.hearts++; }
    }
    seen.struck[p] = now;
  }
  seen.landed = landed;
  // After the hearts, so a splash never talks over the hit it came with.
  if (struck > 0 && loud) sound.splat(Math.min(struck / 10, 1), ear(heart(rivals.find((q) => heart(q, HEART.held) < steady[q]) ?? 0, HEART.x)));
  if (clashes > seen.clashes) {
    const x = match(MATCH.clashX), y = match(MATCH.clashY);
    trauma = 1;
    freeze = 0.11;
    flash = 1;
    splashes.push({ x, y, age: 0 });
    const smashed = match(MATCH.smashes) > seen.smashes;
    if (smashed && !demo && match(MATCH.smasher) === 0) run.did.smashes++;
    if (loud && !smashed) { sound.clash(ear(x)); buzz(70); }
    if (smashed) {
      const p = match(MATCH.smasher), torn = match(MATCH.torn);
      if (p === HEAD_ON) {
        // Both burst, so blood sprays every way.
        const q = bloodNear(x, y, rivals) ?? nearest(), way = Math.atan2(heart(q, HEART.y) - heart(0, HEART.y), heart(q, HEART.x) - heart(0, HEART.x));
        tearUp(x, y, way, 0);
        tearUp(x, y, way + Math.PI, q);
      } else {
        const mine = p === 0 || p === TWIN;
        tearUp(x, y, Math.atan2(heart(p, HEART.y) - y, heart(p, HEART.x) - x), bloodNear(x, y, mine ? rivals : [0, TWIN]) ?? (mine ? nearest() : 0));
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
    if (run.vessel === STAR) {
      const near = nearArm(match(MATCH.flushing));
      trauma = Math.max(trauma, 0.2 + 0.6 * near);
      if (loud) sound.flush(0.35 + 0.65 * near);
    } else if (run.vessel === WOUND) {
      const near = nearTear(match(MATCH.flushing));
      trauma = Math.max(trauma, 0.25 + 0.55 * near);
      if (loud) { sound.tear(0.35 + 0.65 * near); if (near > 0.6) buzz(60); }
    } else if (run.vessel === SYRINGE) {
      if (loud) sound.plunge(match(MATCH.stroke) > 0);
    } else {
      pulse = 1;
      sinceBeat = 0;
      trauma = Math.max(trauma, 0.16);
      if (loud) sound.valve(0.4 + 0.6 * (1 - match(MATCH.time) / 120));
    }
  }
  const warned = match(MATCH.warn) > 0;
  if (warned && !seen.warned && loud) { const near = (run.vessel === WOUND ? nearTear : nearArm)(match(MATCH.arm)); sound.warn(0.3 + 0.7 * near); if (near > 0.6) buzz(40); }
  seen.warned = warned;
  const cracked = match(MATCH.cracks) - seen.cracks;
  if (cracked > 0 && loud) sound.crack(Math.min(1, cracked / 8));
  seen.cracks += cracked;
  // The leech: small wet sips, one for every couple of drops.
  if (match(MATCH.drunk) >= seen.drunk + 2) { seen.drunk = match(MATCH.drunk); if (loud) sound.leech(); }
  drinking(loud);
  biting(loud);
  // Your blood hardens after a shot hurts you, and cracks as it takes the next.
  for (const [p, was] of [[0, 'callus'], [TWIN, 'twinCallus']]) {
    const hard = p && !twinned() ? 0 : heart(p, HEART.callus);
    if (hard > seen[was] && loud) sound.harden();
    if (hard < seen[was] && heart(p, HEART.active)) { flakeOff(p, hard === 0); if (loud) sound.chip(); }
    seen[was] = hard;
  }
  if (match(MATCH.parries) > seen.parries) {
    const p = match(MATCH.parried);
    // The crust bursts outwards and takes the shot with it.
    splashes.push({ x: heart(p, HEART.x), y: heart(p, HEART.y), age: 0 });
    flakeOff(p, true);
    freeze = Math.max(freeze, 0.05);
    if (loud) sound.parry(ear(heart(p, HEART.x)));
  }
  if (match(MATCH.revivals) > seen.revivals) {
    const p = match(MATCH.revived), x = heart(p, HEART.x), y = heart(p, HEART.y);
    splashes.push({ x, y, age: 0 }, { x, y, age: -0.12 });
    trauma = 1;
    freeze = 0.18;
    flash = 1;
    steady[p] = heart(p, HEART.held);
    floatUp(p, { text: '', icon: 'heart' });
    if (loud) { sound.revive(); buzz(140); }
  }
  Object.assign(seen, { parries: match(MATCH.parries), revivals: match(MATCH.revivals) });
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
/// Jaws snapping and closing on someone, and acid at work.
function biting(loud) {
  if (match(MATCH.snapped) > seen.snapped) { seen.snapped = match(MATCH.snapped); seen.fired = true; if (loud) { sound.swipe(); buzz(15); } }
  if (match(MATCH.bites) > seen.bites) {
    seen.bites = match(MATCH.bites);
    const much = match(MATCH.bitten), x = match(MATCH.biteX), y = match(MATCH.biteY), p = match(MATCH.biter), hard = much >= 12;
    maul(x, y, Math.atan2(blood.duel_jaw(world, p, 1), blood.duel_jaw(world, p, 0)), hard);
    trauma = Math.max(trauma, hard ? 0.55 : 0.16);
    if (hard) freeze = Math.max(freeze, 0.07);
    if (loud) { sound.chomp(hard, ear(x)); if (p === 0) buzz(hard ? 60 : 18); }
  }
  if (match(MATCH.burnt) > seen.burnt) { seen.burnt = match(MATCH.burnt); if (loud && clock > (seen.hissed ?? 0)) { seen.hissed = clock + 170; sound.sizzle(); } }
}
/// The proboscis going out, taking hold, drinking and breaking.
function drinking(loud) {
  if (match(MATCH.lunges) > seen.lunges) { seen.lunges = match(MATCH.lunges); seen.fired = true; if (loud) sound.lunge(0.5); }
  if (match(MATCH.latches) > seen.latches) {
    seen.latches = match(MATCH.latches);
    const p = [0, TWIN].filter((q) => tube(q, 0) === 2).sort((a, b) => tube(a, 3) - tube(b, 3))[0] ?? 0, deep = tube(p, 4) > 0;
    const x = tube(p, 1), y = tube(p, 2);
    spatter(x, y, Math.atan2(heart(p, HEART.y) - y, heart(p, HEART.x) - x), 3.4, deep ? 14 : 9, [sides[tube(p, 5)].inside], 110);
    trauma = Math.max(trauma, deep ? 0.45 : 0.28);
    freeze = Math.max(freeze, deep ? 0.07 : 0.04);
    if (loud) { sound.latch(deep); buzz(deep ? 45 : 25); }
  }
  if (match(MATCH.snaps) > seen.snaps) {
    seen.snaps = match(MATCH.snaps);
    breakTube(match(MATCH.snapper));
    trauma = Math.max(trauma, 0.5);
    freeze = Math.max(freeze, 0.05);
    if (loud) { sound.snap(); buzz(60); }
  }
  // Every drop is a swelling that runs back up the tube, and every third one a gulp you can hear.
  const drunk = match(MATCH.sucked);
  if (drunk > seen.sucked) {
    for (const p of [0, TWIN]) if (tube(p, 0) === 2 && drunk % 2) gulps[p].push(1);
    if (loud && Math.floor(drunk / 4) > Math.floor(seen.sucked / 4)) sound.gulp();
    seen.sucked = drunk;
  }
  // A shot that jolts it but doesn't break it.
  const jolt = tube(0, 0) === 2 ? tube(0, 6) : 0;
  if (jolt > 0.9 && seen.jolt < 0.5 && loud) sound.creak(0.8);
  seen.jolt = jolt;
  const strain = tube(0, 0) === 2 ? tube(0, 3) : 0;
  if (strain > 0.55 && clock > seen.creaked) { seen.creaked = clock + 230 - strain * 140; if (loud) sound.creak(strain); }
}
/// How close you are to an arm of the Star: 1 if you're in it.
function nearArm(k) {
  const [wx, wy] = armWay(k), dx = heart(0, HEART.x) - land.wide / 2, dy = heart(0, HEART.y) - land.high / 2;
  const along = dx * wx + dy * wy, across = Math.abs(dx * wy - dy * wx);
  return Math.max(0, Math.min(1, 1.3 - Math.max(0, 60 - along) / 120 - Math.max(0, across - 40) / 120));
}
/// How close you are to a line the Wound tears along, from 0 to 1.
function nearTear(k) {
  const [wx, wy] = armWay(k), off = Math.abs(wx * (heart(0, HEART.y) - land.high / 2) - wy * (heart(0, HEART.x) - land.wide / 2));
  return Math.max(0, Math.min(1, 1.25 - off / 90));
}
/// Which way arm `k` of the Star lies in the vessel. The first points up the screen.
function armWay(k) {
  const a = k * 1.2566371 - Math.PI / 2;
  return view.turned ? [-Math.sin(a), Math.cos(a)] : [Math.cos(a), Math.sin(a)];
}
/// A heart that's out cracks and sinks where it was.
function fall(p) { fallen.push({ p, x: heart(p, HEART.x), y: heart(p, HEART.y), age: 0 }); }
function heartbeat(dt) {
  // It sets slowly and breaks at once.
  const hard = demo || match(MATCH.phase) !== PLAYING ? 0 : [0, 0.6, 1][heart(0, HEART.callus)];
  shell += (hard - shell) * Math.min(1, dt * (hard > shell ? 6 : 22));
  const other = !twinned() || match(MATCH.phase) !== PLAYING ? 0 : [0, 0.6, 1][heart(TWIN, HEART.callus)];
  twinShell += (other - twinShell) * Math.min(1, dt * (other > twinShell ? 6 : 22));
  // From 0, safe, to 1, about to lose: nearly drained, or behind with the clock running out.
  const all = [0, ...rivals], held = sides.map((_, p) => p ? heart(p, HEART.held) : yours()), left = match(MATCH.time);
  for (const p of all) {
    const behind = Math.max(...all.filter((q) => q !== p).map((q) => held[q])) - held[p];
    const low = Math.max((200 - held[p]) / 170, isSite(run.vessel) && !demo ? (site.infected() - 0.45) / 0.55 : 0), losing = (behind / 500) * 0.6, late = left < 20 && behind > 0 ? 0.55 + 0.45 * (1 - left / 20) : 0;
    const now = match(MATCH.phase) || (isSite(run.vessel) && intro > 0) ? 0 : Math.min(1, Math.max(0, low, losing, late));
    fear[p] += (now - fear[p]) * Math.min(1, dt * 5);
  }
  pulse = Math.max(0, pulse - dt * 3.2);
  sinceBeat += dt;
  beatAt -= dt;
  if (conquered >= 0) {
    // It's over, so your heart settles into a long easy beat, and that turns into music.
    glory = calm.matches ? 1 : Math.min(1, glory + dt / 4);
    if (beatAt > 0) return;
    beatAt = 1.75;
    pulse = 1;
    sinceBeat = 0;
    sound.triumph(chords++);
    return;
  }
  glory = Math.max(0, glory - dt * 2);
  // The Heart keeps its own time.
  if (beatAt <= 0 && (run.vessel !== HEART_VESSEL || demo || !live() || match(MATCH.phase) !== PLAYING)) {
    beatAt = 1.05 - fear[0] * 0.62;
    pulse = 1;
    sinceBeat = 0;
    if (!demo && live()) sound.beat(fear[0]);
  }
}

const inVessel = (x, y) => blood.duel_wall(world, x, y) < -1;

// ── Drawing on top of the liquid ─────────────────────────────────────────────────────────────
/// Loads a picture, and tries again a few times if the connection drops. Until it's there, `naturalWidth` is 0.
const load1 = (src) => {
  const i = new Image();
  let tries = 0;
  i.onerror = () => { if (tries++ < 5) setTimeout(() => { i.src = `art/${src}.webp?${tries}`; }, 700 * tries); };
  i.src = `art/${src}.webp`;
  return i;
};
/// Each humour's heart, whole and cracked, and the same flushed with its own colour for a twin, so you never
/// mistake it for the one you're steering.
const HEARTS = HUMOURS.map(({ art }) => [load1(art), load1(`${art}-cracked`)]), FLUSHED = [];
const flushed = (kind) => FLUSHED[kind] ??= [HUMOURS[kind].art, `${HUMOURS[kind].art}-cracked`].map((art) => {
  const img = load1(art);
  img.addEventListener('load', () => {
    const c = document.createElement('canvas'), ink = c.getContext('2d');
    [c.width, c.height] = [img.naturalWidth, img.naturalHeight];
    ink.drawImage(img, 0, 0);
    ink.globalCompositeOperation = 'source-atop';
    ink.fillStyle = `rgb(${HUMOURS[kind].edge.join(' ')} / .42)`;
    ink.fillRect(0, 0, c.width, c.height);
    img.src = c.toDataURL();
  }, { once: true });
  return img;
});
/// A side's heart, whole and cracked.
const portraits = (p) => p === TWIN ? flushed(sides[p].kind) : HEARTS[sides[p].kind];
const RELICS = GIFTS.map(({ art }) => load1(art)), JAR = load1('jar');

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
  if (kind === 'gift') outlined(() => { pen.moveTo(0, -r * 0.8); pen.lineTo(0, r * 0.8); pen.moveTo(-r * 0.8, 0); pen.lineTo(r * 0.8, 0); }, { color }, r * 1.3);
  if (kind === 'heart') outlined(() => {
    pen.moveTo(0, r * 0.95);
    pen.bezierCurveTo(-r * 1.4, 0, -r * 0.95, -r * 1.1, 0, -r * 0.4);
    pen.bezierCurveTo(r * 0.95, -r * 1.1, r * 1.4, 0, 0, r * 0.95);
  }, { color, solid: true }, r);
  pen.restore();
}
const BEND = 1.15; // The same as BEND in ../duel/currents.blood.
const SHOTS = [
  { color: '#a79c96', icon: 'miss' },
  { color: '#ff9c98', icon: 'shield' },
  { color: '#ffc65a', icon: 'burst' },
  { color: '#ffc65a', icon: 'heart' },
  { color: '#ffb9b4', icon: 'gift' },
];

function drawAim(p, x, y, ax, ay, charge) {
  const u = view.scale, hx = heart(p, HEART.x), hy = heart(p, HEART.y), [wx, wy] = turnIn(ax, ay);
  const shot = p === 0 ? SHOTS[match(MATCH.shot)] : null, good = p === 0 && (match(MATCH.shot) === PAYS || match(MATCH.shot) === HEART_SHOT);
  const color = shot ? shot.color : sides[p].light;
  // Your line stops where the forecast says the jet will. The rival's just shows where it's aiming.
  const reach = p === 0 ? match(MATCH.depth) : (215 + 175 * charge) * (0.5 + 0.4 * charge) * 0.72;
  const bites = !demo && (p === 0 || p === TWIN) && run.gifts[TEETH] > 0 && !run.gifts[PROBOSCIS];
  const lunges = !demo && (p === 0 || p === TWIN) && run.gifts[PROBOSCIS] > 0, bends = run.vessel === CENTRIFUGE && !lunges;
  // Teeth point the way they've turned to, and their line starts at their tips.
  const from = bites ? jaw(p, 13) + 12 : 14, [fx, fy] = bites ? [jaw(p, 0), jaw(p, 1)] : [wx, wy];
  if (bites) [ax, ay] = turnOut(fx, fy);
  let end = from, at = [x + ax * end * u, y + ay * end * u], way = [ax, ay];
  for (let d = from; d < Math.max(reach, bites ? 0 : 20); d += good ? 6 : 7) {
    // In the Centrifuge the whole line curves with the spin, as the shot will. With a bloodhound it bends to its mark.
    const k = Math.min((0.7 * d) / (215 + 175 * charge), 0.9), a = bites ? 0 : p === 0 ? blood.duel_swerve(world, d) : bends ? BEND * match(MATCH.swing) * (k + k * k / 2 + k ** 3 / 3) / 1.4 : 0;
    const [bx, by] = lean(fx, fy, a), [px, py] = toScreen(hx + bx * d, hy + by * d);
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
  if (p === 0 && match(MATCH.nose)) drawScent(match(MATCH.nose) - 1, color, charge);
  const r = u * 13;
  pen.lineCap = 'butt';
  pen.lineWidth = u * 2.3;
  pen.strokeStyle = 'rgb(10 5 8 / .6)';
  pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.stroke();
  pen.lineWidth = u * 1.7;
  pen.strokeStyle = color;
  pen.beginPath(); pen.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); pen.stroke();
}
/// The bloodhound's mark: threads of scent curling in round the heart your shot will bend towards.
function drawScent(q, color, charge) {
  const u = view.scale, now = calm.matches ? 0 : performance.now() / 1000, [x, y] = toScreen(heart(q, HEART.x), heart(q, HEART.y));
  pen.lineCap = 'round';
  for (const [wide, c] of [[2.6, 'rgb(20 6 10 / .6)'], [1.3, color]]) {
    pen.strokeStyle = c;
    pen.lineWidth = u * wide;
    for (let k = 0; k < 3; k++) {
      pen.beginPath();
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, a = k * 2.094 + now * 1.8 + t * 1.7, r = u * (19 - 6.5 * t - 2.5 * charge);
        pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      pen.stroke();
    }
  }
}
/// The teeth: seven fangs that rise out of the edge of your blood on the side you're aiming, for the
/// renderer to light. They draw back and spread as you charge, reach out as they snap, and close together
/// red as they bite.
const FANG_APART = 0.21; // The same as APART in ../duel/teeth.blood, and WIDER below.
const FANG_LONG = [10, 13, 20, 11.5, 20, 13, 10], FANG_WIDE = [2, 2.3, 3.1, 2.1, 3.1, 2.3, 2], bloodied = { 0: -9, [TWIN]: -9 };
function teeth(back) {
  const out = { fangs: [], looks: [], mouths: [] }, n = demo ? 0 : run.gifts[TEETH], phase = match(MATCH.phase), now = performance.now() / 1000;
  if (!n || (phase !== PLAYING && phase !== RESTING)) return out;
  for (const p of [0, TWIN]) {
    if (!heart(p, HEART.active)) continue;
    const hx = heart(p, HEART.x) - heart(p, HEART.vx) * back, hy = heart(p, HEART.y) - heart(p, HEART.vy) * back;
    const charge = heart(p, HEART.charge), snap = jaw(p, 2) / 0.45, bit = jaw(p, 3), apart = FANG_APART * (n > 1 ? 1.25 : 1);
    if (bit > 0.9) bloodied[p] = now;
    const red = Math.max(0, 1 - (now - bloodied[p]) / 1.8), chew = jaw(p, 4) && !calm.matches ? Math.sin(now * 18) * 0.06 : 0;
    let wide = 0;
    for (let k = 0; k < 7; k++) {
      const [wx, wy] = lean(jaw(p, 0), jaw(p, 1), (k - 3) * apart), r = jaw(p, 10 + k) - 3 - 1.5 * charge + 4 * snap * snap, side = Math.sign(k - 3);
      // One shrinks back where a wall is in its way.
      const room = Math.min(1, Math.max(0, -blood.duel_wall(world, hx + wx * (r + 11), hy + wy * (r + 11)) / 6 + 0.35));
      const long = room < 0.15 ? 0 : (FANG_LONG[k] + (n > 1 ? 1.5 : 0) + 2 - 1.5 * charge + 5 * snap * snap + 2 * bit) * room;
      const [tx, ty] = lean(wx, wy, (k - 3) * (0.10 * charge - 0.17 * bit) - side * 0.08 + chew * (k % 2 ? 1 : -1));
      out.fangs.push(hx + wx * r, hy + wy * r, hx + wx * r + tx * long, hy + wy * r + ty * long);
      out.looks.push(FANG_WIDE[k], side * 0.07, red);
      wide = Math.max(wide, r + long);
    }
    out.mouths.push(hx, hy, wide + 6);
  }
  return out;
}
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
/// where each one last lay, `broken` the halves left in somebody, and `spray` the drops in the air.
const gulps = { 0: [], [TWIN]: [] }, drunkTo = { 0: 0, [TWIN]: 0 }, lines = {}, broken = [], spray = [];
/// Flings drops out from a place, towards `way` give or take `wide`.
function spatter(x, y, way, wide, n, tints, fast) {
  for (let i = 0; i < n; i++) {
    const a = way + (Math.random() - 0.5) * wide, v = fast * (0.1 + 1.05 * Math.random());
    const out = 11 * Math.random();
    spray.push({ x: x + Math.cos(a) * out, y: y + Math.sin(a) * out, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.0 + 3.0 * Math.random() ** 3, age: 0, life: 0.35 + 0.3 * Math.random(), tint: tints[i % tints.length] });
  }
}
/// Which of these sides has the blood nearest to a place.
function bloodNear(x, y, sides) {
  const [px, py, , , flight, owner] = views();
  let who, best = 1e9;
  for (let i = 0; i < drops; i++) {
    const d = Math.hypot(px[i] - x, py[i] - y);
    if (d < best && flight[i] <= 0 && sides.includes(owner[i] - 1)) { best = d; who = owner[i] - 1; }
  }
  return who;
}
/// Blood torn loose by a smash, thrown up and back over whoever landed it, towards `way`.
function tearUp(x, y, way, from) {
  spatter(x, y, way, 2.9, 22, [sides[from].inside], 230);
  const tongues = Array.from({ length: 11 }, (_, i) => ({ a: way + (i - 5) * 0.29 + (Math.random() - 0.5) * 0.3, long: 20 + 38 * Math.random() ** 1.4, wide: 1.7 + Math.random() * 1.5, bend: (Math.random() - 0.5) * 9, seed: Math.random() * 20 }));
  // None of them reaches past a wall.
  for (const q of tongues) { let l = 6; while (l < q.long + 7 && blood.duel_wall(world, x + Math.cos(q.a) * l, y + Math.sin(q.a) * l) < -2) l += 3; q.long = Math.min(q.long, l - 9); }
  splashes.push({ x, y, age: 0, smash: true, from, tongues });
}
/// Waves running out through the pools from a blow, and the tongues of blood a smash throws up.
function drawSplashes(strip, disc) {
  for (const s of splashes) {
    const t = s.age / 0.45;
    if (t < 0 || t >= 1 || s.broken) continue;
    if (!s.smash) { disc(s.x, s.y, 9 + 62 * (1 - (1 - t) ** 2.4), { what: 'wave', fade: (1 - t) ** 1.2 }); continue; }
    for (const q of s.tongues) {
      if (q.long < 6) continue;
      // A thread with a bead on the end. The tip races ahead, then the root lets go and follows it.
      const tip = 7 + q.long * (1 - (1 - t) ** 2.4), root = 5 + q.long * 0.86 * t ** 1.7, ux = Math.cos(q.a), uy = Math.sin(q.a);
      strip(Array.from({ length: 15 }, (_, i) => { const k = i / 14, l = root + (tip - root) * k, off = Math.sin(k * 2.4) * q.bend * t; return [s.x + ux * l - uy * off, s.y + uy * l + ux * off]; }),
        (far, left) => { const k = far / (far + left || 1); return { half: 0.3 + q.wide * (1 - t) ** 0.6 * (1.15 * (1 - k) ** 1.3 * Math.min(1, 0.3 + far / 3) + 0.62 * Math.exp(-(((left - 2.2) / 1.9) ** 2)) + 0.12), full: q.seed, tint: sides[s.from].inside }; }, { kind: 7, fade: 1 - ease(0.6, 0.95, t) });
    }
  }
}
/// A bite tears their blood open. A snap rakes five long gashes back towards the jaw, and a chew leaves two
/// small ones. They well open, then the blood closes over them.
const gashes = [];
function maul(x, y, way, hard) {
  const foe = bloodNear(x, y, rivals) ?? nearest();
  const across = hard ? [-15, -7.5, 0, 7.5, 15] : [-3.5, 3.5], wx = Math.cos(way), wy = Math.sin(way);
  for (const off of across) {
    // The jaw's middle reaches furthest in, and drops of what it bit fly off each tooth.
    const from = hard ? 27 - off * off * 0.045 + Math.random() * 4 : 8, long = hard ? 34 - off * off * 0.05 + Math.random() * 6 : 10;
    spatter(x - wy * off, y + wx * off, way + Math.PI + off * 0.03, 1.5, hard ? 4 : 2, [sides[foe].inside], hard ? 165 : 85);
    gashes.push({ x: x - heart(foe, HEART.x), y: y - heart(foe, HEART.y), foe, way, off, from, long, wide: hard ? 3.3 + Math.random() * 0.9 : 2.0, bend: (Math.random() - 0.5) * 5, seed: Math.random() * 30, age: hard ? -0.08 : 0, life: hard ? 0.95 + Math.random() * 0.25 : 0.5 });
  }
}
function drawGashes(strip, dt) {
  for (let i = gashes.length - 1; i >= 0; i--) {
    const g = gashes[i], k = (g.age += dt) / g.life;
    if (k >= 1 || !heart(g.foe, HEART.active)) { gashes.splice(i, 1); continue; }
    if (k <= 0) continue;
    // It's torn from the far end back, and heals from both ends in.
    const pull = 1 - (1 - Math.min(1, g.age / 0.13)) ** 2, shut = ease(0.35, 1, k), wx = Math.cos(g.way), wy = Math.sin(g.way), ox = heart(g.foe, HEART.x) + g.x, oy = heart(g.foe, HEART.y) + g.y, long = g.long * pull * (1 - 0.35 * shut);
    if (long < 2) continue;
    const points = Array.from({ length: 13 }, (_, n) => { const t = n / 12, l = g.from - g.long * 0.175 * shut - long * t, o = g.off * (1 - 0.3 * t) + Math.sin(t * Math.PI) * g.bend * 0.5; return [ox + wx * l - wy * o, oy + wy * l + wx * o]; });
    strip(points, (far, left) => { const t = far / (far + left || 1); return { half: 0.2 + g.wide * Math.sin(Math.PI * t ** 0.7) ** 0.8 * (1 - 0.75 * shut), full: g.seed, tint: sides[g.foe].inside }; }, { kind: 5, fade: 1 - ease(0.7, 1, k) });
  }
}
/// A shot has cracked the callus round `p`, so chips of it break off the rim: most where the shot came in,
/// and from all the way round if it was the last of it.
const flakes = [];
function flakeOff(p, last) {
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
function drawFlakes(flake, dt, still) {
  for (let i = flakes.length - 1; i >= 0; i--) {
    const f = flakes[i], t = Math.min(1, Math.max(0, f.age += dt) / f.air), over = (f.age - f.air) / f.stay, go = f.far * (1 - (1 - t) ** 2);
    if (over >= 1) { flakes.splice(i, 1); continue; }
    const sunk = ease(0.55, 1, over);
    flake(f.x + f.to[0] * go, f.y + f.to[1] * go, f.r * (1 - 0.25 * sunk), { to: f.to, turn: f.spin * t * still + (1 - t) * 0.3, seed: f.seed, long: f.long, high: 9 * 4 * t * (1 - t) * still, fade: 1 - sunk });
  }
}
/// It breaks at the pinch: both ends whip back, and what was in it goes everywhere.
function breakTube(p) {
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
function veins(back, dt) {
  const { done, strip, disc, flake } = weave(toScreen, toWorld, view.scale, sides[0].inside), now = performance.now() / 1000, still = calm.matches ? 0 : 1;
  if (demo) return done();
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
/// Holding fewer than this, a heart cracks. Rivals in a crowd start with less, so for them it's lower.
const WEAK = 170;
function drawHeart(p, back) {
  if (!heart(p, HEART.active) || (p > 0 && p !== TWIN && conquered >= 0)) return;
  if (p === 0 && tucked <= 0) return;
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
  if (failing > 0 && charge <= 0 && tucked >= 1 && intro <= 0 && match(MATCH.phase) === PLAYING) {
    const left = Math.max(0, (held - 12) / (WEAK - 12));
    pen.lineCap = 'round';
    pen.lineWidth = u * 1.7;
    pen.globalAlpha = failing;
    pen.strokeStyle = 'rgb(10 5 8 / .6)';
    pen.beginPath(); pen.arc(x, y, u * 13, 0, 7); pen.stroke();
    pen.strokeStyle = sides[p].ring;
    pen.beginPath(); pen.arc(x, y, u * 13, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); pen.stroke();
    pen.globalAlpha = 1;
  }
  const throb = pulse * (0.07 + (fear[p] || 0) * 0.10);
  const tremble = calm.matches ? 0 : (charge >= 1 ? 0.4 : 0) + failing * 0.45;
  const size = Math.max(u * 19, 30 * dpr) * (1 + throb - charge * 0.12) * (p === TWIN ? 0.86 : p ? 1 : tucked);
  pen.save();
  pen.translate(x + Math.sin(now / 15 + p) * u * tremble, y + Math.cos(now / 19) * u * tremble * 0.6);
  pen.rotate(Math.max(-0.35, Math.min(0.35, turnOut(vx, vy)[0] * 0.0025)));
  // A soft dark halo lifts the heart off its own blood.
  const halo = pen.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.68);
  halo.addColorStop(0, sides[p].halo);
  halo.addColorStop(1, 'rgb(0 0 0 / 0)');
  pen.fillStyle = halo;
  pen.beginPath(); pen.arc(0, 0, size * 0.68, 0, 7); pen.fill();
  for (const [img, alpha] of [[portraits(p)[0], 1], [portraits(p)[1], failing]]) {
    if (alpha <= 0 || !img.complete || !img.naturalWidth) continue;
    pen.globalAlpha = alpha;
    pen.drawImage(img, -size / 2, -size / 2, size, size);
  }
  if (heart(p, HEART.clashWait) > 0.75) {
    pen.globalAlpha = 0.6;
    pen.globalCompositeOperation = 'lighter';
    pen.drawImage(portraits(p)[0], -size / 2, -size / 2, size, size);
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
  for (const [w, c] of [[2.6, 'rgb(20 8 10 / .7)'], [1.5, sides[p].light]]) {
    pen.lineWidth = u * w;
    pen.strokeStyle = c;
    pen.globalAlpha = 0.25 + 0.65 * clot;
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + (1 - clot) * 0.7; pen.beginPath(); pen.arc(x, y, r, a - span / 2, a + span / 2); pen.stroke(); }
  }
  // A crust shows as a gold shell round the clot.
  if (heart(p, HEART.crust)) for (const [w, c] of [[3, 'rgb(20 8 10 / .7)'], [1.7, '#ffc65a']]) {
    pen.lineWidth = u * w;
    pen.strokeStyle = c;
    pen.globalAlpha = 0.8 + 0.2 * Math.sin(performance.now() / 160);
    pen.beginPath(); pen.arc(x, y, u * 20.5, 0, 7); pen.stroke();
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
  for (const [w, c] of [[2.4, 'rgb(20 8 10 / .55)'], [1.2, sides[p].light]]) {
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
    const glow = pen.createRadialGradient(ex, ey, 0, ex, ey, r), [a, b, c] = sides[p].edge;
    for (const [at, alpha] of [[0, 0.95], [0.25, 0.70], [0.55, 0.26], [1, 0]]) glow.addColorStop(at, `rgb(${a} ${b} ${c} / ${Math.min(1, alpha * (0.6 + 0.4 * near + 0.3 * charge))})`);
    pen.fillStyle = glow;
    pen.fillRect(ex - r, ey - r, r * 2, r * 2);
  }
}
/// A gold glow at the edge of the screen when an arm you can't see is about to flush.
function drawWarning() {
  const warn = match(MATCH.warn);
  if (run.vessel !== STAR || warn <= 0 || match(MATCH.phase) !== PLAYING) return;
  const [wx, wy] = armWay(match(MATCH.arm)), [x, y] = toScreen(land.wide / 2 + wx * 160, land.high / 2 + wy * 160), { midX, midY, top } = camera;
  const W = marks.width, H = marks.height;
  if (x > 0 && y > top && x < W && y < H) return;
  const dx = x - midX, dy = y - midY, k = Math.min(dx > 0 ? (W - midX) / dx : dx < 0 ? -midX / dx : 9, dy > 0 ? (H - midY) / dy : dy < 0 ? (top - midY) / dy : 9);
  const ex = midX + dx * k, ey = midY + dy * k, r = Math.min(W, H) * 0.2 * (0.8 + 0.2 * Math.sin(performance.now() / 60)), glow = pen.createRadialGradient(ex, ey, 0, ex, ey, r);
  glow.addColorStop(0, `rgb(255 190 70 / ${0.75 * warn})`);
  glow.addColorStop(1, 'rgb(255 190 70 / 0)');
  pen.fillStyle = glow;
  pen.fillRect(ex - r, ey - r, r * 2, r * 2);
}
/// The two jars, with what's in them showing through the glass.
function drawJars(dt) {
  if (run.vessel !== DISH) return;
  const u = view.scale, now = performance.now(), fade = prize ? Math.max(0, 1 - prize.age / 0.5) : 1;
  for (const k of [0, 1]) {
    const hurt = blood.duel_jar(world, k, 3), [x, y] = toScreen(blood.duel_jar(world, k, 0), blood.duel_jar(world, k, 1)), size = u * 46;
    if (prize && (prize.k === k || fade <= 0)) continue;
    pen.save();
    pen.globalAlpha = fade;
    const shade = pen.createRadialGradient(x + u * 4, y + u * 9, u * 6, x + u * 4, y + u * 9, u * 26);
    shade.addColorStop(0, 'rgb(40 8 10 / .55)');
    shade.addColorStop(1, 'rgb(40 8 10 / 0)');
    pen.fillStyle = shade;
    pen.fillRect(x - u * 30, y - u * 30, u * 64, u * 70);
    const shiver = Math.max(0, hurt - (seen.hurtBefore?.[k] ?? 0)) > 0 ? 1 : 0;
    rattled[k] = Math.max(shiver, rattled[k] - dt * 4);
    pen.translate(x + Math.sin(now / 16) * u * 1.4 * rattled[k], y - u * 2);
    pen.rotate(Math.sin(now / 21) * 0.06 * rattled[k] + (prize ? prize.age * 0.2 : 0));
    if (JAR.naturalWidth) pen.drawImage(JAR, -size / 2, -size / 2, size, size);
    else { pen.fillStyle = '#efe6da'; pen.beginPath(); pen.arc(0, size * 0.03, size * 0.38, 0, 7); pen.fill(); pen.fillStyle = '#3a0208'; pen.beginPath(); pen.arc(0, size * 0.02, size * 0.21, 0, 7); pen.fill(); }
    const relic = RELICS[run.jars[k]], bob = calm.matches ? 0 : Math.sin(now / 520 + k * 2) * u * 0.8, r = size * 0.36;
    if (relic?.naturalWidth) pen.drawImage(relic, -r / 2 - size * 0.008, -r / 2 + size * 0.022 + bob, r, r);
    // Every knock leaves a crack.
    if (hurt > 0.02) {
      pen.lineCap = pen.lineJoin = 'round';
      for (const [w, c] of [[1.1, '#5a0a12'], [0.45, '#ff5a5a']]) {
        pen.strokeStyle = c;
        pen.lineWidth = u * w;
        pen.beginPath();
        for (let i = 0; i < 5; i++) {
          let a = i * 1.257 + 0.6 + k, cx = Math.cos(a) * size * 0.23, cy = Math.sin(a) * size * 0.23 + size * 0.02;
          pen.moveTo(cx, cy);
          for (let j = 0; j < Math.ceil(hurt * 4); j++) { a += (j % 2 ? 0.7 : -0.6); cx += Math.cos(a) * size * 0.05; cy += Math.sin(a) * size * 0.05; pen.lineTo(cx, cy); }
        }
        pen.stroke();
      }
    }
    pen.restore();
    (seen.hurtBefore ??= [0, 0])[k] = hurt;
  }
  if (!prize) return;
  // What was inside hangs in the air for a moment, then goes to your heart.
  const [hx, hy] = toScreen(heart(0, HEART.x), heart(0, HEART.y)), [jx, jy] = toScreen(prize.x, prize.y), go = Math.min(1, Math.max(0, (prize.age - 0.75) / 0.45)), ease = go * go * (3 - 2 * go);
  if (go >= 1) return;
  const grow = Math.min(1, prize.age / 0.22), size = u * 34 * (1 + 0.35 * Math.sin(grow * Math.PI)) * grow * (1 - 0.6 * ease), x = jx + (hx - jx) * ease, y = jy - u * 6 * (1 - ease) + (hy - jy) * ease;
  const glow = pen.createRadialGradient(x, y, 0, x, y, size);
  glow.addColorStop(0, 'rgb(255 214 120 / .85)');
  glow.addColorStop(1, 'rgb(255 190 80 / 0)');
  pen.fillStyle = glow;
  pen.fillRect(x - size, y - size, size * 2, size * 2);
  const relic = RELICS[prize.kind];
  if (relic.naturalWidth) pen.drawImage(relic, x - size / 2, y - size / 2, size, size);
}
const rattled = [0, 0];
/// Somewhere on the jar's picture to cut a piece from: mostly china, with a little of the dark glass.
function chip() {
  for (let n = 0; ; n++) {
    const cx = 0.5 + Math.random() * 2.2, cy = 0.9 + Math.random() * 1.9;
    if (n > 20 || Math.hypot(cx + 0.5 - 1.97, cy + 0.5 - 2.09) > 1.15 || Math.random() < 0.04) return { cx, cy };
  }
}
/// Pieces of the jar, cut out of its picture, tumbling away.
function drawShards(dt) {
  const u = view.scale, cut = JAR.naturalWidth / 4;
  for (const s of shards) {
    s.age += dt;
    const t = s.age / 0.9;
    if (t >= 1 || !cut) continue;
    const [x, y] = toScreen(s.x, s.y), out = (1 - Math.exp(-s.age * 4.5)) * s.far * u, r = u * 12 * s.size;
    pen.save();
    pen.globalAlpha = Math.min(1, (1 - t) * 2.5);
    pen.translate(x + Math.cos(s.way) * out, y + Math.sin(s.way) * out + t * t * u * 6);
    pen.rotate(s.turn * s.age * 7 + s.way);
    pen.beginPath();
    pen.moveTo(-r * 0.5, -r * 0.35); pen.lineTo(r * 0.25, -r * 0.5); pen.lineTo(r * 0.5, r * 0.15); pen.lineTo(-r * 0.1, r * 0.5);
    pen.closePath();
    pen.clip();
    pen.drawImage(JAR, s.cx * cut, s.cy * cut, cut, cut, -r / 2, -r / 2, r, r);
    pen.restore();
  }
  while (shards[0]?.age > 0.9) shards.shift();
}
/// Where the practice round wants you: a gold ring, with another closing in on it.
function drawGoal() {
  const at = screen === 'play' && run.practice && intro <= 0 && practice.mark();
  if (!at) return;
  const u = view.scale, [x, y] = toScreen(...at), t = calm.matches ? 1 : (performance.now() / 1100) % 1, r = Math.max(u * 15, 24 * dpr);
  for (const [size, wide, seen] of [[r, 3, 1], [r * (1.75 - 0.75 * t), 2, t * 0.9]]) {
    pen.globalAlpha = seen;
    pen.beginPath();
    pen.arc(x, y, size, 0, 7);
    pen.lineWidth = (wide + 3) * dpr;
    pen.strokeStyle = 'rgb(40 8 12 / .55)';
    pen.stroke();
    pen.lineWidth = wide * dpr;
    pen.strokeStyle = '#ffc65a';
    pen.stroke();
  }
  pen.globalAlpha = 1;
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
/// Your acid, for the renderer. Each puddle shrinks away as it runs out.
function puddles() {
  if (demo || !run.gifts[ACID]) return [];
  const out = [];
  for (let k = 0; k < 48; k++) {
    const left = blood.duel_puddle(world, k, 3);
    if (left > 0) out.push(blood.duel_puddle(world, k, 0), blood.duel_puddle(world, k, 1), blood.duel_puddle(world, k, 2) * Math.min(1, 0.25 + left * 0.6));
  }
  return out;
}
/// The parts of the vessel that move, for the renderer.
function works(back, dt) {
  const list = (n, count, get) => Array.from({ length: n }, (_, i) => Array.from({ length: count }, (_, f) => get(world, i, f)));
  const gates = list(match(MATCH.gates), 5, blood.duel_gate), turned = match(MATCH.turned), drains = list(match(MATCH.holes), 3, blood.duel_hole).flat(), needle = match(MATCH.needle);
  return {
    drum: [0, 1, 2].flatMap((k) => [Math.cos(turned + k * 2.0943951), Math.sin(turned + k * 2.0943951)]),
    holes: run.vessel === DRAIN ? [WIDTH / 2, HEIGHT / 2, 7.4] : run.vessel === SYRINGE && !(view.turned && match(MATCH.phase) === TIPPING) ? [WIDTH / 2 + needle * 144, HEIGHT / 2, 5] : drains,
    plunger: [match(MATCH.press), needle],
    warned: [...armWay(match(MATCH.arm)), match(MATCH.warn)], flushed: [...armWay(match(MATCH.flushing)), match(MATCH.surge)],
    dye: sides[0].kind, glory, thick: run.thick && !demo ? 1 : 0, callus: [shell, twinned() ? twinShell : -1], vessel: run.vessel, squeeze: match(MATCH.squeeze), spin: turned, down: view.turned ? [-1, 0] : [0, 1],
    acid: puddles(), teeth: teeth(back), veins: veins(back, dt), ember: run.gifts[BACKDRAFT] && !demo ? 1 : 0, collars: run.gifts[PROBOSCIS] > 1 ? 1 : 0,
    places: isSite(run.vessel) && !demo ? site.places() : [], rush: [ran += match(MATCH.rushing) * dt * (run.vessel === ARTERY ? 1 : 0), Math.min(1, match(MATCH.rushing) / 178)],
    pipes: list(match(MATCH.pipes), 4, blood.duel_pipe).flat(), gates: gates.flatMap((g) => g.slice(0, 4)), gap: gates.map((g) => g[4]),
  };
}
function drawPads() {
  if (!touchy.matches) return;
  const upright = view.turned, y = upright ? innerHeight - 72 : innerHeight * 0.68, now = performance.now();
  for (const [side, at, fresh] of [['left', upright ? 0.19 : 0.1, 0], ['right', upright ? 0.81 : 0.9, 1]]) {
    const s = sticks[side], cx = (s ? s.x0 : innerWidth * at) * dpr, cy = (s ? s.y0 : y) * dpr, r = 46 * dpr;
    // The pad you haven't used yet pulses and shows the move with a ghost thumb.
    const teaching = !s && (run.practice ? practice.at === fresh * 2 : lesson === fresh) && intro <= 0, wave = (Math.sin(now / 300) + 1) / 2;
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
    if (t >= 1 || t < 0) continue;
    pen.globalAlpha = (1 - t) * 0.95;
    pen.lineCap = 'butt';
    if (s.broken) {
      // The charge ring snaps into pieces.
      pen.strokeStyle = '#ffd9d2';
      pen.lineWidth = u * 2 * (1 - t);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + t; pen.beginPath(); pen.arc(x, y, u * (13 + 15 * t), a, a + 0.6 * (1 - t)); pen.stroke(); }
    }
  }
  pen.globalAlpha = 1;
  for (const f of fallen) {
    f.age += dt;
    const t = f.age / 0.8, [x, y] = toScreen(f.x, f.y), size = Math.max(u * 19, 30 * dpr) * (1 - t * 0.55), img = portraits(f.p)[1];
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
  drawWarning();
  drawJars(dt);
  drawGoal();
  if (isSite(run.vessel) && !demo && intro <= 0) site.guide({ pen, toScreen, u: view.scale, dpr, still: calm.matches, top: camera.top, foot: marks.height - camera.foot }, dt);
  for (const p of rivals) drawHeart(p, back);
  drawHeart(TWIN, back);
  drawHeart(0, back);
  drawShards(dt);
  const placed = [];
  if (!demo) for (const f of floats) {
    f.age += dt;
    const t = f.age / 1.2;
    if (t >= 1) continue;
    const [x, y0] = toScreen(f.x, f.y), size = Math.max(u * 10, 21 * dpr);
    // They rise clear of the heart, whichever way the basin is turned.
    let y = Math.max(view.y + size, y0 - u * (f.lift + (1 - (1 - t) ** 2) * 11) - (f.nudge ?? 0));
    const color = f.icon === 'burst' ? '#ffc65a' : f.icon ? '#d9ccc4' : f.p > 0 ? sides[f.p].light : f.good ? '#fff6ee' : '#ff7b7f';
    pen.globalAlpha = Math.min(1, (1 - t) * 2.2);
    pen.font = `italic 700 ${size}px "Bodoni Moda", Georgia, serif`;
    pen.textAlign = 'center';
    pen.lineJoin = 'round';
    pen.fillStyle = color;
    const wide = f.text ? pen.measureText(f.text).width : 0, shift = f.icon && f.text ? size * 0.5 : 0;
    // On a small screen they're big for the basin, so any that would print over another moves clear of it and stays clear.
    const half = wide / 2 + shift + size * 0.25, from = y;
    for (const q of placed) if (Math.abs(x - q.x) < half + q.half && Math.abs(y - q.y) < size * 0.92) y = q.y - size * 0.92 < view.y + size ? q.y + size * 0.92 : q.y - size * 0.92;
    f.nudge = Math.max(0, (f.nudge ?? 0) + from - y);
    placed.push({ x, y, half });
    if (f.icon) sign(f.icon, x - (f.text ? wide / 2 + size * 0.08 : 0), y - size * 0.32, size * 0.42, color);
    // A dark edge, then a thin one in the text's own colour to thicken Bodoni's hairlines.
    for (const [w, c] of [[0.24, '#130a0b'], [0.05, color]]) { pen.lineWidth = size * w; pen.strokeStyle = c; pen.strokeText(f.text, x + shift, y); }
    pen.fillText(f.text, x + shift, y);
  }
  pen.globalAlpha = 1;
  while (floats[0]?.age > 1.2) floats.shift();
  while (splashes[0]?.age > 0.45) splashes.shift();
  while (fallen[0]?.age > 0.8) fallen.shift();
  if (pan?.hole) {
    // The picture closes in on the hole you went down.
    const [x, y] = toScreen(...pan.hole), far = Math.hypot(marks.width, marks.height), t = Math.min(1, pan.t);
    pen.fillStyle = '#130a0b';
    pen.beginPath();
    pen.rect(0, 0, marks.width, marks.height);
    pen.arc(x, y, far * (1 - t) ** 2.2, 0, 7, true);
    pen.fill();
  }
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
function relic(src, n, text) {
  const li = document.createElement('li'), img = new Image();
  img.src = src;
  img.alt = li.title = text;
  if (n > 1) li.className = 'twice';
  li.append(img);
  return li;
}
/// The power-ups you're carrying, with a mark on any you have twice, and what your rivals have.
function showGifts() {
  $('gifts').replaceChildren(...run.gifts.flatMap((n, k) => {
    if (!n) return [];
    const li = relic(`art/${GIFTS[k].art}.webp`, n, `${GIFTS[k].name}${n > 1 ? ' ×2' : ''}: ${GIFTS[k].does[n - 1]}`);
    if (prize?.kind === k) li.classList.add('new');
    return [li];
  }));
  if (run.thick && !demo) $('gifts').append(relic('art/thick.svg', 1, `Thick blood: ${THICK.does}`));
  $('theirs').replaceChildren(...rivals.flatMap((p) => GIFTS.flatMap((_, k) => {
    const n = demo ? 0 : blood.duel_gift(world, p, k);
    if (!n) return [];
    const li = relic(`art/${GIFTS[k].art}.webp`, n, `${sides[p].name} has ${GIFTS[k].name}: ${GIFTS[k].theirs}`);
    li.style.setProperty('--ring', sides[p].ring);
    return [li];
  })));
}
/// One heart and number for each rival, one length of the vial for everyone, and the run so far.
function buildScores() {
  const crown = document.querySelector('.you .crown');
  $('rivals').replaceChildren(...rivals.map((p) => {
    const el = document.createElement('div'), img = new Image(), b = document.createElement('b'), name = document.createElement('span');
    el.className = 'score rival';
    img.src = `art/${sides[p].art}.webp`;
    img.alt = sides[p].name;
    b.id = `held-${p}`;
    name.textContent = sides[p].name;
    name.ariaHidden = 'true';
    el.append(crown.cloneNode(true), b, name, img);
    return el;
  }));
  $('rivals').dataset.count = rivals.length || 1;
  if (isSite(run.vessel)) {
    // Nobody to beat here, so it says how much of the cut is shut.
    const el = document.createElement('div'), b = document.createElement('b'), name = document.createElement('span');
    el.className = 'score rival';
    b.id = 'stitched';
    name.textContent = site.words().unit;
    el.append(b, name);
    $('rivals').replaceChildren(el);
  }
  $('vial').replaceChildren(...['you', 'loose', 'empty', ...rivals].map((k) => {
    const i = document.createElement('i');
    i.id = `vial-${k}`;
    if (k === 'you' || sides[k]) i.style.background = sides[k === 'you' ? 0 : k].vial;
    return i;
  }));
  $('route').replaceChildren(...TIERS.map((_, n) => {
    const li = document.createElement('li');
    li.className = n < run.stage ? 'done' : n === run.stage ? 'here' : '';
    li.innerHTML = n === LAST ? '<svg viewBox="0 0 24 24"><path d="M12 21C4 14 3 10.500 3 8a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 2.500-1 6-9 13z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/></svg>';
    li.title = run.path[n] === undefined ? 'Still to come' : VESSELS[run.path[n]].name;
    return li;
  }));
  showGifts();
}
/// A sign over each spout: what the next vessel looks like, and who's waiting in it.
function offerSpouts() {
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
  el.onclick = () => { going = n + 1; for (const other of $('spouts').children) other.classList.toggle('picked', other === el); };
  return el;
}
/// Signs over holes in the floor stay with them. While a hole is off screen, its sign waits at the edge
/// and points the way.
function placeSigns() {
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
function offerJars() {
  const u = view.scale / dpr;
  going = 0;
  $('spouts').replaceChildren(...run.jars.map((kind, n) => {
    const { name, does } = GIFTS[kind], had = run.gifts[kind], el = card(n, name, does[had]);
    el.classList.add('label');
    if (had) el.classList.add('twice');
    const [x, y] = fromMiddle((n ? 1 : -1) * (view.turned ? 42 : 62), view.turned ? -49 : -38);
    Object.assign(el.style, { left: `${x / dpr}px`, top: `${y / dpr}px`, width: `${(view.turned ? 80 : 92) * u}px` });
    return el;
  }));
}
function hud() {
  const you = yours(), top = strongest(), them = heart(top, HEART.held), left = Math.ceil(match(MATCH.time)), phase = match(MATCH.phase);
  // While you're between vessels, it says what you're taking with you.
  put($('held-you'), String(phase !== TIPPING ? you : match(MATCH.choice) ? run.carried : Math.min(run.carried, you)));
  if (isSite(run.vessel) && $('stitched')) { put($('stitched'), `${site.mended()}/${site.all()}`); }
  put($('clock'), run.practice ? 'Practice' : isSite(run.vessel) ? `Infection ${Math.round(site.infected() * 100)}%` : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  const lead = you - them, fighting = phase === PLAYING && !(isSite(run.vessel) && intro > 0);
  $('clock').classList.toggle('late', fighting && (isSite(run.vessel) ? site.infected() >= 0.6 : left <= 20 && lead < 0));
  const mark = (el, ahead, held, out) => {
    el.classList.toggle('leads', ahead);
    el.classList.toggle('failing', fighting && held < WEAK && !out);
    el.classList.toggle('out', out);
  };
  mark(document.querySelector('.score.you'), lead > 20, you, false);
  // Thick blood weighs more than the drops it's made of, so there's more in the vial.
  const total = match(MATCH.filled) + (run.thick && !demo ? you * (1 - 1 / THICK.worth) : 0);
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
  if (playing && intro > 0) call = intro > 0.6 || run.practice ? '' : isSite(run.vessel) ? site.words().call : 'Bleed';
  else if (playing && outro > 0) call = match(MATCH.winner) === 1 ? (run.vessel === HEART_VESSEL ? '' : isSite(run.vessel) ? 'Healed' : 'Yours') : isSite(run.vessel) && site.infected() >= 1 ? 'Infected' : match(MATCH.time) > 0 ? 'Drained' : 'Time';
  else if (playing && left <= 3 && left > 0) call = String(left);
  else if (screen === 'room' && prize && prize.age < 1.9) { call = GIFTS[prize.kind].name; small = true; }
  else if (screen === 'pour' && phase === ARRIVING && run.vessel !== DISH && !pan?.out) { call = VESSELS[run.vessel].name; small = true; }
  if (call) put($('call'), call);
  $('call').classList.toggle('show', !!call);
  if (call) $('call').classList.toggle('small', small);
  // Trouble comes before lessons.
  let hint = '', urgent = false;
  if (playing && run.practice) hint = intro > 0 ? 'Nothing here can hurt you' : practice.text();
  else if (playing && intro <= 0 && outro <= 0 && !drawing) {
    if (clock < carriedUntil) { hint = 'Your heart drained. You’re your twin now'; urgent = true; }
    else if (you < WEAK) { hint = 'Nearly drained. Soak up loose blood'; urgent = true; }
    else if (!isSite(run.vessel) && left <= 20 && lead < 0) { hint = `${-lead} behind. Your shots hit harder`; urgent = true; }
    else if (isSite(run.vessel)) [hint, urgent] = site.hint();
    else hint = LESSONS[lesson]?.text() ?? rules();
  } else if (screen === 'pour' && !pan) {
    if (phase === TIPPING && match(MATCH.choice) === 0) hint = clock < givenUntil ? 'The hole gives back half the blood it took' : clock < cappedUntil ? `You can carry ${CARRY_MAX} drops at most` : match(MATCH.holes) ? (run.exits.length > 1 ? 'Swim to the hole you want' : 'Swim to the hole. The jars are down there') : run.exits.length > 1 ? 'Keep swimming into the spout you want' : run.exits[0].to === DISH ? 'Swim down to the jars' : 'Swim down to the Heart';
    else if (phase === ARRIVING) hint = VESSELS[run.vessel].rule;
  }
  if (screen === 'room') hint = prize ? GIFTS[prize.kind].does[run.gifts[prize.kind] - 1] : VESSELS[DISH].rule;
  document.body.classList.toggle('filling', screen === 'pour' && (phase === ARRIVING || !!pan));
  // Signs turn see-through while your heart is behind them.
  if ($('spouts').childElementCount) {
    placeSigns();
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
    if (intro > 0) {
      intro -= STEP;
      // You're still coming out of the needle.
      if (match(MATCH.parked) && intro < 1.7) { blood.duel_input(world, 0, 0, 1, 0, 0); blood.duel_frame(world); intro = Math.max(intro, 0.75); }
      return;
    }
    if (drawing) { if (drawing >= 2) { const x = heart(0, HEART.x), y = heart(0, HEART.y); blood.duel_draw_up(world, x, y); } blood.duel_frame(world); return; }
    const i = window.duel?.pilot?.() ?? readInput();
    blood.duel_input(world, i.ix, i.iy, i.ax, i.ay, i.fire);
    teach(i);
  }
  if (screen === 'pour') { between(); return; }
  if (screen === 'room') { rest(); return; }
  ruleAge += STEP;
  if (screen === 'play' && !demo && match(MATCH.phase) === PLAYING) run.did.seconds += STEP;
  blood.duel_frame(world);
  feel();
  if (conquered >= 0) conquer();
  if (match(MATCH.phase) === PLAYING) return;
  if (demo) { reset(true, false); return; }
  if (screen !== 'play') return;
  if (outro === 0) {
    const won = match(MATCH.winner) === 1, last = won && run.vessel === HEART_VESSEL;
    outro = last ? 1.6 : won ? (isSite(run.vessel) ? 0.45 : 0.8) : 1.6;
    if (last) { conquered = 0; beatAt = 1; document.body.classList.add('won'); for (const p of living()) fall(p); }
    // However close it was, your heart settles as soon as you've won.
    else if (won) { fear[0] = 0; beatAt = 1.05; }
    trauma = 0.6;
    sound.charging(0);
    sound.bell(match(MATCH.winner) === 1);
  }
  outro -= STEP;
  if (outro <= 0) { outro = 0; finish(); }
}
/// One step in the dish: you break a jar, get what's in it, and the dish tips.
function rest() {
  const i = readInput();
  if (Math.hypot(i.ix, i.iy) > 0.3 || i.fire) going = 0;
  if (going && !prize) {
    // You tapped a sign, so your heart takes a run at that jar by itself.
    const dx = blood.duel_jar(world, going - 1, 0) - heart(0, HEART.x), dy = blood.duel_jar(world, going - 1, 1) - heart(0, HEART.y), d = Math.hypot(dx, dy) || 1;
    Object.assign(i, { ix: dx / d, iy: dy / d });
  }
  blood.duel_input(world, i.ix, i.iy, i.ax, i.ay, i.fire);
  blood.duel_frame(world);
  feel();
  const hurt = blood.duel_jar(world, 0, 3) + blood.duel_jar(world, 1, 3), broken = match(MATCH.broken);
  if (hurt > seen.hurt && !broken) { sound.clink(Math.min(1, hurt)); trauma = Math.max(trauma, 0.2); }
  seen.hurt = hurt;
  if (broken && !prize) {
    const k = broken - 1, kind = run.jars[k], x = match(MATCH.clashX), y = match(MATCH.clashY);
    prize = { k, kind, x, y, age: 0 };
    run.gifts[kind]++;
    blood.duel_give(world, 0, kind, run.gifts[kind]);
    for (let n = 0; n < 26; n++) shards.push({ x, y, age: 0, way: Math.random() * 6.283, far: 22 + Math.random() * 60, turn: Math.random() * 2 - 1, size: 0.5 + Math.random(), ...chip() });
    splashes.push({ x, y, age: 0 });
    trauma = 1;
    freeze = 0.12;
    flash = 0.8;
    $('spouts').replaceChildren();
    sound.shatter();
    buzz(90);
  }
  if (!prize) return;
  const was = prize.age;
  prize.age += STEP;
  if (was < 1.2 && prize.age >= 1.2) { showGifts(); sound.gift(); pulse = 1; sinceBeat = 0; }
  if (prize.age > 2.4) tip();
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
  // You keep whatever you soak up on the way to a hole.
  if (phase === TIPPING && match(MATCH.holes) && match(MATCH.choice) === 0) run.carried = Math.min(CARRY_MAX, heart(0, HEART.held));
  // The slurping follows how much blood is on its way out of one vessel or into the next.
  const gone = match(MATCH.gone), was = flow;
  flow += (Math.min(1, Math.abs(gone - seen.gone) / 8) - flow) * 0.12;
  seen.gone = gone;
  if (flow > 0.35) gushed = true;
  const dry = gushed && flow < 0.12 && flow < was;
  if (dry) gushed = false;
  sound.pour(flow, dry);
  if (phase === TIPPING && !pan && match(MATCH.poured) > (match(MATCH.holes) ? 0.5 : 0.3)) leave();
  if (phase === ARRIVING && match(MATCH.phase) !== ARRIVING) {
    steady[0] = heart(0, HEART.held);
    sound.pour(0);
    if (run.vessel === DISH) { pan = null; show('room'); offerJars(); return; }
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
    if (pan.hole) return [0, 0];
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
    body.step(dt);
    trauma = Math.max(0, trauma - dt * 1.7);
    flash = Math.max(0, flash - dt * 5);
  }
  // A practice match plays under the title. The title wells up on arrival and drains away when a duel starts.
  title.amount = Math.min(1, Math.max(0, title.amount + (screen === 'title' ? dt / 1.3 : -dt / 0.55)));
  const back = STEP - Math.min(owed, STEP);
  // On the pause screen it only shakes to show you what the slider does.
  if (still) trauma = Math.max(0, trauma - dt * 1.7);
  const shake = calm.matches ? 0 : trauma * trauma * view.scale * 5 * (demo ? 0.3 : 1) * prefs.shake / 100;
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
  const rings = sides.flatMap((_, p) => [heart(p, HEART.x), heart(p, HEART.y), sinceBeat, heart(p, HEART.active) * beating]);
  renderer.draw(views(), back, view, calm.matches || onTitle ? 0 : flash, still || freeze > 0, rings, {
    amount, veil: 0.7 * (onTitle ? amount : amount ** 4), draining: !onTitle, time: calm.matches ? 0 : now / 1000,
    hearts: title.page.hearts.flatMap((at) => [...at, sinceBeat, beating]),
  }, works(back, still || freeze > 0 ? 0 : dt));
  drawMarks(back, still ? 0 : dt);
  hud();
}

try {
  renderer = makeRenderer(liquid);
  if (!renderer) throw plain('This game needs WebGL 2. Turn on hardware acceleration or try another browser.');
  await Promise.all([load(), fontReady()]);
  document.body.classList.add('inked');
  addEventListener('resize', resize);
  resize();
  reset(true, false);
  if (query.has('body')) body.fetch();
  show('title');
  $(query.has('body') ? 'heal' : 'start').focus({ preventScroll: true });
  // For tests and for poking at the match from the console. Set `duel.pilot` to a function to steer with it.
  window.duel = { heart, match, tube, vein: (n, f) => blood.duel_vein(world, n, f), stitch: (s, f) => blood.duel_stitch(world, s, f), shard: (s, f) => blood.duel_shard(world, s, f), wired: (s) => blood.duel_wired(world, s), germ: (g, f) => blood.duel_germ(world, g, f), land: () => land, HEART, MATCH, views, begin, slot: () => run, run: (n) => { while (n-- > 0) step(); }, get screen() { return screen; } };
  clock = performance.now();
  requestAnimationFrame(loop);
} catch (e) {
  show('title');
  document.querySelector('#title .pitch').textContent = e.plain ? e.message : 'The duel couldn’t load. Refresh the page to try again.';
  console.error(e);
  document.querySelector('.modes').hidden = true;
}
