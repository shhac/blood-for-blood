// The skin, the first site of the body: what's drawn of the cuts, the stitches and the germs, and what the
// page says about them. The rules are in ../duel/skin.blood.
const STITCHES = 16, FIRST = 9, GERMS = 24, PUS = [0.42, 0.62, 0.10], ROOTED = 0.12;
export const INFECTS = 10;

/// `stitch(n, field)` and `germ(n, field)` read the match, and `match(field)` its counters.
export function makeSite({ stitch, germ, match, heart, HEART, MATCH }) {
  const range = (n) => Array.from({ length: n }, (_, i) => i), CUTS = [range(FIRST), range(STITCHES - FIRST).map((n) => n + FIRST)];
  const place = (s) => [stitch(s, 0), stitch(s, 1)], away = ([x, y]) => Math.hypot(x - heart(0, HEART.x), y - heart(0, HEART.y));
  const germs = () => range(GERMS).filter((g) => germ(g, 4) > 0);
  /// The way across the cut at stitch `s`.
  const across = (s) => {
    const all = CUTS[s < FIRST ? 0 : 1], [ax, ay] = place(Math.max(all[0], s - 1)), [bx, by] = place(Math.min(all.at(-1), s + 1)), l = Math.hypot(bx - ax, by - ay) || 1;
    return [-(by - ay) / l, (bx - ax) / l];
  };
  /// A place by stitch `s`: this far along the cut from it, and this far across.
  const beside = (s, along, off) => { const [x, y] = place(s), [nx, ny] = across(s); return [x + ny * along + nx * off, y - nx * along + ny * off]; };
  const held = (s) => germs().find((g) => germ(g, 6) > ROOTED && Math.hypot(germ(g, 0) - stitch(s, 0), germ(g, 1) - stitch(s, 1)) < 10) !== undefined;
  const open = () => range(STITCHES).filter((s) => stitch(s, 2) <= 0);
  const next = () => open().filter((s) => !held(s)).sort((a, b) => away(place(a)) - away(place(b)))[0];
  let last = -1, tied = [], snagged = -9, now = 0, aim = -1;
  return {
    start() { last = aim = -1; tied = range(STITCHES).map(() => false); snagged = -9; now = 0; },
    all: STITCHES,
    sewn: () => match(MATCH.knitted),
    /// How close it is to being infected, from 0 to 1.
    infected: () => match(MATCH.gotIn) / INFECTS,
    snag() { snagged = now; },
    /// What a plain press aims at: the nearest germ, or the next stitch.
    target() {
      const g = germs().sort((a, b) => away([germ(a, 0), germ(a, 1)]) - away([germ(b, 0), germ(b, 1)]))[0];
      return g === undefined ? place(next() ?? 0) : [germ(g, 0), germ(g, 1)];
    },
    draw(strip, disc) {
      for (const all of CUTS) {
        const n = all.length, N = n * 7, line = range(N).map((i) => {
          // It runs on a little past the stitches at each end.
          const t = (i / (N - 1)) * (n - 0.1) - 0.45, k = Math.max(0, Math.min(n - 2, Math.floor(t))), u = t - k, get = (f) => { const p = [-1, 0, 1, 2].map((d) => stitch(all[Math.max(0, Math.min(n - 1, k + d))], f)); return p[1] + 0.5 * u * (p[2] - p[0] + u * (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3] + u * (3 * (p[1] - p[2]) + p[3] - p[0]))); };
          return [get(0), get(1)];
        });
        strip(line, (far, left) => {
          const k = far / (far + left || 1), t = k * (n - 0.1) - 0.45;
          // Each stitch pulls its own stretch together, and two side by side close the gap between them.
          const mend = Math.max(0, Math.min(1, all.reduce((sum, s, i) => sum + stitch(s, 2) * Math.max(0, 1 - Math.abs(t - i)) + (i === 0 && t < 0 ? stitch(s, 2) * -t : 0) + (i === n - 1 && t > i ? stitch(s, 2) * (t - i) : 0), 0)));
          return { half: 0.4 + 11 * Math.min(1, Math.sin(Math.PI * k) * 2.6) ** 0.7 * (1 - 0.30 * mend), full: mend };
        }, { kind: 8 });
      }
      for (const s of range(STITCHES)) {
        const tight = stitch(s, 2);
        if (tight <= 0) continue;
        if (!tied[s]) { tied[s] = true; last = s; }
        // It's thrown across first, then pulled down flat.
        const wide = 10.5 - 2.5 * tight, slack = (1 - tight) * 5;
        strip(range(9).map((i) => { const t = i / 4 - 1; return beside(s, t * 3.4 + (1 - t * t) * slack, t * wide); }), () => ({ half: 1.15 }), { kind: 10 });
      }
      for (const g of germs()) {
        const vx = germ(g, 2), vy = germ(g, 3), life = germ(g, 4), dug = germ(g, 6), v = Math.hypot(vx, vy), wriggle = dug > 0 ? Math.sin(performance.now() / 55 + g) * dug * 1.1 : 0;
        // It sinks into the cut as it digs.
        disc(germ(g, 0) + wriggle, germ(g, 1), 8.4 * (0.72 + 0.28 * life) * (1 - 0.45 * dug), { what: 'germ', to: v > 0.5 ? [vx / v, vy / v] : [1, 0], long: 1 + Math.min(v, 40) * 0.004, seed: g + 1, life, tint: PUS });
      }
      // The thread runs from your heart back to the last stitch.
      const hx = heart(0, HEART.x), hy = heart(0, HEART.y);
      if (last < 0 || match(MATCH.phase)) return;
      const side = Math.sign((hx - stitch(last, 0)) * across(last)[0] + (hy - stitch(last, 1)) * across(last)[1]) || 1, [ax, ay] = beside(last, 3.4 * side, 8 * side), far = Math.hypot(hx - ax, hy - ay);
      if (far < 9 || far > 150) return;
      const ux = (hx - ax) / far, uy = (hy - ay) / far, slack = Math.min(9, far * 0.16) * Math.max(0, 1 - far / 130);
      strip(range(17).map((i) => { const t = i / 16, sag = Math.sin(Math.PI * t) * slack * Math.sin(performance.now() / 700 + t * 3); return [ax + ux * (far - 5) * t - uy * sag, ay + uy * (far - 5) * t + ux * sag]; }), () => ({ half: 0.85 }), { kind: 10, fade: Math.min(1, (150 - far) / 40) });
    },
    /// Where to sew, marked on the skin: a pair of needle holes for every open stitch, and a needle showing the
    /// next one until you've got the idea.
    guide(pen, toScreen, u, dpr, still, dt, top) {
      now += dt;
      if (match(MATCH.phase)) return;
      const spot = next(), sewn = match(MATCH.knitted);
      // It doesn't jump about between two that are just as near.
      if (aim < 0 || stitch(aim, 2) > 0 || held(aim) || (spot !== undefined && away(place(aim)) > away(place(spot)) + 7)) aim = spot ?? -1;
      pen.lineCap = 'round';
      for (const s of open()) {
        const barred = held(s), on = s === aim;
        for (const side of [-1, 1]) {
          const [x, y] = toScreen(...beside(s, side * 3.4, side * 12.5));
          pen.globalAlpha = barred ? 0.35 : on ? 1 : 0.62;
          pen.fillStyle = '#3b0d10';
          pen.strokeStyle = on ? '#ffd27a' : '#fff1dc';
          pen.lineWidth = (on ? 0.9 : 0.55) * u;
          pen.beginPath(); pen.arc(x, y, (on ? 1.9 : 1.25) * u, 0, 7); pen.fill(); pen.stroke();
        }
      }
      if (aim >= 0) {
        const side = Math.sign((heart(0, HEART.x) - stitch(aim, 0)) * across(aim)[0] + (heart(0, HEART.y) - stitch(aim, 1)) * across(aim)[1]) || 1;
        const from = toScreen(...beside(aim, 3.4 * side, 21 * side)), to = toScreen(...beside(aim, -3.4 * side, -21 * side)), dx = to[0] - from[0], dy = to[1] - from[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
        const arrow = (alpha, t) => {
          const x = from[0] + dx * t, y = from[1] + dy * t, r = 4.6 * u;
          for (const [w, c] of [[2.6 * u + 3 * dpr, 'rgb(43 8 12 / .75)'], [2.6 * u, '#ffc65a']]) {
            pen.globalAlpha = alpha;
            pen.strokeStyle = c; pen.lineWidth = w;
            pen.beginPath(); pen.moveTo(from[0], from[1]); pen.lineTo(x, y);
            pen.moveTo(x - ux * r - uy * r, y - uy * r + ux * r); pen.lineTo(x, y); pen.lineTo(x - ux * r + uy * r, y - uy * r - ux * r);
            pen.stroke();
          }
        };
        const t = still ? 1 : (now / 1.15) % 1, go = 1 - (1 - Math.min(1, t * 1.35)) ** 3;
        if (sewn < 6) arrow(t > 0.8 ? (1 - t) * 5 : 1, Math.max(0.12, go));
        if (sewn < 4) {
          const words = ['Swim across the cut', 'And back again', 'Zigzag along it', 'Zigzag along it'][sewn], size = Math.max(8.5 * u, 17 * dpr);
          // Clear of your heart: on the far side, wherever that is on screen.
          pen.globalAlpha = 1;
          pen.font = `italic 700 ${size}px "Bodoni Moda", Georgia, serif`;
          // With no room past the arrow, they go beside it.
          const wide = pen.measureText(words).width / 2, high = to[1] + uy * size * 1.1 + size * 0.35, y = Math.max(top + size * 1.4, high), beside_ = y > high + 1 ? wide + size : 0;
          const x = Math.max(wide + size * 0.5, Math.min(pen.canvas.width - wide - size * 0.5, to[0] + ux * size * 0.8 + (to[0] > pen.canvas.width * 0.6 ? -beside_ : beside_)));
          pen.textAlign = 'center';
          pen.lineJoin = 'round';
          pen.strokeStyle = '#2b080c'; pen.lineWidth = size * 0.26;
          pen.strokeText(words, x, y);
          pen.fillStyle = '#ffe3a8';
          pen.fillText(words, x, y);
        }
      }
      pen.globalAlpha = 1;
    },
    /// What to say, and whether it's urgent.
    hint() {
      const left = STITCHES - match(MATCH.knitted), got = match(MATCH.gotIn);
      if (now - snagged < 2.6) return ['A germ has dug in there. Shoot it or ram it', true];
      if (got >= INFECTS - 3) return [`${got} germs got in. ${INFECTS} and it’s infected`, true];
      if (left > STITCHES - 1) return ['Swim back and forth across a cut to sew it', false];
      if (!match(MATCH.burst) && germs().some((g) => germ(g, 6) > 0)) return ['Germs are digging into the open cuts. Shoot or ram them', true];
      if (left <= 4 && left > 0) return [left === 1 ? 'One stitch to go' : `${left} stitches to go`, false];
      if (left > STITCHES - 6) return ['Stitches never come undone', false];
      return ['', false];
    },
  };
}
