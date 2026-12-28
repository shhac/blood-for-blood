// Runs the match: input in, 60 fixed steps a second through the Blood module, pictures and sound out.
// All the rules live in ../duel/*.blood.
import { makeRenderer, WIDTH, HEIGHT } from './render.js';
import { makeSound } from './sound.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 60;
const HEART = { x: 0, y: 1, vx: 2, vy: 3, charge: 4, held: 5, active: 6, aimX: 7, aimY: 8, clashWait: 9 };
const MATCH = { time: 0, phase: 1, winner: 2, jets: 3, hits: 4, heartHits: 5, absorbed: 6, clashes: 7, clashX: 8, clashY: 9 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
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
let base = { x: 0, y: 0 }, dpr = 1;
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  for (const c of [liquid, marks]) {
    c.width = Math.round(innerWidth * dpr);
    c.height = Math.round(innerHeight * dpr);
  }
  // On a tall screen the basin turns on its side, with you at the bottom.
  view.turned = innerHeight > innerWidth;
  const top = 84 * dpr, foot = 50 * dpr, side = 18 * dpr;
  const across = view.turned ? HEIGHT : WIDTH, down = view.turned ? WIDTH : HEIGHT;
  view.scale = Math.min((liquid.width - side * 2) / (across + 14), (liquid.height - top - foot) / (down + 14));
  base = { x: (liquid.width - across * view.scale) / 2, y: top + (liquid.height - top - foot - down * view.scale) / 2 };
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
// The rival's skill, 0 to 100. It sharpens when you win and eases off when you lose. Simulated
// casual players win about four rounds in five at 45 and just over half at 60: see tools/balance.ps1.
let nerve = 45;
try { nerve = Math.min(95, Math.max(25, Number(localStorage.getItem('bfb-nerve')) || 45)); } catch { /* private window */ }
let screen = 'loading', demo = true, intro = 0, outro = 0;
function show(name) { screen = name; document.body.dataset.screen = name; }
const newSeed = () => query.has('seed') ? Number(query.get('seed')) >>> 0 : (Math.random() * 2 ** 32) >>> 0;
function reset(isDemo) {
  demo = isDemo;
  blood.duel_start(world, newSeed(), nerve, isDemo ? 1 : 0);
  seen = { jets: 0, hits: 0, heartHits: 0, absorbed: 0, clashes: 0, charge: [0, 0], time: 90 };
  steady = [500, 500];
  floats.length = splashes.length = 0;
  freeze = trauma = flash = outro = 0;
  renderer.clean();
}
function begin() {
  sound.start();
  dropInput();
  reset(false);
  intro = 1.5;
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
  $('mute').textContent = on ? 'Sound off' : 'Sound on';
  sound.mute(on);
}
$('start').onclick = $('again').onclick = begin;
$('resume').onclick = resume;
$('mute').onclick = () => { toggleMute(); $('mute').blur(); };
addEventListener('blur', () => { dropInput(); if (!query.has('nopause')) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ── First-match hints: each one waits until you've done it ───────────────────────────────────
const touchy = matchMedia('(hover: none) and (pointer: coarse)');
const LESSONS = [
  { text: () => touchy.matches ? 'Drag with your left thumb to swim' : 'Swim with WASD or the arrow keys', done: (i) => Math.hypot(i.ix, i.iy) > 0.5 && lessonAge > 1.2 },
  { text: () => touchy.matches ? 'Hold your right thumb to charge, let go to fire' : 'Hold the mouse button to charge, let go to fire', done: () => seen.fired },
  { text: () => 'Pale blood belongs to nobody. Touch it to soak it up', done: () => lessonAge > 5 },
  { text: () => 'Firing throws you backwards. Use it to dodge', done: () => lessonAge > 5 },
];
let lesson = 0, lessonAge = 0;
function learned() { try { return localStorage.getItem('bfb-learned') === '1'; } catch { return false; } }
function teach(input) {
  lessonAge += STEP;
  if (lesson < LESSONS.length && LESSONS[lesson].done(input)) {
    lesson++;
    lessonAge = 0;
    if (lesson === LESSONS.length) try { localStorage.setItem('bfb-learned', '1'); } catch { /* private window */ }
  }
}

// ── Feel: shake, freeze frames, splashes and numbers, all driven by the match's own counters ─
let seen, steady, freeze = 0, trauma = 0, flash = 0, beatAt = 0, pulse = 0, sinceBeat = 0;
const floats = [], splashes = [];
const pan = (x) => Math.max(-1, Math.min(1, (x / WIDTH) * 2 - 1)) * 0.6;
function feel() {
  const loud = !demo;
  const jets = match(MATCH.jets), hits = match(MATCH.hits), heartHits = match(MATCH.heartHits), clashes = match(MATCH.clashes);
  for (const p of [0, 1]) {
    const now = heart(p, HEART.charge), was = seen.charge[p];
    if (now === 0 && was > 0 && jets > seen.jets) {
      if (p === 0) seen.fired = true;
      trauma = Math.max(trauma, 0.08 + was * 0.16);
      if (loud) sound.jet(was, pan(heart(p, HEART.x)));
    }
    seen.charge[p] = now;
  }
  if (loud) sound.charging(heart(0, HEART.charge));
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
    if (loud) sound.clash(pan(x));
  }
  Object.assign(seen, { jets, hits, heartHits, clashes });
  // Bigger swings float up as a number, once they've settled.
  for (const p of [0, 1]) {
    const held = heart(p, HEART.held), change = held - steady[p];
    if (!seen.since) seen.since = [0, 0];
    if (Math.abs(change) < 14) { seen.since[p] = 0; steady[p] += change * 0.02; continue; }
    seen.since[p] += STEP;
    if (seen.since[p] > 0.5) {
      floats.push({ x: heart(p, HEART.x), y: heart(p, HEART.y) - 12, text: `${change > 0 ? '+' : '−'}${Math.abs(Math.round(change))}`, good: change > 0, age: 0 });
      steady[p] = held;
      seen.since[p] = 0;
    }
  }
}
function heartbeat(dt) {
  // Your pulse races when you're behind, and in the last ten seconds.
  const you = heart(0, HEART.held), them = heart(1, HEART.held), left = match(MATCH.time);
  const fear = Math.min(1, Math.max(0, (them - you) / 500)) * 0.6 + (left < 10 ? 0.5 : 0);
  pulse = Math.max(0, pulse - dt * 3.2);
  sinceBeat += dt;
  beatAt -= dt;
  if (beatAt <= 0) {
    beatAt = 0.95 - Math.min(fear, 1) * 0.5;
    pulse = 1;
    sinceBeat = 0;
    if (!demo && screen === 'play') sound.beat(0.35 + fear * 0.65);
  }
}

const inBasin = (x, y) => {
  const qx = Math.abs(x - WIDTH / 2) - (WIDTH / 2 - 46), qy = Math.abs(y - HEIGHT / 2) - (HEIGHT / 2 - 46);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) < 44;
};

// ── Drawing on top of the liquid ─────────────────────────────────────────────────────────────
function heartShape(size) {
  pen.beginPath();
  pen.moveTo(0, size * 0.95);
  pen.bezierCurveTo(-size * 1.35, size * 0.05, -size * 0.95, -size * 1.05, 0, -size * 0.38);
  pen.bezierCurveTo(size * 0.95, -size * 1.05, size * 1.35, size * 0.05, 0, size * 0.95);
  pen.closePath();
}
function drawHeart(p, back) {
  if (!heart(p, HEART.active)) return;
  const u = view.scale, charge = heart(p, HEART.charge), hurt = heart(p, HEART.clashWait) > 0;
  const vx = heart(p, HEART.vx), vy = heart(p, HEART.vy);
  const [x, y] = toScreen(heart(p, HEART.x) - vx * back, heart(p, HEART.y) - vy * back);
  let [ax, ay] = turnOut(heart(p, HEART.aimX), heart(p, HEART.aimY));
  const a = Math.hypot(ax, ay) || 1;
  ax /= a; ay /= a;
  const tint = p === 0 ? '#ffe9dc' : '#c9b8ff';
  if (charge > 0) {
    // The tell: a dotted path as long as the jet will fly, and a ring that fills.
    const reach = (215 + 175 * charge) * (0.5 + 0.4 * charge) * 0.72;
    const hx = heart(p, HEART.x), hy = heart(p, HEART.y), [wx, wy] = turnIn(ax, ay);
    for (let d = 14; d < reach; d += 7) {
      if (!inBasin(hx + wx * d, hy + wy * d)) break;
      pen.globalAlpha = (1 - d / reach) * 0.95;
      pen.fillStyle = p === 0 ? '#fff' : '#d3c4ff';
      pen.strokeStyle = '#1b0d10';
      pen.lineWidth = u * 0.35;
      pen.beginPath();
      pen.arc(x + ax * d * u, y + ay * d * u, u * (0.75 + charge * 0.65), 0, 7);
      pen.fill();
      pen.stroke();
    }
    pen.globalAlpha = 1;
    pen.lineWidth = u * 1.5;
    pen.strokeStyle = 'rgb(10 5 8 / .55)';
    pen.beginPath(); pen.arc(x, y, u * 10.5, 0, 7); pen.stroke();
    pen.strokeStyle = charge >= 1 ? '#ffd9a0' : tint;
    pen.beginPath(); pen.arc(x, y, u * 10.5, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); pen.stroke();
  }
  const squeeze = charge * 0.16, throb = pulse * (p === 0 ? 0.13 : 0.08);
  const size = u * 6.6 * (1 + throb - squeeze);
  const quiver = charge >= 1 && !calm.matches ? Math.sin(performance.now() / 16) * u * 0.35 : 0;
  pen.save();
  pen.translate(x + quiver, y);
  pen.rotate(Math.max(-0.35, Math.min(0.35, turnOut(vx, vy)[0] * 0.0025)));
  heartShape(size);
  const skin = pen.createRadialGradient(-size * 0.4, -size * 0.45, size * 0.05, 0, 0, size * 1.3);
  const [hi, mid, low] = p === 0 ? ['#ff8d86', '#e01530', '#7d0014'] : ['#a99ccb', '#3a3150', '#110d1a'];
  skin.addColorStop(0, hi); skin.addColorStop(0.35, mid); skin.addColorStop(1, low);
  pen.fillStyle = skin;
  pen.lineWidth = u * 1.5;
  pen.lineJoin = 'round';
  pen.strokeStyle = hurt ? '#fff' : tint;
  pen.stroke();
  pen.fill();
  pen.fillStyle = 'rgb(255 255 255 / .8)';
  pen.beginPath();
  pen.ellipse(-size * 0.43, -size * 0.36, size * 0.17, size * 0.09, -0.7, 0, 7);
  pen.fill();
  pen.restore();
}
function drawMarks(back, dt) {
  const u = view.scale;
  pen.clearRect(0, 0, marks.width, marks.height);
  for (const s of splashes) {
    s.age += dt;
    const t = s.age / 0.45, [x, y] = toScreen(s.x, s.y);
    if (t >= 1) continue;
    pen.globalAlpha = (1 - t) * 0.9;
    pen.strokeStyle = '#fff6ee';
    pen.lineWidth = u * 3 * (1 - t);
    pen.beginPath(); pen.arc(x, y, u * (8 + 46 * (1 - (1 - t) ** 3)), 0, 7); pen.stroke();
  }
  pen.globalAlpha = 1;
  drawHeart(1, back);
  drawHeart(0, back);
  if (!demo) for (const f of floats) {
    f.age += dt;
    const t = f.age / 1.1;
    if (t >= 1) continue;
    const [x, y] = toScreen(f.x, f.y);
    pen.globalAlpha = Math.min(1, (1 - t) * 2.2);
    pen.font = `italic 700 ${u * 9}px "Bodoni Moda", Georgia, serif`;
    pen.textAlign = 'center';
    pen.lineJoin = 'round';
    pen.lineWidth = u * 1.8;
    pen.strokeStyle = '#130a0b';
    pen.fillStyle = f.good ? '#fff6ee' : '#ff7b7f';
    pen.strokeText(f.text, x, y - t * u * 13);
    pen.fillText(f.text, x, y - t * u * 13);
  }
  pen.globalAlpha = 1;
  while (floats[0]?.age > 1.1) floats.shift();
  while (splashes[0]?.age > 0.45) splashes.shift();
  if (screen !== 'play') return;
  for (const s of Object.values(sticks)) {
    if (!s) continue;
    const r = Math.min(Math.hypot(s.x, s.y), 46), a = Math.atan2(s.y, s.x);
    pen.lineWidth = 2 * dpr;
    pen.strokeStyle = 'rgb(239 230 218 / .7)';
    pen.fillStyle = 'rgb(19 10 11 / .35)';
    pen.beginPath(); pen.arc(s.x0 * dpr, s.y0 * dpr, 46 * dpr, 0, 7); pen.fill(); pen.stroke();
    pen.fillStyle = 'rgb(239 230 218 / .85)';
    pen.beginPath(); pen.arc((s.x0 + Math.cos(a) * r) * dpr, (s.y0 + Math.sin(a) * r) * dpr, 18 * dpr, 0, 7); pen.fill();
  }
  if (mouse.used && !touchy.matches) {
    const r = 9 * dpr;
    for (const [w, c] of [[4.5, '#130a0b'], [2, '#fff6ee']]) {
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
  $('clock').classList.toggle('late', left <= 10);
  $('vial-you').style.width = `${(you / drops) * 100}%`;
  $('vial-rival').style.width = `${(them / drops) * 100}%`;
  const playing = screen === 'play';
  let call = '';
  if (playing && intro > 0) call = intro > 0.55 ? 'Ready' : 'Bleed';
  else if (playing && outro > 0) call = match(MATCH.time) > 0 ? 'Drained' : 'Time';
  else if (playing && left <= 3 && left > 0) call = String(left);
  if (call) put($('call'), call);
  $('call').classList.toggle('show', !!call);
  const hint = playing && intro <= 0 && outro <= 0 ? LESSONS[lesson]?.text() : '';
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
  clock = now;
  padMenus();
  const still = screen === 'paused';
  if (!still) {
    if (freeze > 0) freeze -= dt;
    // The last moments of a round play out in slow motion.
    else owed = Math.min(owed + dt * (outro > 0 ? 0.35 : 1), STEP * 4);
    while (owed >= STEP) { owed -= STEP; step(); }
    heartbeat(dt);
    trauma = Math.max(0, trauma - dt * 1.7);
    flash = Math.max(0, flash - dt * 5);
  }
  const back = STEP - Math.min(owed, STEP);
  const shake = calm.matches || still ? 0 : trauma * trauma * view.scale * 5 * (demo ? 0.3 : 1);
  view.x = base.x + Math.sin(now * 0.071) * shake;
  view.y = base.y + Math.sin(now * 0.093 + 2) * shake;
  renderer.draw(views(), back, view, calm.matches ? 0 : flash, still || freeze > 0, [0, 1].flatMap((p) => [heart(p, HEART.x), heart(p, HEART.y), sinceBeat, heart(p, HEART.active) * (calm.matches ? 0 : 0.34)]));
  drawMarks(back, still ? 0 : dt);
  hud();
}

try {
  renderer = makeRenderer(liquid);
  if (!renderer) throw new Error('This game needs WebGL 2, which this browser has turned off or doesn’t support.');
  await load();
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
