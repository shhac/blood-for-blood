// The pictures, and the small signs drawn in place of words.
import { GIFTS, HUMOURS, TWIN } from './run.js';
import { pen } from './page.js';
import { sides } from './match.js';

/// Loads a picture, and tries again a few times if the connection drops. Until it's there, `naturalWidth` is 0.
const load1 = (src) => {
  const i = new Image();
  let tries = 0;
  i.onerror = () => { if (tries++ < 5) setTimeout(() => { i.src = `art/${src}.webp?${tries}`; }, 700 * tries); };
  i.src = `art/${src}.webp`;
  return i;
};
/// Each humour's heart, whole and cracked, and the same flushed with its own colour for a twin, so you never
/// mistake it for the one you're steering.
const HEARTS = HUMOURS.map(({ art }) => [load1(art), load1(`${art}-cracked`)]), FLUSHED = [];
const flushed = (kind) => FLUSHED[kind] ??= [HUMOURS[kind].art, `${HUMOURS[kind].art}-cracked`].map((art) => {
  const img = load1(art);
  img.addEventListener('load', () => {
    const c = document.createElement('canvas'), ink = c.getContext('2d');
    [c.width, c.height] = [img.naturalWidth, img.naturalHeight];
    ink.drawImage(img, 0, 0);
    ink.globalCompositeOperation = 'source-atop';
    ink.fillStyle = `rgb(${HUMOURS[kind].edge.join(' ')} / .42)`;
    ink.fillRect(0, 0, c.width, c.height);
    img.src = c.toDataURL();
  }, { once: true });
  return img;
});
/// A side's heart, whole and cracked.
export const portraits = (p) => p === TWIN ? flushed(sides[p].kind) : HEARTS[sides[p].kind];
export const RELICS = GIFTS.map(({ art }) => load1(art)), JAR = load1('jar');

export function outlined(path, fill, size) {
  pen.lineJoin = pen.lineCap = 'round';
  pen.beginPath();
  path();
  pen.strokeStyle = '#1b0d10';
  pen.lineWidth = size * 0.42;
  pen.stroke();
  if (fill.solid) { pen.fillStyle = fill.color; pen.fill(); }
  pen.strokeStyle = fill.color;
  pen.lineWidth = size * 0.16;
  pen.stroke();
}
/// Small signs that say what words would: a miss, a shield, a burst, a heart.
export function sign(kind, x, y, r, color) {
  pen.save();
  pen.translate(x, y);
  if (kind === 'miss') outlined(() => { pen.moveTo(-r * 0.6, -r * 0.6); pen.lineTo(r * 0.6, r * 0.6); pen.moveTo(r * 0.6, -r * 0.6); pen.lineTo(-r * 0.6, r * 0.6); }, { color }, r);
  if (kind === 'shield') outlined(() => {
    pen.moveTo(0, -r); pen.lineTo(r * 0.8, -r * 0.65);
    pen.quadraticCurveTo(r * 0.85, r * 0.45, 0, r); pen.quadraticCurveTo(-r * 0.85, r * 0.45, -r * 0.8, -r * 0.65);
    pen.closePath();
  }, { color, solid: true }, r);
  if (kind === 'burst') outlined(() => {
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, d = i % 2 ? r * 0.5 : r * 1.05; pen.lineTo(Math.sin(a) * d, -Math.cos(a) * d); }
    pen.closePath();
  }, { color, solid: true }, r);
  if (kind === 'gift') outlined(() => { pen.moveTo(0, -r * 0.8); pen.lineTo(0, r * 0.8); pen.moveTo(-r * 0.8, 0); pen.lineTo(r * 0.8, 0); }, { color }, r * 1.3);
  if (kind === 'heart') outlined(() => {
    pen.moveTo(0, r * 0.95);
    pen.bezierCurveTo(-r * 1.4, 0, -r * 0.95, -r * 1.1, 0, -r * 0.4);
    pen.bezierCurveTo(r * 0.95, -r * 1.1, r * 1.4, 0, 0, r * 0.95);
  }, { color, solid: true }, r);
  pen.restore();
}
