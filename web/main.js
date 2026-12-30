// Runs the match: input in, 60 fixed steps a second through the Blood module, pictures and sound out.
// All the rules live in ../duel/*.blood.
import { makeRenderer } from './render.js';
import { fontReady } from './title.js';
import { CRADLE, DISH, HEART_VESSEL, isSite, SKIN } from './run.js';
import { $, calm, liquid, query, sound, STEP } from './page.js';
import { blood, drops, heart, HEART, land, living, load, MATCH, match, plain, PLAYING, sides, TIPPING, tube, views, world } from './match.js';
import { felt, game, run, screen, show } from './state.js';
import { base, camera, follow, inSight, keepPace, turnIn, view } from './camera.js';
import { prefs } from './settings.js';
import { buzz, readInput } from './input.js';
import { teach } from './hints.js';
import { splashes } from './gore.js';
import { works } from './works.js';
import { fall, feel, heartbeat, seen } from './feel.js';
import { drawMarks } from './marks.js';
import { hud } from './hud.js';
import { resize, title } from './layout.js';
import { body, reset } from './rounds.js';
import { between, rest, slide } from './between.js';
import { begin, endPractice, finish } from './flow.js';
import { padMenus } from './menus.js';

let owed = 0;
/// The last duel is won, so every drop in the Heart turns to yours, spreading out from you.
function conquer() {
  game.conquered += STEP * (camera.roams ? 280 : 130);
  const [x, y, , , , owner] = views(), hx = heart(0, HEART.x), hy = heart(0, HEART.y);
  for (let i = 0; i < drops; i++) if (owner[i] < 5 && owner[i] !== 1 && Math.hypot(x[i] - hx, y[i] - hy) < game.conquered) owner[i] = 1;
}
/// You've done what practice asked, or all of it.
function cheer(news) {
  if (news === 'over') { endPractice(); return; }
  if (!news) return;
  splashes.push({ x: heart(0, HEART.x), y: heart(0, HEART.y), age: 0 });
  if (news === 'ready') sound.bell(true); else sound.good();
  buzz(20);
}
function step() {
  if (screen === 'play' && !game.demo) {
    if (game.intro > 0) {
      game.intro -= STEP;
      // You're still coming out of the needle.
      if (match(MATCH.parked) && game.intro < 1.7) { blood.duel_input(world, 0, 0, 1, 0, 0); blood.duel_frame(world); game.intro = Math.max(game.intro, 0.75); }
      return;
    }
    if (game.drawing) { if (game.drawing >= 2) { const x = heart(0, HEART.x), y = heart(0, HEART.y); blood.duel_draw_up(world, x, y); } blood.duel_frame(world); return; }
    const i = window.duel?.pilot?.() ?? readInput();
    blood.duel_input(world, i.ix, i.iy, i.ax, i.ay, i.fire);
    cheer(teach(i, seen.fired));
  }
  if (screen === 'pour') { between(); return; }
  if (screen === 'room') { rest(); return; }
  game.ruleAge += STEP;
  if (screen === 'play' && !game.demo && match(MATCH.phase) === PLAYING) run.did.seconds += STEP;
  blood.duel_frame(world);
  feel();
  if (game.conquered >= 0) conquer();
  if (match(MATCH.phase) === PLAYING) return;
  if (game.demo) { reset(true, false); return; }
  if (screen !== 'play') return;
  if (game.outro === 0) {
    const won = match(MATCH.winner) === 1, last = won && run.vessel === HEART_VESSEL;
    game.outro = last ? 1.6 : won ? (isSite(run.vessel) ? 0.45 : 0.8) : 1.6;
    if (last) { game.conquered = 0; felt.beatAt = 1; document.body.classList.add('won'); for (const p of living()) fall(p); }
    // However close it was, your heart settles as soon as you've won.
    else if (won) { felt.fear[0] = 0; felt.beatAt = 1.05; }
    felt.trauma = 0.6;
    sound.charging(0);
    sound.bell(match(MATCH.winner) === 1);
  }
  game.outro -= STEP;
  if (game.outro <= 0) { game.outro = 0; finish(); }
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - game.clock) / 1000, 0.1);
  keepPace((now - game.clock) / 1000, resize);
  game.clock = now;
  padMenus();
  const still = screen === 'paused';
  if (!still) {
    if (felt.freeze > 0) felt.freeze -= dt;
    // The last moments of a round play out in slow motion.
    else owed = Math.min(owed + dt * (game.outro > 0 ? 0.35 : 1), STEP * 4);
    while (owed >= STEP) { owed -= STEP; if (!(screen === 'title' && calm.matches)) step(); }
    heartbeat(dt);
    body.step(dt);
    felt.trauma = Math.max(0, felt.trauma - dt * 1.7);
    felt.flash = Math.max(0, felt.flash - dt * 5);
  }
  // A practice match plays under the title. The title wells up on arrival and drains away when a duel starts.
  title.amount = Math.min(1, Math.max(0, title.amount + (screen === 'title' ? dt / 1.3 : -dt / 0.55)));
  const back = STEP - Math.min(owed, STEP);
  // On the pause screen it only shakes to show you what the slider does.
  if (still) felt.trauma = Math.max(0, felt.trauma - dt * 1.7);
  const shake = calm.matches ? 0 : felt.trauma * felt.trauma * view.scale * 5 * (game.demo ? 0.3 : 1) * prefs.shake / 100;
  follow(still ? 0 : dt);
  const [across, down] = slide(still ? 0 : dt);
  view.x = base.x + Math.sin(now * 0.071) * shake + across;
  view.y = base.y + Math.sin(now * 0.093 + 2) * shake + down;
  view.tilt = run.vessel === CRADLE && !calm.matches && match(MATCH.phase) !== TIPPING ? match(MATCH.swing) * 0.055 : 0;
  view.light = turnIn(-0.65, -0.76);
  view.seen = camera.roams ? inSight(14) : null;
  if (camera.roams) { const [x, y, w, h] = inSight(0); blood.duel_view(world, x + w / 2, y + h / 2, w / 2, h / 2); }
  const onTitle = screen === 'title', beating = calm.matches ? 0 : 0.34;
  const amount = calm.matches ? +onTitle : 1 - (1 - title.amount) ** 2;
  const rings = sides.flatMap((_, p) => [heart(p, HEART.x), heart(p, HEART.y), felt.sinceBeat, heart(p, HEART.active) * beating]);
  game.renderer.draw(views(), back, view, calm.matches || onTitle ? 0 : felt.flash, still || felt.freeze > 0, rings, {
    amount, veil: 0.7 * (onTitle ? amount : amount ** 4), draining: !onTitle, time: calm.matches ? 0 : now / 1000,
    hearts: title.page.hearts.flatMap((at) => [...at, felt.sinceBeat, beating]),
  }, works(back, still || felt.freeze > 0 ? 0 : dt));
  drawMarks(back, still ? 0 : dt);
  hud();
}

