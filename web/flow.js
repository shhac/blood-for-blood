// The way through the game: starting each mode, pausing, leaving, and what follows a duel.
import { remember } from './memory.js';
import { ahead, BASIN, DISH, feats, GIFTS, healing, HEART_VESSEL, hearts, HUMOURS, isSite, keep, newRun, noDeeds, RED, SITES, span, THICK, twoJars, unopened, VESSELS, whatItDoes } from './run.js';
import { $, query, sound } from './page.js';
import { heart, HEART, MATCH, match, sides, strongest, yours } from './match.js';
import { felt, game, live, run, screen, show, site, startRun } from './state.js';
import { dropInput } from './input.js';
import { practice, practised } from './hints.js';
import { resize } from './layout.js';
import { body, reset, square } from './rounds.js';
import { choosePart, takeUp, travel, visit } from './trip.js';
import { recap } from './results.js';
import { tip } from './between.js';

/// Starts one of the three modes: 'battle' is Bad Blood, 'body' is New Blood and 'practice' is First Blood.
/// Someone who has never played gets the practice round before their first battle. `as` is the humour to fight
/// as. The other two modes are always blood's.
export function begin(mode, as) {
  sound.start();
  dropInput();
  startRun(newRun(mode === 'practice' ? undefined : query));
  // The address can pick a vessel or a site, but only for the mode it belongs to.
  if (isSite(run.vessel) !== (mode === 'body')) startRun(newRun());
  if (mode === 'body' && !isSite(run.vessel)) run.vessel = SITES[0];
  run.mode = mode;
  game.renderer.want(ahead(mode));
  run.heart = mode === 'battle' ? as ?? run.heart : RED;
  game.pan = null;
  $('spouts').replaceChildren();
  if (run.vessel === DISH) { run.jars = twoJars(run); reset(false, true); show('pour'); return; }
  if (isSite(run.vessel)) { body.fetch(); if (!run.trial && Object.keys(healing().sites).length) choosePart(); else travel(run.vessel); return; }
  run.practice = mode === 'practice' || (!practised() && !run.trial && run.vessel === BASIN);
  $('skip').textContent = leaving();
  square();
  if (run.practice) practice.start();
}
/// Which heart to fight with, once there's more than one open. It comes back to the one you last picked.
let picked = RED;
export function battle() {
  if (hearts().filter((h) => h.open).length < 2 || query.has('as')) { begin('battle'); return; }
  $('rack').replaceChildren(...hearts().map(({ kind, open, wins, fast }) => {
    const el = document.createElement(open ? 'button' : 'div'), img = new Image(), name = document.createElement('b'), does = document.createElement('span'), won = document.createElement('small');
    img.src = `art/${HUMOURS[kind].art}.webp`;
    img.alt = '';
    name.textContent = HUMOURS[kind].name;
    does.textContent = open ? HUMOURS[kind].does : kind === unopened() ? 'Win once more to open' : 'Still locked';
    won.textContent = !open ? '' : wins ? `${wins} ${wins === 1 ? 'win' : 'wins'}, best ${span(fast)}` : 'No wins yet';
    won.classList.toggle('crowned', wins > 0);
    el.className = open ? 'heart' : 'heart shut';
    el.style.setProperty('--ring', HUMOURS[kind].ring);
    el.append(img, name, does, won);
    if (open) { el.type = 'button'; el.dataset.kind = kind; el.onclick = () => { picked = kind; begin('battle', kind); }; }
    return el;
  }));
  $('feats').replaceChildren(...feats().map(({ name, done }) => {
    const li = document.createElement('li');
    li.textContent = `Win with ${name}`;
    li.className = done ? 'done' : '';
    if (done) li.setAttribute('aria-label', `Done: win with ${name}`);
    return li;
  }));
  sound.start();
  show('hearts');
  ($('rack').querySelector(`[data-kind="${picked}"]`) ?? $('rack').firstChild).focus({ preventScroll: true });
}
/// Practice is over, or you've had enough of it, so this time it counts.
export function endPractice() {
  remember('practised', '1');
  sound.start();
  dropInput();
  sound.charging(0);
  if (run.mode === 'practice') { graduate(); return; }
  run.practice = false;
  run.did = noDeeds();
  square();
}
/// Puts up the result screen. `again` is its main button and `over` the one under it, if it has one: what each says
/// and what it does. `cracked` breaks the heart over them, and `home` is what going back to the title does.
function showResult({ cracked = false, verdict, tally, again, over = null, leave = home }) {
  $('trophy').src = `art/${sides[0].art}${cracked ? '-cracked' : ''}.webp`;
  $('verdict').textContent = verdict;
  $('tally').textContent = tally;
  [$('again').textContent, $('again').onclick] = again;
  $('over').hidden = !over || !!over[2];
  if (over) [$('over').textContent, $('over').onclick] = over;
  $('home').onclick = leave;
  show('result');
  $('again').focus({ preventScroll: true });
}
/// You came to practise, so nothing starts until you say so.
function graduate() {
  $('recap').hidden = true;
  sound.bell(true);
  showResult({ verdict: 'You’re ready', tally: 'That’s everything you need. In a real fight, whoever holds the most blood when time runs out wins.', again: ['On to Bad Blood', () => begin('battle')] });
}
/// What was on before you paused.
let before = 'play';
export function resume() { dropInput(); game.clock = performance.now(); show(before); $('resume').blur(); }
export function pause() {
  if (!live()) return;
  before = screen;
  show('paused');
  sound.charging(0);
  sound.pour(0);
  felt.trauma = 0;
  // What you're carrying, spelled out. There's no time to read it in a fight.
  const held = run.heart ? [{ src: `art/${sides[0].art}.webp`, name: HUMOURS[run.heart].name, does: HUMOURS[run.heart].does }] : [];
  held.push(...run.gifts.flatMap((n, k) => n ? [{ src: `art/${GIFTS[k].art}.webp`, name: GIFTS[k].name + (n > 1 ? ' ×2' : ''), does: whatItDoes(k, n, run.gifts) }] : []));
  if (run.thick) held.push({ src: 'art/thick.svg', name: 'Thick blood', does: THICK.does });
  $('holding').replaceChildren(...held.map(({ src, name, does }) => {
    const li = document.createElement('li'), img = new Image(), text = document.createElement('p'), b = document.createElement('b');
    img.src = src;
    img.alt = '';
    b.textContent = name;
    text.append(b, does);
    li.append(img, text);
    return li;
  }));
  $('holding').hidden = !held.length;
  $('leave').textContent = leaving();
  sure = false;
  $('resume').focus({ preventScroll: true });
}
let sure = false;
const leaving = () => run.practice ? (run.mode === 'practice' ? 'Leave practice' : 'Skip practice') : isSite(run.vessel) ? 'Leave' : 'Leave this run';
/// Back to the title. It ends the run, so it takes two presses.
function abandon() {
  if (run.practice) { skip(); return; }
  if (!sure) { sure = true; $('leave').textContent = isSite(run.vessel) ? 'Press again to leave' : 'Press again to end the run'; return; }
  // Leaving while the Heart is still turning to your blood doesn't lose you the win.
  if (!isSite(run.vessel)) { run.did.drained = match(MATCH.time) > 0; keep(run, game.conquered >= 0); }
  home();
}
/// Practice you were given before a battle leads into it. Practice you chose leads back to the title.
export function skip() {
  if (run.mode !== 'practice') { endPractice(); return; }
  sound.charging(0);
  home();
}
/// Back to the title, on the mode you were just playing.
export function home() {
  const was = { body: 'heal', practice: 'practise' }[run.mode] ?? 'start';
  startRun(newRun());
  game.pan = null;
  $('spouts').replaceChildren();
  document.body.classList.remove('going', 'diving');
  dropInput();
  reset(true, false);
  show('title');
  resize();
  $(was).focus({ preventScroll: true });
}
/// A site was lost, which only costs you the time you spent on it.
function loseSite() {
  const dry = site.infected() < 1;
  // A lost try still counts towards the whole body's time.
  run.healing += Math.floor(600 - match(MATCH.time));
  $('recap').hidden = true;
  showResult({ cracked: true, verdict: dry ? 'Bled dry' : 'Infected', tally: `${dry ? '' : 'Too many germs got in. '}${site.words().short(site.mended(), site.all())}`, again: ['Try again', () => visit(run.vessel, 500)] });
}
/// How a duel that you didn't win went, or the last one if you did.
function howItWent(you, them, winner) {
  if (winner === 1) return `You beat everyone in it and came out with ${you} drops.`;
  if (winner === 0) return !them ? 'Nobody had any blood left.' : you === them ? `You and ${sides[strongest()].name} both held ${you} drops.` : `Your rivals tied for first with ${them} drops. You held ${you}.`;
  const next = run.stage === 0 ? '' : run.retry ? 'You have one more try, with the blood you came in with.' : 'That was your last try.';
  return `${sides[winner - 1].name} won the ${VESSELS[run.vessel].name} with ${them} drops.${match(MATCH.time) > 0 ? '' : ` You held ${you}.`} ${next}`;
}
/// The round is over: on to the next vessel or site, or to the result.
export function finish() {
  const winner = match(MATCH.winner), last = winner === 1, tied = winner === 0;
  if (isSite(run.vessel)) { if (last) takeUp(); else loseSite(); return; }
  if (!last && !tied) run.did.lost++;
  run.did.drained = match(MATCH.time) > 0;
  if (last && run.vessel !== HEART_VESSEL) { tip(); return; }
  const tally = howItWent(yours(), heart(strongest(), HEART.held), winner), more = !last && (tied || run.retry) && run.stage > 0;
  run.again = more && !tied;
  // Whoever loses the first duel might like another go at the basics.
  const basics = !last && !more && run.stage === 0;
  $('recap').hidden = more || basics;
  const opened = $('recap').hidden ? undefined : recap(last);
  if (opened !== undefined) picked = opened;
  if (basics) keep(run, false);
  // Giving up on a run ends it too.
  const give = (then) => () => { if (more) keep(run, false); then(); }, fresh = () => begin('battle', run.heart);
  showResult({
    cracked: !last && !tied, tally, leave: give(home),
    verdict: last ? 'The Heart is yours' : tied ? 'Dead even' : match(MATCH.time) > 0 ? 'Bled dry' : 'You lose',
    again: more ? ['Fight again', rematch] : opened !== undefined ? [`Play as ${HUMOURS[opened].name.toLowerCase()}`, () => begin('battle', opened)] : [last ? 'Play again' : run.stage ? 'Start a new run' : 'Try again', fresh],
    over: more ? ['Start a new run', give(fresh)] : basics ? ['Practice first', () => begin('practice')] : ['Choose a heart', battle, hearts().filter((h) => h.open).length < 2],
  });
}
function rematch() {
  sound.start();
  dropInput();
  if (run.again) run.retry = false;
  reset(false, false);
  game.intro = 1.2;
  game.ruleAge = 0;
  show('play');
  document.activeElement?.blur();
}
$('leave').onclick = abandon;
$('leave').onblur = () => { sure = false; $('leave').textContent = leaving(); };
