// Draws the liquid: every drop is splatted into a soft field, then a second pass turns the field
// into glossy blood lying in a porcelain basin.
export const WIDTH = 320, HEIGHT = 180;
const FIELD_SCALE = 3;

const SPLAT_VS = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in float px; layout(location=2) in float py;
layout(location=3) in float vx; layout(location=4) in float vy;
layout(location=5) in float flight; layout(location=6) in float owner;
uniform float back;
out vec2 uv; flat out vec4 kind;
void main() {
  vec2 v = vec2(vx, vy);
  float speed = length(v);
  bool flying = flight > 0.0;
  // Drops in the air stretch along their path, like a real spurt.
  float stretch = flying ? 1.0 + min(speed / 210.0, 1.3) : 1.0 + min(speed / 900.0, 0.25);
  float size = flying ? 6.2 : 7.4;
  vec2 along = speed > 1.0 ? v / speed : vec2(1.0, 0.0);
  vec2 off = along * corner.x * size * stretch + vec2(-along.y, along.x) * corner.y * size / sqrt(stretch);
  vec2 p = vec2(px, py) - v * back + off;
  uv = corner;
  kind = vec4(owner == 1.0, owner == 2.0, owner == 0.0 || owner > 2.0, flying);
  gl_Position = vec4(p / vec2(${WIDTH}.0, ${HEIGHT}.0) * 2.0 - 1.0, 0.0, 1.0);
}`;
const SPLAT_FS = `#version 300 es
precision highp float;
in vec2 uv; flat in vec4 kind; out vec4 color;
uniform float gain;
void main() {
  float k = max(1.0 - dot(uv, uv), 0.0);
  color = kind * k * k * k * gain;
}`;

const FULL_VS = `#version 300 es
layout(location=0) in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

const STAIN_FS = `#version 300 es
precision highp float;
uniform sampler2D field; uniform float gain; uniform vec2 size; uniform float fade;
out vec4 color;
void main() {
  if (fade > 0.0) { color = vec4(1.0 / 255.0); return; }
  vec4 f = texture(field, gl_FragCoord.xy / size) / gain;
  color = vec4(smoothstep(0.55, 1.6, f.rgb) * 0.42, 1.0);
}`;

