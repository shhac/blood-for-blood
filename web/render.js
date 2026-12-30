// Draws the liquid: every drop is splatted into a soft field, then a second pass turns the field
// into glossy blood lying in a porcelain basin.
import { HEIGHT, VEIN_FLOATS, WIDTH } from './shaders.js';
import { makePrograms } from './programs.js';

const FIELD_SCALE = 3;
/// The shaders it takes to draw the title, and a vessel under it.
const FIRST = ['splat', 'mark', 'ink', 'ware', 'title'];

/// Sets up the renderer on a canvas, or returns nothing where there's no WebGL 2.
export function makeRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const programs = makePrograms(gl);
  const fw = WIDTH * FIELD_SCALE, fh = HEIGHT * FIELD_SCALE;
  // The world being drawn, which is as big as the vessel, and the whole of a small one.
  let land = { wide: WIDTH, high: HEIGHT, cols: 1, rows: 1 };
  const whole = [0, 0, WIDTH, HEIGHT];
  const smooth = () => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  const target = (internal, type, w, h, layers = 1) => {
    const fb = gl.createFramebuffer(), all = [], at = [];
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (let i = 0; i < layers; i++) {
      all.push(gl.createTexture());
      at.push(gl.COLOR_ATTACHMENT0 + i);
      gl.bindTexture(gl.TEXTURE_2D, all[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, type, null);
      smooth();
      gl.framebufferTexture2D(gl.FRAMEBUFFER, at[i], gl.TEXTURE_2D, all[i], 0);
    }
    gl.drawBuffers(at);
    return { tex: all[0], rest: all[1], fb, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  };

  let strips, threads, letters, page, over, field, shape, walls, stain, ware, gain, quad, buffers, vao, plain;
  const setup = () => {
    threads = gl.createBuffer();
    strips = gl.createVertexArray();
    gl.bindVertexArray(strips);
    gl.bindBuffer(gl.ARRAY_BUFFER, threads);
    [4, 4, 4, 4, 3].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, VEIN_FLOATS * 4, i * 16); });
    gl.bindVertexArray(null);
    // Half floats keep the surface smooth. Without them, squeeze the same range into 8 bits.
    const float = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    field = float ? target(gl.RGBA16F, gl.HALF_FLOAT, fw, fh, 2) : { ok: false };
    gain = 1;
    if (!field.ok) { field = target(gl.RGBA8, gl.UNSIGNED_BYTE, fw, fh, 2); gain = 0.2; }
    over = target(gain === 1 ? gl.RGBA16F : gl.RGBA8, gain === 1 ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, fw, fh);
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    plain = gl.createVertexArray();
    gl.bindVertexArray(plain);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    buffers = [1, 2, 3, 4, 5, 6, 7].map((loc) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 1, loc === 6 ? gl.UNSIGNED_BYTE : gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(loc, 1);
      return b;
    });
  };
  /// Hands over the title from title.js, kept so a lost context can be put back.
  const write = (next) => {
    page = next;
    letters = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, letters);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, page.w, page.h, 0, gl.RGBA, gl.FLOAT, page.data);
    smooth();
  };
  /// Takes a new vessel's grid of distances to its wall.
  const build = (next, size) => {
    walls = next.slice();
    if (!stain || size.wide !== land.wide || size.high !== land.high) { land = size; lay(); }
    land = size;
    shape ??= gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shape);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, land.cols, land.rows, 0, gl.RED, gl.FLOAT, walls);
    smooth();
  };
  /// Fresh china: the glaze and somewhere for stains to dry, both the size of the vessel.
  const lay = () => {
    for (const t of [stain, ware]) if (t) { gl.deleteFramebuffer(t.fb); gl.deleteTexture(t.tex); }
    const big = land.wide * land.high > WIDTH * HEIGHT, fine = big ? 1.5 : 2, glaze = big ? 2.5 : 4;
    stain = target(gl.RGBA8, gl.UNSIGNED_BYTE, land.wide * fine, land.high * fine);
    clean();
    const china = programs.get('ware');
    ware = target(gl.RGBA8, gl.UNSIGNED_BYTE, land.wide * glaze, land.high * glaze);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ware.fb);
    gl.viewport(0, 0, ware.w, ware.h);
    gl.useProgram(china.p);
    gl.uniform2f(china.u.size, ware.w, ware.h);
    gl.uniform2f(china.u.world, land.wide, land.high);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(plain);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  let lost = false, tick = 0;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { programs.again(); setup(); if (page) write(page); shape = stain = ware = null; if (walls) build(walls, land); lost = false; });

  const clean = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, stain.fb);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  setup();

  /// Every drop, splatted into the field: who owns the blood in one texture and how it's moving in the other.
  const splatDrops = (arrays, back, seen, works) => {
    const splat = programs.get('splat');
    arrays.forEach((a, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i]);
      gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, field.fb);
    gl.viewport(0, 0, field.w, field.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(splat.p);
    gl.uniform4fv(splat.u.seen, seen);
    gl.uniform1f(splat.u.back, back);
    gl.uniform1f(splat.u.grace, works.vessel === 7 ? 4.5 : 2); // The same as in ../duel/rules.blood.
    gl.uniform1f(splat.u.gain, gain);
    gl.bindVertexArray(vao);
    for (const mist of [0, 1, 2, 3]) {
      gl.uniform1f(splat.u.mist, mist);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, arrays[0].length);
    }
  };
  /// Blood dries on to the china where it lies, and fades a little every few frames.
  const dryStains = (view, seen, works) => {
    const mark = programs.get('mark');
    gl.bindFramebuffer(gl.FRAMEBUFFER, stain.fb);
    gl.viewport(0, 0, stain.w, stain.h);
    gl.useProgram(mark.p);
    gl.uniform1i(mark.u.field, 0);
    gl.uniform1i(mark.u.rest, 3);
    gl.uniform1i(mark.u.title, 0);
    gl.uniform1i(mark.u.dye, works.dye);
    gl.uniform1f(mark.u.gain, gain);
    gl.uniform2f(mark.u.size, stain.w, stain.h);
    gl.uniform2f(mark.u.world, land.wide, land.high);
    gl.uniform4fv(mark.u.seen, seen);
    if (tick++ % 6 === 0) {
      gl.uniform1f(mark.u.fade, 1);
      gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.uniform1f(mark.u.fade, 0);
    gl.blendEquation(gl.MAX);
    const fine = stain.w / land.wide;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.ceil(seen[0] * fine), Math.ceil(seen[1] * fine), Math.floor(seen[2] * fine) - 1, Math.floor(seen[3] * fine) - 1);
    if (!view.seen) gl.disable(gl.SCISSOR_TEST);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.SCISSOR_TEST);
  };
  /// The title gets a field of its own, so it floats over the match instead of mixing into it.
  const inkTitle = (title, still) => {
    const ink = programs.get('ink'), mark = programs.get('mark');
    gl.bindFramebuffer(gl.FRAMEBUFFER, over.fb);
    gl.viewport(0, 0, over.w, over.h);
    gl.useProgram(ink.p);
    gl.bindTexture(gl.TEXTURE_2D, letters);
    gl.uniform1i(ink.u.letters, 0);
    gl.uniform2f(ink.u.size, over.w, over.h);
    gl.uniform1f(ink.u.gain, gain);
    gl.uniform1f(ink.u.amount, title.amount);
    gl.uniform1f(ink.u.time, title.time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // As it drains away, it leaves a dried mark.
    if (title.draining && !still) {
      gl.bindTexture(gl.TEXTURE_2D, over.tex);
      gl.bindFramebuffer(gl.FRAMEBUFFER, stain.fb);
      gl.viewport(0, 0, stain.w, stain.h);
      gl.useProgram(mark.p);
      gl.uniform1i(mark.u.title, 1);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.MAX);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
    }
    gl.bindTexture(gl.TEXTURE_2D, field.tex);
  };
  const clock = () => (performance.now() / 1000) % 1000;
  /// Everything about the vessel's moving parts and what you're carrying.
  const setWorks = (look, works) => {
    gl.uniform1i(look.u.vessel, works.vessel);
    gl.uniform1i(look.u.dye, works.dye);
    gl.uniform1f(look.u.thick, works.thick);
    gl.uniform2fv(look.u.callus, works.callus);
    gl.uniform1i(look.u.pipeCount, works.pipes.length / 4);
    if (works.pipes.length) gl.uniform4fv(look.u['pipes[0]'], works.pipes);
    gl.uniform1i(look.u.gateCount, works.gap.length);
    if (works.gap.length) { gl.uniform4fv(look.u['gates[0]'], works.gates); gl.uniform1fv(look.u['gap[0]'], works.gap); }
    gl.uniform2fv(look.u.down, works.down);
    gl.uniform1f(look.u.squeeze, works.squeeze);
    gl.uniform1f(look.u.spin, works.spin);
    gl.uniform2fv(look.u['drum[0]'], works.drum);
    gl.uniform1i(look.u.holeCount, works.holes.length / 3);
    if (works.holes.length) gl.uniform3fv(look.u['holes[0]'], works.holes);
    gl.uniform1i(look.u.acidCount, works.acid.length / 3);
    if (works.acid.length) gl.uniform3fv(look.u['acid[0]'], works.acid);
    gl.uniform1i(look.u.mouthCount, works.teeth.mouths.length / 3);
    if (works.teeth.mouths.length) {
      gl.uniform4fv(look.u['fangs[0]'], works.teeth.fangs);
      gl.uniform3fv(look.u['fangLook[0]'], works.teeth.looks);
      gl.uniform3fv(look.u['mouths[0]'], works.teeth.mouths);
    }
    gl.uniform2fv(look.u.plunger, works.plunger);
    gl.uniform1f(look.u.glory, works.glory);
    if (works.places.length) gl.uniform3fv(look.u['places[0]'], works.places);
    gl.uniform2fv(look.u.rush, works.rush);
    gl.uniform3fv(look.u.warned, works.warned);
    gl.uniform3fv(look.u.flushed, works.flushed);
  };
  /// Picks up a shader that lights a field, and tells it about the vessel and where that is on screen.
  const lighting = (name, view, seen, works) => {
    const look = programs.get(name);
    gl.useProgram(look.p);
    gl.uniform1i(look.u.field, 0);
    gl.uniform1i(look.u.stain, 1);
    gl.uniform1i(look.u.ware, 2);
    gl.uniform1i(look.u.rest, 3);
    gl.uniform1i(look.u.shape, 4);
    gl.uniform2f(look.u.world, land.wide, land.high);
    gl.uniform2f(look.u.grid, land.cols, land.rows);
    gl.uniform4fv(look.u.seen, seen);
    setWorks(look, works);
    gl.uniform1f(look.u.gain, gain);
    gl.uniform1f(look.u.time, clock());
    gl.uniform1f(look.u.px, 0.75 / view.scale);
    // gl_FragCoord counts up from the bottom; screen and world both count down from the top.
    const H = canvas.height, [ox, oy] = view.toWorld(0, H), [ax, ay] = view.toWorld(1, H), [bx, by] = view.toWorld(0, H - 1);
    gl.uniformMatrix2fv(look.u.toWorld, false, [ax - ox, ay - oy, bx - ox, by - oy]);
    gl.uniform2f(look.u.origin, ox, oy);
    gl.uniform2fv(look.u.light, view.light);
    return look;
  };
  /// Lights the field: glossy blood, lying in china.
  const light = (view, seen, flash, hearts, title, works) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    for (const [unit, tex] of [[1, stain.tex], [2, ware.tex], [4, shape]]) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }
    const look = lighting(works.vessel, view, seen, works);
    gl.uniform1f(look.u.flash, flash);
    gl.uniform4fv(look.u['hearts[0]'], hearts);
    gl.uniform1f(look.u.veil, title.veil);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  /// The strips from veins.js, laid over the liquid with a shadow under each.
  const layVeins = (view, seen, works) => {
    const vein = programs.get('vein');
    gl.bindVertexArray(strips);
    gl.bindBuffer(gl.ARRAY_BUFFER, threads);
    gl.bufferData(gl.ARRAY_BUFFER, works.veins, gl.DYNAMIC_DRAW);
    gl.useProgram(vein.p);
    gl.uniform1i(vein.u.field, 0);
    gl.uniform1i(vein.u.rest, 3);
    gl.uniform1i(vein.u.dye, works.dye);
    gl.uniform4fv(vein.u.seen, seen);
    gl.uniform2f(vein.u.screen, canvas.width, canvas.height);
    gl.uniform2f(vein.u.light, -0.65, -0.76);
    gl.uniform1f(vein.u.gain, gain);
    gl.uniform1f(vein.u.time, clock());
    gl.uniform1f(vein.u.px, 0.75 / view.scale);
    gl.uniform1f(vein.u.ember, works.ember);
    gl.uniform1f(vein.u.collars, works.collars);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const shadow of [1, 0]) {
      gl.uniform1i(vein.u.shadow, shadow);
      gl.uniform2f(vein.u.drop, shadow * 1.7 * view.scale, shadow * 2.1 * view.scale);
      gl.drawArrays(gl.TRIANGLES, 0, works.veins.length / VEIN_FLOATS);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(plain);
  };
  /// The title, lit like the blood and laid over everything else.
  const floatTitle = (view, seen, title, works) => {
    const look = lighting('title', view, seen, works);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, over.tex);
    gl.uniform1i(look.u.dye, 0);
    gl.uniform4fv(look.u['hearts[0]'], title.hearts);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  };

  // `arrays` is [x, y, vx, vy, flight, owner, cut]; `back` is how far behind the simulation to draw.
  // `title` says how much of the title is there, and how far the match sinks under milky glaze.
  // `works` is the vessel's moving parts, and `view.toWorld` turns a place on screen into one in it.
  // `view.seen` is the part of the world to draw, or nothing for all of it.
  const draw = (arrays, back, view, flash, still, hearts, title, works) => {
    if (lost) return;
    programs.next();
    // The last picture stays up for as long as this vessel takes to be ready.
    if (!programs.ready([works.vessel])) return;
    const seen = view.seen ?? whole, titled = title.amount > 0 && letters && !view.seen;
    splatDrops(arrays, back, seen, works);
    gl.bindVertexArray(plain);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, field.rest);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, field.tex);
    if (!still) dryStains(view, seen, works);
    gl.disable(gl.BLEND);
    if (titled) inkTitle(title, still);
    light(view, seen, flash, hearts, title, works);
    // They'd only be missed for the first second or two of a first visit.
    if (works.veins.length && programs.done('vein')) layVeins(view, seen, works);
    if (titled) floatTitle(view, seen, title, works);
  };
  /// `load` compiles what the title needs, `want` lines up vessels in the background and `ready` says if one's done.
  return {
    draw, clean, write, build,
    load: (vessel, tick) => programs.load([...FIRST, vessel, ...(programs.quiet ? [] : ['vein'])], tick),
    want: (vessels) => programs.want(['vein', ...vessels]),
    ready: (vessel) => lost || programs.ready([vessel, 'vein']),
  };
}
