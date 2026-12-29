// The skin, the first site of the body: what's drawn of the cut and the germs, and what the page says about them.
// The rules are in ../duel/skin.blood.
const STITCHES = 12, GERMS = 24, PUS = [0.42, 0.62, 0.10];

/// `stitch(n, field)` and `germ(n, field)` read the match, and `match(field)` its counters.
export function makeSite({ stitch, germ, match, heart, HEART, MATCH }) {
  const range = (n) => Array.from({ length: n }, (_, i) => i), at = (t, f) => {
    // A smooth line through the stitches, running on past each end.
    const k = Math.max(0, Math.min(STITCHES - 2, Math.floor(t))), u = t - k, p = [-1, 0, 1, 2].map((d) => f(Math.max(0, Math.min(STITCHES - 1, k + d))));
    return p[1] + 0.5 * u * (p[2] - p[0] + u * (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3] + u * (3 * (p[1] - p[2]) + p[3] - p[0])));
  };
  const germs = () => range(GERMS).filter((g) => germ(g, 4) > 0);
  const near = () => {
    const x = heart(0, HEART.x), y = heart(0, HEART.y), far = (g) => Math.hypot(germ(g, 0) - x, germ(g, 1) - y);
    return germs().sort((a, b) => far(a) - far(b))[0];
  };
  let swam = 0, held = 0, killed = 0;
  return {
    start() { swam = held = killed = 0; },
    shut: () => match(MATCH.shut),
    share: () => range(STITCHES).reduce((n, s) => n + stitch(s, 2), 0) / STITCHES,
    /// What a plain press aims at: the nearest germ, or the middle of the cut.
    target() { const g = near(); return g === undefined ? [stitch(6, 0), stitch(6, 1)] : [germ(g, 0), germ(g, 1)]; },
    draw(strip, disc) {
      const N = 66, points = range(N).map((i) => { const t = (i / (N - 1)) * (STITCHES - 0.2) - 0.4; return [at(t, (s) => stitch(s, 0)), at(t, (s) => stitch(s, 1))]; });
      strip(points, (far, left) => {
        const k = far / (far + left || 1), mend = Math.max(0, Math.min(1, at(Math.max(0, Math.min(STITCHES - 1.001, k * (STITCHES - 0.2) - 0.4)), (s) => stitch(s, 2))));
        return { half: 0.4 + 11 * Math.min(1, Math.sin(Math.PI * k) * 2.6) ** 0.7 * (1 - 0.30 * mend), full: mend };
      }, { kind: 8 });
      for (const g of germs()) {
        const vx = germ(g, 2), vy = germ(g, 3), life = germ(g, 4), age = germ(g, 5), v = Math.hypot(vx, vy);
        // It swells up before it splits.
        disc(germ(g, 0), germ(g, 1), (7.6 + 2.4 * Math.max(0, (age - 9) / 4)) * (0.72 + 0.28 * life), { what: 'germ', to: v > 0.5 ? [vx / v, vy / v] : [1, 0], long: 1 + Math.max(0, (age - 10) / 3) * 0.45 + Math.min(v, 40) * 0.004, seed: g + 1, life, tint: PUS });
      }
    },
    /// What to say: the next thing you haven't got the hang of.
    hint(clot, dt) {
      const shut = match(MATCH.shut), left = match(MATCH.time);
      if (clot > 0.5) held += dt;
      swam += dt;
      killed = match(MATCH.burst);
      if (left < 20) return `${STITCHES - shut} stitches to go`;
      if (held < 2.5) return swam < 5 ? 'Cover the cut with your blood' : 'Now hold still, and your blood knits it shut';
      if (!killed && germs().length) return 'Germs pick it open. Shoot or ram them';
      if (swam < 32) return 'Germs give back the blood they drank';
      return '';
    },
  };
}
