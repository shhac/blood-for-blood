// New Blood: the syringe that carries you from one site of the body to the next.
import { healing, isGold, keepTime, newRun, SITES, span, VESSELS } from './run.js';
import { $, calm, sound } from './page.js';
import { blood, heart, HEART, MATCH, match, world, yours } from './match.js';
import { CARRY_MAX, drawable, felt, game, run, screen, show, site, startRun } from './state.js';
import { dpr, toScreen, view } from './camera.js';
import { buzz, dropInput } from './input.js';
import { body, square } from './rounds.js';

/// How the syringe leans, and how big it is, over your heart and over the picture of the body.
const lying = () => view.turned ? { high: innerHeight * 0.80, turn: 15 } : { high: innerHeight * 0.80, turn: 36 };
const small = () => ({ high: innerHeight * (innerWidth > innerHeight ? 0.62 : 0.44), turn: 24 });
const overHeart = () => { const [x, y] = toScreen(heart(0, HEART.x), heart(0, HEART.y)); return { x: x / dpr, y: y / dpr, ...lying() }; };
/// Off the screen, back the way the needle points.
const outOf = (at, by = 1.1) => ({ ...at, x: at.x + Math.sin(at.turn * Math.PI / 180) * at.high * by, y: at.y - Math.cos(at.turn * Math.PI / 180) * at.high * by });
/// Goes to a site of the body with this much blood, which comes out of the syringe.
export function visit(vessel, carried) {
  sound.start();
  dropInput();
  Object.assign(run, { vessel, carried });
  square();
  game.intro = 2.5;
  blood.duel_syringe(world);
  game.tucked = 0;
  const speed = calm.matches ? 0.01 : 1;
  body.play([
    { start: () => ({ ...outOf(overHeart()), full: 1 }), to: () => ({ ...outOf(overHeart()), full: 1 }), long: 0.42 * speed, then: () => document.body.classList.remove('diving', 'going') },
    { start: () => ({ ...outOf(overHeart()), full: 1 }), to: () => ({ ...overHeart(), full: 1 }), long: 0.34 * speed, then: () => { sound.jab(); buzz(30); felt.trauma = Math.min(1, felt.trauma + 0.45); } },
    { to: () => ({ ...overHeart(), full: match(MATCH.parked) / run.carried }), until: () => !match(MATCH.parked) || game.intro <= 0, during: () => { game.tucked = Math.max(game.tucked, 1 - match(MATCH.parked) / run.carried); sound.pour(0.75); }, then: () => { game.tucked = 1; sound.pour(0, true); } },
    { to: () => ({ ...outOf(overHeart()), full: 0 }), long: 0.42 * speed, then: () => body.stop() },
  ]);
}
/// A site is healed, so the needle comes down and draws you up.
export function takeUp() {
  game.drawing = 1;
  tally();
  const speed = calm.matches ? 0.01 : 1, had = Math.max(1, heart(0, HEART.held));
  body.play([
    { start: () => ({ ...outOf(overHeart()), full: 0 }), to: () => ({ ...overHeart(), full: 0 }), long: 0.40 * speed, then: () => { game.drawing = 2; sound.jab(); buzz(30); felt.trauma = Math.min(1, felt.trauma + 0.35); } },
    // The last few drops can be a long way off, so it doesn't wait for them all.
    { to: () => ({ ...overHeart(), full: 1 - heart(0, HEART.held) / had }), until: () => heart(0, HEART.held) < had * 0.03 || game.drawing > 2 + 1.9, during: (_, dt) => { game.drawing += dt; sound.pour(0.85); }, then: () => sound.pour(0, true) },
    { to: () => ({ ...overHeart(), full: 1 }), long: 0.22 * speed, curve: (t) => t, during: (t) => { game.tucked = 1 - t; } },
    { to: () => ({ ...outOf(overHeart()), full: 1 }), long: 0.38 * speed, then: showBody },
  ]);
}
/// How a time compares with your best before it, `was`. `gold` is the time to beat, if there is one.
function compare(took, was, gold) {
  const beat = !was || took < was, won = gold && took < gold, how = won ? 'That’s a gold time' : gold ? `Under ${span(gold)} is gold` : '';
  if (!was) return how;
  return [beat ? `Your fastest yet, by ${span(was - took)}` : `Your best is ${span(was)}`, how].filter(Boolean).join('. ');
}
/// What you did there. The words go up beside the body once the syringe has you.
function tally() {
  const words = site.words(), took = Math.floor(600 - match(MATCH.time)), burst = match(MATCH.burst), next = run.alone ? undefined : SITES.find((s) => !run.healed.includes(s) && s > run.vessel);
  run.healing += took;
  run.healed.push(run.vessel);
  if (isGold(run.vessel, took)) run.golds.push(run.vessel);
  run.carried = Math.min(CARRY_MAX, Math.max(350, yours()));
  const whole = run.healed.length === SITES.length, was = run.trial ? healing().sites[run.vessel] : keepTime(took, run.vessel);
  $('well').textContent = whole ? 'Back to life' : 'Healed';
  $('done').textContent = `${words.done} in ${span(took)} and burst ${burst} ${burst === 1 ? 'germ' : 'germs'}.${whole ? ` The whole body took you ${span(run.healing)}.` : ''}`;
  $('best').textContent = whole ? compare(run.healing, run.trial ? healing().body : keepTime(run.healing)) : compare(took, was, VESSELS[run.vessel].gold);
  $('best').classList.toggle('gold', isGold(run.vessel, took) && !whole);
  offerParts(!next);
  $('onward').textContent = next ? site.words(next).on : run.alone ? 'Again' : 'Go again';
  $('onward').onclick = next ? () => travel(next) : run.alone ? () => alone(run.vessel) : afresh;
  run.next = next;
}
/// Starts on the whole body, or on one part of it on its own.
function afresh() { startRun(newRun()); run.mode = 'body'; travel(SITES[0]); }
function alone(site) {
  const from = run.vessel;
  startRun(newRun());
  Object.assign(run, { mode: 'body', vessel: from, alone: true });
  travel(site);
}
/// A button for each part of the body you've healed before, with your best time there.
function offerParts(on) {
  const { sites } = healing();
  $('parts').hidden = !on;
  if (on) $('parts').replaceChildren(...SITES.map((s) => {
    const el = document.createElement('button'), name = document.createElement('b'), time = document.createElement('small');
    name.textContent = VESSELS[s].name;
    time.textContent = sites[s] ? span(sites[s]) : 'Not yet';
    el.type = 'button';
    el.disabled = !sites[s];
    el.classList.toggle('gold', !!sites[s] && isGold(s, sites[s]));
    el.title = `Gold is under ${span(VESSELS[s].gold)}`;
    el.append(name, time);
    el.onclick = () => alone(s);
    return el;
  }));
  document.body.classList.toggle('picking', on);
}
/// Shows everywhere you've ever healed.
function markBests() {
  const { sites } = healing(), healed = SITES.filter((s) => sites[s]);
  body.mark(healed, healed.filter((s) => isGold(s, sites[s])));
}
/// Somewhere to start from, once you've healed something before: the whole body, or a part of it.
export function choosePart() {
  const { body: whole } = healing();
  run.vessel = SITES[0];
  $('well').textContent = 'New Blood';
  $('done').textContent = 'Heal the whole body, or go back to one part of it.';
  $('best').textContent = whole ? `Your fastest for the whole body is ${span(whole)}` : '';
  $('best').classList.remove('gold');
  offerParts(true);
  $('onward').textContent = 'The whole body';
  $('onward').onclick = afresh;
  body.stop();
  body.dive(null);
  markBests();
  document.body.classList.remove('going');
  show('body');
  $('onward').focus({ preventScroll: true });
}
function showBody() {
  game.drawing = 0;
  sound.pour(0);
  body.stop();
  body.dive(null);
  if (run.alone) markBests(); else body.mark(run.healed, run.golds, run.next);
  document.body.classList.remove('going');
  show('body');
  // It hangs over where you've just been.
  const here = run.vessel;
  body.play([{ start: () => ({ ...body.spot(here), ...small(), full: 1, show: 0 }), to: () => ({ ...hover(body.spot(here)), full: 1 }), long: 0.5 }, { to: () => ({ ...hover(body.spot(here)), full: 1 }), until: () => false }]);
  if (!run.next) sound.bell(true);
  $('onward').focus({ preventScroll: true });
}
const hover = (at) => ({ ...outOf({ ...at, ...small() }, 0.10) });
const offstage = () => ({ ...outOf(overHeart()), full: 1, show: 0 });
/// The syringe carries you over the body to the next site, and in.
export function travel(next) {
  sound.start();
  dropInput();
  document.activeElement?.blur();
  document.body.classList.remove('picking');
  const first = screen !== 'body', to = () => ({ ...body.spot(next), ...small(), full: 1 });
  // The syringe waits over a site that isn't ready to be drawn yet.
  const ready = () => drawable(next);
  if (calm.matches) { body.play([{ start: offstage, to: offstage, until: ready, then: () => visit(next, run.carried) }]); return; }
  body.dive(null);
  body.mark(run.healed, run.golds, next);
  $('well').textContent = VESSELS[next].name;
  document.body.classList.add('going');
  show('body');
  const here = first ? null : run.vessel;
  body.play([
    { start: () => first ? { ...outOf(hover(body.spot(next)), 1.3), full: 1 } : { ...hover(body.spot(here)), full: 1 }, to: () => ({ ...hover(body.spot(next)), full: 1 }), long: first ? 1.1 : 1.0, over: first ? 0 : innerHeight * 0.07 },
    { to: () => ({ ...hover(body.spot(next)), full: 1 }), until: ready },
    { to: () => ({ ...outOf(to(), 0.15), full: 1 }), long: 0.16 },
    { to, long: 0.09, curve: (t) => t, then: () => {
      // The site is ready underneath by the time you're through the skin.
      sound.jab(); buzz(40); body.dive(next); document.body.classList.add('diving'); visit(next, run.carried);
    } },
  ]);
}
