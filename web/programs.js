// The renderer's shaders, compiled without holding up the page. One takes a second or more the first time a
// browser meets it, so each is asked for well before it's needed and left to compile in the background.
import { FULL_VS, INK_FS, lookFs, SPLAT_FS, SPLAT_VS, STAIN_FS, TITLE_FS, VEIN_FS, VEIN_VS, WARE_FS } from './shaders.js';

const SOURCES = { splat: [SPLAT_VS, SPLAT_FS], mark: [FULL_VS, STAIN_FS], ink: [FULL_VS, INK_FS], ware: [FULL_VS, WARE_FS], title: [FULL_VS, TITLE_FS], vein: [VEIN_VS, VEIN_FS] };
/// A name that isn't in `SOURCES` is a vessel's number, for the shader that lights it.
const source = (name) => SOURCES[name] ?? [FULL_VS, lookFs(name)];

export function makePrograms(gl) {
  // Without this there's no telling whether one is done, and asking for anything else waits until it is.
  const ask = () => gl.getExtension('KHR_parallel_shader_compile');
  let quiet = ask(), all = new Map(), waiting = [];
  const begin = (name) => {
    if (all.has(name)) return all.get(name);
    const p = gl.createProgram(), shaders = source(name).map((text, i) => {
      const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
    gl.linkProgram(p);
    const one = { p, shaders, u: null, done: false };
    all.set(name, one);
    return one;
  };
  const done = (name) => {
    const one = all.get(name);
    if (!one) return false;
    return one.done ||= !!quiet && gl.getProgramParameter(one.p, quiet.COMPLETION_STATUS_KHR);
  };
  /// A shader to draw with: the program, and where its uniforms are. It waits for one that isn't done.
  const get = (name) => {
    const one = begin(name);
    if (one.u) return one;
    if (!gl.getProgramParameter(one.p, gl.LINK_STATUS)) throw new Error(one.shaders.map((s) => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(one.p));
    one.u = {};
    for (let i = 0; i < gl.getProgramParameter(one.p, gl.ACTIVE_UNIFORMS); i++) {
      const { name: field } = gl.getActiveUniform(one.p, i);
      one.u[field] = gl.getUniformLocation(one.p, field);
    }
    for (const s of one.shaders) gl.deleteShader(s);
    one.done = true;
    return one;
  };
  /// Starts on the next one, once the last is done. They go one at a time to leave room for the game.
  const next = () => {
    if (!quiet || [...all.keys()].some((name) => !done(name))) return;
    waiting = waiting.filter((name) => !all.has(name));
    if (waiting.length) begin(waiting.shift());
  };
  return {
    quiet: !!quiet, get, done, next,
    /// Whether these can be drawn with straight away. Where there's no telling, it compiles them there and then.
    ready(names) {
      if (!quiet) { names.forEach(get); return true; }
      return names.filter((name) => { begin(name); return !done(name); }).length === 0;
    },
    /// These are wanted next, in this order, in place of whatever was wanted before.
    want(names) { waiting = [...names]; },
    /// The browser lost them all, so it starts again on the ones it had.
    again() {
      const had = [...all.keys()];
      quiet = ask();
      all = new Map();
      if (quiet) waiting = [...had, ...waiting]; else had.forEach(get);
    },
    /// Compiles these before anything is drawn, and calls `tick` as each one finishes.
    async load(names, tick) {
      const left = new Set(names), pause = (ms) => new Promise((then) => { setTimeout(then, ms); });
      if (quiet) names.forEach(begin);
      while (left.size) {
        await pause(quiet ? 25 : 0);
        for (const name of left) {
          if (quiet && !done(name)) continue;
          get(name);
          left.delete(name);
          tick();
          if (!quiet) break;
        }
      }
    },
  };
}
