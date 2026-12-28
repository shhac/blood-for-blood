// Runs the match: input in, 60 fixed steps a second through the Blood module, pictures and sound out.
// All the rules live in ../duel/*.blood.
import { makeRenderer, WIDTH, HEIGHT } from './render.js';
import { makeSound } from './sound.js';
import { fontReady, writeTitle } from './title.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 60;
const HEART = { x: 0, y: 1, vx: 2, vy: 3, charge: 4, held: 5, active: 6, aimX: 7, aimY: 8, clashWait: 9, dealt: 10, fed: 11, strikes: 12, spoiled: 13 };
const MATCH = { time: 0, phase: 1, winner: 2, jets: 3, hits: 4, heartHits: 5, absorbed: 6, clashes: 7, clashX: 8, clashY: 9, shot: 10, depth: 11, knock: 12, cost: 13 };
// What the forecast says about your shot, from ../duel/forecast.blood.
const MISS = 0, FEEDS = 1, PAYS = 2, HEART_SHOT = 3;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const touchy = matchMedia('(hover: none) and (pointer: coarse)');
const query = new URLSearchParams(location.search);

const liquid = $('liquid'), marks = $('marks'), pen = marks.getContext('2d');
const sound = makeSound();
let blood, world, drops, arrays, renderer;

// ── The Blood module ─────────────────────────────────────────────────────────────────────────
async function load() {
  const bytes = await (await fetch('duel.wasm')).arrayBuffer();
  blood = (await WebAssembly.instantiate(bytes, {})).instance.exports;
  blood.__wasm_call_ctors?.();
  drops = blood.duel_drops();
  world = blood.blood_alloc(blood.duel_size(), 16) >>> 0;
  if (!world) throw new Error('Not enough memory for the match.');
}
// The first arrays in the Blood `World` struct, read in place: x, y, vx, vy, flight, then owner.
function views() {
  const { buffer } = blood.memory;
  if (arrays?.[0].buffer !== buffer) {
    arrays = [0, 1, 2, 3, 4].map((i) => new Float32Array(buffer, world + i * drops * 4, drops));
    arrays.push(new Uint8Array(buffer, world + 5 * drops * 4, drops));
  }
  return arrays;
}
const heart = (side, field) => blood.duel_heart(world, side, field);
const match = (field) => blood.duel_match(world, field);

// ── Screen ───────────────────────────────────────────────────────────────────────────────────
const view = { x: 0, y: 0, scale: 1, turned: false };
let base = { x: 0, y: 0 }, dpr = 1, sharpness = 2;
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
  const across = view.turned ? HEIGHT : WIDTH, down = view.turned ? WIDTH : HEIGHT;
  view.scale = Math.min((liquid.width - side * 2) / (across + 14), (liquid.height - top - foot) / (down + 14));
  base = { x: (liquid.width - across * view.scale) / 2, y: top + (liquid.height - top - foot - down * view.scale) * (thumbs ? 0.12 : 0.5) };
  if (!renderer || (screen !== 'title' && screen !== 'loading')) return;
  // The title is written into the basin itself, and the page's words go underneath it.
  const kind = view.turned ? 'tall' : short ? 'banner' : 'poster';
  if (title.kind !== kind) { title.page = writeTitle(view.turned, short); title.kind = kind; renderer.write(title.page); }
  const px = (v) => `${v / dpr}px`;
  $('title').style.setProperty('--below', px(base.y + title.page.below * view.scale));
  $('title').style.setProperty('--u', px(view.scale));
  $('title').style.setProperty('--foot', px(base.y + (down + 8) * view.scale));
}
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
const toScreen = (x, y) => view.turned
  ? [view.x + y * view.scale, view.y + (WIDTH - x) * view.scale]
  : [view.x + x * view.scale, view.y + y * view.scale];
const toWorld = (sx, sy) => view.turned
  ? [WIDTH - (sy - view.y) / view.scale, (sx - view.x) / view.scale]
  : [(sx - view.x) / view.scale, (sy - view.y) / view.scale];
/// Turns a direction on screen into one in the basin.
const turnIn = (x, y) => view.turned ? [-y, x] : [x, y];
const turnOut = (x, y) => view.turned ? [y, -x] : [x, y];

