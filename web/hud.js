// The scores, the vial, the clock and what's being said to you.
import { DISH, GIFTS, HEART_VESSEL, isSite, LAST, THICK, TIERS, VESSELS, whatItDoes } from './run.js';
import { $, calm } from './page.js';
import { ARRIVING, blood, heart, HEART, MATCH, match, PLAYING, rivals, sides, strongest, TIPPING, world, yours } from './match.js';
import { CARRY_MAX, felt, game, run, screen, site } from './state.js';
import { dpr, toScreen } from './camera.js';
import { lesson, LESSONS, practice, rules } from './hints.js';
import { WEAK } from './hearts.js';
import { placeSigns } from './signs.js';

const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
function relic(src, n, text) {
  const li = document.createElement('li'), img = new Image();
  img.src = src;
  img.alt = li.title = text;
  if (n > 1) li.className = 'twice';
  li.append(img);
  return li;
}
/// The power-ups you're carrying, with a mark on any you have twice, and what your rivals have.
export function showGifts() {
  $('gifts').replaceChildren(...run.gifts.flatMap((n, k) => {
    if (!n) return [];
    const li = relic(`art/${GIFTS[k].art}.webp`, n, `${GIFTS[k].name}${n > 1 ? ' ×2' : ''}: ${whatItDoes(k, n, run.gifts)}`);
    if (game.prize?.kind === k) li.classList.add('new');
    return [li];
  }));
  if (run.thick && !game.demo) $('gifts').append(relic('art/thick.svg', 1, `Thick blood: ${THICK.does}`));
  $('theirs').replaceChildren(...rivals.flatMap((p) => GIFTS.flatMap((_, k) => {
    const n = game.demo ? 0 : blood.duel_gift(world, p, k);
    if (!n) return [];
    const li = relic(`art/${GIFTS[k].art}.webp`, n, `${sides[p].name} has ${GIFTS[k].name}: ${GIFTS[k].theirs}`);
    li.style.setProperty('--ring', sides[p].ring);
    return [li];
  })));
}
/// One heart and number for each rival, one length of the vial for everyone, and the run so far.
export function buildScores() {
  const crown = document.querySelector('.you .crown');
  $('rivals').replaceChildren(...rivals.map((p) => {
    const el = document.createElement('div'), img = new Image(), b = document.createElement('b'), name = document.createElement('span');
    el.className = 'score rival';
    img.src = `art/${sides[p].art}.webp`;
    img.alt = sides[p].name;
    b.id = `held-${p}`;
    name.textContent = sides[p].name;
    name.ariaHidden = 'true';
    el.append(crown.cloneNode(true), b, name, img);
    return el;
  }));
  $('rivals').dataset.count = rivals.length || 1;
  if (isSite(run.vessel)) {
    // Nobody to beat here, so it says how much of the cut is shut.
    const el = document.createElement('div'), b = document.createElement('b'), name = document.createElement('span');
    el.className = 'score rival';
    b.id = 'stitched';
    name.textContent = site.words().unit;
    el.append(b, name);
    $('rivals').replaceChildren(el);
  }
  $('vial').replaceChildren(...['you', 'loose', 'empty', ...rivals].map((k) => {
    const i = document.createElement('i');
    i.id = `vial-${k}`;
    if (k === 'you' || sides[k]) i.style.background = sides[k === 'you' ? 0 : k].vial;
    return i;
  }));
  $('route').replaceChildren(...TIERS.map((_, n) => {
    const li = document.createElement('li');
    li.className = n < run.stage ? 'done' : n === run.stage ? 'here' : '';
    li.innerHTML = n === LAST ? '<svg viewBox="0 0 24 24"><path d="M12 21C4 14 3 10.500 3 8a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 2.500-1 6-9 13z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/></svg>';
    li.title = run.path[n] === undefined ? 'Still to come' : VESSELS[run.path[n]].name;
    return li;
  }));
  showGifts();
}
/// The word across the middle of the screen, if there is one, and whether it's a small one.
function callNow(left, phase) {
  const playing = screen === 'play';
  let call = '', small = false;
  if (playing && game.intro > 0) call = game.intro > 0.6 || run.practice ? '' : isSite(run.vessel) ? site.words().call : 'Bleed';
  else if (playing && game.outro > 0) call = match(MATCH.winner) === 1 ? (run.vessel === HEART_VESSEL ? '' : isSite(run.vessel) ? 'Healed' : 'Yours') : isSite(run.vessel) && site.infected() >= 1 ? 'Infected' : match(MATCH.time) > 0 ? 'Drained' : 'Time';
  else if (playing && left <= 3 && left > 0) call = String(left);
  else if (screen === 'room' && game.prize && game.prize.age < 1.9) { call = GIFTS[game.prize.kind].name; small = true; }
  else if (screen === 'pour' && phase === ARRIVING && run.vessel !== DISH && !game.pan?.out) { call = VESSELS[run.vessel].name; small = true; }
  return [call, small];
}
/// The line at the bottom of the screen, and whether it's urgent. Trouble comes before lessons.
function hintNow(you, left, lead, phase) {
  const playing = screen === 'play';
  let hint = '', urgent = false;
  if (playing && run.practice) hint = game.intro > 0 ? 'Nothing here can hurt you' : practice.text();
  else if (playing && game.intro <= 0 && game.outro <= 0 && !game.drawing) {
    if (game.clock < game.carriedUntil) { hint = 'Your heart drained. You’re your twin now'; urgent = true; }
    else if (you < WEAK) { hint = 'Nearly drained. Soak up loose blood'; urgent = true; }
    else if (!isSite(run.vessel) && left <= 20 && lead < 0) { hint = `${-lead} behind. Your shots hit harder`; urgent = true; }
    else if (isSite(run.vessel)) [hint, urgent] = site.hint();
    else hint = LESSONS[lesson]?.text() ?? rules();
  } else if (screen === 'pour' && !game.pan) {
    if (phase === TIPPING && match(MATCH.choice) === 0) hint = game.clock < game.givenUntil ? 'The hole gives back half the blood it took' : game.clock < game.cappedUntil ? `You can carry ${CARRY_MAX} drops at most` : match(MATCH.holes) ? (run.exits.length > 1 ? 'Swim to the hole you want' : 'Swim to the hole. The jars are down there') : run.exits.length > 1 ? 'Keep swimming into the spout you want' : run.exits[0].to === DISH ? 'Swim down to the jars' : 'Swim down to the Heart';
    else if (phase === ARRIVING) hint = VESSELS[run.vessel].rule;
  }
  if (screen === 'room') hint = game.prize ? whatItDoes(game.prize.kind, run.gifts[game.prize.kind], run.gifts) : VESSELS[DISH].rule;
  return [hint, urgent];
}
/// Everything on the screen that isn't in the vessel.
export function hud() {
  const you = yours(), top = strongest(), them = heart(top, HEART.held), left = Math.ceil(match(MATCH.time)), phase = match(MATCH.phase);
  // While you're between vessels, it says what you're taking with you.
  put($('held-you'), String(phase !== TIPPING ? you : match(MATCH.choice) ? run.carried : Math.min(run.carried, you)));
  if (isSite(run.vessel) && $('stitched')) { put($('stitched'), `${site.mended()}/${site.all()}`); }
  put($('clock'), run.practice ? 'Practice' : isSite(run.vessel) ? `Infection ${Math.round(site.infected() * 100)}%` : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  const lead = you - them, fighting = phase === PLAYING && !(isSite(run.vessel) && game.intro > 0);
  $('clock').classList.toggle('late', fighting && (isSite(run.vessel) ? site.infected() >= 0.6 : left <= 20 && lead < 0));
  const mark = (el, ahead, held, out) => {
    el.classList.toggle('leads', ahead);
    el.classList.toggle('failing', fighting && held < WEAK && !out);
    el.classList.toggle('out', out);
  };
  mark(document.querySelector('.score.you'), lead > 20, you, false);
  // Thick blood weighs more than the drops it's made of, so there's more in the vial.
  const total = match(MATCH.filled) + (run.thick && !game.demo ? you * (1 - 1 / THICK.worth) : 0);
  let held = you;
  rivals.forEach((p, i) => {
    const has = game.conquered >= 0 ? 0 : heart(p, HEART.held), out = !has || !heart(p, HEART.active);
    held += has;
    put($(`held-${p}`), String(has));
    mark($('rivals').children[i], p === top && lead < -20, has, out);
    $(`vial-${p}`).style.width = `${(has / total) * 100}%`;
  });
  const fright = screen === 'play' && !game.demo && fighting ? Math.max(0, felt.fear[0] - 0.35) / 0.65 : 0;
  $('danger').style.opacity = (fright * (calm.matches ? 0.7 : 0.45 + 0.55 * felt.pulse)).toFixed(3);
  $('vial-you').style.width = `${(you / total) * 100}%`;
  $('vial-loose').style.width = `${(Math.max(0, total - held - match(MATCH.gone)) / total) * 100}%`;
  const [call, small] = callNow(left, phase);
  if (call) put($('call'), call);
  $('call').classList.toggle('show', !!call);
  if (call) $('call').classList.toggle('small', small);
  const [hint, urgent] = hintNow(you, left, lead, phase);
  document.body.classList.toggle('filling', screen === 'pour' && (phase === ARRIVING || !!game.pan));
  // Signs turn see-through while your heart is behind them.
  if ($('spouts').childElementCount) {
    placeSigns();
    const [x, y] = toScreen(heart(0, HEART.x), heart(0, HEART.y));
    for (const el of $('spouts').children) { const r = el.getBoundingClientRect(); el.classList.toggle('over', x / dpr > r.left - 14 && x / dpr < r.right + 14 && y / dpr > r.top - 14 && y / dpr < r.bottom + 14); }
  }
  $('hint').classList.toggle('urgent', urgent);
  if (hint) put($('hint'), hint);
  $('hint').classList.toggle('show', !!hint);
}
