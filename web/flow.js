// The way through the game: starting each mode, pausing, leaving, and what follows a duel.
import { remember } from './memory.js';
import { BASIN, DISH, GIFTS, HEART_VESSEL, hearts, HUMOURS, isSite, keep, newRun, RED, SITES, span, THICK, twoJars, unopened, VESSELS } from './run.js';
import { $, query, sound } from './page.js';
import { heart, HEART, MATCH, match, sides, strongest, yours } from './match.js';
import { felt, game, live, run, screen, show, site, startRun } from './state.js';
import { dropInput } from './input.js';
import { practice, practised } from './hints.js';
import { resize } from './layout.js';
import { body, reset, square } from './rounds.js';
import { takeUp, travel, visit } from './trip.js';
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
  run.heart = mode === 'battle' ? as ?? run.heart : RED;
  game.pan = null;
  $('spouts').replaceChildren();
  if (run.vessel === DISH) { run.jars = twoJars(run); reset(false, true); show('pour'); return; }
  if (isSite(run.vessel)) { body.fetch(); travel(run.vessel); return; }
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
  square();
}
/// You came to practise, so nothing starts until you say so.
function graduate() {
  $('trophy').src = `art/${sides[0].art}.webp`;
  $('verdict').textContent = 'You’re ready';
  $('tally').textContent = 'That’s everything you need. In a real fight, whoever holds the most blood when time runs out wins.';
  $('again').textContent = 'On to Bad Blood';
  $('again').onclick = () => begin('battle');
  $('over').hidden = $('recap').hidden = true;
  $('home').onclick = home;
  sound.bell(true);
  show('result');
  $('again').focus({ preventScroll: true });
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
  held.push(...run.gifts.flatMap((n, k) => n ? [{ src: `art/${GIFTS[k].art}.webp`, name: GIFTS[k].name + (n > 1 ? ' ×2' : ''), does: GIFTS[k].does[n - 1] }] : []));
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
  if (!isSite(run.vessel)) keep(run, game.conquered >= 0);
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
export function finish() {
  const you = yours(), top = strongest(), them = heart(top, HEART.held), winner = match(MATCH.winner);
  if (isSite(run.vessel)) {
    if (winner === 1) { takeUp(); return; }
    const dry = site.infected() < 1;
    $('trophy').src = `art/${sides[0].art}-cracked.webp`;
    $('verdict').textContent = dry ? 'Bled dry' : 'Infected';
    $('tally').textContent = `${dry ? '' : 'Too many germs got in. '}${site.words().short(site.mended(), site.all())}`;
    $('again').textContent = 'Try again';
    $('again').onclick = () => visit(run.vessel, 500);
    $('over').hidden = $('recap').hidden = true;
    $('home').onclick = home;
    show('result');
    $('again').focus({ preventScroll: true });
    return;
  }
  if (winner === 1 && run.vessel !== HEART_VESSEL) { tip(); return; }
  const out = match(MATCH.time) > 0, tied = winner === 0, last = winner === 1;
  $('trophy').src = `art/${sides[0].art}${last || tied ? '' : '-cracked'}.webp`;
  $('verdict').textContent = last ? 'The Heart is yours' : tied ? 'Dead even' : out ? 'Bled dry' : 'You lose';
  $('tally').textContent = last
    ? `You beat everyone in it and came out with ${you} drops.`
    : tied ? (them ? you === them ? `You and ${sides[top].name} both held ${you} drops.` : `Your rivals tied for first with ${them} drops. You held ${you}.` : 'Nobody had any blood left.')
    : `${sides[winner - 1].name} won the ${VESSELS[run.vessel].name} with ${them} drops.${out ? '' : ` You held ${you}.`} ${run.stage === 0 ? '' : run.retry ? 'You have one more try, with the blood you came in with.' : 'That was your last try.'}`;
  const more = !last && (tied || run.retry) && run.stage > 0;
  run.again = more && !tied;
  $('again').textContent = more ? 'Fight again' : last ? 'Play again' : run.stage ? 'Start a new run' : 'Try again';
  $('again').onclick = more ? rematch : () => begin('battle', run.heart);
  // Whoever loses the first duel might like another go at the basics.
  const basics = !last && !more && run.stage === 0;
  $('over').textContent = basics ? 'Practice first' : 'Start a new run';
  // Giving up on a run ends it too.
  $('over').onclick = () => { if (more) keep(run, false); if (basics) begin('practice'); else begin('battle', run.heart); };
  $('home').onclick = () => { if (more) keep(run, false); home(); };
  $('recap').hidden = more || (!last && run.stage === 0);
  const opened = $('recap').hidden ? undefined : recap(last);
  if (opened !== undefined) {
    picked = opened;
    $('again').textContent = `Play as ${HUMOURS[opened].name.toLowerCase()}`;
    $('again').onclick = () => begin('battle', opened);
  }
  if (basics) keep(run, false);
  $('over').hidden = !more && !basics && hearts().filter((h) => h.open).length < 2;
  if (!more && !basics) { $('over').textContent = 'Choose a heart'; $('over').onclick = battle; }
  show('result');
  $('again').focus({ preventScroll: true });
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