// ── Input: keyboard and mouse, two thumbs, or a gamepad ──────────────────────────────────────
const keys = new Set();
const mouse = { x: 0, y: 0, down: false, used: false };
const sticks = { left: null, right: null };
const MOVES = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
let lastAim = [1, 0], padFire = false, padMenu = false;

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code in MOVES || (e.code === 'Space' && screen === 'play')) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'play') pause(); else if (screen === 'paused') resume(); }
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyR' && screen === 'result') begin();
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
    // A plain press aims at the rival; dragging takes over.
    aim = Math.hypot(s.x, s.y) > 14 ? turnIn(s.x, s.y) : [heart(1, HEART.x) - hx, heart(1, HEART.y) - hy];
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
    if (screen === 'title' || screen === 'result') begin();
    else if (screen === 'paused') resume();
    else if (pad.buttons[9]?.pressed) pause();
  }
  padMenu = on;
}

// ── Flow between screens ─────────────────────────────────────────────────────────────────────
// The rival's skill, 0 to 100. It sharpens when you win and eases off when you lose. A simulated
// casual player wins four rounds in five at 25, about half to two thirds at 65 to 80, and one in
// four at 95: see tools/balance.ps1.
let nerve = 45;
try { nerve = Math.min(95, Math.max(25, Number(localStorage.getItem('bfb-nerve')) || 45)); } catch { /* private window */ }
let screen = 'loading', demo = true, intro = 0, outro = 0;
function show(name) { screen = name; document.body.dataset.screen = name; }
const newSeed = () => query.has('seed') ? Number(query.get('seed')) >>> 0 : (Math.random() * 2 ** 32) >>> 0;
function reset(isDemo) {
  demo = isDemo;
  blood.duel_start(world, newSeed(), nerve, isDemo ? 1 : 0);
  seen = { jets: 0, hits: 0, heartHits: 0, absorbed: 0, clashes: 0, charge: [0, 0], spoiled: [0, 0], since: [0, 0], shot: null, quality: MISS };
  steady = [500, 500];
  floats.length = splashes.length = 0;
  fear = [0, 0];
  freeze = trauma = flash = outro = 0;
  renderer.clean();
}
function begin() {
  sound.start();
  dropInput();
  reset(false);
  intro = 2.1;
  lesson = learned() ? LESSONS.length : 0;
  lessonAge = 0;
  show('play');
  document.activeElement?.blur();
}
function pause() { if (screen === 'play') { show('paused'); sound.charging(0); $('resume').focus(); } }
function resume() { dropInput(); clock = performance.now(); show('play'); $('resume').blur(); }
function finish() {
  const you = heart(0, HEART.held), them = heart(1, HEART.held), winner = match(MATCH.winner);
  const out = match(MATCH.time) > 0;
  $('trophy').src = winner === 2 ? 'art/heart-you-cracked.webp' : 'art/heart-you.webp';
  $('verdict').textContent = winner === 1 ? (out ? 'You bled them dry' : 'You win') : winner === 2 ? (out ? 'Bled dry' : 'You lose') : 'Dead even';
  const next = Math.min(95, Math.max(25, nerve + (winner === 1 ? 12 : winner === 2 ? -8 : 0)));
  const mood = next > nerve ? ' It will be sharper next time.' : next < nerve ? ' It will be a little easier next time.' : '';
  nerve = next;
  try { localStorage.setItem('bfb-nerve', nerve); } catch { /* private window */ }
  $('tally').textContent = `You held ${you}. Your rival held ${them}.${mood}`;
  show('result');
  $('again').focus({ preventScroll: true });
}
function toggleMute() {
  const on = $('mute').getAttribute('aria-pressed') !== 'true';
  $('mute').setAttribute('aria-pressed', on);
  sound.mute(on);
}
$('start').onclick = $('again').onclick = begin;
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
];
let lesson = 0, lessonAge = 0;
function learned() { try { return localStorage.getItem('bfb-learned-2') === '1'; } catch { return false; } }
function teach(input) {
  lessonAge += STEP;
  if (lesson < LESSONS.length && LESSONS[lesson].done(input)) {
    lesson++;
    lessonAge = 0;
    if (lesson === LESSONS.length) try { localStorage.setItem('bfb-learned-2', '1'); } catch { /* private window */ }
  }
}

