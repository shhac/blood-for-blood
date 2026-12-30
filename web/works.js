// The parts of the vessel that move and the powers you carry, as the renderer wants them.
import { HEIGHT, WIDTH } from './shaders.js';
import { ACID, ARTERY, BACKDRAFT, DRAIN, isSite, PROBOSCIS, SYRINGE, TEETH, TWIN } from './run.js';
import { calm } from './page.js';
import { blood, heart, HEART, jaw, MATCH, match, PLAYING, RESTING, sides, TIPPING, twinned, world } from './match.js';
import { felt, game, run, site } from './state.js';
import { armWay, lean, view } from './camera.js';
import { veins } from './tubes.js';

/// The teeth: seven fangs that rise out of the edge of your blood on the side you're aiming, for the
/// renderer to light. They draw back and spread as you charge, reach out as they snap, and close together
/// red as they bite.
const FANG_APART = 0.21; // The same as APART in ../duel/teeth.blood, and WIDER below.
const FANG_LONG = [10, 13, 20, 11.5, 20, 13, 10], FANG_WIDE = [2, 2.3, 3.1, 2.1, 3.1, 2.3, 2], bloodied = { 0: -9, [TWIN]: -9 };
function teeth(back) {
  const out = { fangs: [], looks: [], mouths: [] }, n = game.demo ? 0 : run.gifts[TEETH], phase = match(MATCH.phase), now = performance.now() / 1000;
  if (!n || (phase !== PLAYING && phase !== RESTING)) return out;
  for (const p of [0, TWIN]) {
    if (!heart(p, HEART.active)) continue;
    const hx = heart(p, HEART.x) - heart(p, HEART.vx) * back, hy = heart(p, HEART.y) - heart(p, HEART.vy) * back;
    const charge = heart(p, HEART.charge), snap = jaw(p, 2) / 0.45, bit = jaw(p, 3), apart = FANG_APART * (n > 1 ? 1.25 : 1);
    if (bit > 0.9) bloodied[p] = now;
    const red = Math.max(0, 1 - (now - bloodied[p]) / 1.8), chew = jaw(p, 4) && !calm.matches ? Math.sin(now * 18) * 0.06 : 0;
    let wide = 0;
    for (let k = 0; k < 7; k++) {
      const [wx, wy] = lean(jaw(p, 0), jaw(p, 1), (k - 3) * apart), r = jaw(p, 10 + k) - 3 - 1.5 * charge + 4 * snap * snap, side = Math.sign(k - 3);
      // One shrinks back where a wall is in its way.
      const room = Math.min(1, Math.max(0, -blood.duel_wall(world, hx + wx * (r + 11), hy + wy * (r + 11)) / 6 + 0.35));
      const long = room < 0.15 ? 0 : (FANG_LONG[k] + (n > 1 ? 1.5 : 0) + 2 - 1.5 * charge + 5 * snap * snap + 2 * bit) * room;
      const [tx, ty] = lean(wx, wy, (k - 3) * (0.10 * charge - 0.17 * bit) - side * 0.08 + chew * (k % 2 ? 1 : -1));
      out.fangs.push(hx + wx * r, hy + wy * r, hx + wx * r + tx * long, hy + wy * r + ty * long);
      out.looks.push(FANG_WIDE[k], side * 0.07, red);
      wide = Math.max(wide, r + long);
    }
    out.mouths.push(hx, hy, wide + 6);
  }
  return out;
}
/// Your acid, for the renderer. Each puddle shrinks away as it runs out.
function puddles() {
  if (game.demo || !run.gifts[ACID]) return [];
  const out = [];
  for (let k = 0; k < 48; k++) {
    const left = blood.duel_puddle(world, k, 3);
    if (left > 0) out.push(blood.duel_puddle(world, k, 0), blood.duel_puddle(world, k, 1), blood.duel_puddle(world, k, 2) * Math.min(1, 0.25 + left * 0.6));
  }
  return out;
}
/// The parts of the vessel that move, for the renderer.
export function works(back, dt) {
  const list = (n, count, get) => Array.from({ length: n }, (_, i) => Array.from({ length: count }, (_, f) => get(world, i, f)));
  const gates = list(match(MATCH.gates), 5, blood.duel_gate), turned = match(MATCH.turned), drains = list(match(MATCH.holes), 3, blood.duel_hole).flat(), needle = match(MATCH.needle);
  return {
    drum: [0, 1, 2].flatMap((k) => [Math.cos(turned + k * 2.0943951), Math.sin(turned + k * 2.0943951)]),
    holes: run.vessel === DRAIN ? [WIDTH / 2, HEIGHT / 2, 7.4] : run.vessel === SYRINGE && !(view.turned && match(MATCH.phase) === TIPPING) ? [WIDTH / 2 + needle * 144, HEIGHT / 2, 5] : drains,
    plunger: [match(MATCH.press), needle],
    warned: [...armWay(match(MATCH.arm)), match(MATCH.warn)], flushed: [...armWay(match(MATCH.flushing)), match(MATCH.surge)],
    dye: sides[0].kind, glory: felt.glory, thick: run.thick && !game.demo ? 1 : 0, callus: [felt.shell, twinned() ? felt.twinShell : -1], vessel: run.vessel, squeeze: match(MATCH.squeeze), spin: turned, down: view.turned ? [-1, 0] : [0, 1],
    acid: puddles(), teeth: teeth(back), veins: veins(back, dt), ember: run.gifts[BACKDRAFT] && !game.demo ? 1 : 0, collars: run.gifts[PROBOSCIS] > 1 ? 1 : 0,
    places: isSite(run.vessel) && !game.demo ? site.places() : [], rush: [felt.ran += match(MATCH.rushing) * dt * (run.vessel === ARTERY ? 1 : 0), Math.min(1, match(MATCH.rushing) / 178)],
    pipes: list(match(MATCH.pipes), 4, blood.duel_pipe).flat(), gates: gates.flatMap((g) => g.slice(0, 4)), gap: gates.map((g) => g[4]),
  };
}