const LOOK_FS = `#version 300 es
precision highp float;
uniform sampler2D field, stain;
uniform vec2 origin; uniform mat2 toWorld; uniform vec2 light; uniform float gain, px, flash;
uniform vec4 hearts[2]; // x, y, seconds since the last beat, strength
out vec4 color;
const vec2 BASIN = vec2(${WIDTH}.0, ${HEIGHT}.0);
const float EDGE = 0.62;

vec4 F(vec2 w) { return texture(field, clamp(w / BASIN, 0.0, 1.0)) / gain; }
float total(vec2 w) { vec4 f = F(w); return f.r + f.g + f.b; }
float bulge(float t) { float u = clamp((t - EDGE) / 2.5, 0.0, 1.0); return sqrt(u * (2.0 - u)); }
float wall(vec2 w) {
  vec2 q = abs(w - BASIN * 0.5) - (BASIN * 0.5 - 46.0);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 46.0;
}
float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float box(vec2 p, vec2 b, float soft) {
  vec2 d = abs(p) - b;
  return (1.0 - smoothstep(-soft, soft, d.x)) * (1.0 - smoothstep(-soft, soft, d.y));
}

// A ring that spreads through a side's own blood each time its heart beats.
vec2 ripple(vec2 w, vec4 h) {
  vec2 q = w - h.xy;
  float r = length(q) + 0.001, front = r - h.z * 78.0;
  return q / r * cos(front * 0.62) * exp(-front * front * 0.012) * exp(-h.z * 2.6) * h.w;
}

vec3 porcelain(vec2 w, float d) {
  vec2 c = (w - BASIN * 0.5) / BASIN;
  vec3 base = mix(vec3(0.90, 0.865, 0.81), vec3(0.965, 0.945, 0.91), 0.5 - dot(c, light) * 0.9);
  // The wall throws a shadow on the lit side and catches light on the other.
  vec2 slope = vec2(wall(w + vec2(0.5, 0.0)) - wall(w - vec2(0.5, 0.0)), wall(w + vec2(0.0, 0.5)) - wall(w - vec2(0.0, 0.5)));
  float curve = smoothstep(-26.0, 0.0, d);
  base *= 1.0 + curve * curve * dot(slope, light) * -0.42;
  base *= 1.0 - 0.10 * curve;
  // Pressed rings around the centre.
  float r = length(w - BASIN * 0.5);
  for (int i = 0; i < 2; i++) {
    float ring = r - (i == 0 ? 30.0 : 33.5);
    float side = dot(normalize(w - BASIN * 0.5 + 0.001), light);
    base *= 1.0 - 0.10 * side * ring * exp(-ring * ring * 1.6);
  }
  vec3 s = texture(stain, clamp(w / BASIN, 0.0, 1.0)).rgb;
  base = mix(base, base * vec3(0.86, 0.40, 0.38), s.r);
  base = mix(base, base * vec3(0.52, 0.49, 0.53), s.g);
  base = mix(base, base * vec3(0.90, 0.68, 0.65), s.b * 0.8);
  return base;
}

void main() {
  vec2 w = origin + toWorld * gl_FragCoord.xy;
  float d = wall(w);
  vec3 c;
  if (d > 0.0) {
    // A thick glazed rim, then the dark table under it.
    float rim = 7.0;
    vec2 slope = vec2(wall(w + vec2(0.5, 0.0)) - wall(w - vec2(0.5, 0.0)), wall(w + vec2(0.0, 0.5)) - wall(w - vec2(0.0, 0.5)));
    float t = d / rim * 2.0 - 1.0;
    vec3 n = normalize(vec3(slope * t * 1.1, 1.0));
    vec3 l = normalize(vec3(light, 0.9));
    vec3 glaze = vec3(0.93, 0.90, 0.85) * (0.52 + 0.5 * max(dot(n, l), 0.0));
    glaze += pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 70.0) * 0.5;
    vec3 table = vec3(0.074, 0.039, 0.043) * (1.0 + 0.7 * exp(-d * 0.02));
    table *= 1.0 - 0.75 * exp(-max(wall(w + light * 7.0) - rim, 0.0) * 0.11);
    c = mix(glaze, table, smoothstep(rim - px, rim + px, d));
  } else {
    c = porcelain(w, d);
    vec4 f = F(w);
    float t = f.r + f.g + f.b;
    // Blood sits above the glaze, so it casts a soft shadow.
    c *= 1.0 - 0.34 * smoothstep(0.35, 1.5, total(w + light * 2.4)) * (1.0 - smoothstep(EDGE, EDGE + 0.2, t));
    float cover = smoothstep(EDGE - 0.09, EDGE + 0.09, t);
    if (cover > 0.0) {
      const float e = 1.1;
      float hx = bulge(total(w + vec2(e, 0.0))) - bulge(total(w - vec2(e, 0.0)));
      float hy = bulge(total(w + vec2(0.0, e))) - bulge(total(w - vec2(0.0, e)));
      // Wider taps make a pool swell towards its middle, and the drops underneath ruffle the top.
      vec2 swell = vec2(bulge(total(w + vec2(8.0, 0.0))) - bulge(total(w - vec2(8.0, 0.0))), bulge(total(w + vec2(0.0, 8.0))) - bulge(total(w - vec2(0.0, 8.0))));
      vec2 ruffle = vec2(total(w + vec2(e, 0.0)) - total(w - vec2(e, 0.0)), total(w + vec2(0.0, e)) - total(w - vec2(0.0, e)));
      float deep = bulge(t);
      vec3 share = pow(f.rgb / max(t, 0.001), vec3(5.0));
      share /= share.r + share.g + share.b + 1e-5;
      vec2 tilt = -vec2(hx, hy) * 1.7 - swell * 0.42 - ruffle * 0.16 * deep + (ripple(w, hearts[0]) * share.r + ripple(w, hearts[1]) * share.g) * deep;
      vec3 n = normalize(vec3(tilt, 1.0));
      vec3 crimson = mix(vec3(0.86, 0.07, 0.10), vec3(0.56, 0.005, 0.035), deep);
      vec3 ink = mix(vec3(0.20, 0.17, 0.24), vec3(0.028, 0.022, 0.040), smoothstep(0.0, 0.75, deep));
      vec3 loose = mix(vec3(0.88, 0.55, 0.50), vec3(0.66, 0.27, 0.26), deep);
      vec3 body = crimson * share.r + ink * share.g + loose * share.b;
      // Where two sides press together, the front line goes dark.
      float a = max(f.r, max(f.g, f.b));
      float second = t - a - min(f.r, min(f.g, f.b));
      body *= 1.0 - 0.55 * smoothstep(0.55, 1.0, second / max(a, 0.001));
      vec3 l = normalize(vec3(light, 0.85));
      body *= 0.50 + 0.70 * max(dot(n, l), 0.0);
      vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
      float along = dot(r.xy, light), over = dot(r.xy, vec2(-light.y, light.x));
      // A window reflected in the surface: two panes with a bar between.
      float pane = box(vec2(along - 0.60, abs(over) - 0.17), vec2(0.15, 0.13), 0.035);
      float gloss = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 120.0);
      float rimLight = pow(1.0 - n.z, 2.0) * max(-along, 0.0);
      // A broad, dim sky glow shows the shape of the big pools, most of all the black one.
      body += vec3(0.42, 0.36, 0.44) * smoothstep(0.02, 0.75, along) * (0.10 + 0.34 * share.g);
      body += vec3(1.0, 0.96, 0.92) * (pane * 0.62 + gloss * 0.30) + vec3(0.55, 0.42, 0.42) * rimLight * 0.6;
      c = mix(c, body, cover * mix(mix(0.90, 1.0, smoothstep(0.0, 0.3, deep)), 0.80, share.b));
    }
    c *= 1.0 - 0.32 * smoothstep(-5.0, 0.0, d);
  }
  c = mix(c, vec3(1.0, 0.95, 0.92), flash * (d < 0.0 ? 0.35 : 0.06));
  c += (noise(gl_FragCoord.xy) - 0.5) / 160.0;
  color = vec4(c, 1.0);
}`;

