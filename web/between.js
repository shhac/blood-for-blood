// The way from one vessel to the next, and the dish with the jars on the way.
import { ahead, BIG, DISH, HEART_VESSEL, LAST, nextUp, twoJars } from './run.js';
import { $, calm, liquid, sound, STEP } from './page.js';
import { ARRIVING, blood, heart, HEART, MATCH, match, TIPPING, world, yours } from './match.js';
import { CARRY_MAX, drawable, felt, game, run, show } from './state.js';
import { base, spread, toScreen, view } from './camera.js';
import { buzz, readInput } from './input.js';
import { splashes } from './gore.js';
import { broken } from './tubes.js';
import { feel, seen, steady } from './feel.js';
import { chip, shards } from './jars.js';
import { offerJars, offerSpouts } from './signs.js';
import { showGifts } from './hud.js';
import { reset } from './rounds.js';

/// The duel is won or a jar is broken, so the vessel lets you out. A win leads to the jars. A big vessel
/// has a second way out that fills you up instead, and the dish leads on to the next duel.
export function tip() {
  const held = yours();
  if (run.vessel === DISH) run.exits = nextUp(run).map((to) => ({ to }));
  else {
    run.exits = [{ to: DISH }];
    if (BIG.includes(run.vessel) && run.stage === LAST - 1) run.exits.splice(Math.random() < 0.5 ? 0 : 1, 0, { to: HEART_VESSEL, thick: true });
  }
  game.renderer.want([...run.exits.map(({ to }) => to), ...ahead('battle')]);
  blood.duel_tip(world, run.exits.length, view.turned ? 1 : 0);
  // The Drain owes you some of what it swallowed, and it's yours however fast you leave.
  const owed = match(MATCH.pending);
  run.carried = Math.min(held + owed, CARRY_MAX);
  game.givenUntil = owed ? game.clock + 3600 : 0;
  game.cappedUntil = run.vessel !== DISH && held + owed > CARRY_MAX ? Math.max(game.clock, game.givenUntil) + 2600 : 0;
  seen.gone = match(MATCH.gone);
  flow = game.going = 0;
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
    game.pan = { t: 0, out: true, hole: [blood.duel_hole(world, n, 0), blood.duel_hole(world, n, 1)] };
    $('spouts').replaceChildren();
    return;
  }
  const n = match(MATCH.choice) - 1, [x] = toScreen(blood.duel_pipe(world, n, 0), blood.duel_pipe(world, n, 1));
  game.pan = { t: 0, out: true, x: x - view.x + base.x };
  $('spouts').replaceChildren();
}
/// The way out you took.
const chosen = () => run.exits[Math.min(match(MATCH.choice), run.exits.length) - 1];
/// Swaps in the next vessel while only the pipe is in view, lined up so the blood never breaks.
function arrive() {
  const { to, thick } = chosen();
  run.vessel = to;
  if (thick) run.thick = true;
  if (to === DISH) run.jars = twoJars(run);
  else { run.stage++; run.path.push(to); }
  reset(false, true);
  const [x] = toScreen(heart(0, HEART.x), heart(0, HEART.y));
  game.pan = { t: 0, out: false, x: (game.pan?.x ?? x) - (x - view.x + base.x) };
}
/// One step in the dish: you break a jar, get what's in it, and the dish tips.
export function rest() {
  const i = readInput();
  if (Math.hypot(i.ix, i.iy) > 0.3 || i.fire) game.going = 0;
  if (game.going && !game.prize) {
    // You tapped a sign, so your heart takes a run at that jar by itself.
    const dx = blood.duel_jar(world, game.going - 1, 0) - heart(0, HEART.x), dy = blood.duel_jar(world, game.going - 1, 1) - heart(0, HEART.y), d = Math.hypot(dx, dy) || 1;
    Object.assign(i, { ix: dx / d, iy: dy / d });
  }
  blood.duel_input(world, i.ix, i.iy, i.ax, i.ay, i.fire);
  blood.duel_frame(world);
  feel();
  const hurt = blood.duel_jar(world, 0, 3) + blood.duel_jar(world, 1, 3), broken = match(MATCH.broken);
  if (hurt > seen.hurt && !broken) { sound.clink(Math.min(1, hurt)); felt.trauma = Math.max(felt.trauma, 0.2); }
  seen.hurt = hurt;
  if (broken && !game.prize) {
    const k = broken - 1, kind = run.jars[k], x = match(MATCH.clashX), y = match(MATCH.clashY);
    game.prize = { k, kind, x, y, age: 0 };
    run.gifts[kind]++;
    blood.duel_give(world, 0, kind, run.gifts[kind]);
    for (let n = 0; n < 26; n++) shards.push({ x, y, age: 0, way: Math.random() * 6.283, far: 22 + Math.random() * 60, turn: Math.random() * 2 - 1, size: 0.5 + Math.random(), ...chip() });
    splashes.push({ x, y, age: 0 });
    felt.trauma = 1;
    felt.freeze = 0.12;
    felt.flash = 0.8;
    $('spouts').replaceChildren();
    sound.shatter();
    buzz(90);
  }
  if (!game.prize) return;
  const was = game.prize.age;
  game.prize.age += STEP;
  if (was < 1.2 && game.prize.age >= 1.2) { showGifts(); sound.gift(); felt.pulse = 1; felt.sinceBeat = 0; }
  if (game.prize.age > 2.4) tip();
}
let flow = 0, gushed = false;
/// One step of the pour: you swim for a spout, fall down it, and fill the next vessel.
export function between() {
  const phase = match(MATCH.phase);
  if (phase === TIPPING) {
    const i = readInput();
    if (Math.hypot(i.ix, i.iy) > 0.3) game.going = 0;
    blood.duel_input(world, i.ix, i.iy, i.ax, i.ay, 0);
    if (game.going) blood.duel_go(world, game.going);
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
  if (phase === TIPPING && !game.pan && match(MATCH.poured) > (match(MATCH.holes) ? 0.5 : 0.3)) leave();
  if (phase === ARRIVING && match(MATCH.phase) !== ARRIVING) {
    steady[0] = heart(0, HEART.held);
    sound.pour(0);
    if (run.vessel === DISH) { game.pan = null; show('room'); offerJars(); return; }
    game.intro = 0.6;
    game.ruleAge = 0;
    game.pan = null;
    show('play');
  }
}
/// Moves the camera down the pipe. Returns how far the picture has slid.
export function slide(dt) {
  if (!game.pan) return [0, 0];
  game.pan.t += dt / (calm.matches ? 0.001 : game.pan.out ? 0.75 : 0.85);
  const tall = spread()[1] * view.scale, rim = 24 * view.scale;
  if (game.pan.out) {
    // You're in the pipe for as long as the next vessel takes to be ready.
    if (game.pan.t >= 1 && drawable(chosen().to)) { arrive(); return slide(0); }
    game.pan.t = Math.min(game.pan.t, 1);
    if (game.pan.hole) return [0, 0];
    return [0, -(base.y + tall + rim) * game.pan.t ** 2];
  }
  const left = Math.max(0, 1 - game.pan.t) ** 3;
  if (game.pan.t >= 1) game.pan = null;
  return [(game.pan?.x ?? 0) * left, (liquid.height - base.y + rim) * left];
}
