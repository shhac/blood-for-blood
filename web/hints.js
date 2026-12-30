// What to say as you play: lessons that each wait until you've done them, then the vessel's rules.
import { recall, remember } from './memory.js';
import { makePractice } from './practice.js';
import { ACID, HOUND, HUMOURS, PROBOSCIS, RED, TEETH, VESSELS } from './run.js';
import { STEP, touchy } from './page.js';
import { heart, HEART, MATCH, match, rivals, sides, twinned, views } from './match.js';
import { game, run } from './state.js';
import { camera } from './camera.js';

const how = (keys, touch, pad) => gamepad ? pad : touchy.matches ? touch : keys;
export const practice = makePractice({ heart, match, views, how, HEART, MATCH });
// The ones marked `drilled` come up in the practice round.
export const LESSONS = [
  { drilled: true, text: () => how('Swim with WASD or the arrow keys', 'Drag with your left thumb to swim', 'Swim with the left stick'), done: (i) => Math.hypot(i.ix, i.iy) > 0.5 && lessonAge > 1.2 },
  { drilled: true, text: () => how('Hold left click to charge. Release to fire', 'Hold on the right to charge. Lift to fire', 'Hold the right trigger to charge. Release to fire'), done: (_, fired) => fired },
  { drilled: true, text: () => 'Every shot costs you blood', done: () => lessonAge > 4 },
  { text: () => 'Wait for a gold aim. Pink feeds your rival', done: () => lessonAge > 5 },
  { drilled: true, text: () => 'Pale blood is loose. Swim through it to soak it up', done: () => lessonAge > 5 },
  { text: () => 'Hit a charging rival to spoil its shot', done: () => lessonAge > 5 },
  { text: () => 'Cornered? Fire along the wall to slip away', done: () => lessonAge > 5 },
  { text: () => 'Hold still to clot, and shots take less from you', done: () => lessonAge > 5 },
  { drilled: true, text: () => 'Smash into a heart at speed to steal its blood', done: () => lessonAge > 5 },
];
export let lesson = 0;
let lessonAge = 0, gamepad = false;
for (const type of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(type, () => {
  gamepad = [...navigator.getGamepads()].some((p) => p?.connected && p.axes.length >= 4);
  document.body.classList.toggle('gamepad', gamepad);
});
/// What to say as a duel starts: the vessel's rule, then anything about it you haven't met on this run.
export function rules() {
  const told = run.told ??= {}, { gifts, vessel } = run;
  // The red heart you used to be waits among the rivals.
  const old = run.heart ? rivals.find((p) => sides[p].kind === RED) : undefined;
  // What there is to say, when it applies, and for how long. Each is said in the first vessel it applies to.
  const news = [
    ['tube', gifts[PROBOSCIS], 'Release to lunge. Swim to drag them, and press again to let go', 7],
    ['hound', gifts[HOUND], gifts[PROBOSCIS] ? 'Your tube bends round corners. Get stuck in, then hide' : gifts[TEETH] ? 'Your teeth turn towards the nearest heart by themselves' : 'Aim near a heart and your shot bends towards it', 6],
    ['teeth', gifts[TEETH], gifts[PROBOSCIS] ? 'Your teeth bite whoever you touch or lunge at' : 'Aim your teeth and swim into them. Hold and let go to snap', 7],
    ['acid', gifts[ACID], 'Your trail burns them. Swim across their path', 6],
    ['twin', twinned(), 'Your twin fights beside you. Aim at it to share your blood', 6],
    ['heart', run.heart, HUMOURS[run.heart].hint, 7],
    ['old', old !== undefined, 'Blood is your rival now. It likes to ram', 5],
    ['', true, VESSELS[vessel].rule, 8],
    ['edge', camera.roams, 'A glow at the edge shows where a rival is', 5],
    ['many', rivals.length > 1, 'Beat each rival’s score, not their total', 5],
  ];
  const list = news.filter(([key, applies]) => applies && (!key || (told[key] ??= vessel) === vessel));
  let at = game.ruleAge;
  for (const [, , text, long] of list) { if (at < long) return text; at -= long; }
  return '';
}
/// How many hints to skip. Someone who learned before clots and smashes only needs the last two.
function learned() {
  return recall('learned-3') ? LESSONS.length : recall('learned-2') ? LESSONS.length - 2 : 0;
}
/// Starts the hints over, or skips them all if you `know` them.
export function startLessons(know) {
  lesson = know ? LESSONS.length : learned();
  lessonAge = 0;
}
/// Moves the hints on, given what you're pressing and whether you've `fired`. Returns practice's news, if there is any.
export function teach(input, fired) {
  if (run.practice) return practice.step(STEP);
  lessonAge += STEP;
  if (lesson < LESSONS.length && (LESSONS[lesson].done(input, fired) || (LESSONS[lesson].drilled && practised()))) {
    lesson++;
    lessonAge = 0;
    if (lesson === LESSONS.length) remember('learned-3', '1');
  }
  return null;
}
/// Whether you've been through the basics before, in practice or in earlier duels.
export const practised = () => !!(recall('practised') || recall('learned-3'));
