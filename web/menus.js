// Getting about the menus, by pointer, keyboard or gamepad.
import { $, query, sound } from './page.js';
import { felt, live, screen } from './state.js';
import { prefs, settle, toggleMute } from './settings.js';
import { buzz, dropInput, keys, MOVES } from './input.js';
import { battle, begin, home, pause, resume, skip } from './flow.js';

/// What there is to pick on the menu that's up.
const choices = () => [...document.querySelectorAll(`#${screen} :is(button, input)`)].filter((el) => el.getClientRects().length);
function choose(by) {
  const all = choices(), at = all.indexOf(document.activeElement);
  all[at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length]?.focus({ focusVisible: true });
}
/// The buttons that were down last time.
let padHeld = new Set();
/// Menus on a gamepad: the stick or the arrows pick, A presses and Start pauses.
export function padMenus() {
  const pad = navigator.getGamepads?.().find((p) => p?.connected), was = padHeld, down = (n) => !!pad?.buttons[n]?.pressed;
  const [x, y] = pad?.axes ?? [0, 0];
  padHeld = new Set(Object.entries({ a: down(0), b: down(1), start: down(9), up: down(12) || y < -0.6, down: down(13) || y > 0.6, left: down(14) || x < -0.6, right: down(15) || x > 0.6 }).filter(([, on]) => on).map(([k]) => k));
  const now = (k) => padHeld.has(k) && !was.has(k);
  if (live()) { if (now('start')) pause(); return; }
  if (screen === 'loading' || document.body.classList.contains('going')) return;
  if (screen === 'paused' && (now('b') || now('start'))) { resume(); return; }
  if (screen === 'hearts' && now('b')) { home(); return; }
  if (now('up')) choose(-1);
  if (now('down')) choose(1);
  const at = choices().find((el) => el === document.activeElement), by = now('right') - now('left');
  if (by && at?.type === 'range') { at[by > 0 ? 'stepUp' : 'stepDown'](); at.dispatchEvent(new Event('input')); at.dispatchEvent(new Event('change')); } else if (by) choose(by);
  if (now('a') || now('start')) { if (!at) choose(1); else if (at.type !== 'range') at.click(); }
}

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  // On a menu, the arrows go between the choices, though left and right move a slider you're on.
  if (!live()) { if (/^Arrow/.test(e.code) && !(document.activeElement?.type === 'range' && /Left|Right/.test(e.code))) { e.preventDefault(); choose(/Down|Right/.test(e.code) ? 1 : -1); return; } }
  else if (e.code in MOVES || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Escape' || e.code === 'KeyP') { if (live()) pause(); else if (screen === 'paused') resume(); }
  if (e.code === 'Escape' && screen === 'hearts') home();
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyR' && screen === 'result') $('again').click();
});
$('volume').oninput = () => { prefs.volume = Number($('volume').value); prefs.muted = false; settle(); };
$('volume').onchange = () => sound.good();
$('shake').oninput = () => { prefs.shake = Number($('shake').value); settle(); };
$('shake').onchange = () => { felt.trauma = 0.8; buzz(60); };
$('start').onclick = battle;
$('unpick').onclick = () => home();
$('heal').onclick = () => begin('body');
$('practise').onclick = () => begin('practice');
$('surface').onclick = () => home();
$('skip').onclick = skip;
$('resume').onclick = resume;
$('pause').onclick = () => { $('pause').blur(); pause(); };
$('mute').onclick = () => { toggleMute(); $('mute').blur(); };
addEventListener('blur', () => { dropInput(); if (!query.has('nopause')) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
