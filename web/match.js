// The duel, as the Blood module in ../duel tells it: who's in it, what they hold and what has happened.
import { HEIGHT, WIDTH } from './shaders.js';
import { cast, RED, TWIN } from './run.js';

export const HEART = { x: 0, y: 1, vx: 2, vy: 3, charge: 4, held: 5, active: 6, aimX: 7, aimY: 8, clashWait: 9, dealt: 10, fed: 11, strikes: 12, spoiled: 13, clot: 14, rush: 15, crust: 16, spares: 17, callus: 18, struck: 19 };
export const MATCH = { time: 0, phase: 1, winner: 2, jets: 3, hits: 4, heartHits: 5, absorbed: 6, clashes: 7, clashX: 8, clashY: 9, shot: 10, depth: 11, knock: 12, cost: 13, swing: 14, squeeze: 15, beats: 16, pipes: 17, gates: 18, gone: 19, choice: 20, poured: 21, pending: 22, smashes: 23, smasher: 24, torn: 25, filled: 26, turned: 27, arm: 28, warn: 29, flushing: 30, surge: 31, holes: 32, broken: 33, parries: 34, parried: 35, revivals: 36, revived: 37, press: 38, stroke: 39, needle: 40, cracks: 41, drunk: 42, parted: 43, carriedOn: 44, shared: 45, lunges: 46, latches: 47, snaps: 48, snapper: 49, sucked: 50, nose: 51, burnt: 52, snapped: 53, bites: 54, biter: 55, bitten: 56, biteX: 57, biteY: 58, knitted: 59, burst: 60, gotIn: 61, shut: 62, snags: 63, puffs: 64, places: 65, knocks: 66, knockBy: 67, gripped: 68, spark: 69, sparkFrom: 70, parked: 71, rushing: 72 };
export const HEAD_ON = 9; // The same as HEAD_ON in ../duel/rules.blood.
export const PLAYING = 0, FINISHED = 1, TIPPING = 2, ARRIVING = 3, RESTING = 4;
// What the forecast says about your shot, from ../duel/forecast.blood.
export const MISS = 0, FEEDS = 1, PAYS = 2, HEART_SHOT = 3, SHARES = 4;
/// The Blood module, the duel under way, a spare one for drawing maps from, and how many drops there are.
export let blood, world, spare, drops;
let arrays;
/// How big the vessel you're in is, and its grid of distances to the wall.
export let land = { wide: WIDTH, high: HEIGHT, cols: 0, rows: 0 };

/// An error whose message is fit to show a player.
export const plain = (text) => Object.assign(new Error(text), { plain: true });
export async function load() {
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
export function views() {
  const { buffer } = blood.memory;
  if (arrays?.[0].buffer !== buffer) {
    arrays = [0, 1, 2, 3, 4].map((i) => new Float32Array(buffer, world + i * drops * 4, drops));
    arrays.push(new Uint8Array(buffer, world + 5 * drops * 4, drops));
    arrays.push(new Float32Array(buffer, world + 21 * drops + WALLS * 2, drops));
  }
  return arrays;
}
export const heart = (side, field) => blood.duel_heart(world, side, field);
export const match = (field) => blood.duel_match(world, field);
// Who's in this duel, and which of them are still in it. You're always 0.
export let rivals = [1];
/// What each side is made of, by number: you, the rivals and your twin.
export let sides = cast(RED);
/// Puts everyone in their colours for whichever humour you are.
export function dress(kind) {
  sides = cast(kind);
  document.body.style.setProperty('--you', sides[0].ring);
  document.querySelector('.you img').src = `art/${sides[0].art}.webp`;
}
/// How big a vessel's world is, and its grid of distances to the wall.
export function survey(w) {
  const [wide, high, cols, rows] = [0, 1, 2, 3].map((f) => blood.duel_land(w, f));
  return { land: { wide, high, cols, rows }, field: Float32Array.from(new Int16Array(blood.memory.buffer, w + 21 * drops, cols * rows), (v) => v / 64) };
}
/// Takes in the vessel a duel has just started in, and who's there. Returns its grid of distances to the wall.
export function arrived() {
  const { land: size, field } = survey(world);
  land = size;
  rivals = [1, 2, 3].filter((p) => heart(p, HEART.active));
  return field;
}
/// What you hold altogether: with a twin, you share a score.
export const yours = () => heart(0, HEART.held) + heart(TWIN, HEART.held);
export const twinned = () => heart(TWIN, HEART.active) > 0;
/// The proboscis a side has out: 0 what it's doing (1 going out, 2 in someone, 3 coming home), 1 and 2 its
/// tip, 3 how close it is to breaking, 4 whether it's in a heart, 5 whose.
export const jaw = (p, field) => blood.duel_jaw(world, p, field);
export const tube = (p, field) => blood.duel_tube(world, p, field);
export const living = () => rivals.filter((p) => heart(p, HEART.active));
export const strongest = () => !rivals.length ? 1 : rivals.reduce((a, b) => heart(b, HEART.held) > heart(a, HEART.held) ? b : a);
export const away = (p) => Math.hypot(heart(p, HEART.x) - heart(0, HEART.x), heart(p, HEART.y) - heart(0, HEART.y));

export const inVessel = (x, y) => blood.duel_wall(world, x, y) < -1;
/// Which of these sides has the blood nearest to a place.
export function bloodNear(x, y, sides) {
  const [px, py, , , flight, owner] = views();
  let who, best = 1e9;
  for (let i = 0; i < drops; i++) {
    const d = Math.hypot(px[i] - x, py[i] - y);
    if (d < best && flight[i] <= 0 && sides.includes(owner[i] - 1)) { best = d; who = owner[i] - 1; }
  }
  return who;
}