export function makeRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(p, i);
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };

  const fw = WIDTH * FIELD_SCALE, fh = HEIGHT * FIELD_SCALE;
  const target = (internal, type, w, h) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, type, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  };

  let splat, look, mark, field, stain, gain, quad, buffers, vao, plain;
  const setup = () => {
    splat = program(SPLAT_VS, SPLAT_FS);
    look = program(FULL_VS, LOOK_FS);
    mark = program(FULL_VS, STAIN_FS);
    // Half floats keep the surface smooth. Without them, squeeze the same range into 8 bits.
    const float = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    field = float ? target(gl.RGBA16F, gl.HALF_FLOAT, fw, fh) : { ok: false };
    gain = 1;
    if (!field.ok) { field = target(gl.RGBA8, gl.UNSIGNED_BYTE, fw, fh); gain = 0.2; }
    stain = target(gl.RGBA8, gl.UNSIGNED_BYTE, WIDTH * 2, HEIGHT * 2);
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
    buffers = [1, 2, 3, 4, 5, 6].map((loc) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 1, loc === 6 ? gl.UNSIGNED_BYTE : gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(loc, 1);
      return b;
    });
  };
  setup();
  let lost = false, tick = 0;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { setup(); lost = false; });

  const clean = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, stain.fb);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  clean();

  // `arrays` is [x, y, vx, vy, flight, owner]; `back` is how far behind the simulation to draw.
  const draw = (arrays, back, view, flash, still, hearts) => {
    if (lost) return;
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
    gl.uniform1f(splat.u.back, back);
    gl.uniform1f(splat.u.gain, gain);
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, arrays[0].length);

    gl.bindVertexArray(plain);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, field.tex);
    if (!still) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, stain.fb);
      gl.viewport(0, 0, stain.w, stain.h);
      gl.useProgram(mark.p);
      gl.uniform1i(mark.u.field, 0);
      gl.uniform1f(mark.u.gain, gain);
      gl.uniform2f(mark.u.size, stain.w, stain.h);
      if (tick++ % 6 === 0) {
        gl.uniform1f(mark.u.fade, 1);
        gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.uniform1f(mark.u.fade, 0);
      gl.blendEquation(gl.MAX);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(look.p);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, stain.tex);
    gl.uniform1i(look.u.field, 0);
    gl.uniform1i(look.u.stain, 1);
    gl.uniform1f(look.u.gain, gain);
    gl.uniform1f(look.u.flash, flash);
    gl.uniform4fv(look.u['hearts[0]'], hearts);
    gl.uniform1f(look.u.px, 0.75 / view.scale);
    // gl_FragCoord counts up from the bottom; screen and world both count down from the top.
    const k = 1 / view.scale, H = canvas.height;
    if (view.turned) {
      gl.uniformMatrix2fv(look.u.toWorld, false, [0, k, k, 0]);
      gl.uniform2f(look.u.origin, WIDTH - (H - view.y) * k, -view.x * k);
      gl.uniform2f(look.u.light, 0.76, -0.65);
    } else {
      gl.uniformMatrix2fv(look.u.toWorld, false, [k, 0, 0, -k]);
      gl.uniform2f(look.u.origin, -view.x * k, (H - view.y) * k);
      gl.uniform2f(look.u.light, -0.65, -0.76);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  return { draw, clean };
}
