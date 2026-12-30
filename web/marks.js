// Everything drawn on top of the liquid.
import { isSite, STAR, TWIN } from './run.js';
import { calm, marks, pen, touchy } from './page.js';
import { HEART, heart, land, living, MATCH, match, PLAYING, rivals, sides } from './match.js';
import { felt, game, live, run, screen, site } from './state.js';
import { armWay, camera, dpr, onScreen, toScreen, view } from './camera.js';
import { mouse, sticks } from './input.js';
import { lesson, practice } from './hints.js';
import { splashes } from './gore.js';
import { portraits, sign } from './art.js';
import { drawHeart, SHOTS } from './hearts.js';
import { fallen, floats, seen } from './feel.js';
import { drawJars, drawShards } from './jars.js';

/// A blur at the edge of the screen for each rival that's past it: which way, whose, and how close. It
/// throbs with their heart and flares when they're charging.
function drawEdges() {
  if (!camera.roams || match(MATCH.phase) !== PLAYING || game.conquered >= 0) return;
  const W = marks.width, H = marks.height, short = Math.min(W, H), { midX, midY, top } = camera;
  for (const p of living()) {
    if (onScreen(p)) continue;
    const [x, y] = toScreen(heart(p, HEART.x), heart(p, HEART.y)), dx = x - midX, dy = y - midY;
    const near = Math.max(0, Math.min(1, 1.2 - Math.hypot(dx, dy) / view.scale / 330)), charge = heart(p, HEART.charge);
    // Where the line from the middle of the screen to them crosses its edge.
    const k = Math.min(dx > 0 ? (W - midX) / dx : dx < 0 ? -midX / dx : 9, dy > 0 ? (H - midY) / dy : dy < 0 ? (top - midY) / dy : 9);
    const ex = midX + dx * k, ey = midY + dy * k, r = short * (0.16 + 0.17 * near + 0.05 * charge) * (1 + felt.pulse * 0.10);
    const glow = pen.createRadialGradient(ex, ey, 0, ex, ey, r), [a, b, c] = sides[p].edge;
    for (const [at, alpha] of [[0, 0.95], [0.25, 0.70], [0.55, 0.26], [1, 0]]) glow.addColorStop(at, `rgb(${a} ${b} ${c} / ${Math.min(1, alpha * (0.6 + 0.4 * near + 0.3 * charge))})`);
    pen.fillStyle = glow;
    pen.fillRect(ex - r, ey - r, r * 2, r * 2);
  }
}
/// A gold glow at the edge of the screen when an arm you can't see is about to flush.
function drawWarning() {
  const warn = match(MATCH.warn);
  if (run.vessel !== STAR || warn <= 0 || match(MATCH.phase) !== PLAYING) return;
  const [wx, wy] = armWay(match(MATCH.arm)), [x, y] = toScreen(land.wide / 2 + wx * 160, land.high / 2 + wy * 160), { midX, midY, top } = camera;
  const W = marks.width, H = marks.height;
  if (x > 0 && y > top && x < W && y < H) return;
  const dx = x - midX, dy = y - midY, k = Math.min(dx > 0 ? (W - midX) / dx : dx < 0 ? -midX / dx : 9, dy > 0 ? (H - midY) / dy : dy < 0 ? (top - midY) / dy : 9);
  const ex = midX + dx * k, ey = midY + dy * k, r = Math.min(W, H) * 0.2 * (0.8 + 0.2 * Math.sin(performance.now() / 60)), glow = pen.createRadialGradient(ex, ey, 0, ex, ey, r);
  glow.addColorStop(0, `rgb(255 190 70 / ${0.75 * warn})`);
  glow.addColorStop(1, 'rgb(255 190 70 / 0)');
  pen.fillStyle = glow;
  pen.fillRect(ex - r, ey - r, r * 2, r * 2);
}
/// Where the practice round wants you: a gold ring, with another closing in on it.
function drawGoal() {
  const at = screen === 'play' && run.practice && game.intro <= 0 && practice.mark();
  if (!at) return;
  const u = view.scale, [x, y] = toScreen(...at), t = calm.matches ? 1 : (performance.now() / 1100) % 1, r = Math.max(u * 15, 24 * dpr);
  for (const [size, wide, seen] of [[r, 3, 1], [r * (1.75 - 0.75 * t), 2, t * 0.9]]) {
    pen.globalAlpha = seen;
    pen.beginPath();
    pen.arc(x, y, size, 0, 7);
    pen.lineWidth = (wide + 3) * dpr;
    pen.strokeStyle = 'rgb(40 8 12 / .55)';
    pen.stroke();
    pen.lineWidth = wide * dpr;
    pen.strokeStyle = '#ffc65a';
    pen.stroke();
  }
  pen.globalAlpha = 1;
}
/// Before the round starts, everything goes dark except your heart.
function spotlight() {
  if (game.demo || game.intro <= 0.6 || run.stage > 0) return;
  const u = view.scale, [x, y] = toScreen(heart(0, HEART.x), heart(0, HEART.y)), k = Math.min(1, (game.intro - 0.6) / 0.25);
  const shade = pen.createRadialGradient(x, y, u * 36, x, y, u * 62);
  shade.addColorStop(0, 'rgb(12 5 7 / 0)');
  shade.addColorStop(1, `rgb(12 5 7 / ${0.84 * k})`);
  pen.fillStyle = shade;
  pen.fillRect(0, 0, marks.width, marks.height);
  pen.globalAlpha = k;
  const size = Math.max(u * 24, 40 * dpr);
  pen.font = `italic 700 ${size}px "Bodoni Moda", Georgia, serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#fff1dc';
  pen.fillText('You', x, y - u * 46 - size * 0.3);
  pen.textBaseline = 'alphabetic';
  pen.globalAlpha = 1;
}
function drawPads() {
  if (!touchy.matches) return;
  const upright = view.turned, y = upright ? innerHeight - 72 : innerHeight * 0.68, now = performance.now();
  for (const [side, at, fresh] of [['left', upright ? 0.19 : 0.1, 0], ['right', upright ? 0.81 : 0.9, 1]]) {
    const s = sticks[side], cx = (s ? s.x0 : innerWidth * at) * dpr, cy = (s ? s.y0 : y) * dpr, r = 46 * dpr;
    // The pad you haven't used yet pulses and shows the move with a ghost thumb.
    const teaching = !s && (run.practice ? practice.at === fresh * 2 : lesson === fresh) && game.intro <= 0, wave = (Math.sin(now / 300) + 1) / 2;
    pen.globalAlpha = s ? 1 : teaching ? 0.7 + wave * 0.3 : 0.55;
    pen.lineWidth = 2 * dpr;
    pen.strokeStyle = teaching ? '#ffc65a' : 'rgb(239 230 218 / .75)';
    pen.fillStyle = 'rgb(19 10 11 / .45)';
    pen.beginPath(); pen.arc(cx, cy, r, 0, 7); pen.fill(); pen.stroke();
    const d = s ? Math.min(Math.hypot(s.x, s.y), 46) * dpr : teaching && side === 'left' ? 20 * dpr * Math.sin(now / 420) : 0;
    const a = s ? Math.atan2(s.y, s.x) : 0, tx = cx + Math.cos(a) * d, ty = cy + Math.sin(a) * d;
    const thumb = (teaching && side === 'right' ? 17 + wave * 7 : 20) * dpr;
    if (side === 'right') {
      const charge = heart(0, HEART.charge);
      if (charge > 0) { pen.strokeStyle = SHOTS[match(MATCH.shot)].color; pen.lineWidth = 6 * dpr; pen.beginPath(); pen.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); pen.stroke(); }
    }
    pen.fillStyle = 'rgb(239 230 218 / .92)';
    pen.beginPath(); pen.arc(tx, ty, thumb, 0, 7); pen.fill();
    pen.strokeStyle = '#3a1218';
    pen.lineWidth = 2.2 * dpr;
    pen.lineCap = pen.lineJoin = 'round';
    const q = 9 * dpr;
    pen.beginPath();
    if (side === 'left') for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      pen.moveTo(tx, ty); pen.lineTo(tx + ex * q, ty + ey * q);
      pen.moveTo(tx + ex * q * 0.6 - ey * q * 0.35, ty + ey * q * 0.6 - ex * q * 0.35);
      pen.lineTo(tx + ex * q, ty + ey * q);
      pen.lineTo(tx + ex * q * 0.6 + ey * q * 0.35, ty + ey * q * 0.6 + ex * q * 0.35);
    } else {
      pen.arc(tx, ty, q * 0.6, 0, 7);
      for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { pen.moveTo(tx + ex * q * 0.6, ty + ey * q * 0.6); pen.lineTo(tx + ex * q * 1.15, ty + ey * q * 1.15); }
    }
    pen.stroke();
    pen.globalAlpha = 1;
  }
}
/// A charge that has been spoilt: its ring snaps into pieces.
function drawSnapped(dt) {
  const u = view.scale;
  for (const s of splashes) {
    s.age += dt;
    const t = s.age / 0.45, [x, y] = toScreen(s.x, s.y);
    if (t >= 1 || t < 0) continue;
    pen.globalAlpha = (1 - t) * 0.95;
    pen.lineCap = 'butt';
    if (s.broken) {
      pen.strokeStyle = '#ffd9d2';
      pen.lineWidth = u * 2 * (1 - t);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + t; pen.beginPath(); pen.arc(x, y, u * (13 + 15 * t), a, a + 0.6 * (1 - t)); pen.stroke(); }
    }
  }
  pen.globalAlpha = 1;
}
/// Hearts that are out, shrinking where they fell.
function drawFallen(dt) {
  const u = view.scale;
  for (const f of fallen) {
    f.age += dt;
    const t = f.age / 0.8, [x, y] = toScreen(f.x, f.y), size = Math.max(u * 19, 30 * dpr) * (1 - t * 0.55), img = portraits(f.p)[1];
    if (t >= 1 || !img.naturalWidth) continue;
    pen.globalAlpha = 1 - t * t;
    pen.save();
    pen.translate(x, y);
    pen.rotate(t * 0.5);
    pen.drawImage(img, -size / 2, -size / 2, size, size);
    pen.restore();
  }
  pen.globalAlpha = 1;
}
/// Numbers and signs on their way up.
function drawFloats(dt) {
  const u = view.scale, placed = [];
  for (const f of floats) {
    f.age += dt;
    const t = f.age / 1.2;
    if (t >= 1) continue;
    const [x, y0] = toScreen(f.x, f.y), size = Math.max(u * 10, 21 * dpr);
    // They rise clear of the heart, whichever way the basin is turned.
    let y = Math.max(view.y + size, y0 - u * (f.lift + (1 - (1 - t) ** 2) * 11) - (f.nudge ?? 0));
    const color = f.icon === 'burst' ? '#ffc65a' : f.icon ? '#d9ccc4' : f.p > 0 ? sides[f.p].light : f.good ? '#fff6ee' : '#ff7b7f';
    pen.globalAlpha = Math.min(1, (1 - t) * 2.2);
    pen.font = `italic 700 ${size}px "Bodoni Moda", Georgia, serif`;
    pen.textAlign = 'center';
    pen.lineJoin = 'round';
    pen.fillStyle = color;
    const wide = f.text ? pen.measureText(f.text).width : 0, shift = f.icon && f.text ? size * 0.5 : 0;
    // On a small screen they're big for the basin, so any that would print over another moves clear of it and stays clear.
    const half = wide / 2 + shift + size * 0.25, from = y;
    for (const q of placed) if (Math.abs(x - q.x) < half + q.half && Math.abs(y - q.y) < size * 0.92) y = q.y - size * 0.92 < view.y + size ? q.y + size * 0.92 : q.y - size * 0.92;
    f.nudge = Math.max(0, (f.nudge ?? 0) + from - y);
    placed.push({ x, y, half });
    if (f.icon) sign(f.icon, x - (f.text ? wide / 2 + size * 0.08 : 0), y - size * 0.32, size * 0.42, color);
    // A dark edge, then a thin one in the text's own colour to thicken Bodoni's hairlines.
    for (const [w, c] of [[0.24, '#130a0b'], [0.05, color]]) { pen.lineWidth = size * w; pen.strokeStyle = c; pen.strokeText(f.text, x + shift, y); }
    pen.fillText(f.text, x + shift, y);
  }
  pen.globalAlpha = 1;
}
/// The picture closing in on the hole you went down.
function drawHole() {
  const [x, y] = toScreen(...game.pan.hole), far = Math.hypot(marks.width, marks.height), t = Math.min(1, game.pan.t);
  pen.fillStyle = '#130a0b';
  pen.beginPath();
  pen.rect(0, 0, marks.width, marks.height);
  pen.arc(x, y, far * (1 - t) ** 2.2, 0, 7, true);
  pen.fill();
}
/// The mouse, as a gunsight in the colour of your shot.
function drawPointer() {
  const r = 9 * dpr, tone = heart(0, HEART.charge) > 0 ? SHOTS[match(MATCH.shot)].color : '#fff6ee';
  for (const [w, c] of [[4.5, '#130a0b'], [2, tone]]) {
    pen.lineWidth = w * dpr;
    pen.strokeStyle = c;
    pen.beginPath(); pen.arc(mouse.x, mouse.y, r, 0, 7);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { pen.moveTo(mouse.x + dx * r * 0.7, mouse.y + dy * r * 0.7); pen.lineTo(mouse.x + dx * r * 1.6, mouse.y + dy * r * 1.6); }
    pen.stroke();
  }
}
/// Everything on top of the liquid, from the back forwards.
export function drawMarks(back, dt) {
  pen.clearRect(0, 0, marks.width, marks.height);
  drawSnapped(dt);
  drawFallen(dt);
  drawEdges();
  drawWarning();
  drawJars(dt);
  drawGoal();
  if (isSite(run.vessel) && !game.demo && game.intro <= 0) site.guide({ pen, toScreen, u: view.scale, dpr, still: calm.matches, top: camera.top, foot: marks.height - camera.foot }, dt);
  for (const p of rivals) drawHeart(p, back);
  drawHeart(TWIN, back);
  drawHeart(0, back);
  drawShards(dt);
  if (!game.demo) drawFloats(dt);
  while (floats[0]?.age > 1.2) floats.shift();
  while (splashes[0]?.age > 0.45) splashes.shift();
  while (fallen[0]?.age > 0.8) fallen.shift();
  if (game.pan?.hole) drawHole();
  if (!live() || game.pan) return;
  spotlight();
  drawPads();
  if (mouse.used && !touchy.matches && game.intro <= 0.6) drawPointer();
}
