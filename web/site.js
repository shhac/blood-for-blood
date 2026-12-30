// The sites of the body: what's drawn of each one, how it shows you what to do, and what the page says about
// it. The rules are in ../duel/site.blood, skin.blood and the files named after the others.
import { SKIN, BONE, LUNGS, ARTERY, STOMACH, EYE, BRAIN } from './run.js';

const FIRST = 9, GERMS = 24, PUS = [0.42, 0.62, 0.10], FAT = [0.985, 0.875, 0.560], CLOT = [0.47, 0.045, 0.10], ROOTED = 0.12, SAC = 15, LUMP = 15.5, SPARK = 2.3, RUN_UP = 24;
const INFECTS = 10;
// In the brain, the places after the nerves are clots: which place each is, and the nerve it's on.
const CLOTS = [[9, 2], [10, 4], [11, 6]];
const some = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/// What's different about each site in words.
const WORDS = {
  [SKIN]: { call: 'Sew', unit: 'Stitches', done: 'You sewed up both cuts', short: (n, all) => `You put in ${n} of ${all} stitches.`, left: (n) => some(n, 'stitch', 'stitches'), on: 'On to the skin' },
  [BONE]: { call: 'Mend', unit: 'Pieces', done: 'You put the bone back together', short: (n, all) => `You put back ${n} of ${all} pieces.`, left: (n) => some(n, 'piece', 'pieces'), on: 'On to the bone' },
  [LUNGS]: { call: 'Breathe', unit: 'Air sacs', done: 'You filled every air sac', short: (n, all) => `You filled ${n} of ${all} air sacs.`, left: (n) => some(n, 'air sac', 'air sacs'), on: 'On to the lungs' },
  [ARTERY]: { call: 'Smash', unit: 'Lumps', done: 'You smashed every lump', short: (n, all) => `You smashed ${n} of ${all} lumps.`, left: (n) => some(n, 'lump', 'lumps'), on: 'On to the artery' },
  [STOMACH]: { call: 'Cover', unit: 'Lining', done: 'You covered both raw patches', short: (n, all) => `You covered ${Math.round((n / all) * 100)}% of the raw patches.`, left: () => 'A little more', on: 'On to the stomach' },
  [EYE]: { call: 'Pull', unit: 'Splinters', done: 'You pulled out every splinter', short: (n, all) => `You pulled out ${n} of ${all} splinters.`, left: (n) => some(n, 'splinter', 'splinters'), on: 'On to the eye' },
  [BRAIN]: { call: 'Spark', unit: 'Nerves', done: 'You lit every nerve', short: (n, all) => `You lit ${n} of ${all} nerves.`, left: (n) => some(n, 'nerve', 'nerves'), on: 'On to the brain' },
};

