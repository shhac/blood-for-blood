// Where everything in the vessel is on the screen, and which part of a big vessel you see.
import { isSite } from './run.js';
import { $, calm, liquid, marks, STEP, touchy } from './page.js';
import { away, HEART, heart, land, living, MATCH, match, rivals } from './match.js';
import { game, run, screen } from './state.js';

export const view = { x: 0, y: 0, scale: 1, turned: false, tilt: 0, light: [-0.65, -0.76] };
export let base = { x: 0, y: 0 }, dpr = 1, sharpness = 2;
// Some vessels are bigger than the screen, so the picture follows you: `x` and `y` are right of and
// below the vessel's middle, and the rest is the part of the screen between the scores and your thumbs.
export const camera = { roams: false, x: 0, y: 0, top: 0, foot: 0, side: 0, midX: 0, midY: 0, pull: 0 };
/// How much of a big vessel fits across the screen's shorter side.
const CLOSE = 150;
/// Fits the canvases and the vessel to the window.
export function measure() {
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
}
/// How far right and below the vessel reaches, as you see it.
export const spread = () => view.turned ? [land.high, land.wide] : [land.wide, land.high];
/// Fits the vessel to the screen, or puts the camera on you if it's too big for that.
export function frame() {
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
  const back = game.conquered < 0 || calm.matches ? camera.pull : Math.min(1, game.conquered / 300);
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
export function follow(dt) {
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
export function inSight(spare) {
  const [ax, ay] = toWorld(0, 0), [bx, by] = toWorld(liquid.width, liquid.height);
  return [Math.min(ax, bx) - spare, Math.min(ay, by) - spare, Math.abs(ax - bx) + spare * 2, Math.abs(ay - by) + spare * 2];
}
export const onScreen = (p) => { const [x, y] = toScreen(heart(p, HEART.x), heart(p, HEART.y)), r = view.scale * 4; return x > -r && y > camera.top - r && x < liquid.width + r && y < liquid.height + r; };
/// The rival to aim at: the closest one you can see, if you can see any.
export const nearest = () => living().sort((a, b) => onScreen(b) - onScreen(a) || away(a) - away(b))[0] ?? rivals[0];
// If frames keep coming late, draw fewer pixels. If that doesn't help, put them back and leave it.
export const pace = { lag: STEP, late: 0, before: 0, trial: 0, done: false };
export function keepPace(dt, resize) {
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
export const lean = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/// A place right of and below the middle of the vessel, in its own units, to one on screen.
export const fromMiddle = (right, below) => {
  const [x, y] = view.tilt ? lean(right, below, view.tilt) : [right, below];
  const [across, down] = spread();
  return [view.x + (across / 2 + x) * view.scale, view.y + (down / 2 + y) * view.scale];
};
export const toScreen = (x, y) => view.turned ? fromMiddle(y - land.high / 2, land.wide / 2 - x) : fromMiddle(x - land.wide / 2, y - land.high / 2);
export const toWorld = (sx, sy) => {
  const [across, down] = spread(), x = (sx - view.x) / view.scale - across / 2, y = (sy - view.y) / view.scale - down / 2;
  const [right, below] = view.tilt ? lean(x, y, -view.tilt) : [x, y];
  return view.turned ? [land.wide / 2 - below, land.high / 2 + right] : [land.wide / 2 + right, land.high / 2 + below];
};
view.toWorld = toWorld;
/// Turns a direction on screen into one in the vessel.
export const turnIn = (x, y) => { const [a, b] = view.tilt ? lean(x, y, -view.tilt) : [x, y]; return view.turned ? [-b, a] : [a, b]; };
export const turnOut = (x, y) => { const [a, b] = view.turned ? [y, -x] : [x, y]; return view.tilt ? lean(a, b, view.tilt) : [a, b]; };
/// Which way arm `k` of the Star lies in the vessel. The first points up the screen.
export function armWay(k) {
  const a = k * 1.2566371 - Math.PI / 2;
  return view.turned ? [-Math.sin(a), Math.cos(a)] : [Math.cos(a), Math.sin(a)];
}
