// The end of a run: where it took you and how it compares.
import { HUMOURS, keep, LAST, portrait, span, TIERS, unopened, VESSELS } from './run.js';
import { $ } from './page.js';
import { blood, spare, survey, views } from './match.js';
import { run } from './state.js';
import { dpr, view } from './camera.js';

const listed = (words) => words.length < 2 ? words.join() : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
/// Small maps of the vessels you fought in, in order, with how each went. What you never reached stays a drop.
function drawTrail(won) {
  const mark = (path) => `<svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`, drop = $('route').querySelector('svg').outerHTML, end = $('route').lastElementChild.querySelector('svg').outerHTML;
  $('trail').replaceChildren(...TIERS.map((_, n) => {
    const li = document.createElement('li'), v = run.path[n];
    if (n > run.stage || v === undefined) { li.className = 'ahead'; li.innerHTML = n === LAST ? end : drop; li.title = 'Never reached'; return li; }
    blood.duel_start(spare, 1, v, 500, 50, view.turned ? 1 : 0, 0, 0);
    views();
    const { land: size } = survey(spare), fell = n === run.stage && !won;
    li.innerHTML = mark(fell ? 'M6 6l12 12M18 6L6 18' : 'M5 13l5 5L19 7');
    li.prepend(portrait((x, y) => blood.duel_wall(spare, x, y), size, [], view.turned, 1.6 * dpr));
    li.className = fell ? 'fell' : 'won';
    li.title = `${VESSELS[v].name}: ${fell ? 'lost' : 'won'}`;
    return li;
  }));
}
/// The end of a run: where it took you, what you did, and how that compares. Returns the heart it opened, if it did.
export function recap(won) {
  const { hearts: struck, smashes, seconds } = run.did, some = (n, one, many) => `${n} ${n === 1 ? one : many}`, { best, text, opened, firsts } = keep(run, won), next = opened ?? unopened();
  drawTrail(won);
  $('did').textContent = [some(struck, 'heart hit', 'heart hits'), some(smashes, 'smash', 'smashes'), `${span(seconds)} of fighting`].join(' · ');
  $('record').textContent = text;
  $('record').classList.toggle('best', best);
  $('firsts').textContent = firsts.length ? `Your first win with ${listed(firsts)}` : '';
  $('opens').hidden = next === undefined;
  if (next === undefined) return undefined;
  const { art, name, ring } = HUMOURS[next];
  $('opens').className = opened === undefined ? 'shut' : '';
  $('opens').style.setProperty('--ring', ring);
  $('opens').querySelector('img').src = `art/${art}.webp`;
  $('opens').querySelector('span').textContent = opened === undefined ? `Win a run to play as ${name.toLowerCase()}` : `${name} is yours to play now`;
  return opened;
}
