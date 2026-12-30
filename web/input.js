// Steering: keyboard and mouse, two thumbs, or a gamepad.
import { isSite } from './run.js';
import { marks } from './page.js';
import { blood, heart, HEART, rivals, world } from './match.js';
import { run, site } from './state.js';
import { dpr, nearest, toWorld, turnIn } from './camera.js';
import { prefs } from './settings.js';

export const keys = new Set();
export const mouse = { x: 0, y: 0, down: false, used: false };
export const sticks = { left: null, right: null };
export const MOVES = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
let lastAim = [1, 0], padFire = false;
/// When you last used a gamepad.
let padAt = -1e9;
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
export function dropInput() { keys.clear(); mouse.down = false; sticks.left = sticks.right = null; }
/// What a plain press aims at: the nearest rival, or the nearer jar.
const target = () => {
  if (rivals.length) return [heart(nearest(), HEART.x), heart(nearest(), HEART.y)];
  if (isSite(run.vessel)) return site.target();
  const at = [0, 1].map((k) => [blood.duel_jar(world, k, 0), blood.duel_jar(world, k, 1)]), far = ([x, y]) => Math.hypot(x - heart(0, HEART.x), y - heart(0, HEART.y));
  return far(at[0]) < far(at[1]) ? at[0] : at[1];
};

export function readInput() {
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
/// Shakes the phone, or the gamepad if that's what you're playing on.
export const buzz = (ms) => {
  if (!prefs.shake) return;
  if (performance.now() - padAt < 4000) {
    const hard = Math.min(1, 0.25 + ms / 90) * prefs.shake / 100;
    navigator.getGamepads?.().find((p) => p?.connected)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms * 2.5, strongMagnitude: hard, weakMagnitude: hard * 0.7 }).catch(() => {});
  } else if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms);
};
