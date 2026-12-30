// The body you're healing, and the syringe that takes you from one part of it to the next.
import { ARTERY, BONE, BRAIN, EYE, LUNGS, SITES, SKIN, STOMACH } from './run.js';

/// Where each site is on the body's picture, as a share of its width and height.
const AT = Object.fromEntries([[SKIN, 297, 580], [BONE, 397, 1170], [LUNGS, 508, 337], [ARTERY, 477, 212], [STOMACH, 508, 552], [EYE, 479, 97], [BRAIN, 520, 42]].map(([s, x, y]) => [s, [x / 1024, y / 1536]]));
// The syringe's picture is 512 by 1848, with the tip of its needle at the bottom.
const WIDE = 512 / 1848, TIP = 1838 / 1848;
const ease = (t) => t * t * (3 - 2 * t), blend = (a, b, k) => a + (b - a) * k;

export function makeBody($) {
  const figure = $('figure'), spots = $('spots'), needle = $('needle'), blood = $('drawn');
  let queue = [], now = null, from = null;
  spots.replaceChildren(...SITES.map((s) => { const i = document.createElement('i'); i.dataset.site = s; Object.assign(i.style, { left: `${AT[s][0] * 100}%`, top: `${AT[s][1] * 100}%` }); return i; }));
  const put = ({ x, y, high, turn, full, show = 1 }) => {
    needle.style.height = `${high}px`;
    needle.style.width = `${high * WIDE}px`;
    needle.style.transform = `translate(${x - (high * WIDE) / 2}px, ${y - high * TIP}px) rotate(${turn}deg)`;
    needle.style.opacity = show;
    blood.style.transform = `scaleY(${Math.max(0, Math.min(1, full))})`;
  };
  return {
    /// Fetches the pictures, which only this mode needs.
    fetch() { for (const img of document.querySelectorAll('#figure img, #needle img')) img.src ||= img.dataset.src; },
    /// Marks what's healed, which of those are `gold`, and `next`, the site you're off to.
    mark(healed, gold, next) {
      for (const i of spots.children) { const s = Number(i.dataset.site); i.className = s === next ? 'next' : gold.includes(s) ? 'healed gold' : healed.includes(s) ? 'healed' : ''; }
      // The head and neck are too close together to tell apart from a distance.
      const near = [ARTERY, EYE, BRAIN].includes(next);
      figure.style.setProperty('--near', near ? 2.5 : 1);
      figure.style.transformOrigin = near ? '49% 1%' : '50% 50%';
      figure.classList.toggle('whole', healed.length === SITES.length);
    },
    /// Goes right in at a site, or back out again.
    dive(site) { figure.style.setProperty('--dive', site ? 7 : 1); if (site) figure.style.transformOrigin = AT[site].map((v) => `${v * 100}%`).join(' '); },
    /// Where a site is on screen.
    spot(site) { const r = spots.querySelector(`[data-site="${site}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; },
    /// Moves the syringe through `moves`, one after another. Each has where `to` go, which can change on the way,
    /// how `long` it takes in seconds, and what happens `then`.
    play(moves) { queue = [...moves]; now = null; },
    stop() { queue = []; now = null; needle.style.opacity = 0; },
    step(dt) {
      if (!now) { if (!queue.length) return; now = { ...queue.shift(), age: 0 }; if (now.start) from = now.start(); }
      now.age += dt;
      const t = now.until ? (now.until() ? 1 : 0) : Math.min(1, now.age / now.long), to = now.to(), k = now.until ? 1 : (now.curve ?? ease)(t), at = {};
      for (const key of ['x', 'y', 'high', 'turn', 'full', 'show']) at[key] = blend(from?.[key] ?? to[key] ?? 1, to[key] ?? 1, k);
      // It swings up over the body on the way, and never through it.
      if (now.over) at.y -= Math.sin(Math.PI * t) * now.over;
      put(at);
      now.during?.(t, dt);
      if (t < 1) return;
      from = at;
      const { then } = now;
      now = null;
      then?.();
    },
  };
}
