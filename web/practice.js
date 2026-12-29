// The practice round: one thing to do at a time, and each waits until you've done it. The rival only sits
// there, the clock stands still and nobody can be drained (see `go_easy` in ../duel/rules.blood).
const REACH = 15, SOAKED = 35, KNOCKED = 25, PATIENCE = 24;

/// `how(keys, touch, pad)` picks the words for whatever you're playing with, and `views` gives the drops.
export function makePractice({ heart, match, views, how, HEART, MATCH }) {
  let at = 0, age = 0, from = {}, spot = null, look = 0, fired = false;
  const me = () => [heart(0, HEART.x), heart(0, HEART.y)], them = () => [heart(1, HEART.x), heart(1, HEART.y)];
  const away = ([x, y]) => Math.hypot(x - heart(0, HEART.x), y - heart(0, HEART.y));
  const soaked = () => heart(0, HEART.held) - from.held >= SOAKED;
  /// The nearest good puddle of loose blood that isn't in your rival's lap.
  const puddle = () => {
    const [x, y, , , flight, owner] = views(), [hx, hy] = me(), [rx, ry] = them(), loose = [];
    for (let i = 0; i < owner.length; i++) if (owner[i] === 0 && flight[i] <= 0) loose.push(i);
    let best = null, most = -Infinity;
    for (let k = 0; k < loose.length; k += 7) {
      const i = loose[k];
      let near = 0;
      for (const j of loose) if (Math.abs(x[j] - x[i]) < 13 && Math.abs(y[j] - y[i]) < 13) near++;
      const worth = Math.min(near, 30) - Math.hypot(x[i] - hx, y[i] - hy) * 0.14 - Math.max(0, 70 - Math.hypot(x[i] - rx, y[i] - ry)) * 0.5;
      if (worth > most) { most = worth; best = [x[i], y[i]]; }
    }
    return best;
  };
  const steps = [
    { text: () => how('Swim to the ring with WASD or the arrow keys', 'Drag with your left thumb to swim to the ring', 'Swim to the ring with the left stick'), mark: () => [104, 44], done: () => away([104, 44]) < REACH },
    { text: () => 'Pale blood is loose. Swim through it to soak it up', mark: () => spot, done: soaked },
    { text: () => how('Hold left click to charge. Release to fire', 'Hold on the right to charge. Lift to fire', 'Hold the right trigger to charge. Release to fire'), done: () => fired },
    { text: () => away(them()) > 125 ? 'Shots cost you blood. Get close to your rival first' : 'Fire at its heart when your aim turns gold', mark: them, done: () => heart(0, HEART.dealt) - from.dealt >= KNOCKED },
    { text: () => 'Now soak up the blood you knocked loose', mark: () => spot, done: soaked },
    { text: () => match(MATCH.clashes) > from.clashes ? 'Too slow. Back away and take a longer run' : age > 3 && away(them()) < 75 ? 'Too close. Back away, then swim hard at it' : 'Swim hard into its heart to steal blood', mark: them, done: () => match(MATCH.smashes) > from.smashes },
    { text: () => age < 3 ? 'The most blood when time runs out wins' : 'Now it fights back', done: () => age > 4.8, last: true },
  ];
  const go = (n) => {
    at = n;
    age = look = 0;
    spot = null;
    from = { held: heart(0, HEART.held), dealt: heart(0, HEART.dealt), smashes: match(MATCH.smashes), clashes: match(MATCH.clashes) };
  };
  return {
    start() { fired = false; go(0); },
    fired() { fired = true; },
    get at() { return at; },
    text: () => steps[at].text(),
    mark: () => steps[at].mark?.() ?? null,
    /// Moves on once you've done what it asked, or have clearly had enough of trying. Says `next`, `ready` or `over`.
    step(dt) {
      age += dt;
      look -= dt;
      if (look <= 0 && (at === 1 || at === 4)) { look = 0.6; spot = puddle(); }
      // What you soak up is counted from your lowest, since shots on the way cost you some.
      from.held = Math.min(from.held, heart(0, HEART.held));
      if (age < 0.5 || !(steps[at].done() || (at > 2 && age > PATIENCE))) return '';
      if (steps[at].last) return 'over';
      go(at + 1);
      return steps[at].last ? 'ready' : 'next';
    },
  };
}
