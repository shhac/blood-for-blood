// The two jars in the dish, and what's left of one once you've broken it.
import { DISH } from './run.js';
import { calm, pen } from './page.js';
import { blood, heart, HEART, world } from './match.js';
import { game, run } from './state.js';
import { toScreen, view } from './camera.js';
import { JAR, RELICS } from './art.js';
import { seen } from './feel.js';

/// Bits of a broken jar, thrown out from where it stood.
export const shards = [];
const rattled = [0, 0];
/// What was inside hangs in the air for a moment, then goes to your heart.
function drawPrize() {
  const u = view.scale;
  const [hx, hy] = toScreen(heart(0, HEART.x), heart(0, HEART.y)), [jx, jy] = toScreen(game.prize.x, game.prize.y), go = Math.min(1, Math.max(0, (game.prize.age - 0.75) / 0.45)), ease = go * go * (3 - 2 * go);
  if (go >= 1) return;
  const grow = Math.min(1, game.prize.age / 0.22), size = u * 34 * (1 + 0.35 * Math.sin(grow * Math.PI)) * grow * (1 - 0.6 * ease), x = jx + (hx - jx) * ease, y = jy - u * 6 * (1 - ease) + (hy - jy) * ease;
  const glow = pen.createRadialGradient(x, y, 0, x, y, size);
  glow.addColorStop(0, 'rgb(255 214 120 / .85)');
  glow.addColorStop(1, 'rgb(255 190 80 / 0)');
  pen.fillStyle = glow;
  pen.fillRect(x - size, y - size, size * 2, size * 2);
  const relic = RELICS[game.prize.kind];
  if (relic.naturalWidth) pen.drawImage(relic, x - size / 2, y - size / 2, size, size);
}
/// The two jars, with what's in them showing through the glass.
export function drawJars(dt) {
  if (run.vessel !== DISH) return;
  const u = view.scale, now = performance.now(), fade = game.prize ? Math.max(0, 1 - game.prize.age / 0.5) : 1;
  for (const k of [0, 1]) {
    const hurt = blood.duel_jar(world, k, 3), [x, y] = toScreen(blood.duel_jar(world, k, 0), blood.duel_jar(world, k, 1)), size = u * 46;
    if (game.prize && (game.prize.k === k || fade <= 0)) continue;
    pen.save();
    pen.globalAlpha = fade;
    const shade = pen.createRadialGradient(x + u * 4, y + u * 9, u * 6, x + u * 4, y + u * 9, u * 26);
    shade.addColorStop(0, 'rgb(40 8 10 / .55)');
    shade.addColorStop(1, 'rgb(40 8 10 / 0)');
    pen.fillStyle = shade;
    pen.fillRect(x - u * 30, y - u * 30, u * 64, u * 70);
    const shiver = Math.max(0, hurt - (seen.hurtBefore?.[k] ?? 0)) > 0 ? 1 : 0;
    rattled[k] = Math.max(shiver, rattled[k] - dt * 4);
    pen.translate(x + Math.sin(now / 16) * u * 1.4 * rattled[k], y - u * 2);
    pen.rotate(Math.sin(now / 21) * 0.06 * rattled[k] + (game.prize ? game.prize.age * 0.2 : 0));
    if (JAR.naturalWidth) pen.drawImage(JAR, -size / 2, -size / 2, size, size);
    else { pen.fillStyle = '#efe6da'; pen.beginPath(); pen.arc(0, size * 0.03, size * 0.38, 0, 7); pen.fill(); pen.fillStyle = '#3a0208'; pen.beginPath(); pen.arc(0, size * 0.02, size * 0.21, 0, 7); pen.fill(); }
    const relic = RELICS[run.jars[k]], bob = calm.matches ? 0 : Math.sin(now / 520 + k * 2) * u * 0.8, r = size * 0.36;
    if (relic?.naturalWidth) pen.drawImage(relic, -r / 2 - size * 0.008, -r / 2 + size * 0.022 + bob, r, r);
    // Every knock leaves a crack.
    if (hurt > 0.02) {
      pen.lineCap = pen.lineJoin = 'round';
      for (const [w, c] of [[1.1, '#5a0a12'], [0.45, '#ff5a5a']]) {
        pen.strokeStyle = c;
        pen.lineWidth = u * w;
        pen.beginPath();
        for (let i = 0; i < 5; i++) {
          let a = i * 1.257 + 0.6 + k, cx = Math.cos(a) * size * 0.23, cy = Math.sin(a) * size * 0.23 + size * 0.02;
          pen.moveTo(cx, cy);
          for (let j = 0; j < Math.ceil(hurt * 4); j++) { a += (j % 2 ? 0.7 : -0.6); cx += Math.cos(a) * size * 0.05; cy += Math.sin(a) * size * 0.05; pen.lineTo(cx, cy); }
        }
        pen.stroke();
      }
    }
    pen.restore();
    (seen.hurtBefore ??= [0, 0])[k] = hurt;
  }
  if (game.prize) drawPrize();
}
/// Somewhere on the jar's picture to cut a piece from: mostly china, with a little of the dark glass.
export function chip() {
  for (let n = 0; ; n++) {
    const cx = 0.5 + Math.random() * 2.2, cy = 0.9 + Math.random() * 1.9;
    if (n > 20 || Math.hypot(cx + 0.5 - 1.97, cy + 0.5 - 2.09) > 1.15 || Math.random() < 0.04) return { cx, cy };
  }
}
/// Pieces of the jar, cut out of its picture, tumbling away.
export function drawShards(dt) {
  const u = view.scale, cut = JAR.naturalWidth / 4;
  for (const s of shards) {
    s.age += dt;
    const t = s.age / 0.9;
    if (t >= 1 || !cut) continue;
    const [x, y] = toScreen(s.x, s.y), out = (1 - Math.exp(-s.age * 4.5)) * s.far * u, r = u * 12 * s.size;
    pen.save();
    pen.globalAlpha = Math.min(1, (1 - t) * 2.5);
    pen.translate(x + Math.cos(s.way) * out, y + Math.sin(s.way) * out + t * t * u * 6);
    pen.rotate(s.turn * s.age * 7 + s.way);
    pen.beginPath();
    pen.moveTo(-r * 0.5, -r * 0.35); pen.lineTo(r * 0.25, -r * 0.5); pen.lineTo(r * 0.5, r * 0.15); pen.lineTo(-r * 0.1, r * 0.5);
    pen.closePath();
    pen.clip();
    pen.drawImage(JAR, s.cx * cut, s.cy * cut, cut, cut, -r / 2, -r / 2, r, r);
    pen.restore();
  }
  while (shards[0]?.age > 0.9) shards.shift();
}
