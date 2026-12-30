// Starting a duel, or the match behind the title.
import { HEIGHT, WIDTH } from './shaders.js';
import { makeBody } from './body.js';
import { DISH, isSite, RED, VESSELS } from './run.js';
import { $, query, sound } from './page.js';
import { arrived, blood, dress, land, views, world } from './match.js';
import { felt, game, run, show, site } from './state.js';
import { camera, follow, frame, view } from './camera.js';
import { startLessons } from './hints.js';
import { flakes, gashes, splashes, spray } from './gore.js';
import { broken } from './tubes.js';
import { fallen, floats, freshFeel } from './feel.js';
import { shards } from './jars.js';
import { buildScores } from './hud.js';

const newSeed = () => query.has('seed') ? Number(query.get('seed')) >>> 0 : (Math.random() * 2 ** 32) >>> 0;
export const body = makeBody($);
export function reset(isDemo, pour) {
  game.demo = isDemo;
  blood.duel_start(world, newSeed(), run.vessel, run.carried, VESSELS[run.vessel].skill, view.turned ? 1 : 0, pour ? 1 : 0, isDemo ? 1 : 0);
  if (!isDemo && run.heart) blood.duel_become(world, run.heart);
  if (!isDemo) run.gifts.forEach((n, k) => { if (n) blood.duel_give(world, 0, k, n); });
  if (!isDemo && run.thick) blood.duel_thicken(world, 0);
  if (!isDemo && run.practice) blood.duel_practice(world);
  document.body.classList.toggle('practising', !isDemo && !!run.practice);
  dress(isDemo ? RED : run.heart);
  views();
  const field = arrived();
  camera.roams = land.wide * land.high > WIDTH * HEIGHT;
  camera.pull = 0;
  document.body.classList.toggle('roams', camera.roams);
  document.body.classList.toggle('resting', run.vessel === DISH);
  document.body.classList.toggle('site', isSite(run.vessel));
  frame();
  follow(-1);
  game.renderer.build(field, land);
  freshFeel();
  for (const list of [floats, splashes, fallen, shards, broken, spray, flakes, gashes]) list.length = 0;
  game.prize = null;
  felt.freeze = felt.trauma = felt.flash = game.outro = game.going = game.drawing = felt.ran = 0;
  game.tucked = 1;
  body.stop();
  game.conquered = -1;
  document.body.classList.remove('won');
  sound.hush();
  game.renderer.clean();
  buildScores();
}
/// You and your rival square up for the first duel, or to practise for it.
export function square() {
  reset(false, false);
  game.intro = 2.1;
  game.ruleAge = 0;
  startLessons(run.stage > 0 || isSite(run.vessel));
  site.start();
  show('play');
  document.activeElement?.blur();
}