// ── Feel: shake, freeze frames, splashes and numbers, all driven by the match's own counters ─
let fear = [0, 0];
let seen, steady, freeze = 0, trauma = 0, flash = 0, beatAt = 0, pulse = 0, sinceBeat = 0;
const floats = [], splashes = [];
/// Sends a number or sign up from a heart, above any that only just left it.
function floatUp(p, what) {
  const fresh = floats.filter((f) => f.p === p && f.age < 0.7).length;
  floats.push({ p, x: heart(p, HEART.x), y: heart(p, HEART.y), lift: 19 + fresh * 12, age: 0, ...what });
}
const buzz = (ms) => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); };
const pan = (x) => Math.max(-1, Math.min(1, (x / WIDTH) * 2 - 1)) * 0.6;
function feel() {
  const loud = !demo;
  const jets = match(MATCH.jets), hits = match(MATCH.hits), heartHits = match(MATCH.heartHits), clashes = match(MATCH.clashes);
  for (const p of [0, 1]) {
    const now = heart(p, HEART.charge), was = seen.charge[p];
    if (now === 0 && was > 0 && jets > seen.jets) {
      if (p === 0) {
        seen.fired = true;
        seen.shot = { age: 0, dealt: heart(0, HEART.dealt), fed: heart(0, HEART.fed) };
      }
      trauma = Math.max(trauma, 0.08 + was * 0.16);
      if (loud) sound.jet(was, pan(heart(p, HEART.x)));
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
    floatUp(1, { text, icon });
    seen.shot = null;
  }
  for (const p of [0, 1]) {
    const spoiled = heart(p, HEART.spoiled);
    if (spoiled > seen.spoiled[p]) {
      splashes.push({ x: heart(p, HEART.x), y: heart(p, HEART.y), age: 0, broken: true });
      if (loud) sound.spoil(pan(heart(p, HEART.x)));
      if (loud && p === 0) buzz(35);
    }
    seen.spoiled[p] = spoiled;
  }
  const struck = hits - seen.hits, wounds = heartHits - seen.heartHits;
  if (struck > 0) {
    trauma = Math.min(1, trauma + struck * 0.012);
    const p = seen.charge[0] === 0 && heart(1, HEART.held) < steady[1] ? 1 : 0;
    if (loud) sound.splat(Math.min(struck / 10, 1), pan(heart(p, HEART.x)));
  }
  if (wounds > 0) { trauma = Math.min(1, trauma + 0.1); freeze = Math.max(freeze, 0.02); }
  if (clashes > seen.clashes) {
    const x = match(MATCH.clashX), y = match(MATCH.clashY);
    trauma = 1;
    freeze = 0.11;
    flash = 1;
    splashes.push({ x, y, age: 0 });
    if (loud) { sound.clash(pan(x)); buzz(70); }
  }
  Object.assign(seen, { jets, hits, heartHits, clashes });
  // Bigger swings float up as a number, once they've settled.
  for (const p of [0, 1]) {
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
function heartbeat(dt) {
  // From 0, safe, to 1, about to lose: nearly drained, or behind with the clock running out.
  const held = [heart(0, HEART.held), heart(1, HEART.held)], left = match(MATCH.time);
  for (const p of [0, 1]) {
    const behind = held[1 - p] - held[p];
    const low = (230 - held[p]) / 190, losing = (behind / 500) * 0.6, late = left < 20 && behind > 0 ? 0.55 + 0.45 * (1 - left / 20) : 0;
    const now = match(MATCH.phase) ? 0 : Math.min(1, Math.max(0, low, losing, late));
    fear[p] += (now - fear[p]) * Math.min(1, dt * 5);
  }
  pulse = Math.max(0, pulse - dt * 3.2);
  sinceBeat += dt;
  beatAt -= dt;
  if (beatAt <= 0) {
    beatAt = 1.05 - fear[0] * 0.62;
    pulse = 1;
    sinceBeat = 0;
    if (!demo && screen === 'play') sound.beat(fear[0]);
  }
}

const inBasin = (x, y) => {
  const qx = Math.abs(x - WIDTH / 2) - (WIDTH / 2 - 46), qy = Math.abs(y - HEIGHT / 2) - (HEIGHT / 2 - 46);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) < 44;
};

// ── Drawing on top of the liquid ─────────────────────────────────────────────────────────────
const load1 = (src) => { const i = new Image(); i.src = `art/${src}.webp`; return i; };
const ART = [['heart-you', 'heart-you-cracked'], ['heart-rival', 'heart-rival-cracked']].map((pair) => pair.map(load1));
const TINT = ['#fff1dc', '#cdb8ff'];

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
const SHOTS = [
  { color: '#a79c96', icon: 'miss' },
  { color: '#ff9c98', icon: 'shield' },
  { color: '#ffc65a', icon: 'burst' },
  { color: '#ffc65a', icon: 'heart' },
];

function drawAim(p, x, y, ax, ay, charge) {
  const u = view.scale, hx = heart(p, HEART.x), hy = heart(p, HEART.y), [wx, wy] = turnIn(ax, ay);
  const shot = p === 0 ? SHOTS[match(MATCH.shot)] : null, good = p === 0 && match(MATCH.shot) >= PAYS;
  const color = shot ? shot.color : '#d3c4ff';
  // Your line stops where the forecast says the jet will. The rival's just shows where it's aiming.
  const reach = p === 0 ? match(MATCH.depth) : (215 + 175 * charge) * (0.5 + 0.4 * charge) * 0.72;
  let end = 14;
  for (let d = 14; d < Math.max(reach, 20); d += good ? 6 : 7) {
    if (!inBasin(hx + wx * d, hy + wy * d)) break;
    end = d;
    pen.globalAlpha = p === 0 ? 1 : (1 - d / reach) * 0.95;
    pen.fillStyle = color;
    pen.strokeStyle = '#1b0d10';
    pen.lineWidth = u * 0.4;
    pen.beginPath();
    pen.arc(x + ax * d * u, y + ay * d * u, u * (good ? 1.7 : 0.85 + charge * 0.4), 0, 7);
    pen.stroke();
    pen.fill();
  }
  pen.globalAlpha = 1;
  if (shot) {
    const beat = good && !calm.matches ? 1 + Math.sin(performance.now() / 70) * 0.09 : 1;
    sign(shot.icon, x + ax * (end + 9) * u, y + ay * (end + 9) * u, Math.max(u * 5, 9 * dpr) * beat, color);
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
function drawHeart(p, back) {
  if (!heart(p, HEART.active)) return;
  const u = view.scale, charge = heart(p, HEART.charge), held = heart(p, HEART.held), now = performance.now();
  const vx = heart(p, HEART.vx), vy = heart(p, HEART.vy);
  const [x, y] = toScreen(heart(p, HEART.x) - vx * back, heart(p, HEART.y) - vy * back);
  let [ax, ay] = turnOut(heart(p, HEART.aimX), heart(p, HEART.aimY));
  const a = Math.hypot(ax, ay) || 1;
  if (charge > 0) drawAim(p, x, y, ax / a, ay / a, charge);
  // Below this, a heart is close to being drained: it cracks, shakes and shows what's left.
  const failing = Math.min(1, Math.max(0, (230 - held) / 60));
  if (failing > 0 && charge <= 0 && match(MATCH.phase) === 0) {
    const left = Math.max(0, (held - 12) / 218);
    pen.lineCap = 'round';
    pen.lineWidth = u * 1.7;
    pen.globalAlpha = failing;
    pen.strokeStyle = 'rgb(10 5 8 / .6)';
    pen.beginPath(); pen.arc(x, y, u * 13, 0, 7); pen.stroke();
    pen.strokeStyle = p === 0 ? '#ff4552' : '#a874ff';
    pen.beginPath(); pen.arc(x, y, u * 13, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); pen.stroke();
    pen.globalAlpha = 1;
  }
  const throb = pulse * (0.07 + fear[p] * 0.10);
  const tremble = calm.matches ? 0 : (charge >= 1 ? 0.4 : 0) + failing * 0.45;
  const size = Math.max(u * 19, 30 * dpr) * (1 + throb - charge * 0.12);
  pen.save();
  pen.translate(x + Math.sin(now / 15 + p) * u * tremble, y + Math.cos(now / 19) * u * tremble * 0.6);
  pen.rotate(Math.max(-0.35, Math.min(0.35, turnOut(vx, vy)[0] * 0.0025)));
  // A soft dark halo lifts the heart off its own blood.
  const halo = pen.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.68);
  halo.addColorStop(0, p === 0 ? 'rgb(40 0 6 / .75)' : 'rgb(120 80 230 / .38)');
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
/// Before the round starts, everything goes dark except your heart.
function spotlight() {
  if (demo || intro <= 0.6) return;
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
    } else {
      pen.strokeStyle = '#fff6ee';
      pen.lineWidth = u * 3 * (1 - t);
      pen.beginPath(); pen.arc(x, y, u * (8 + 46 * (1 - (1 - t) ** 3)), 0, 7); pen.stroke();
    }
  }
  pen.globalAlpha = 1;
  drawHeart(1, back);
  drawHeart(0, back);
  if (!demo) for (const f of floats) {
    f.age += dt;
    const t = f.age / 1.2;
    if (t >= 1) continue;
    const [x, y0] = toScreen(f.x, f.y), size = Math.max(u * 10, 21 * dpr);
    // They rise clear of the heart, whichever way the basin is turned.
    const y = Math.max(view.y + size, y0 - u * (f.lift + (1 - (1 - t) ** 2) * 11));
    const color = f.icon === 'burst' ? '#ffc65a' : f.icon ? '#d9ccc4' : f.p === 1 ? '#c9b3ff' : f.good ? '#fff6ee' : '#ff7b7f';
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
  if (screen !== 'play') return;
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
function hud() {
  const you = heart(0, HEART.held), them = heart(1, HEART.held), left = Math.ceil(match(MATCH.time));
  put($('held-you'), String(you));
  put($('held-rival'), String(them));
  put($('clock'), `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  const lead = you - them, live = match(MATCH.phase) === 0;
  $('clock').classList.toggle('late', left <= 20 && lead < 0);
  for (const [side, ahead, held] of [['.you', lead, you], ['.rival', -lead, them]]) {
    const el = document.querySelector(side + '.score');
    el.classList.toggle('leads', ahead > 20);
    el.classList.toggle('failing', live && held < 200);
  }
  const fright = screen === 'play' && !demo && live ? Math.max(0, fear[0] - 0.35) / 0.65 : 0;
  $('danger').style.opacity = (fright * (calm.matches ? 0.7 : 0.45 + 0.55 * pulse)).toFixed(3);
  $('vial-you').style.width = `${(you / drops) * 100}%`;
  $('vial-rival').style.width = `${(them / drops) * 100}%`;
  const playing = screen === 'play';
  let call = '';
  if (playing && intro > 0) call = intro > 0.6 ? '' : 'Bleed';
  else if (playing && outro > 0) call = match(MATCH.time) > 0 ? 'Drained' : 'Time';
  else if (playing && left <= 3 && left > 0) call = String(left);
  if (call) put($('call'), call);
  $('call').classList.toggle('show', !!call);
  // Trouble comes before lessons.
  let hint = '', urgent = false;
  if (playing && intro <= 0 && outro <= 0) {
    if (you < 200) { hint = 'Nearly drained! Soak up pale blood'; urgent = true; }
    else if (left <= 20 && lead < 0) { hint = `${-lead} behind. Hit now, you hit harder when losing`; urgent = true; }
    else hint = LESSONS[lesson]?.text() ?? '';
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
  blood.duel_frame(world);
  feel();
  if (match(MATCH.phase) === 0) return;
  if (demo) { reset(true); return; }
  if (screen !== 'play') return;
  if (outro === 0) {
    outro = 1.6;
    trauma = 0.6;
    sound.charging(0);
    sound.bell(match(MATCH.winner) === 1);
  }
  outro -= STEP;
  if (outro <= 0) { outro = 0; finish(); }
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
    trauma = Math.max(0, trauma - dt * 1.7);
    flash = Math.max(0, flash - dt * 5);
  }
  // A practice match plays under the title. The title wells up on arrival and drains away when a duel starts.
  title.amount = Math.min(1, Math.max(0, title.amount + (screen === 'title' ? dt / 1.3 : -dt / 0.55)));
  const back = STEP - Math.min(owed, STEP);
  const shake = calm.matches || still ? 0 : trauma * trauma * view.scale * 5 * (demo ? 0.3 : 1);
  view.x = base.x + Math.sin(now * 0.071) * shake;
  view.y = base.y + Math.sin(now * 0.093 + 2) * shake;
  const onTitle = screen === 'title', beating = calm.matches ? 0 : 0.34;
  const amount = calm.matches ? +onTitle : 1 - (1 - title.amount) ** 2;
  const rings = [0, 1].flatMap((p) => [heart(p, HEART.x), heart(p, HEART.y), sinceBeat, heart(p, HEART.active) * beating]);
  renderer.draw(views(), back, view, calm.matches || onTitle ? 0 : flash, still || freeze > 0, rings, {
    amount, veil: 0.7 * (onTitle ? amount : amount ** 4), draining: !onTitle, time: calm.matches ? 0 : now / 1000,
    hearts: title.page.hearts.flatMap((at) => [...at, sinceBeat, beating]),
  });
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
  reset(true);
  show('title');
  $('start').focus({ preventScroll: true });
  // For tests and for poking at the match from the console.
  window.duel = { heart, match, HEART, MATCH, views, begin, run: (n) => { while (n-- > 0) step(); }, get screen() { return screen; } };
  clock = performance.now();
  requestAnimationFrame(loop);
} catch (e) {
  show('title');
  document.querySelector('#title .pitch').textContent = `The duel couldn’t start. ${e.message}`;
  $('start').hidden = true;
}
