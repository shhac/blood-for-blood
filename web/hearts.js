// Everyone's heart, with its aim, its clot and the streaks of its run-up.
import { CENTRIFUGE, PROBOSCIS, span, TEETH, TWIN } from './run.js';
import { calm, pen } from './page.js';
import { blood, heart, HEART, HEART_SHOT, inVessel, jaw, MATCH, match, PAYS, PLAYING, sides, world } from './match.js';
import { felt, game, run } from './state.js';
import { dpr, lean, toScreen, turnIn, turnOut, view } from './camera.js';
import { outlined, portraits, sign } from './art.js';

const BEND = 1.15; // The same as BEND in ../duel/currents.blood.
export const SHOTS = [
  { color: '#a79c96', icon: 'miss' },
  { color: '#ff9c98', icon: 'shield' },
  { color: '#ffc65a', icon: 'burst' },
  { color: '#ffc65a', icon: 'heart' },
  { color: '#ffb9b4', icon: 'gift' },
];

function drawAim(p, x, y, ax, ay, charge) {
  const u = view.scale, hx = heart(p, HEART.x), hy = heart(p, HEART.y), [wx, wy] = turnIn(ax, ay);
  const shot = p === 0 ? SHOTS[match(MATCH.shot)] : null, good = p === 0 && (match(MATCH.shot) === PAYS || match(MATCH.shot) === HEART_SHOT);
  const color = shot ? shot.color : sides[p].light;
  // Your line stops where the forecast says the jet will. The rival's just shows where it's aiming.
  const reach = p === 0 ? match(MATCH.depth) : (215 + 175 * charge) * (0.5 + 0.4 * charge) * 0.72;
  const bites = !game.demo && (p === 0 || p === TWIN) && run.gifts[TEETH] > 0 && !run.gifts[PROBOSCIS];
  const lunges = !game.demo && (p === 0 || p === TWIN) && run.gifts[PROBOSCIS] > 0, bends = run.vessel === CENTRIFUGE && !lunges;
  // Teeth point the way they've turned to, and their line starts at their tips.
  const from = bites ? jaw(p, 13) + 12 : 14, [fx, fy] = bites ? [jaw(p, 0), jaw(p, 1)] : [wx, wy];
  if (bites) [ax, ay] = turnOut(fx, fy);
  let end = from, at = [x + ax * end * u, y + ay * end * u], way = [ax, ay];
  for (let d = from; d < Math.max(reach, bites ? 0 : 20); d += good ? 6 : 7) {
    // In the Centrifuge the whole line curves with the spin, as the shot will. With a bloodhound it bends to its mark.
    const k = Math.min((0.7 * d) / (215 + 175 * charge), 0.9), a = bites ? 0 : p === 0 ? blood.duel_swerve(world, d) : bends ? BEND * match(MATCH.swing) * (k + k * k / 2 + k ** 3 / 3) / 1.4 : 0;
    const [bx, by] = lean(fx, fy, a), [px, py] = toScreen(hx + bx * d, hy + by * d);
    if (!inVessel(hx + bx * d, hy + by * d)) break;
    end = d;
    at = [px, py];
    way = turnOut(bx, by);
    pen.globalAlpha = p === 0 ? 1 : (1 - d / reach) * 0.95;
    pen.fillStyle = color;
    pen.strokeStyle = '#1b0d10';
    pen.lineWidth = u * 0.4;
    pen.beginPath();
    pen.arc(px, py, u * (good ? 1.7 : 0.85 + charge * 0.4), 0, 7);
    pen.stroke();
    pen.fill();
  }
  pen.globalAlpha = 1;
  if (shot) {
    const beat = good && !calm.matches ? 1 + Math.sin(performance.now() / 70) * 0.09 : 1;
    sign(shot.icon, at[0] + way[0] * 9 * u, at[1] + way[1] * 9 * u, Math.max(u * 5, 9 * dpr) * beat, color);
  }
  if (p === 0 && match(MATCH.nose)) drawScent(match(MATCH.nose) - 1, color, charge);
  const r = u * 13;
  pen.lineCap = 'butt';
  pen.lineWidth = u * 2.3;
  pen.strokeStyle = 'rgb(10 5 8 / .6)';
  pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.stroke();
  pen.lineWidth = u * 1.7;
  pen.strokeStyle = color;
  pen.beginPath(); pen.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); pen.stroke();
}
/// The bloodhound's mark: threads of scent curling in round the heart your shot will bend towards.
function drawScent(q, color, charge) {
  const u = view.scale, now = calm.matches ? 0 : performance.now() / 1000, [x, y] = toScreen(heart(q, HEART.x), heart(q, HEART.y));
  pen.lineCap = 'round';
  for (const [wide, c] of [[2.6, 'rgb(20 6 10 / .6)'], [1.3, color]]) {
    pen.strokeStyle = c;
    pen.lineWidth = u * wide;
    for (let k = 0; k < 3; k++) {
      pen.beginPath();
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, a = k * 2.094 + now * 1.8 + t * 1.7, r = u * (19 - 6.5 * t - 2.5 * charge);
        pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      pen.stroke();
    }
  }
}
/// Holding fewer than this, a heart cracks. Rivals in a crowd start with less, so for them it's lower.
export const WEAK = 170;
export function drawHeart(p, back) {
  if (!heart(p, HEART.active) || (p > 0 && p !== TWIN && game.conquered >= 0)) return;
  if (p === 0 && game.tucked <= 0) return;
  const u = view.scale, charge = heart(p, HEART.charge), held = heart(p, HEART.held), now = performance.now();
  const vx = heart(p, HEART.vx), vy = heart(p, HEART.vy);
  const [x, y] = toScreen(heart(p, HEART.x) - vx * back, heart(p, HEART.y) - vy * back);
  let [ax, ay] = turnOut(heart(p, HEART.aimX), heart(p, HEART.aimY));
  const a = Math.hypot(ax, ay) || 1;
  drawRush(p, x, y);
  if (charge > 0) drawAim(p, x, y, ax / a, ay / a, charge);
  drawClot(p, x, y);
  // Below this, a heart is close to being drained: it cracks, shakes and shows what's left.
  const failing = Math.min(1, Math.max(0, (WEAK - held) / 50));
  if (failing > 0 && charge <= 0 && game.tucked >= 1 && game.intro <= 0 && match(MATCH.phase) === PLAYING) {
    const left = Math.max(0, (held - 12) / (WEAK - 12));
    pen.lineCap = 'round';
    pen.lineWidth = u * 1.7;
    pen.globalAlpha = failing;
    pen.strokeStyle = 'rgb(10 5 8 / .6)';
    pen.beginPath(); pen.arc(x, y, u * 13, 0, 7); pen.stroke();
    pen.strokeStyle = sides[p].ring;
    pen.beginPath(); pen.arc(x, y, u * 13, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); pen.stroke();
    pen.globalAlpha = 1;
  }
  const throb = felt.pulse * (0.07 + (felt.fear[p] || 0) * 0.10);
  const tremble = calm.matches ? 0 : (charge >= 1 ? 0.4 : 0) + failing * 0.45;
  const size = Math.max(u * 19, 30 * dpr) * (1 + throb - charge * 0.12) * (p === TWIN ? 0.86 : p ? 1 : game.tucked);
  pen.save();
  pen.translate(x + Math.sin(now / 15 + p) * u * tremble, y + Math.cos(now / 19) * u * tremble * 0.6);
  pen.rotate(Math.max(-0.35, Math.min(0.35, turnOut(vx, vy)[0] * 0.0025)));
  // A soft dark halo lifts the heart off its own blood.
  const halo = pen.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.68);
  halo.addColorStop(0, sides[p].halo);
  halo.addColorStop(1, 'rgb(0 0 0 / 0)');
  pen.fillStyle = halo;
  pen.beginPath(); pen.arc(0, 0, size * 0.68, 0, 7); pen.fill();
  for (const [img, alpha] of [[portraits(p)[0], 1], [portraits(p)[1], failing]]) {
    if (alpha <= 0 || !img.complete || !img.naturalWidth) continue;
    pen.globalAlpha = alpha;
    pen.drawImage(img, -size / 2, -size / 2, size, size);
  }
  if (heart(p, HEART.clashWait) > 0.75) {
    pen.globalAlpha = 0.6;
    pen.globalCompositeOperation = 'lighter';
    pen.drawImage(portraits(p)[0], -size / 2, -size / 2, size, size);
  }
  pen.restore();
  if (p === 0 && !game.demo && charge <= 0) {
    // This one is you, all match long.
    const top = y - size * 0.72 - (calm.matches ? 0 : Math.abs(Math.sin(now / 330)) * u * 1.6), s = Math.max(u * 2.7, 5 * dpr);
    outlined(() => { pen.moveTo(x - s, top - s * 0.9); pen.lineTo(x + s, top - s * 0.9); pen.lineTo(x, top + s * 0.3); pen.closePath(); }, { color: '#fff1dc', solid: true }, s);
  }
}
/// Blood setting round a heart that holds still: plates that grow until they meet.
function drawClot(p, x, y) {
  const clot = heart(p, HEART.clot), u = view.scale;
  if (clot < 0.08 || match(MATCH.phase) !== PLAYING) return;
  const r = u * (17.5 - clot), span = (Math.PI / 3) * (0.2 + 0.68 * clot);
  pen.lineCap = 'butt';
  for (const [w, c] of [[2.6, 'rgb(20 8 10 / .7)'], [1.5, sides[p].light]]) {
    pen.lineWidth = u * w;
    pen.strokeStyle = c;
    pen.globalAlpha = 0.25 + 0.65 * clot;
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + (1 - clot) * 0.7; pen.beginPath(); pen.arc(x, y, r, a - span / 2, a + span / 2); pen.stroke(); }
  }
  // A crust shows as a gold shell round the clot.
  if (heart(p, HEART.crust)) for (const [w, c] of [[3, 'rgb(20 8 10 / .7)'], [1.7, '#ffc65a']]) {
    pen.lineWidth = u * w;
    pen.strokeStyle = c;
    pen.globalAlpha = 0.8 + 0.2 * Math.sin(performance.now() / 160);
    pen.beginPath(); pen.arc(x, y, u * 20.5, 0, 7); pen.stroke();
  }
  pen.globalAlpha = 1;
}
/// Streaks behind a heart with enough of a run-up to smash whoever it hits.
function drawRush(p, x, y) {
  const rush = (heart(p, HEART.rush) - 0.35) / 0.65, u = view.scale;
  const [vx, vy] = turnOut(heart(p, HEART.vx), heart(p, HEART.vy)), v = Math.hypot(vx, vy);
  if (rush <= 0 || v < 1) return;
  const ux = vx / v, uy = vy / v;
  pen.lineCap = 'round';
  for (const [w, c] of [[2.4, 'rgb(20 8 10 / .55)'], [1.2, sides[p].light]]) {
    pen.strokeStyle = c;
    pen.lineWidth = u * w;
    pen.globalAlpha = 0.85 * rush;
    pen.beginPath();
    for (const [off, long] of [[0, 1], [-6, 0.62], [6, 0.62]]) {
      const from = 13 - Math.abs(off) * 0.3, to = from + 15 * long * rush;
      pen.moveTo(x - (ux * from - uy * off) * u, y - (uy * from + ux * off) * u);
      pen.lineTo(x - (ux * to - uy * off) * u, y - (uy * to + ux * off) * u);
    }
    pen.stroke();
  }
  pen.globalAlpha = 1;
}
