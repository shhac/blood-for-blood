// The volume, the shake and the mute button.
import { recallAll, remember } from './memory.js';
import { $, sound } from './page.js';

// Your settings, kept for next time.
export const prefs = { volume: 100, shake: 100, muted: false, ...recallAll('prefs') };
export function settle() {
  for (const k of ['volume', 'shake']) {
    const n = Number(prefs[k]);
    prefs[k] = Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 100;
    const shown = k === 'volume' && prefs.muted ? 0 : prefs[k];
    $(k).value = shown;
    $(k).style.setProperty('--at', `${shown}%`);
  }
  $('mute').setAttribute('aria-pressed', !!prefs.muted);
  sound.mute(!!prefs.muted);
  sound.volume(prefs.volume / 100);
  remember('prefs', prefs);
}
export function toggleMute() { prefs.muted = !prefs.muted; settle(); }
settle();
