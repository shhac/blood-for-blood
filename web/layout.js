// Fits the game and its title to the window.
import { HEIGHT, WIDTH } from './shaders.js';
import { writeTitle } from './title.js';
import { $ } from './page.js';
import { game, screen } from './state.js';
import { base, dpr, measure, view } from './camera.js';
import { offerJars, offerSpouts } from './signs.js';

export const title = { kind: '', page: null, amount: 0 };
/// Fits everything to the window, and to whether it's taller than it's wide.
export function resize() {
  measure();
  if ($('spouts').childElementCount) { if ($('spouts').firstChild.classList.contains('label')) offerJars(); else offerSpouts(); }
  if (!game.renderer || (screen !== 'title' && screen !== 'loading')) return;
  const short = !view.turned && innerHeight <= 480;
  // The title is written into the basin itself, and the page's words go underneath it.
  const kind = view.turned ? 'tall' : short ? 'banner' : 'poster';
  if (title.kind !== kind) { title.page = writeTitle(view.turned, short); title.kind = kind; game.renderer.write(title.page); }
  const px = (v) => `${v / dpr}px`, down = view.turned ? WIDTH : HEIGHT;
  $('title').style.setProperty('--below', px(base.y + title.page.below * view.scale));
  $('title').style.setProperty('--u', px(view.scale));
  $('title').style.setProperty('--foot', px(base.y + (down + 8) * view.scale));
}
