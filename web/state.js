// The run you're on, how the round is going and how it feels, shared by everything that draws or steers it.
import { makeSite } from './site.js';
import { newRun } from './run.js';
import { sound } from './page.js';
import { blood, heart, HEART, land, MATCH, match, world } from './match.js';

export const CARRY_MAX = 620;
/// What's on: `play` is a duel, `room` is the dish, `pour` is any way from one vessel to the next, and the rest
/// are menus.
export let screen = 'loading';
/// The run you're on.
export let run = newRun();
export function startRun(fresh) { run = fresh; }
/// How the round is going. `intro` and `outro` count down as it starts and ends. `conquered` is how far your
/// colour has spread since you won the Heart, or -1. `tucked` is how far your heart is out of the syringe, and
/// `drawing` whether it's taking you up: 1 as the needle comes down, then 2 or more. `demo` is the match behind
/// the title.
export const game = { renderer: null, demo: true, clock: 0, intro: 0, outro: 0, ruleAge: 0, pan: null, going: 0, prize: null, conquered: -1, tucked: 1, drawing: 0, cappedUntil: 0, givenUntil: 0, carriedUntil: 0 };
/// How it feels: shakes, freezes and flashes, each heart's fear, and how far gone your callus and your win are.
export const felt = { freeze: 0, trauma: 0, flash: 0, beatAt: 0, pulse: 0, sinceBeat: 0, fear: [0, 0, 0, 0], glory: 0, shell: 0, twinShell: 0, ran: 0 };
/// Whether a vessel can be drawn yet. Asking gets it started.
export const drawable = (vessel) => game.renderer.ready(vessel);
export const live = () => screen === 'play' || screen === 'pour' || screen === 'room';
export function show(name) {
  screen = name;
  document.body.dataset.screen = name;
  if (name !== 'play' && name !== 'room') sound.calm();
}
export const site = makeSite({ middle: () => [land.wide / 2, land.high / 2], wired: (s) => blood.duel_wired(world, s), kind: () => run.vessel, spot: (s, f) => blood.duel_stitch(world, s, f), shard: (s, f) => blood.duel_shard(world, s, f), germ: (g, f) => blood.duel_germ(world, g, f), match, heart, HEART, MATCH });