/// `spot(n, field)`, `shard(n, field)` and `germ(n, field)` read the match, `match(field)` its counters, and
/// `kind()` says which site this is.
export function makeSite({ spot, shard, germ, wired, match, heart, kind, middle, HEART, MATCH }) {
  const range = (n) => Array.from({ length: n }, (_, i) => i), all = () => match(MATCH.places);
  const place = (s) => [spot(s, 0), spot(s, 1)], away = ([x, y]) => Math.hypot(x - heart(0, HEART.x), y - heart(0, HEART.y));
  const germs = () => range(GERMS).filter((g) => germ(g, 4) > 0), nearest = (list, at) => list.sort((a, b) => away(at(a)) - away(at(b)))[0];
  const open = () => range(all()).filter((s) => kind() === SKIN || kind() === BONE ? spot(s, 2) <= 0 : spot(s, 2) < 1);
  const loose = (s) => [shard(s, 0), shard(s, 1)];
  let last = -1, tied = [], snagged = -9, now = 0, aim = -1, swell = [], had = [], jolts = [], bits = [], grown = [], flown = [];
  /// Straight out from the middle of the eye, which is how every splinter lies.
  const lean = (s) => { const [cx, cy] = middle(), [x, y] = place(s), l = Math.hypot(x - cx, y - cy) || 1; return [(x - cx) / l, (y - cy) / l]; };
  /// Whether there's still a clot on this nerve.
  const smothered = (s) => kind() === BRAIN && CLOTS.some(([c, n]) => n === s && spot(c, 2) < 1);
  const gripped = () => match(MATCH.gripped) - 1, sparkLeft = () => match(MATCH.spark) / SPARK;

  // ── Skin ───────────────────────────────────────────────────────────────────────────────────
  const CUTS = [range(FIRST), range(16 - FIRST).map((n) => n + FIRST)];
  /// The way across the cut at stitch `s`.
  const across = (s) => {
    const cut = CUTS[s < FIRST ? 0 : 1], [ax, ay] = place(Math.max(cut[0], s - 1)), [bx, by] = place(Math.min(cut.at(-1), s + 1)), l = Math.hypot(bx - ax, by - ay) || 1;
    return [-(by - ay) / l, (bx - ax) / l];
  };
  /// A place by stitch `s`: this far along the cut from it, and this far across.
  const beside = (s, along, off) => { const [x, y] = place(s), [nx, ny] = across(s); return [x + ny * along + nx * off, y - nx * along + ny * off]; };
  const held = (s) => germs().find((g) => germ(g, 6) > ROOTED && Math.hypot(germ(g, 0) - spot(s, 0), germ(g, 1) - spot(s, 1)) < 10) !== undefined;
  function drawSkin(strip) {
    for (const cut of CUTS) {
      const n = cut.length, N = n * 7, line = range(N).map((i) => {
        // It runs on a little past the stitches at each end.
        const t = (i / (N - 1)) * (n - 0.1) - 0.45, k = Math.max(0, Math.min(n - 2, Math.floor(t))), u = t - k, get = (f) => { const p = [-1, 0, 1, 2].map((d) => spot(cut[Math.max(0, Math.min(n - 1, k + d))], f)); return p[1] + 0.5 * u * (p[2] - p[0] + u * (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3] + u * (3 * (p[1] - p[2]) + p[3] - p[0]))); };
        return [get(0), get(1)];
      });
      strip(line, (far, left) => {
        const k = far / (far + left || 1), t = k * (n - 0.1) - 0.45;
        // Each stitch pulls its own stretch together, and two side by side close the gap between them.
        const mend = Math.max(0, Math.min(1, cut.reduce((sum, s, i) => sum + spot(s, 2) * Math.max(0, 1 - Math.abs(t - i)) + (i === 0 && t < 0 ? spot(s, 2) * -t : 0) + (i === n - 1 && t > i ? spot(s, 2) * (t - i) : 0), 0)));
        return { half: 0.4 + 11 * Math.min(1, Math.sin(Math.PI * k) * 2.6) ** 0.7 * (1 - 0.30 * mend), full: mend };
      }, { what: 'cut' });
    }
    for (const s of range(all())) {
      const tight = spot(s, 2);
      if (tight <= 0) continue;
      if (!tied[s]) { tied[s] = true; last = s; }
      // It's thrown across first, then pulled down flat.
      const wide = 10.5 - 2.5 * tight, slack = (1 - tight) * 5;
      strip(range(9).map((i) => { const t = i / 4 - 1; return beside(s, t * 3.4 + (1 - t * t) * slack, t * wide); }), () => ({ half: 1.15 }), { what: 'thread' });
    }
  }
  /// The thread runs from your heart back to the last stitch.
  function drawThread(strip) {
    const hx = heart(0, HEART.x), hy = heart(0, HEART.y);
    if (last < 0 || match(MATCH.phase)) return;
    const side = Math.sign((hx - spot(last, 0)) * across(last)[0] + (hy - spot(last, 1)) * across(last)[1]) || 1, [ax, ay] = beside(last, 3.4 * side, 8 * side), far = Math.hypot(hx - ax, hy - ay);
    if (far < 9 || far > 150) return;
    const ux = (hx - ax) / far, uy = (hy - ay) / far, slack = Math.min(9, far * 0.16) * Math.max(0, 1 - far / 130);
    strip(range(17).map((i) => { const t = i / 16, sag = Math.sin(Math.PI * t) * slack * Math.sin(performance.now() / 700 + t * 3); return [ax + ux * (far - 5) * t - uy * sag, ay + uy * (far - 5) * t + ux * sag]; }), () => ({ half: 0.85 }), { what: 'thread', fade: Math.min(1, (150 - far) / 40) });
  }

  // ── Showing you what to do ─────────────────────────────────────────────────────────────────
  /// An arrow growing from one place on screen to another, over and over. `g` is what `guide` was given.
  function arrow({ pen, u, dpr, still }, from, to) {
    const dx = to[0] - from[0], dy = to[1] - from[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, r = 4.6 * u;
    const t = still ? 0.75 : (now / 1.15) % 1, go = Math.max(0.12, 1 - (1 - Math.min(1, t * 1.35)) ** 3), x = from[0] + dx * go, y = from[1] + dy * go;
    for (const [w, c] of [[2.6 * u + 3 * dpr, 'rgb(43 8 12 / .75)'], [2.6 * u, '#ffc65a']]) {
      pen.globalAlpha = t > 0.8 ? (1 - t) * 5 : 1;
      pen.strokeStyle = c; pen.lineWidth = w;
      pen.beginPath(); pen.moveTo(from[0], from[1]); pen.lineTo(x, y);
      pen.moveTo(x - ux * r - uy * r, y - uy * r + ux * r); pen.lineTo(x, y); pen.lineTo(x - ux * r + uy * r, y - uy * r - ux * r);
      pen.stroke();
    }
    return [ux, uy];
  }
  /// Words just past a place on screen, going the way (`ux`, `uy`). With no room there, they go beside it.
  function label({ pen, u, dpr, top, foot }, words, at, [ux, uy]) {
    const size = Math.max(8.5 * u, 17 * dpr);
    pen.globalAlpha = 1;
    pen.font = `italic 700 ${size}px "Bodoni Moda", Georgia, serif`;
    const wide = pen.measureText(words).width / 2, want = at[1] + uy * size * 1.1 + size * 0.35, y = Math.max(top + size * 1.4, Math.min(foot - size, want)), aside = Math.abs(y - want) > 1 ? wide + size : 0;
    const x = Math.max(wide + size * 0.5, Math.min(pen.canvas.width - wide - size * 0.5, at[0] + ux * (size * 0.8 + wide * Math.abs(ux)) + (at[0] > pen.canvas.width * 0.6 ? -aside : aside)));
    pen.textAlign = 'center';
    pen.lineJoin = 'round';
    pen.strokeStyle = '#2b080c'; pen.lineWidth = size * 0.26;
    pen.strokeText(words, x, y);
    pen.fillStyle = '#ffe3a8';
    pen.fillText(words, x, y);
  }
  /// Lumps to smash, or clots: the places `list`, in the colour `tint`.
  function drawLumps(disc, dt, list, tint) {
    for (const s of list) {
      const m = spot(s, 2), [x, y] = place(s);
      jolts[s] = Math.max(0, jolts[s] - dt * 3.2);
      if (m > had[s] + 0.1) jolts[s] = 1;
      // It breaks into bits, and the blood carries them off.
      if (m >= 1 && had[s] < 1 && had[s] >= 0) for (let i = 0; i < 9; i++) { const a = i * 0.7 + s, v = 60 + ((i * 37) % 60); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3.4 + ((i * 13) % 5) * 0.9, seed: i + s * 3, age: 0 }); }
      had[s] = m;
      if (m >= 1) continue;
      const shiver = jolts[s] ** 2 * 1.6;
      disc(x + Math.sin(now * 90) * shiver, y + Math.cos(now * 73) * shiver, LUMP * (1 - 0.10 * m - 0.10 * jolts[s] ** 3), { what: 'lump', seed: Math.max(0, m), life: s + 1, high: 0.8, tint });
    }
    bits = bits.filter((b) => (b.age += dt) < 1.1);
    for (const b of bits) {
      b.vx += (match(MATCH.rushing) * 1.3 - b.vx) * Math.min(1, dt * 2.6); b.vy *= 1 - Math.min(1, dt * 2.6);
      b.x += b.vx * dt; b.y += b.vy * dt;
      disc(b.x, b.y, b.r * (1 - 0.5 * b.age), { what: 'lump', seed: 0.2, life: b.seed, high: 1.6 * (1 - b.age), to: [Math.cos(b.seed + b.age * 5), Math.sin(b.seed + b.age * 5)], fade: Math.min(1, (1.1 - b.age) * 3), tint });
    }
  }
  /// What the other sites put on top of their surfaces.
  const DRAW = {
    [ARTERY]: (strip, disc, dt) => drawLumps(disc, dt, range(all()), FAT),
    [EYE](strip, disc, dt) {
      for (const s of range(all())) {
        const m = spot(s, 2), [x, y] = place(s), [lx, ly] = lean(s);
        if (m >= 1) { if (had[s] < 1 && had[s] >= 0) flown[s] = 0; had[s] = m; if (!(flown[s] < 0.8)) continue; flown[s] += dt; } else had[s] = m;
        // It comes out bit by bit, then flies.
        const gone = m >= 1 ? flown[s] : 0, out = Math.min(m, 1) * 17 + gone * 190, spin = gone * 5 * (s % 2 ? 1 : -1), long = 25 + (s % 3) * 3, creak = gripped() === s ? Math.sin(now * 60) * 0.35 : 0;
        const cx = x + lx * out - ly * creak, cy = y + ly * out + lx * creak, c = Math.cos(spin), n = Math.sin(spin), ux = lx * c - ly * n, uy = lx * n + ly * c, inside = m >= 1 ? 0 : 1;
        strip(range(9).map((i) => { const t = i / 8, d = -11 * (1 - inside) - 7 * inside + long * t; return [cx + ux * d, cy + uy * d]; }), (far, left) => ({ half: 0.5 + 2.9 * Math.min(1, far / 13) * Math.min(1, (left + 2.4) / 7), bone: s + 1 }), { what: 'splinter', fade: Math.max(0, Math.min(1, (0.8 - gone) * 3)), horn: 0.6 + gone * 5 });
      }
    },
    [BRAIN](strip, disc, dt) {
      for (const s of range(all() - 1)) {
        if (spot(s, 2) < 1) { grown[s] = 0; continue; }
        grown[s] = Math.min(1, grown[s] + dt * 2.6);
        const [ax, ay] = place(wired(s)), [bx, by] = place(s), bend = (((s * 0.618) % 1) - 0.5) * 0.5, n = 28, most = Math.max(2, Math.round(n * grown[s]));
        strip(range(most + 1).map((i) => { const t = i / n, off = 4 * t * (1 - t) * bend * 0.55 + Math.sin(t * 9 + s) * 0.018 * Math.sin(Math.PI * t); return [ax + (bx - ax) * t - (by - ay) * off, ay + (by - ay) * t + (bx - ax) * off]; }), (far, left) => ({ half: 1.9 + 1.4 * Math.exp(-far / 7) + (grown[s] >= 1 ? 1.4 * Math.exp(-left / 7) : 0) }), { what: 'arm' });
      }
      for (const s of range(all())) {
        const lit = spot(s, 2) >= 1 ? 1 : 0;
        swell[s] += (lit - swell[s]) * (1 - Math.exp(-dt * 7));
        disc(...place(s), 17 * (1 + 0.28 * Math.sin(Math.PI * Math.min(1, swell[s]))), { what: 'nerve', seed: swell[s], life: s + 1 });
      }
      drawLumps(disc, dt, CLOTS.map(([c]) => c), CLOT);
      if (sparkLeft() > 0 && !match(MATCH.phase)) disc(heart(0, HEART.x), heart(0, HEART.y), 34, { what: 'spark', seed: sparkLeft(), life: 1 });
    },
  };
  /// Keeps on at the same thing until something else is clearly nearer, so it doesn't jump about.
  const settle = (best, at, stays) => { if (aim < 0 || !stays(aim) || (best !== undefined && away(at(aim)) > away(at(best)) + 9)) aim = best ?? -1; };
  const GUIDES = {
    // A pair of needle holes for every open stitch, and a needle that shows the next one.
    [SKIN](g) {
      const { pen, toScreen, u } = g, free = (s) => spot(s, 2) <= 0 && !held(s), sewn = match(MATCH.knitted);
      settle(nearest(open().filter(free), place), place, free);
      for (const s of open()) {
        const on = s === aim;
        for (const side of [-1, 1]) {
          const [x, y] = toScreen(...beside(s, side * 3.4, side * 12.5));
          pen.globalAlpha = on ? 1 : held(s) ? 0.35 : 0.62;
          pen.fillStyle = '#3b0d10';
          pen.strokeStyle = on ? '#ffd27a' : '#fff1dc';
          pen.lineWidth = (on ? 0.9 : 0.55) * u;
          pen.beginPath(); pen.arc(x, y, (on ? 1.9 : 1.25) * u, 0, 7); pen.fill(); pen.stroke();
        }
      }
      if (aim < 0 || sewn >= 6) return;
      const side = Math.sign((heart(0, HEART.x) - spot(aim, 0)) * across(aim)[0] + (heart(0, HEART.y) - spot(aim, 1)) * across(aim)[1]) || 1, to = toScreen(...beside(aim, -3.4 * side, -21 * side));
      const way = arrow(g, toScreen(...beside(aim, 3.4 * side, 21 * side)), to);
      if (sewn < 4) label(g, ['Swim across the cut', 'And back again', 'Zigzag along it', 'Zigzag along it'][sewn], to, way);
    },
    // Which piece, which hole it goes in (that glows by itself) and which side to push it from.
    [BONE](g) {
      const { pen, toScreen, u } = g, done = match(MATCH.knitted);
      settle(nearest(open(), loose), loose, (s) => spot(s, 2) <= 0);
      if (aim < 0) return;
      const [x, y] = loose(aim), [tx, ty] = place(aim), l = Math.hypot(tx - x, ty - y) || 1, ux = (tx - x) / l, uy = (ty - y) / l, back = [x - ux * 27, y - uy * 27];
      const behind = (heart(0, HEART.x) - x) * ux + (heart(0, HEART.y) - y) * uy, [bx, by] = toScreen(...back);
      if (behind > -14) {
        const beat = g.still ? 0.5 : (Math.sin(now * 5) + 1) / 2;
        pen.globalAlpha = 0.9;
        for (const [w, c] of [[2.4, 'rgb(43 8 12 / .7)'], [1.3, '#ffc65a']]) { pen.strokeStyle = c; pen.lineWidth = w * u; pen.setLineDash([3.2 * u, 3 * u]); pen.beginPath(); pen.arc(bx, by, (8 + beat * 1.6) * u, 0, 7); pen.stroke(); }
        pen.setLineDash([]);
      }
      const from = toScreen(...back), way = arrow(g, from, toScreen(x + ux * Math.max(20, l - 24), y + uy * Math.max(20, l - 24)));
      if (done < 3) label(g, done === 0 ? 'Push this into the hole' : done === 1 ? 'Get behind it and push' : 'Or shoot it home', from, way.map((v) => -v));
    },
    // The next sac, and how full each one you've started is.
    [LUNGS](g) {
      const { pen, toScreen, u } = g, done = match(MATCH.knitted);
      settle(nearest(open(), place), place, (s) => spot(s, 2) < 1);
      for (const s of open()) {
        const full = spot(s, 2), [x, y] = toScreen(...place(s)), r = (SAC + 6) * u;
        if (s !== aim && full <= 0) continue;
        pen.globalAlpha = 0.95;
        for (const [w, c, part] of [[4.4, 'rgb(43 8 12 / .7)', 1], [2.4, 'rgb(255 241 220 / .35)', 1], [2.4, '#ffc65a', full]]) if (part > 0) { pen.strokeStyle = c; pen.lineWidth = w * u; pen.beginPath(); pen.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); pen.stroke(); }
      }
      if (aim < 0) return;
      const [x, y] = place(aim), hx = heart(0, HEART.x), hy = heart(0, HEART.y), l = Math.hypot(x - hx, y - hy) || 1, ux = (x - hx) / l, uy = (y - hy) / l;
      if (done < 3 && l > 58) arrow(g, toScreen(hx + ux * 17, hy + uy * 17), toScreen(x - ux * 27, y - uy * 27));
      if (done < 2) label(g, done ? 'Now this one' : spot(aim, 2) > 0 ? 'Keep firing' : 'Fire into it to blow it up', toScreen(x, y - 0), [0, (toScreen(x, y)[1] > g.top + 60 * u ? -1 : 1) * 2.4 * Math.max(1, u * 8.5 / Math.max(8.5 * u, 17 * g.dpr))]);
    },
  };
  /// This far above a place on screen, whichever way the world is turned.
  const above = ({ toScreen, u }, x, y, by) => { const [sx, sy] = toScreen(x, y); return [sx, sy - by * u]; };
  Object.assign(GUIDES, {
    // Where to charge from, and at what.
    [ARTERY](g) {
      const { pen, toScreen } = g, done = match(MATCH.knitted);
      settle(nearest(open(), place), place, (s) => spot(s, 2) < 1);
      if (aim < 0 || (done >= 4 && spot(aim, 2) <= 0)) return;
      const [x, y] = place(aim), hx = heart(0, HEART.x), hy = heart(0, HEART.y), l = Math.hypot(x - hx, y - hy) || 1, ux = (x - hx) / l, uy = (y - hy) / l, speed = Math.hypot(heart(0, HEART.vx), heart(0, HEART.vy)), close = l < 52 && speed < RUN_UP;
      if (close) {
        // Too near to hit it with any force. Coming at it with the current is best.
        const back = [x - 70 * (Math.abs(ux) > 0.4 ? Math.sign(ux) : 1), y - 14 * Math.sign(uy || 1)], way = arrow(g, toScreen(hx + (back[0] - hx) * 0.45, hy + (back[1] - hy) * 0.45), toScreen(...back));
        label(g, spot(aim, 2) > 0 ? 'Back off and hit it again' : 'Back off for a run-up', toScreen(...back), way);
      } else {
        arrow(g, toScreen(x - ux * Math.min(66, l - 14), y - uy * Math.min(66, l - 14)), toScreen(x - ux * 22, y - uy * 22));
        label(g, done ? 'And this one' : 'Swim into it at full speed', above(g, x, y, 17), [0, -1]);
      }
      pen.globalAlpha = 1;
    },
    // A double arrow over the patch you're nearest: sweep this way and that.
    [STOMACH](g) {
      const { toScreen } = g, done = match(MATCH.knitted), patch = [range(9), range(7).map((n) => n + 9)].map((list) => list.filter((s) => spot(s, 2) < 1));
      settle(nearest(open(), place), place, (s) => spot(s, 2) < 1);
      if (aim < 0 || done >= 9) return;
      const list = patch[aim < 9 ? 0 : 1], xs = list.map((s) => place(s)[0]), ys = list.map((s) => place(s)[1]), [ax, ay] = place(aim), tall = Math.max(...ys) - Math.min(...ys) > Math.max(...xs) - Math.min(...xs) + 14;
      const beat = g.still ? 1 : Math.sin(now * 3.4), reach = 27, a = tall ? [ax, ay - reach * Math.sign(beat || 1)] : [ax - reach * Math.sign(beat || 1), ay], b = tall ? [ax, ay + reach * Math.sign(beat || 1)] : [ax + reach * Math.sign(beat || 1), ay];
      arrow(g, toScreen(...a), toScreen(...b));
      if (done < 5) label(g, done ? 'Until it’s all covered' : 'Swim back and forth over it', above(g, ax, ay, 30), [0, -1]);
    },
    // First which splinter, then which way to pull it.
    [EYE](g) {
      const { pen, toScreen, u } = g, done = match(MATCH.knitted), held_ = gripped();
      if (held_ >= 0) {
        const [lx, ly] = lean(held_), m = spot(held_, 2), hx = heart(0, HEART.x), hy = heart(0, HEART.y), way = arrow(g, toScreen(hx + lx * 14, hy + ly * 14), toScreen(hx + lx * 46, hy + ly * 46));
        pen.globalAlpha = 0.95;
        const [cx, cy] = toScreen(hx, hy);
        for (const [w, c, part] of [[4.4, 'rgb(43 8 12 / .75)', 1], [2.4, 'rgb(255 241 220 / .35)', 1], [2.4, '#ffc65a', m]]) if (part > 0) { pen.strokeStyle = c; pen.lineWidth = w * u; pen.beginPath(); pen.arc(cx, cy, 14.5 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); pen.stroke(); }
        if (done < 3) label(g, done ? 'Pull' : 'Now pull it this way', toScreen(hx + lx * 46, hy + ly * 46), way);
        return;
      }
      settle(nearest(open(), place), place, (s) => spot(s, 2) < 1);
      if (aim < 0 || done >= 4) return;
      const [x, y] = place(aim), hx = heart(0, HEART.x), hy = heart(0, HEART.y), l = Math.hypot(x - hx, y - hy) || 1, ux = (x - hx) / l, uy = (y - hy) / l;
      if (l > 30) { arrow(g, toScreen(x - ux * Math.min(60, l - 12), y - uy * Math.min(60, l - 12)), toScreen(x - ux * 15, y - uy * 15)); if (done < 2) label(g, done ? 'And this one' : 'Swim up to this splinter', above(g, x, y, 17), [0, -1]); }
    },
    // Where to pick up a spark, then where to take it. A ring round your heart shows how long it has left.
    [BRAIN](g) {
      const { pen, toScreen, u } = g, done = match(MATCH.knitted), k = sparkLeft(), hx = heart(0, HEART.x), hy = heart(0, HEART.y), lit = range(all()).filter((s) => spot(s, 2) >= 1), gap = (a, b) => Math.hypot(place(a)[0] - place(b)[0], place(a)[1] - place(b)[1]);
      if (!open().length) return;
      // A clot in the way comes first, unless there's a nerve near enough to light on the way.
      const bare = open().filter((s) => !smothered(s)), clot = nearest(open().filter(smothered), place), smash = clot !== undefined && (!bare.length || (k <= 0 && away(place(clot)) < 60));
      if (smash) {
        const [x, y] = place(clot), l = Math.hypot(x - hx, y - hy) || 1, ux = (x - hx) / l, uy = (y - hy) / l, broken = CLOTS.filter(([c]) => spot(c, 2) >= 1).length;
        if (l < 46 && Math.hypot(heart(0, HEART.vx), heart(0, HEART.vy)) < RUN_UP) arrow(g, toScreen(hx - ux * 14, hy - uy * 14), toScreen(hx - ux * 42, hy - uy * 42));
        else if (l > 34) arrow(g, toScreen(x - ux * Math.min(66, l - 14), y - uy * Math.min(66, l - 14)), toScreen(x - ux * 23, y - uy * 23));
        if (broken < 2) label(g, broken ? 'And this clot' : 'Smash this clot at full speed', above(g, x, y, 17), [0, -1]);
        if (k <= 0) return;
      }
      if (k > 0) {
        aim = nearest(bare.length ? bare : open(), place);
        const [x, y] = place(aim), l = Math.hypot(x - hx, y - hy) || 1, ux = (x - hx) / l, uy = (y - hy) / l, [cx, cy] = toScreen(hx, hy);
        pen.globalAlpha = 0.95;
        for (const [w, c, part] of [[4.2, 'rgb(43 8 12 / .75)', 1], [2.3, k < 0.35 ? '#ff7b7f' : '#ffe08a', k]]) { pen.strokeStyle = c; pen.lineWidth = w * u; pen.beginPath(); pen.arc(cx, cy, 14.5 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); pen.stroke(); }
        if (smash) return;
        if (l > 44) arrow(g, toScreen(hx + ux * 19, hy + uy * 19), toScreen(x - ux * 20, y - uy * 20));
        if (done < 3) label(g, done ? 'Now this one' : 'Rush it to this nerve', above(g, x, y, 17), [0, -1]);
        return;
      }
      // The lit nerve that's nearest one still dark.
      const [from] = lit.map((s) => [s, Math.min(...bare.map((o) => gap(s, o))) + away(place(s)) * 0.6]).sort((a, b) => a[1] - b[1])[0], [x, y] = place(from), l = Math.hypot(x - hx, y - hy) || 1, ux = (x - hx) / l, uy = (y - hy) / l;
      if (l > 34) arrow(g, toScreen(x - ux * Math.min(70, l - 14), y - uy * Math.min(70, l - 14)), toScreen(x - ux * 21, y - uy * 21));
      if (done < 3) label(g, done ? 'Get another spark' : 'Touch this nerve for a spark', above(g, x, y, 17), [0, -1]);
    },
  });
  /// The first thing to say at each, what to say about germs, and something worth knowing once you've started.
  const HINTS = {
    [SKIN]: ['Swim back and forth across a cut to sew it', 'Germs are digging into the open cuts. Shoot or ram them', 'Stitches never come undone'],
    [BONE]: ['Swim into a loose piece to push it back into the hole', 'Germs are digging into the hole. Shoot or ram them', 'A piece crushes any germ it lands on'],
    [LUNGS]: ['Fire into the flat air sacs to blow them back up', 'Germs are digging into the flat sacs. Shoot or ram them', 'Your blood spills out again, so soak it back up'],
    [ARTERY]: ['Swim into the lumps at full speed to smash them', 'Germs are digging into the lumps. Shoot or ram them', 'The current speeds you up. Hit them from upstream'],
    [STOMACH]: ['Swim back and forth over the raw patches to cover them', 'Germs are digging into the raw patches. Shoot or ram them', 'What you’ve covered stays covered'],
    [EYE]: ['Swim up to a splinter, then pull it out', 'Germs are digging in by the splinters. Shoot or ram them', 'Pull it straight out, away from the pupil'],
    [BRAIN]: ['Carry a spark from the lit nerve to a dark one', 'Germs are digging into the dark nerves. Shoot or ram them', 'Hit a clot with a spark and the nerve lights at once'],
  };

  return {
    start() { last = aim = -1; tied = range(16).map(() => false); swell = range(16).map(() => 0); grown = [...swell]; jolts = [...swell]; had = range(16).map(() => -1); flown = range(16).map(() => 9); bits = []; snagged = -9; now = 0; },
    all,
    words: (which = kind()) => WORDS[which],
    mended: () => match(MATCH.shut),
    /// How close it is to being infected, from 0 to 1.
    infected: () => match(MATCH.gotIn) / INFECTS,
    snag() { snagged = now; },
    /// What a plain press aims at: the nearest germ or, where that's how you heal, the nearest thing to fire at.
    target() {
      const list = [...germs().map((g) => [germ(g, 0), germ(g, 1)]), ...([BONE, LUNGS, ARTERY].includes(kind()) ? open().map(kind() === BONE ? loose : place) : open().filter(smothered).map(place))];
      return nearest(list, (at) => at) ?? [heart(0, HEART.x) + 1, heart(0, HEART.y)];
    },
    /// Every place for the renderer: where it is and how far it has mended. Below 0, it's the one to glow.
    places() {
      const beat = 0.55 + 0.45 * Math.sin(now * 5);
      return range(16).flatMap((s) => { if (s >= all()) return [0, 0, 1]; const m = spot(s, 2); return [...place(s), kind() === BONE && m <= 0 && s === aim && !match(MATCH.phase) ? -beat : m]; });
    },
    draw(strip, disc, dt) {
      DRAW[kind()]?.(strip, disc, dt);
      if (kind() === SKIN) drawSkin(strip);
      if (kind() === LUNGS) for (const s of range(all())) {
        // It springs a little as it fills, then breathes with the rest.
        const full = spot(s, 2);
        swell[s] += (full - swell[s]) * (1 - Math.exp(-dt * 9));
        const breath = full >= 1 ? Math.sin(performance.now() / 900 + s) * 0.05 : 0;
        disc(...place(s), SAC * (0.98 + 0.34 * swell[s] + breath), { what: 'sac', seed: swell[s], life: s + 1 });
      }
      for (const g of germs()) {
        const vx = germ(g, 2), vy = germ(g, 3), life = germ(g, 4), dug = germ(g, 6), v = Math.hypot(vx, vy), wriggle = dug > 0 ? Math.sin(performance.now() / 55 + g) * dug * 1.1 : 0;
        // It sinks in as it digs.
        disc(germ(g, 0) + wriggle, germ(g, 1), 8.4 * (0.72 + 0.28 * life) * (1 - 0.45 * dug), { what: 'germ', to: v > 0.5 ? [vx / v, vy / v] : [1, 0], long: 1 + Math.min(v, 40) * 0.004, seed: g + 1, life, tint: PUS });
      }
      if (kind() === BONE) for (const s of open()) {
        // Each lies at its own angle, and turns to fit as it gets near.
        const [x, y] = loose(s), [tx, ty] = place(s), off = Math.min(1, Math.max(0, Math.hypot(tx - x, ty - y) - 12) / 75), turn = (((s * 0.618) % 1) - 0.5) * 3.4 * off;
        disc(x, y, 27, { what: 'shard', to: [Math.cos(turn), Math.sin(turn)], seed: s, high: 1.9 });
      }
      if (kind() === SKIN) drawThread(strip);
    },
    /// Marks on the site itself that show you what to do. `g` holds the pen, `toScreen`, `u` pixels to a unit,
    /// `dpr`, whether to keep `still`, and the `top` and `foot` of the clear part of the screen.
    guide(g, dt) {
      now += dt;
      if (match(MATCH.phase)) return;
      g.pen.lineCap = 'round';
      GUIDES[kind()](g);
      g.pen.globalAlpha = 1;
    },
    /// What to say, and whether it's urgent.
    hint() {
      const left = all() - match(MATCH.shut), got = match(MATCH.gotIn), [first, digging, later] = HINTS[kind()];
      if (now - snagged < 2.6) return [kind() === BRAIN ? 'It went out. Get another from a lit nerve' : 'A germ has dug in there. Shoot it or ram it', true];
      if (got >= INFECTS - 3) return [`${got} germs got in. ${INFECTS} and it’s infected`, true];
      if (!match(MATCH.knitted)) return [first, false];
      if (!match(MATCH.burst) && germs().some((g) => germ(g, 6) > 0)) return [digging, true];
      if (left <= 3 && left > 0) return [kind() === STOMACH ? 'Nearly all covered' : `${WORDS[kind()].left(left)} to go`, false];
      return [left > all() - 5 ? later : '', false];
    },
  };
}