try {
  game.renderer = makeRenderer(liquid);
  if (!game.renderer) throw plain('This game needs WebGL 2. Turn on hardware acceleration or try another browser.');
  // The heart on the loading screen fills as each of these comes in. How long a shader takes is anyone's guess.
  const parts = 9;
  let had = 0;
  const tick = () => { $('loading').style.setProperty('--full', Math.min(1, ++had / parts)); };
  tick();
  await Promise.all([load().then(tick), fontReady().then(tick), game.renderer.load(run.vessel, tick)]);
  document.body.classList.add('inked');
  addEventListener('resize', resize);
  resize();
  reset(true, false);
  if (query.has('body')) body.fetch();
  show('title');
  // What either mode needs first, then all the rest once you've picked one.
  game.renderer.want([SKIN, DISH]);
  $(query.has('body') ? 'heal' : 'start').focus({ preventScroll: true });
  // For tests and for poking at the match from the console. Set `duel.pilot` to a function to steer with it.
  window.duel = { heart, match, tube, vein: (n, f) => blood.duel_vein(world, n, f), stitch: (s, f) => blood.duel_stitch(world, s, f), shard: (s, f) => blood.duel_shard(world, s, f), wired: (s) => blood.duel_wired(world, s), germ: (g, f) => blood.duel_germ(world, g, f), land: () => land, HEART, MATCH, views, begin, slot: () => run, run: (n) => { while (n-- > 0) step(); }, get screen() { return screen; } };
  game.clock = performance.now();
  requestAnimationFrame(loop);
} catch (e) {
  show('title');
  document.querySelector('#title .pitch').textContent = e.plain ? e.message : 'The duel couldn’t load. Refresh the page to try again.';
  console.error(e);
  document.querySelector('.modes').hidden = true;
}
