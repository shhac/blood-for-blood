// Draws the liquid: every drop is splatted into a soft field, then a second pass turns the field
// into glossy blood lying in a porcelain basin.
export const WIDTH = 320, HEIGHT = 180;
const FIELD_SCALE = 3;
// How the grid of distances to the wall that ../duel/vessel.blood fills in lies over the world.
export const WALL = { pad: 20, pitch: 2 };

const SPLAT_VS = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in float px; layout(location=2) in float py;
layout(location=3) in float vx; layout(location=4) in float vy;
layout(location=5) in float flight; layout(location=6) in float owner;
layout(location=7) in float cut; // Seconds since it was cut off from its pool, or how long it has been drying.
uniform float back, mist, grace; uniform vec4 seen; // The part of the world being drawn: its corner, then its size.
out vec2 uv; flat out vec4 kind; flat out vec4 other;
void main() {
  if (owner > 5.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
  vec2 v = vec2(vx, vy);
  float speed = length(v);
  bool flying = flight > 0.0;
  // Drops in the air stretch along their path, like a real spurt.
  float stretch = flying ? 1.0 + min(speed / 210.0, 1.3) : 1.0 + min(speed / 900.0, 0.25);
  float size = flying ? 6.2 : 7.4;
  float shade = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
  vec2 lag = vec2(0.0);
  vec2 along = speed > 1.0 ? v / speed : vec2(1.0, 0.0);
  float other1 = fract(shade * 57.31), other2 = fract(shade * 113.7);
  if (owner == 0.0 && !flying) {
    // Spilled blood lies in smears that each point their own way until something moves them.
    float turn = shade * 6.2832;
    along = normalize(mix(vec2(cos(turn), sin(turn)), along, smoothstep(20.0, 90.0, speed)));
    stretch = max(stretch, 1.05 + 0.75 * other1 * other1);
    size *= 0.86 + 0.26 * other2;
  }
  bool scab = owner == 0.0 && cut >= 3.5; // The same as DRIES in ../duel/wound.blood.
  if (mist > 1.5) {
    if (scab) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
    // Two more passes fling small spots out around it, mostly off the ends of the smear.
    if (owner != 0.0 || flying || (mist > 2.5 && other2 < 0.5)) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
    float pick = fract(shade * (mist > 2.5 ? 291.3 : 173.9)), far = fract(pick * 37.7), side = mist > 2.5 ? -1.0 : 1.0;
    vec2 way = normalize(along * side + vec2(-along.y, along.x) * (pick * 2.0 - 1.0) * 0.9);
    size = mix(3.1, 2.0, far) * (0.8 + 0.5 * other1);
    stretch = 1.0 + 0.35 * far;
    lag = -way * (5.2 + 6.0 * far) * (1.0 - 0.6 * smoothstep(30.0, 120.0, speed));
    along = way;
  } else if (mist > 0.0) {
    // A second pass trails fine droplets behind anything in the air.
    if (!flying) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
    size = 3.0 + 1.6 * shade;
    stretch = 1.0;
    lag = v * (0.022 + 0.03 * shade) + vec2(-v.y, v.x) * (shade - 0.5) * 0.035;
  }
  vec2 off = along * corner.x * size * stretch + vec2(-along.y, along.x) * corner.y * size / sqrt(stretch);
  vec2 p = vec2(px, py) - v * back - lag + off;
  uv = corner;
  // Yours, black bile, loose and all of them together; then yellow bile, phlegm, the shade and how dry it is.
  kind = vec4(owner == 1.0 || owner == 5.0, owner == 2.0, owner == 0.0, 1.0);
  other = vec4(owner == 3.0, owner == 4.0, shade, scab ? 1.0 : owner == 0.0 ? 0.42 * smoothstep(0.6, 3.5, cut) : 0.0);
  // Blood that's been cut off pales until it's nobody's.
  if (cut > 0.15 * grace && owner > 0.0) {
    float pale = mix(0.42, 0.62, smoothstep(0.15, 0.9, cut / grace));
    kind = mix(kind, vec4(0.0, 0.0, 1.0, 1.0), pale);
    other.xy *= 1.0 - pale;
  }
  gl_Position = vec4((p - seen.xy) / seen.zw * 2.0 - 1.0, 0.0, 1.0);
}`;
const SPLAT_FS = `#version 300 es
precision highp float;
in vec2 uv; flat in vec4 kind; flat in vec4 other;
layout(location=0) out vec4 color; layout(location=1) out vec4 rest;
uniform float gain;
void main() {
  float k = max(1.0 - dot(uv, uv), 0.0);
  k = k * k * k * gain;
  color = kind * k;
  rest = other * k;
}`;

const FULL_VS = `#version 300 es
layout(location=0) in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

const DYED = `// Shares of the four sides, from sides to colours: whichever humour you are swaps places with red.
uniform int dye;
vec4 dyed(vec4 s) {
  if (dye == 0) return s;
  float yours = s.x;
  s.x = s[dye];
  s[dye] = yours;
  return s;
}
`;

const STAIN_FS = `#version 300 es
precision highp float;
${DYED}uniform sampler2D field, rest; uniform float gain; uniform vec2 size, world; uniform vec4 seen; uniform float fade; uniform bool title;
out vec4 color;
void main() {
  if (fade > 0.0) { color = vec4(1.0 / 255.0); return; }
  vec2 at = title ? gl_FragCoord.xy / size : (gl_FragCoord.xy / size * world - seen.xy) / seen.zw;
  vec4 f = texture(field, at) / gain;
  vec2 o = title ? vec2(0.0) : texture(rest, at).rg / gain;
  // One channel for each colour. Loose blood dries like a thin smear of red.
  vec4 s = smoothstep(0.55, 1.6, vec4(f.rg, o)) * 0.42;
  if (!title) s = dyed(s);
  s.r = max(s.r, smoothstep(0.55, 1.6, f.b) * 0.17);
  color = s;
}`;

// The title is a height map written by title.js. It wells up, breathes and drains away.
const INK_FS = `#version 300 es
precision highp float;
uniform sampler2D letters; uniform vec2 size; uniform float gain, amount, time;
out vec4 color;
void main() {
  vec2 w = gl_FragCoord.xy / size;
  vec2 p = w * vec2(${WIDTH}.0, ${HEIGHT}.0);
  w += vec2(sin(p.y * 0.13 + time * 1.1) + sin(p.x * 0.07 - time * 0.7), cos(p.x * 0.11 + time * 0.9)) * 0.28 / vec2(${WIDTH}.0, ${HEIGHT}.0);
  vec3 f = texture(letters, w).rgb;
  float patchy = 0.5 + 0.25 * sin(p.x * 0.21 + p.y * 0.08) + 0.25 * sin(p.y * 0.19 - p.x * 0.06);
  f = max(f - (1.0 - amount) * (2.0 + 2.6 * patchy), 0.0);
  color = vec4(f, f.r + f.g + f.b) * gain;
}`;

const NOISE = `float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;

// The bone's surface and how it broke, for the hole and for the pieces lying round it.
const BONEWORK = `
// Skin is tiled with tiny plates. Returns the way down into the nearest line between two of them, then how
// deep in it this is, for plates about 1 across.
vec3 plates(vec2 g) {
  vec2 cell = floor(g), q = fract(g), near = vec2(0.0), next = vec2(0.0);
  float a = 9.0, b = 9.0;
  for (int i = 0; i < 9; i++) {
    vec2 c = vec2(i % 3 - 1, i / 3 - 1), at = c + 0.5 + (vec2(hash(cell + c), hash(cell + c + 17.0)) - 0.5) * 0.85 - q;
    float d = dot(at, at);
    if (d < a) { b = a; next = near; a = d; near = at; } else if (d < b) { b = d; next = at; }
  }
  vec2 way = normalize(next - near + 1e-4);
  return vec3(way, 1.0 - smoothstep(0.0, 0.24, dot(0.5 * (near + next), way)));
}
// Where each piece belongs, from the middle. The same as \`slot\` in ../duel/bone.blood.
const vec2 SLOTS[8] = vec2[8](vec2(-3.0, 2.0), vec2(37.0, 10.0), vec2(16.0, 36.0), vec2(-18.0, 37.0), vec2(-41.0, 12.0), vec2(-36.0, -20.0), vec2(-6.0, -38.0), vec2(27.0, -28.0));
// Breaks are never straight.
vec2 jag(vec2 q) { return q + (vec2(cloud(q * 0.30), cloud(q * 0.30 + 9.0)) - 0.5) * 6.0 + (vec2(cloud(q * 0.7), cloud(q * 0.7 + 5.0)) - 0.5) * 1.3; }
// How far outside the hole a place is.
float hole(vec2 q) { float a = atan(q.y, q.x); return length(q) - 59.0 - 4.5 * sin(a * 3.0 + 1.0) - 2.5 * sin(a * 7.0); }
// How far inside piece \`id\` it is.
float chip(vec2 q, int id) {
  float d = -hole(q);
  for (int k = 0; k < 8; k++) if (k != id) d = min(d, dot((SLOTS[k] + SLOTS[id]) * 0.5 - q, normalize(SLOTS[k] - SLOTS[id])));
  return d;
}
// Old ivory, streaked along the bone and pricked with holes that blood vessels run through.
vec3 ivory(vec2 q) {
  vec2 g = mat2(0.97, 0.24, -0.24, 0.97) * q;
  float long_ = cloud(g * vec2(0.022, 0.30) + cloud(q * 0.04) * 1.5), fine = cloud(g * vec2(0.09, 1.1)), warm = cloud(q * 0.019 + 5.0);
  vec3 c = mix(vec3(0.965, 0.925, 0.845), vec3(0.875, 0.785, 0.655), long_ * 0.62 + warm * 0.30);
  c *= 0.955 + 0.075 * fine;
  c = mix(c, c * vec3(0.98, 0.84, 0.76), smoothstep(0.52, 0.85, cloud(q * 0.030 + 21.0)) * 0.55);
  vec2 n = g / vec2(17.0, 8.5), cell = floor(n), at = (fract(n) - 0.5 - (vec2(hash(cell), hash(cell + 5.0)) - 0.5) * 0.6) * vec2(17.0, 8.5);
  float size = 0.35 + 0.85 * hash(cell + 3.0), pit = length(at * vec2(0.42, 1.0));
  return mix(c, vec3(0.42, 0.20, 0.15), 0.75 * step(0.48, hash(cell + 8.0)) * (1.0 - smoothstep(size * 0.45, size, pit)));
}
`;

// The basin's own pattern never changes, so it's drawn once into a texture: how far stains creep
// (red, green), how evenly they dry (blue) and the distance to the nearest crack (alpha).
const WARE_FS = `#version 300 es
precision highp float;
uniform vec2 size, world;
out vec4 color;
${NOISE}// Three layers of cloud, each turned so the grid underneath never shows.
float mottle(vec2 p) {
  const mat2 turn = mat2(1.6, 1.2, -1.2, 1.6);
  p = turn * p;
  float a = cloud(p);
  p = turn * p + 7.3;
  a += 0.5 * cloud(p);
  p = turn * p + 3.1;
  return (a + 0.25 * cloud(p)) / 1.75;
}
float line(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0));
}

// Two old cracks in the basin, mended with gold.
float crack(vec2 w) {
  w += vec2(cloud(w * 0.35) - 0.5, cloud(w * 0.35 + 9.0) - 0.5) * 3.0;
  float a = min(min(line(w, vec2(252, 0), vec2(243, 21)), line(w, vec2(243, 21), vec2(256, 40))), min(line(w, vec2(256, 40), vec2(249, 58)), line(w, vec2(243, 21), vec2(228, 30))));
  float b = min(min(line(w, vec2(61, 180), vec2(70, 158)), line(w, vec2(70, 158), vec2(60, 143))), line(w, vec2(70, 158), vec2(87, 149)));
  return min(a, b);
}

void main() {
  vec2 w = gl_FragCoord.xy / size * world;
  color = vec4(mottle(w * 0.15), mottle(w * 0.15 + 31.0), mottle(w * 0.045 + 5.0), min(crack(w) / 6.0, 1.0));
}`;

const ROOM = `float box(vec2 p, vec2 b, float soft) {
  vec2 d = abs(p) - b;
  return (1.0 - smoothstep(-soft, soft, d.x)) * (1.0 - smoothstep(-soft, soft, d.y));
}
// The room, as seen in a wet surface: a tall window to the upper left, a dim lamp opposite.
vec3 room(vec3 r) {
  float along = dot(r.xy, light), over = dot(r.xy, vec2(-light.y, light.x));
  float pane = box(vec2(along - 0.58, abs(over) - 0.17), vec2(0.17, 0.135), 0.03);
  float glow = exp(-dot(vec2(along - 0.55, over) * 1.7, vec2(along - 0.55, over) * 1.7));
  float lamp = exp(-dot(vec2(along + 0.72, over - 0.25) * 4.0, vec2(along + 0.72, over - 0.25) * 4.0));
  return vec3(1.0, 0.97, 0.93) * (pane * 0.85 + glow * 0.16) + vec3(1.0, 0.62, 0.36) * lamp * 0.30;
}`;

const LOOK_FS = `#version 300 es
precision highp float;
uniform sampler2D field, rest, stain, ware, shape;
uniform vec2 origin; uniform mat2 toWorld; uniform vec2 light; uniform float gain, px, flash, time, veil; uniform bool floating;
uniform vec4 hearts[5]; // x, y, seconds since the last beat, strength. The last is your twin.
uniform int vessel, pipeCount, gateCount;
uniform vec2 world, grid; uniform vec4 seen;
uniform vec4 pipes[3]; // x, y, way, width
uniform vec4 gates[4]; uniform float gap[4]; // two hinges, and how far open
uniform vec2 down; uniform float squeeze, spin;
uniform vec2 drum[3]; // The Centrifuge's: which way each piece of its wall lies.
uniform vec3 holes[2]; uniform int holeCount; // x, y, size
uniform vec3 acid[48]; uniform int acidCount; // Puddles: x, y and how wide.
uniform vec4 fangs[14]; // Root and tip.
uniform vec3 fangLook[14]; // Half as wide as it is at the root, how far it curves, and how much blood is on it.
uniform vec3 mouths[2]; uniform int mouthCount; // A circle round each jaw's seven fangs.
uniform vec2 plunger; // The Syringe's: how far in its plunger is, and which way the needle points.
uniform float thick; // 1 once your blood has thickened.
uniform vec2 callus; // How far the edge of your blood has hardened, then your twin's, which is -1 if you have none.
uniform float glory; // How far the gold has spread through the table, once the Heart is yours.
uniform vec2 rush; // In the artery: how far the blood has run, and how hard it's running now.
uniform vec3 places[16]; // At a site of the body: where each place to mend is, and how far it has. Below 0, it glows.
uniform vec3 warned, flushed; // Arms of the Star, or tears in the Wound: which way they lie, then how far along the warning or the flush is.
out vec4 color;
const float EDGE = 0.62;
const vec3 GOLD = vec3(0.83, 0.60, 0.25);

// Past the edge of the world the last row carries on, which is what fills a pipe.
vec2 at(vec2 w) { return (clamp(w, vec2(0.0), world) - seen.xy) / seen.zw; }
vec4 F(vec2 w) { return texture(field, at(w)) / gain; }
vec4 R(vec2 w, float t) { return floating ? vec4(0.0, 0.0, 0.5 * t, 0.0) : texture(rest, at(w)) / gain; }
float total(vec2 w) { return F(w).a; }
float bulge(float t) { float u = clamp((t - EDGE) / 2.5, 0.0, 1.0); return sqrt(u * (2.0 - u)); }
float blend(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float line(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  return length(q - d * clamp(dot(q, d) / (dot(d, d) + 0.0001), 0.0, 1.0));
}
// How far along the Syringe's barrel a place is.
float along(vec2 w) { return plunger.y > 0.0 ? w.x : world.x - w.x; }
// The same sum as World.wall_at in ../duel/vessel.blood, without the Syringe's plunger.
float vesselWall(vec2 w) {
  vec2 g = (w + ${WALL.pad}.0) / ${WALL.pitch}.0, c = clamp(g, vec2(0.0), grid - 1.0);
  float d = texture(shape, (c + 0.5) / grid).r;
  d += length(g - c) * ${WALL.pitch}.0 * smoothstep(0.0, 12.0, d) + squeeze;
  for (int i = 0; i < pipeCount; i++) {
    vec4 p = pipes[i];
    d = blend(d, length(w - p.xy - down * max(dot(w - p.xy, down) * p.z, 0.0) * p.z) - p.w, 12.0);
  }
  for (int i = 0; i < gateCount; i++) {
    vec4 h = gates[i];
    vec2 leaf = (h.zw - h.xy) * 0.5 * (1.0 - gap[i]);
    d = max(d, 5.0 - min(line(w, h.xy, h.xy + leaf), line(w, h.zw, h.zw - leaf)));
  }
  if (vessel == 4) {
    vec2 q = w - world * 0.5, local = vec2(-1e9, 0.0);
    for (int k = 0; k < 3; k++) { float along = dot(q, drum[k]); if (along > local.x) local = vec2(along, abs(q.y * drum[k].x - q.x * drum[k].y)); }
    float off = local.y * 0.8571673 <= local.x * 0.5150381 ? abs(length(q) - 64.0) : length(local - 64.0 * vec2(0.8571673, 0.5150381));
    d = max(d, 5.0 - off);
  }
  return d;
}
float face = 0.0; // Where the plunger's face is, or far away to leave it out.
float wall(vec2 w) {
  float d = vesselWall(w);
  return vessel == 9 ? -blend(-d, along(w) - face, 14.0) : d;
}
vec2 wallSlope(vec2 w) {
  return 0.5 * vec2(wall(w + vec2(1.0, 0.0)) - wall(w - vec2(1.0, 0.0)), wall(w + vec2(0.0, 1.0)) - wall(w - vec2(0.0, 1.0)));
}
${NOISE}${BONEWORK}// Spilled blood creeps unevenly over the glaze, so its edge wanders where a held pool's is taut.
vec2 ragged(vec2 w, vec4 f) {
  float loose = f.b / max(f.a, 0.001);
  if (floating || f.a < 0.02 || loose < 0.05) return w;
  vec2 wide = vec2(cloud(w * 0.13), cloud(w * 0.13 + 19.0)) - 0.5;
  return w + wide * 6.5 * smoothstep(0.05, 0.6, loose);
}

// How deep the acid is here. Puddles run together, and their edges creep.
float corrosive(vec2 w) {
  if (acidCount == 0) return 0.0;
  vec2 p = w + (vec2(cloud(w * 0.11 + time * 0.10), cloud(w * 0.11 + 31.0 - time * 0.08)) - 0.5) * 9.0;
  float sum = 0.0;
  for (int i = 0; i < acidCount; i++) {
    vec2 q = p - acid[i].xy;
    float k = max(1.0 - dot(q, q) / (acid[i].z * acid[i].z * 1.7), 0.0);
    sum += k * k * k;
  }
  return sum;
}
// Bubbles that swell and burst, one to a cell. Returns the ring of light round each, and its inside.
vec2 bubbles(vec2 w, float size, float speed) {
  vec2 g = w / size, cell = floor(g);
  float born = hash(cell), t = fract(time * speed * (0.6 + 0.8 * born) + born * 7.0);
  vec2 q = fract(g) - 0.5 - (vec2(hash(cell + 3.0), hash(cell + 9.0)) - 0.5) * 0.45;
  float r = 0.30 * sqrt(t) * step(t, 0.9) * step(0.35, hash(cell + floor(time * speed))), d = length(q);
  return vec2(smoothstep(r - 0.11, r - 0.02, d) * (1.0 - smoothstep(r, r + 0.05, d)), 1.0 - smoothstep(r - 0.06, r, d)) * step(0.02, r);
}

// A ring that spreads through a side's own blood each time its heart beats.
vec2 ripple(vec2 w, vec4 h) {
  vec2 q = w - h.xy;
  float r = length(q) + 0.001, front = r - h.z * 78.0;
  return q / r * cos(front * 0.62) * exp(-front * front * 0.012) * exp(-h.z * 2.6) * h.w;
}

${DYED}${ROOM}
vec2 ring(vec2 q, float r) {
  float x = length(q) - r;
  return normalize(q + 0.001) * x * exp(-x * x * 1.6);
}
vec2 groove(vec2 q, vec2 across, float at) {
  float x = dot(q, across) - at;
  return across * x * exp(-x * x * 1.6);
}
// Which way the nearest arm of the Star lies. The first points up the screen, against "down".
vec2 armWay(vec2 q) {
  vec2 best = -down;
  for (int k = 1; k < 5; k++) {
    float a = float(k) * 1.2566371;
    vec2 way = vec2(-down.x * cos(a) + down.y * sin(a), -down.x * sin(a) - down.y * cos(a));
    if (dot(q, way) > dot(q, best)) best = way;
  }
  return best;
}
// Chevrons down an arm, pointing to the middle. They light up from the pool inwards as a warning, then
// race in with the flush. Returns how gilded this place is, and how brightly it glows.
vec2 chevrons(vec2 w) {
  vec2 q = w - world * 0.5, way = armWay(q);
  float along = dot(q, way), across = abs(way.x * q.y - way.y * q.x);
  float run = dot(way, flushed.xy) > 0.9 ? flushed.z : 0.0, warn = dot(way, warned.xy) > 0.9 ? warned.z : 0.0;
  float s = (along - across * 0.8 - run * 150.0) / 13.0, c = abs(fract(s) - 0.5) * 13.0;
  float mark = (1.0 - smoothstep(1.5 - px, 1.5 + px, 6.5 - c)) * (1.0 - smoothstep(12.0, 13.0, across)) * smoothstep(80.0, 84.0, along) * (1.0 - smoothstep(134.0, 138.0, along));
  float lit = warn > 0.0 ? smoothstep(0.0, 14.0, along - mix(150.0, 76.0, warn)) * (0.75 + 0.25 * sin(time * mix(6.0, 22.0, warn))) : 0.0;
  return vec2(mark, max(lit, min(run * 2.0, 1.0)));
}
// Where the Wound is about to tear, and where it's tearing. Returns how hot the line is, then how open.
vec2 tearing(vec2 w) {
  vec2 q = w - world * 0.5;
  float wander = (cloud(w * 0.09) - 0.5) * 11.0 + (cloud(w * 0.33) - 0.5) * 5.0;
  float off = abs(warned.x * q.y - warned.y * q.x + wander), gone = abs(flushed.x * q.y - flushed.y * q.x + wander);
  float beat = 0.72 + 0.28 * sin(time * mix(6.0, 24.0, warned.z));
  float hot = warned.z > 0.0 ? (1.3 * exp(-off * mix(0.6, 0.25, warned.z)) + 0.55 * exp(-off * 0.055)) * smoothstep(0.0, 0.2, warned.z) * beat : 0.0;
  float wide = 9.0 * sin(3.1416 * min(flushed.z, 1.0)) * (0.5 + cloud(w * 0.12 + 40.0));
  hot += flushed.z > 0.0 ? 1.2 * flushed.z * exp(-max(gone - wide, 0.0) * 0.14) : 0.0;
  return vec2(hot, flushed.z > 0.0 ? 1.0 - smoothstep(wide - 1.5, wide, gone) : 0.0);
}
// Patterns pressed into the china, which hint at what each vessel does.
vec2 grooves(vec2 w) {
  vec2 q = w - world * 0.5;
  if (vessel == 1) return ring(q, 24.0) + ring(q, 46.0) + ring(q, 49.5) + ring(q, 72.0);
  if (vessel == 2) { q.x = abs(q.x); vec2 g = ring(q - vec2(82.0, 0.0), 40.0) + ring(q - vec2(82.0, 0.0), 43.5); return w.x < world.x * 0.5 ? vec2(-g.x, g.y) : g; }
  if (vessel == 3) return vec2(0.0);
  if (vessel == 4) {
    // Vanes that turn with the drum, swept back towards the rim, and rings that don't.
    float r = length(q), a = atan(q.y, q.x) + r * 0.011 - spin, x = (fract(a * 15.0 / 6.28318) - 0.5) * r * 0.41888;
    vec2 vane = vec2(-q.y, q.x) / max(r, 1.0) * x * exp(-x * x * 0.35) * smoothstep(78.0, 92.0, r) * (1.0 - smoothstep(176.0, 186.0, r)) * 1.3;
    return vane + ring(q, 190.0) + ring(q, 193.5) + ring(q, 38.0) + ring(q, 41.5);
  }
  if (vessel == 5) {
    vec2 way = armWay(q);
    return ring(q, 34.0) + ring(q, 37.5) + ring(q - way * 168.0, 27.0) + ring(q - way * 168.0, 30.5);
  }
  if (vessel == 6) return groove(q, vec2(0.0, 1.0), 26.0) + groove(q, vec2(0.0, 1.0), -26.0) + groove(q, vec2(1.0, 0.0), 0.0);
  if (vessel == 7) return vec2(0.0);
  if (vessel == 8) return ring(q, 46.0) + ring(q, 49.5);
  if (vessel > 8) return vec2(0.0);
  return ring(q, 30.0) + ring(q, 33.5);
}

// Living skin, close to. It fills the screen: there's no dish here.
// How near the cuts this is, from 0 to 1. The numbers match cut_line in ../duel/skin.blood.
float sore(vec2 w) {
  float near = 1e3;
  for (int k = 0; k < 2; k++) {
    vec4 cut = k == 0 ? vec4(-66.0, -36.0, -0.14, 90.0) : vec4(84.0, 48.0, 0.38, 70.0);
    vec2 q = w - world * 0.5 - cut.xy;
    float along = q.x * cos(cut.z) + q.y * sin(cut.z), off = q.y * cos(cut.z) - q.x * sin(cut.z) - 9.0 * sin(along * 0.031 + 0.4);
    near = min(near, length(vec2(max(abs(along) - cut.w, 0.0), off)));
  }
  return 1.0 - smoothstep(4.0, 44.0, near + (cloud(w * 0.07) - 0.5) * 26.0);
}
vec3 flesh(vec2 w) {
  vec2 warp = vec2(cloud(w * 0.05), cloud(w * 0.05 + 13.0)) * 9.0;
  mat2 lean = mat2(0.90, 0.44, -0.44, 0.90);
  // The plates stretch the way the skin does, with longer creases running between bunches of them.
  vec3 small = plates(lean * (w + warp) * vec2(0.20, 0.31)), wide = plates(lean * (w + warp * 1.6) * vec2(0.045, 0.085) + 40.0);
  float soft = cloud(w * 0.028 + 60.0), puff = cloud(w * 0.017 + 3.0), pink = sore(w), taut = 1.0 - 0.75 * pink;
  vec2 slope = small.xy * lean * small.z * -0.24 * (0.45 + 0.75 * soft) * taut + wide.xy * lean * wide.z * -0.22 * taut;
  slope += vec2(cloud((w + vec2(5.0, 0.0)) * 0.017 + 3.0) - puff, cloud((w + vec2(0.0, 5.0)) * 0.017 + 3.0) - puff) * 3.4;
  vec3 n = normalize(vec3(-slope, 1.0)), l = normalize(vec3(light, 0.85));
  // Peach on top, with blood showing through from underneath in blotches.
  vec3 base = mix(vec3(0.985, 0.775, 0.655), vec3(0.955, 0.625, 0.530), smoothstep(0.25, 0.80, cloud(w * 0.021 + 7.0) * 0.7 + cloud(w * 0.11) * 0.3));
  base = mix(base, vec3(0.93, 0.36, 0.31), 0.62 * pink);
  // Light gets into the lines and comes out red, so they're never grey.
  base = mix(base, base * vec3(0.90, 0.70, 0.64), min(small.z * 0.36 * (0.4 + 0.8 * soft) + wide.z * 0.38, 1.0) * taut);
  base *= 0.97 + 0.06 * cloud(w * 0.9);
  // A pore here and there, where plates meet.
  vec2 g = w / 13.0, cell = floor(g), at = (fract(g) - 0.5 - (vec2(hash(cell), hash(cell + 5.0)) - 0.5) * 0.7) * 13.0;
  base = mix(base, base * vec3(0.72, 0.48, 0.43), 0.6 * step(0.35, hash(cell + 8.0)) * (1.0 - smoothstep(0.25, 0.95, length(at))));
  base *= 0.56 + 0.60 * max(dot(n, l), 0.0);
  // It has a little oil on it.
  base += pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 18.0) * vec3(1.0, 0.90, 0.82) * (0.10 + 0.10 * pink);
  // Fine hairs, all combed the same way, each out of a dimple of its own.
  for (int i = 0; i < 9; i++) {
    vec2 c = floor(w / 46.0) + vec2(i % 3 - 1, i / 3 - 1);
    if (hash(c + 21.0) < 0.42) continue;
    vec2 q = w - (c + 0.5 + (vec2(hash(c + 1.0), hash(c + 6.0)) - 0.5) * 0.9) * 46.0;
    float turn = 0.62 + (hash(c + 3.0) - 0.5) * 0.45, far = 24.0 + 16.0 * hash(c + 7.0);
    vec2 way = vec2(cos(turn), sin(turn));
    base = mix(base, base * vec3(0.66, 0.42, 0.38), 0.75 * (1.0 - smoothstep(0.5, 2.0, length(q))));
    float t = dot(q, way) / far;
    if (t < 0.0 || t > 1.0) continue;
    float bend = (4.0 + 5.0 * hash(c + 11.0)) * t * t, off = dot(q, vec2(-way.y, way.x)) - bend, thin = 0.50 * (1.0 - t) + 0.05;
    // It stands off the skin, so its shadow parts from it towards the tip.
    base *= 1.0 - 0.20 * (1.0 - t) * exp(-pow((off - 0.6 - 3.0 * t) * (1.3 - 0.8 * t), 2.0));
    base = mix(base, mix(vec3(0.27, 0.14, 0.09), vec3(0.52, 0.32, 0.20), t), (1.0 - smoothstep(thin - px * 0.5, thin + px, abs(off))) * (0.95 - 0.55 * t));
  }
  return base;
}
// Bone, with a hole stove in it. The marrow shows until the pieces are back, and gold runs along the joins.
vec3 bone(vec2 w) {
  vec2 q = w - world * 0.5, p = jag(q);
  float puff = cloud(q * 0.013 + 3.0), out_ = hole(p), lit, r = length(q);
  vec2 slope = vec2(cloud((q + vec2(6.0, 0.0)) * 0.013 + 3.0) - puff, cloud((q + vec2(0.0, 6.0)) * 0.013 + 3.0) - puff) * 4.0;
  // The whole of it curves away, up and down the screen.
  vec3 l = normalize(vec3(light, 0.85)), n = normalize(vec3(-slope + vec2(0.0, q.y * 0.0030), 1.0)), face = ivory(q);
  lit = max(dot(n, l), 0.0);
  float shine = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 22.0) * 0.16;
  // Cracks run out from the break.
  float ray = cloud(q / max(r, 1.0) * 3.1 + 20.0 + (vec2(cloud(q * 0.05), cloud(q * 0.05 + 7.0)) - 0.5) * 0.9), away = max(out_, 0.0);
  float crack = (1.0 - smoothstep(0.0, 0.7 / max(r, 40.0) + 0.012 * exp(-away * 0.05), abs(ray - 0.5))) * (1.0 - smoothstep(30.0, 105.0, away + cloud(q * 0.06) * 40.0));
  vec3 c = mix(face, vec3(0.33, 0.13, 0.10), crack * 0.85);
  c = mix(c, c * vec3(0.97, 0.66, 0.60), 0.60 * exp(-away * 0.055));
  c = c * (0.50 + 0.62 * lit) + shine * vec3(1.0, 0.97, 0.90);
  if (out_ > 2.5) return c;
  int id = 0; float inside = -1e3;
  for (int k = 0; k < 8; k++) { float d = chip(p, k); if (d > inside) { inside = d; id = k; } }
  float m = places[id].z;
  // Spongy bone over red marrow, in the shadow of the edge above it.
  vec3 net = plates(q * 0.21 + 3.0), net2 = plates(q * 0.13 + 30.0);
  float wall_ = max(net.z * 0.85, net2.z * 0.55);
  vec3 deep = mix(vec3(0.30, 0.018, 0.030), vec3(0.60, 0.10, 0.09), cloud(q * 0.12)) * (0.62 + 0.5 * cloud(q * 0.5));
  deep = mix(deep, vec3(0.82, 0.55, 0.44) * (0.55 + 0.5 * dot(normalize(vec3(net.xy * net.z * 0.9, 1.0)), l)), wall_ * 0.72);
  deep *= mix(0.34, 1.0, smoothstep(2.0, -9.0, hole(jag(q + light * 8.0))));
  if (m <= 0.0) {
    // A glow in the shape of the piece that goes here.
    float ring = 1.0 - smoothstep(0.6, 3.2, inside);
    deep = mix(deep, vec3(1.0, 0.74, 0.30), -m * (0.34 + 0.60 * ring));
  } else {
    float seam = 1.0 - smoothstep(0.75, 0.75 + 2.0 * px, inside), edge = 1.0 - smoothstep(0.7, 2.8, inside);
    vec3 set = face * (0.50 + 0.62 * lit) * (1.0 - 0.20 * edge) + shine;
    set = mix(set, GOLD * (0.60 + 0.70 * lit) + vec3(0.5, 0.36, 0.14) * pow(cloud(q * 0.9), 3.0), seam);
    // It flashes as it sets.
    deep = set + vec3(0.75, 0.50, 0.18) * (1.0 - m) * (0.4 + seam);
  }
  // The broken lip, lit on the far side.
  float lip = smoothstep(-1.6, 0.4, out_);
  vec2 way = q / max(r, 1.0);
  return mix(deep, c * (0.86 + 0.5 * dot(-way, light)), lip);
}
// Lung, wet and spongy, swelling with every breath. It's a poor colour round the sacs that have gone flat.
vec3 lung(vec2 w) {
  float breath = sin(time * 1.1), blue = 0.0;
  for (int k = 0; k < 10; k++) { vec2 d = w - places[k].xy; blue = max(blue, (1.0 - places[k].z) * exp(-dot(d, d) / 1500.0)); }
  vec2 q = (w - world * 0.5) * (1.0 - 0.012 * breath), warp = vec2(cloud(q * 0.04), cloud(q * 0.04 + 13.0)) * 13.0;
  vec3 big = plates((q + warp) * vec2(0.040, 0.047) + 9.0), small = plates((q + warp * 0.5) * 0.155 + 70.0);
  float puff = cloud(q * 0.016 + 3.0);
  vec2 slope = big.xy * big.z * (0.27 + 0.07 * breath) + small.xy * small.z * 0.11 * (1.0 - 0.5 * big.z);
  slope += vec2(cloud((q + vec2(5.0, 0.0)) * 0.016 + 3.0) - puff, cloud((q + vec2(0.0, 5.0)) * 0.016 + 3.0) - puff) * -3.0;
  vec3 n = normalize(vec3(slope, 1.0)), l = normalize(vec3(light, 0.85));
  vec3 c = mix(vec3(0.965, 0.640, 0.620), vec3(0.860, 0.440, 0.475), smoothstep(0.25, 0.80, cloud(q * 0.026 + 7.0) * 0.6 + cloud(q * 0.09) * 0.4));
  c = mix(c, c * vec3(0.74, 0.55, 0.62), big.z * 0.50);
  c = mix(c, c * vec3(0.90, 0.78, 0.80), small.z * 0.42 * (1.0 - big.z));
  c *= 0.965 + 0.07 * cloud(q * 0.55);
  // Fine vessels, red and blue, creeping over it.
  float a = abs(cloud(q * 0.030 + cloud(q * 0.06) * 1.2 + 50.0) - 0.5), b = abs(cloud(q * 0.027 + cloud(q * 0.07) * 1.1 + 90.0) - 0.5);
  c = mix(c, vec3(0.66, 0.10, 0.13), 0.55 * (1.0 - smoothstep(0.006, 0.020, a)));
  c = mix(c, vec3(0.34, 0.28, 0.50), 0.50 * (1.0 - smoothstep(0.005, 0.018, b)));
  c = mix(c, vec3(0.42, 0.37, 0.52) * (0.75 + 0.5 * cloud(q * 0.07)), blue * 0.72);
  return c * (0.50 + 0.66 * max(dot(n, l), 0.0)) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.10 + pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 40.0) * 0.09;
}
// How much gold shows this far from the middle of somewhere that's been mended: a seam in every crack.
float scar(vec2 d, float r, float seed) { return (1.0 - smoothstep(0.55 * r, r, length(d) + (cloud(d * 0.5 + seed) - 0.5) * 6.0)) * smoothstep(0.68, 0.80, plates(d * 0.13 + seed * 7.0).z); }
// An artery's lining: folds running the way the blood does, with red cells tumbling past over it.
vec3 artery(vec2 w) {
  vec2 q = w - world * 0.5;
  float y = q.y + cloud(q * vec2(0.012, 0.03) + 2.0) * 18.0, x = q.x * 0.006;
  float fold = cloud(vec2(x, y * 0.052) + 11.0), fine = cloud(vec2(x * 3.0, y * 0.21) + 31.0);
  float dy = (cloud(vec2(x, (y + 3.0) * 0.052) + 11.0) - fold) * 2.0 + (cloud(vec2(x * 3.0, (y + 1.2) * 0.21) + 31.0) - fine) * 0.45;
  vec3 n = normalize(vec3(0.0, -dy + q.y * 0.0036, 1.0)), l = normalize(vec3(light, 0.85));
  vec3 c = mix(vec3(0.800, 0.250, 0.225), vec3(0.955, 0.560, 0.480), fold * 0.75 + fine * 0.25);
  // Rings of muscle show through it.
  c *= 0.94 + 0.08 * smoothstep(0.3, 0.7, cloud(vec2(q.x * 0.075 + cloud(q * 0.03) * 2.0, 4.0)));
  c *= 0.97 + 0.06 * cloud(w * 0.8);
  float fat = 0.0, gold = 0.0;
  for (int k = 0; k < 8; k++) {
    vec2 d = q + world * 0.5 - places[k].xy;
    if (dot(d, d) > 3600.0) continue;
    if (places[k].z < 1.0) fat = max(fat, exp(-dot(d * vec2(0.8, 1.15), d * vec2(0.8, 1.15)) / 620.0)); else gold = max(gold, scar(d, 19.0, float(k)));
  }
  c = mix(c, vec3(0.93, 0.74, 0.40), fat * 0.62 * (0.6 + 0.6 * cloud(q * 0.12)));
  c = c * (0.44 + 0.70 * max(dot(n, l), 0.0)) + pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 30.0) * 0.16;
  c = mix(c, GOLD * (0.75 + 0.6 * cloud(w * 0.7)), gold);
  for (int k = 0; k < 2; k++) {
    float size = k == 0 ? 47.0 : 33.0, fast = k == 0 ? 1.0 : 0.62, round_ = k == 0 ? 7.5 : 4.6;
    vec2 g = (q - vec2(rush.x * fast, 0.0)) / size + float(k) * 7.3, cell = floor(g);
    if (hash(cell + 2.0) < 0.42) continue;
    vec2 at = (fract(g) - 0.5 - (vec2(hash(cell), hash(cell + 5.0)) - 0.5) * 0.62) * size;
    float turn = hash(cell + 9.0) * 3.1 + rush.x * 0.012 * (hash(cell + 4.0) - 0.5), flat_ = 0.45 + 0.55 * hash(cell + 12.0);
    at = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * at;
    // Faster blood smears them out.
    float r = length(at * vec2(1.0 - 0.25 * rush.y, 1.0 / flat_)) / round_, cellular = 1.0 - smoothstep(1.0 - 0.12, 1.0 + 0.12, r);
    c = mix(c, mix(vec3(0.62, 0.035, 0.05), vec3(0.86, 0.14, 0.12), smoothstep(0.35, 0.85, r)) * (0.8 + 0.3 * at.y / -round_), cellular * (k == 0 ? 0.50 : 0.34));
  }
  return c;
}
// Thick folds of flesh, winding about and running into each other: 1 along the top of one and 0 down in the
// groove between two. way is how they mostly run, and wind how much they wander off it.
float folds(vec2 q, vec2 way, float wind) {
  q = mat2(0.86, 0.51, -0.51, 0.86) * q;
  float s = 0.5 + 0.5 * cos(dot(q, way) + wind * (cloud(q * 0.0165 + 5.0) + 0.36 * cloud(q * 0.041 + 40.0)));
  return 1.0 - pow(1.0 - s, 2.6);
}
// A thread of blood vessel that comes and goes. at picks which.
float vessels(vec2 q, float at, float thin) {
  float v = cloud(q * 0.021 + cloud(q * 0.052 + at) * 1.5 + at) + 0.10 * cloud(q * 0.17 + at), there = smoothstep(0.40, 0.62, cloud(q * 0.013 + at * 3.0));
  return (1.0 - smoothstep(thin * 0.35, thin, abs(v - 0.55))) * there;
}
// The stomach's lining, slick with mucus. The raw patches heal over where you sweep, with gold round the join.
vec3 stomach(vec2 w) {
  vec2 q = w - world * 0.5, run = vec2(0.045, 0.135), g = mat2(0.80, 0.60, -0.60, 0.80) * q; g += vec2(cloud(g * 0.13), cloud(g * 0.13 + 9.0)) * 7.0;
  float all_ = 0.0, left = 0.0; vec2 fall = vec2(0.0);
  for (int k = 0; k < 16; k++) {
    vec2 d = w - places[k].xy; float e = exp(-dot(d, d) / 170.0), m = clamp(1.0 - places[k].z, 0.0, 1.0);
    all_ += e; left += e * m; fall += d * e * m;
  }
  float rough = (cloud(g * 0.17) - 0.5) * 0.34;
  float patch_ = smoothstep(0.34, 0.60, all_ + rough), raw = smoothstep(0.40, 0.56, left + rough), sore_ = smoothstep(0.02, 0.50, left);
  float h = folds(q, run, 9.0), hx = folds(q + vec2(3.0, 0.0), run, 9.0), hy = folds(q + vec2(0.0, 3.0), run, 9.0), fine = cloud(g * 0.24), crust = cloud(g * 0.13 + 3.0) * 0.6 + fine * 0.4;
  // It's worn flat where it's sore.
  float flat_ = 1.0 - 0.80 * patch_;
  vec2 slope = vec2(hx - h, hy - h) * 1.30 * flat_ + vec2(cloud(g * 0.24 + vec2(0.3, 0.0)) - fine, cloud(g * 0.24 + vec2(0.0, 0.3)) - fine) * (0.25 + 1.3 * raw);
  slope -= fall * 0.030 * (1.0 - raw) + fall * 0.045 * raw * (1.0 - smoothstep(0.5, 1.2, left));
  vec3 n = normalize(vec3(-slope, 1.0)), l = normalize(vec3(light, 0.85));
  vec3 c = mix(vec3(0.60, 0.150, 0.130), mix(vec3(0.930, 0.430, 0.330), vec3(0.965, 0.600, 0.470), cloud(q * 0.05)), mix(smoothstep(-0.1, 0.85, h), 0.85, 1.0 - flat_));
  c = mix(c, vec3(0.80, 0.10, 0.09), sore_ * (1.0 - raw) * 0.75);
  // Raw: a yellowish crust over wet red.
  c = mix(c, mix(vec3(0.42, 0.015, 0.025), vec3(0.93, 0.80, 0.52), smoothstep(0.38, 0.64, crust) * 0.85), raw);
  // A gleaming new lining where you've been.
  float fresh = patch_ * (1.0 - raw);
  c = mix(c, vec3(1.0, 0.70, 0.62), fresh * 0.72);
  c = c * (0.42 + 0.74 * max(dot(n, l), 0.0)) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * (0.16 + 0.22 * fresh) + pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 55.0) * (0.22 + 0.25 * raw);
  float rim = (1.0 - smoothstep(0.035, 0.085, abs(all_ + rough - 0.47))) * (1.0 - smoothstep(0.02, 0.25, left));
  return mix(c, GOLD * (0.70 + 0.65 * cloud(q * 0.6)) + 0.12, rim);
}
// An iris big enough to swim across, under a wet, clear cornea.
vec3 iris(vec2 w) {
  vec2 q = w - world * 0.5, way = q / max(length(q), 0.01);
  float r = length(q), wide = 31.0 + 1.8 * sin(time * 0.8) + 1.2 * sin(time * 1.9);
  float out_ = clamp((r - wide) / (158.0 - wide), 0.0, 1.0), wave = (cloud(way * 6.0 + out_ * 1.5) - 0.5) * 0.09;
  float thick_ = cloud(way * 17.0 + out_ * 1.2 + wave * 20.0), thin = cloud(way * 46.0 + out_ * 2.5), hair = cloud(way * 95.0 + out_ * 3.0);
  float fibre = thick_ * 0.45 + thin * 0.35 + hair * 0.20, ruff = 0.27 + wave + (thick_ - 0.5) * 0.07;
  vec3 c = mix(vec3(0.030, 0.150, 0.190), vec3(0.440, 0.700, 0.690), smoothstep(0.28, 0.74, fibre));
  // Amber round the pupil, out to a frilled edge.
  vec3 amber = mix(vec3(0.33, 0.13, 0.035), vec3(0.93, 0.66, 0.27), smoothstep(0.28, 0.72, fibre));
  c = mix(amber, c, smoothstep(ruff - 0.05, ruff + 0.10, out_));
  c += vec3(0.30, 0.27, 0.18) * exp(-pow((out_ - ruff) * 26.0, 2.0)) * (0.3 + thin);
  // Hollows between the fibres.
  c *= 1.0 - 0.60 * smoothstep(0.60, 0.78, cloud(way * 9.0 + out_ * 3.4 + 20.0)) * smoothstep(ruff, ruff + 0.12, out_) * (1.0 - smoothstep(0.62, 0.85, out_));
  c *= (0.62 + 0.55 * dot(way, -light) * 0.5 + 0.30) * (1.0 - 0.76 * smoothstep(0.78, 0.96, out_));
  c *= smoothstep(-0.004, 0.030, out_);
  if (r > 146.0) {
    vec3 white = vec3(0.90, 0.865, 0.835) * (0.80 + 0.12 * cloud(q * 0.03));
    white = mix(white, vec3(0.72, 0.09, 0.08), min(0.62 * vessels(q, 50.0, 0.020) + 0.40 * vessels(q * 1.3, 90.0, 0.014), 1.0));
    c = mix(c, white * (0.45 + 0.55 * smoothstep(150.0, 172.0, r)), smoothstep(147.0, 159.0, r));
  }
  float gold = 0.0, hurt = 0.0;
  for (int k = 0; k < 7; k++) {
    vec2 d = w - places[k].xy; float e = exp(-dot(d, d) / 420.0);
    if (places[k].z < 1.0) hurt = max(hurt, e); else gold = max(gold, scar(d, 13.0, float(k) + 3.0));
  }
  c = mix(c, vec3(0.62, 0.05, 0.05) * (0.6 + 0.8 * fibre), hurt * 0.80);
  c = mix(c, GOLD * (0.75 + 0.6 * cloud(w * 0.7)) + 0.08, gold);
  // The window, bent round the cornea.
  vec2 b = q / 175.0; vec3 n = normalize(vec3(b * 0.95 + (vec2(cloud(q * 0.02 + time * 0.05), cloud(q * 0.02 + 8.0)) - 0.5) * 0.05, 1.0));
  return c + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.30 * (1.0 - smoothstep(150.0, 200.0, r) * 0.6);
}
// The brain's folds, under a wet skin with vessels in it. It's dark except round the nerves that fire.
vec3 brain(vec2 w) {
  vec2 q = w - world * 0.5, run = vec2(0.075, 0.065);
  float h = folds(q, run, 15.0), hx = folds(q + vec2(3.0, 0.0), run, 15.0), hy = folds(q + vec2(0.0, 3.0), run, 15.0), fine = cloud(q * 0.09), lit_ = 0.0;
  for (int k = 0; k < 9; k++) { vec2 d = w - places[k].xy; lit_ += clamp(places[k].z, 0.0, 1.0) * exp(-dot(d, d) / 3200.0); }
  lit_ = min(lit_, 1.0);
  vec3 n = normalize(vec3(-vec2(hx - h, hy - h) * 1.45 - vec2(cloud(q * 0.09 + vec2(0.3, 0.0)) - fine, cloud(q * 0.09 + vec2(0.0, 0.3)) - fine) * 0.6, 1.0)), l = normalize(vec3(light, 0.85));
  vec3 c = mix(vec3(0.33, 0.085, 0.095), mix(vec3(0.830, 0.560, 0.530), vec3(0.925, 0.740, 0.680), fine), smoothstep(0.0, 0.62, h));
  c = mix(c, vec3(0.62, 0.05, 0.07), 0.80 * vessels(q, 50.0, 0.034));
  c = mix(c, vec3(0.28, 0.13, 0.33), 0.65 * vessels(q * 1.2, 90.0, 0.026));
  c = c * (0.42 + 0.74 * max(dot(n, l), 0.0)) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.15 + pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 50.0) * 0.16;
  return c * mix(vec3(0.50, 0.50, 0.62), vec3(1.05, 0.98, 0.90), lit_) + vec3(0.30, 0.16, 0.05) * lit_ * lit_ * 0.45;
}
// A site of the body fills the screen. It's seen as if through a glass, so it falls into shadow round the edge.
vec3 bodyAt(vec2 w) {
  vec2 v = (w - seen.xy) / seen.zw - 0.5;
  vec3 c = vessel == 11 ? flesh(w) : vessel == 12 ? bone(w) : vessel == 13 ? lung(w) : vessel == 14 ? artery(w) : vessel == 15 ? stomach(w) : vessel == 16 ? iris(w) : brain(w);
  return c * (1.0 - 0.55 * smoothstep(0.38, 0.76, length(v)));
}

vec3 porcelain(vec2 w, float d) {
  vec2 c = (w - world * 0.5) / world;
  vec3 base = mix(vec3(0.885, 0.85, 0.80), vec3(0.965, 0.945, 0.91), 0.5 - dot(c, light) * 0.9);
  // The wall throws a shadow on the lit side and catches light on the other.
  float curve = smoothstep(-26.0, 0.0, d);
  base *= 1.0 + min(curve * curve * dot(wallSlope(w), light) * -0.42, vessel == 4 ? 0.05 : 1.0);
  base *= 1.0 - 0.10 * curve;
  base *= 1.0 - 0.10 * dot(grooves(w), light);
  if (vessel == 7) base = mix(base, base * vec3(1.0, 0.80, 0.78), 0.35 + 0.5 * curve);
  if (vessel == 4) base = mix(base, base * vec3(0.80, 0.93, 0.86), 0.35 + 0.5 * curve);
  if (vessel == 5) {
    base = mix(base, base * vec3(0.78, 0.85, 1.0), 0.35 + 0.5 * curve);
    vec2 sign_ = chevrons(w);
    base = mix(base, GOLD * 0.95, sign_.x * 0.55);
    base = mix(base, vec3(1.0, 0.72, 0.22), sign_.x * sign_.y);
    // The whole arm warms up under the sign.
    vec2 q = w - world * 0.5;
    base = mix(base, base * vec3(1.06, 0.86, 0.60), sign_.y * 0.75 * smoothstep(70.0, 110.0, dot(q, armWay(q))));
    base += vec3(0.16, 0.07, 0.0) * sign_.y * smoothstep(70.0, 110.0, dot(q, armWay(q)));
  }
  if (vessel == 9) {
    // Cool glass, printed with a scale down one side of the barrel.
    base = mix(base, base * vec3(0.86, 0.97, 1.0), 0.5 + 0.5 * curve);
    float s = along(w) - 38.0, n = floor(s / 11.0 + 0.5), side = (w.y - 90.0) * plunger.y;
    float big = mod(n, 5.0) == 0.0 ? 1.0 : 0.0, in_ = step(-0.5, n) * step(n, 17.5);
    float tick = (1.0 - smoothstep(0.45 - px, 0.45 + px + 0.15, abs(s - n * 11.0))) * smoothstep(64.0 - 11.0 * big - px, 64.0 - 11.0 * big + px, side) * (1.0 - smoothstep(72.0 - px, 72.0 + px, side));
    base = mix(base, vec3(0.13, 0.22, 0.27), tick * in_ * 0.62);
  }
  if (vessel > 10) base = bodyAt(w);
  if (vessel == 10) {
    // Raw flesh, redder and rougher towards the edge.
    float grain = cloud(w * vec2(0.05, 0.16) + cloud(w * 0.04) * 4.0);
    base = mix(base, base * vec3(0.97, 0.70, 0.62), 0.55 + 0.45 * curve);
    base *= 1.0 - 0.13 * smoothstep(0.35, 0.75, grain);
    base = mix(base, vec3(0.62, 0.17, 0.15), 0.45 * curve * curve);
    vec2 t = tearing(w);
    base = mix(base, vec3(0.98, 0.34, 0.16), min(t.x, 1.0) * 0.85);
    base = mix(base, vec3(0.20, 0.0, 0.015), t.y);
  }
  vec4 glaze = vessel > 10 ? vec4(cloud(w * 0.3), cloud(w * 0.3 + 9.0), 0.5, 1.0) : texture(ware, w / world);
  float k = glaze.a * 6.0;
  float seam = 1.0 - smoothstep(0.45, 0.45 + max(px, 0.25), k);
  base *= 1.0 - 0.16 * exp(-k * 1.3);
  base = mix(base, GOLD * (0.72 + 0.75 * (seam > 0.0 ? cloud(w * 1.4) : 0.0)), seam);
  // Old blood dries darker at its edge, and fresh smears stay wet enough to shine.
  // Its edge wanders a little, as liquid does when it creeps over a glaze.
  vec2 uv = clamp((w + (glaze.rg - 0.5) * 3.4) / world, 0.0, 1.0);
  vec4 s = texture(stain, uv) * (vessel > 10 ? step(0.0, -wall(w)) : 1.0);
  vec2 e = vec2(0.9) / world;
  vec4 gx = texture(stain, uv + vec2(e.x, 0)) - texture(stain, uv - vec2(e.x, 0));
  vec4 gy = texture(stain, uv + vec2(0, e.y)) - texture(stain, uv - vec2(0, e.y));
  vec4 edge = clamp(sqrt(gx * gx + gy * gy) * 1.4, 0.0, 0.35) * smoothstep(0.02, 0.12, s);
  s *= 0.74 + 0.52 * glaze.b;
  base = mix(base, base * vec3(0.80, 0.27, 0.25), clamp(s.r + edge.r, 0.0, 1.0));
  base = mix(base, base * vec3(0.42, 0.38, 0.46), clamp(s.g + edge.g, 0.0, 1.0));
  base = mix(base, base * vec3(0.90, 0.66, 0.24), clamp(s.b + edge.b, 0.0, 1.0));
  base = mix(base, base * vec3(0.44, 0.68, 0.78), clamp(s.a + edge.a, 0.0, 1.0));
  float wet = smoothstep(0.30, 0.42, max(max(s.r, s.g), max(s.b, s.a)));
  base += wet * 0.05 * smoothstep(0.50, 0.70, glaze.b);
  for (int i = 0; i < holeCount; i++) {
    // A hole: a gilded lip round darkness.
    vec2 q = w - holes[i].xy;
    float h = length(q), size = holes[i].z, wide = size * 0.16 + 1.0;
    if (size <= 0.0) continue;
    base *= 1.0 - 0.35 * exp(-max(h - size - wide, 0.0) * 0.16);
    float lip = smoothstep(size - px, size + px, h) * (1.0 - smoothstep(size + wide - px, size + wide + px, h));
    base = mix(base, GOLD * (0.75 + 0.5 * dot(normalize(q + 0.001), -light)), lip);
    base = mix(vec3(0.05, 0.015, 0.02) * (1.0 + h * 0.2), base, smoothstep(size - px, size + px, h));
  }
  return base;
}

vec3 liquid(vec2 w, vec4 f, float t) {
  const float e = 1.1;
  float right = total(w + vec2(e, 0.0)), left = total(w - vec2(e, 0.0)), down = total(w + vec2(0.0, e)), up = total(w - vec2(0.0, e));
  vec2 lip = vec2(bulge(right) - bulge(left), bulge(down) - bulge(up));
  // Wider taps make a pool swell towards its middle, and the drops underneath ruffle the top.
  vec2 swell = vec2(bulge(total(w + vec2(8.0, 0.0))) - bulge(total(w - vec2(8.0, 0.0))), bulge(total(w + vec2(0.0, 8.0))) - bulge(total(w - vec2(0.0, 8.0))));
  vec2 ruffle = vec2(right - left, down - up);
  float deep = bulge(t);
  vec4 o = R(w, t);
  vec3 share = pow(f.rgb / max(t, 0.001), vec3(5.0));
  vec2 extra = pow(o.rg / max(t, 0.001), vec2(5.0));
  float all = share.r + share.g + share.b + extra.x + extra.y + 1e-5;
  share /= all;
  extra /= all;
  // Every drop has its own shade, so the pools show streaks that fold and stretch as they flow.
  float streak = clamp((o.b / max(t, 0.001) - 0.5) * 3.4, -1.0, 1.0);
  // Spilled blood lies flatter: a wet film with a raised edge, not a bead.
  // Thick blood stands taller, moves slower and is a richer red.
  float rich = thick * share.r;
  vec2 tilt = -lip * mix(1.7, 0.95, share.b) * (1.0 + 0.7 * rich) - swell * mix(0.42, 0.10, share.b) - ruffle * 0.18 * deep * (1.0 - 0.6 * rich);
  tilt += ((ripple(w, hearts[0]) + ripple(w, hearts[4])) * share.r * (1.0 - 0.5 * thick) + ripple(w, hearts[1]) * share.g + ripple(w, hearts[2]) * extra.x + ripple(w, hearts[3]) * extra.y) * deep;
  vec3 n = normalize(vec3(tilt, 1.0));

  vec3 crimson = mix(vec3(0.88, 0.075, 0.09), vec3(0.50, 0.004, 0.028), deep);
  crimson *= 1.0 + streak * 0.07 * deep;
  crimson.r += max(streak, 0.0) * 0.03 * deep;
  vec3 ink = mix(vec3(0.20, 0.16, 0.25), vec3(0.030, 0.022, 0.046), smoothstep(0.0, 0.75, deep));
  // Black bile has an oily film that turns violet and teal with the angle and the flow.
  float film = n.x * 1.9 - n.y * 1.3 + streak * 1.15 + time * 0.05;
  vec3 oil = 0.5 + 0.5 * cos(6.2832 * (film + vec3(0.02, 0.36, 0.72)));
  oil = mix(vec3(0.42, 0.30, 0.78), oil * vec3(0.62, 0.62, 0.95), 0.55);
  ink += oil * (0.022 + 0.24 * pow(1.0 - n.z, 0.9) + 0.040 * max(streak, 0.0)) * smoothstep(0.1, 0.8, deep);
  vec3 loose = mix(vec3(0.90, 0.55, 0.50), vec3(0.64, 0.23, 0.23), deep) * (1.0 + streak * 0.07);
  // Yellow bile is syrupy and lit from within. Phlegm is cold and a little milky.
  vec3 bile = mix(vec3(0.98, 0.74, 0.20), vec3(0.70, 0.36, 0.015), deep) * (1.0 + streak * 0.10 * deep);
  vec3 phlegm = mix(vec3(0.56, 0.80, 0.86), vec3(0.05, 0.30, 0.46), deep) * (1.0 + streak * 0.14 * deep);
  vec4 hue = dyed(vec4(share.rg, extra));
  vec3 body = (crimson * hue.x + ink * hue.y + bile * hue.z + phlegm * hue.w) * mix(vec3(1.0), vec3(0.86, 0.80, 1.25), rich) + loose * share.b;

  // Where two sides press together, the front line goes dark.
  float a = max(max(f.r, max(f.g, f.b)), max(o.r, o.g));
  float second = t - a;
  body *= 1.0 - 0.6 * smoothstep(0.5, 1.0, second / max(a, 0.001));

  vec3 l = normalize(vec3(light, 0.85));
  body *= 0.48 + 0.72 * max(dot(n, l), 0.0);
  // Light passes through thin edges on the far side and glows.
  float through = (1.0 - deep) * smoothstep(0.0, 0.8, dot(n.xy, -light));
  body += (vec3(0.75, 0.09, 0.06) * hue.x + vec3(0.16, 0.09, 0.30) * hue.y + vec3(0.80, 0.46, 0.06) * hue.z + vec3(0.16, 0.42, 0.50) * hue.w + vec3(0.50, 0.22, 0.18) * share.b) * through * 0.75;
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  float fresnel = 0.55 + 0.45 * pow(1.0 - n.z, 1.5);
  body += room(r) * fresnel;
  body += vec3(0.42, 0.36, 0.46) * smoothstep(0.02, 0.75, dot(r.xy, light)) * (0.06 + 0.26 * hue.y);
  body += pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 160.0) * 0.35;
  // A thread of gold runs round the edge of thick blood.
  float thread = smoothstep(EDGE + 0.10, EDGE + 0.22, t) * (1.0 - smoothstep(EDGE + 0.42, EDGE + 0.62, t)) * smoothstep(0.75, 0.95, share.r) * thick;
  body = mix(body, GOLD * (0.55 + 0.75 * max(dot(n, l), 0.0)), thread * 0.85);
  // A callus: the edge of your blood sets into cracked horn, which stays put as your heart moves.
  bool twins = callus.y >= 0.0 && distance(w, hearts[4].xy) < distance(w, hearts[0].xy);
  float hard = twins ? callus.y : callus.x;
  vec2 h = (w - (twins ? hearts[4].xy : hearts[0].xy)) * 0.22;
  float grain = cloud(h), seam = abs(cloud(h * 0.9 + 7.0) - 0.5), rind = total(w - swell / (length(swell) + 0.02) * 7.5 * hard);
  float shell = (1.0 - smoothstep(0.75, 1.0, rind + (grain - 0.5) * 1.1)) * smoothstep(0.55, 0.85, share.r) * smoothstep(0.0, 0.25, hard);
  vec2 ridge = vec2(cloud(h + vec2(0.3, 0.0)) - grain, cloud(h + vec2(0.0, 0.3)) - grain);
  vec3 plate = normalize(vec3(-lip * 1.6 - ridge * 2.2, 1.0));
  vec3 horn = mix(vec3(0.23, 0.060, 0.045), vec3(0.56, 0.27, 0.17), smoothstep(0.2, 0.75, grain)) * (0.35 + 0.95 * max(dot(plate, l), 0.0));
  horn *= mix(0.30, 1.0, smoothstep(0.012, 0.05, seam));
  horn += pow(max(dot(plate, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 40.0) * 0.16;
  body = mix(body, horn, shell);
  // Drying blood goes dull and dark, and a scab is a rough crust with cracks in it.
  float dry = smoothstep(0.05, 0.72, o.a / max(t, 0.001));
  if (dry > 0.0) {
    vec2 g = w * 0.42 + cloud(w * 0.2) * 1.6;
    float a = cloud(g), rough = cloud(w * 1.1 + 5.0), split = abs(cloud(w * 0.30 + 11.0 + cloud(w * 0.55)) - 0.5);
    vec2 bump = vec2(cloud(g + vec2(0.35, 0.0)) - a, cloud(g + vec2(0.0, 0.35)) - a);
    vec3 m = normalize(vec3(-lip * 1.5 - bump * 1.9, 1.0));
    vec3 crust = mix(vec3(0.21, 0.040, 0.034), vec3(0.40, 0.095, 0.062), a * 0.7 + rough * 0.3);
    crust = mix(vec3(0.50, 0.19, 0.13), crust, smoothstep(0.0, 0.55, deep));
    crust *= 0.36 + 0.95 * max(dot(m, l), 0.0);
    crust *= mix(0.42, 1.0, smoothstep(0.012, 0.055, split));
    crust += pow(max(dot(m, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 22.0) * 0.07;
    body = mix(body, crust, dry);
  }
  return body;
}

// The nearest fang. Returns how far outside it this place is, how far up it, how far across it from -1
// to 1, and which one it is.
vec4 fang(vec2 w) {
  vec4 best = vec4(1e3, 0.0, 0.0, 0.0);
  for (int m = 0; m < mouthCount; m++) {
    if (distance(w, mouths[m].xy) > mouths[m].z) continue;
    for (int i = m * 7; i < m * 7 + 7; i++) {
      vec2 d = fangs[i].zw - fangs[i].xy, q = w - fangs[i].xy;
      float far = length(d);
      if (far < 1.0) continue;
      vec2 u = d / far;
      float up = dot(q, u) / far, over = clamp(up, 0.0, 1.0), side = dot(q, vec2(-u.y, u.x)) - fangLook[i].y * far * 4.0 * over * (1.0 - over);
      // It flares at the root, where blood climbs it.
      float half_ = fangLook[i].x * (pow(1.0 - over, 0.75) + 1.1 * exp(-over * 11.0));
      float off = up > 1.0 ? length(vec2(side, (up - 1.0) * far)) : max(abs(side) - half_, -up * far - 2.0);
      if (off < best.x) best = vec4(off, up, clamp(side / max(half_, 0.05), -1.0, 1.0), float(i));
    }
  }
  return best;
}
// A fang needs blood to grow out of.
float rooted(vec4 f) { return smoothstep(EDGE * 0.4, EDGE, total(fangs[int(f.w + 0.5)].xy)); }
// Its colour: wet blood at the root that sets into the same glazed china as the hearts, with a seam of gold.
vec3 tooth(vec2 w, vec4 f, vec3 under) {
  int i = int(f.w + 0.5);
  vec2 u = normalize(fangs[i].zw - fangs[i].xy), across = vec2(-u.y, u.x);
  float up = clamp(f.y, 0.0, 1.0), far = length(fangs[i].zw - fangs[i].xy);
  vec3 n = normalize(vec3(across * f.z * 1.25 + u * (0.12 + 0.5 * up * up), 1.0)), l = normalize(vec3(light, 0.85));
  float lit = max(dot(n, l), 0.0), grain = cloud(w * 0.9 + f.w * 7.0), streak = cloud(vec2(f.z * 1.6 + f.w * 9.0, up * 2.5));
  vec3 china = mix(vec3(0.86, 0.66, 0.50), vec3(0.99, 0.965, 0.92), smoothstep(0.12, 0.60, up)) * (0.52 + 0.74 * lit);
  china *= 1.0 - 0.30 * smoothstep(0.55, 1.0, abs(f.z)) * (1.0 - 0.6 * up);
  if (far > 17.0) {
    float seam = abs(f.z * fangLook[i].x * pow(1.0 - up, 0.75) - (sin(up * 17.0 + f.w * 2.0) * 0.55 + sin(up * 41.0 + f.w) * 0.22));
    china = mix(china, GOLD * (0.6 + 0.8 * lit), (1.0 - smoothstep(0.14, 0.14 + max(px * 1.5, 0.18), seam)) * smoothstep(0.20, 0.34, up) * (1.0 - smoothstep(0.62, 0.80, up)));
  }
  vec4 root = dyed(vec4(1.0, 0.0, 0.0, 0.0));
  vec3 wet = (mix(vec3(0.50, 0.004, 0.028), vec3(0.80, 0.05, 0.07), lit) * root.x + mix(vec3(0.05, 0.035, 0.09), vec3(0.24, 0.16, 0.42), lit) * root.y + mix(vec3(0.66, 0.33, 0.01), vec3(0.98, 0.66, 0.12), lit) * root.z + mix(vec3(0.05, 0.28, 0.42), vec3(0.34, 0.66, 0.78), lit) * root.w) * (0.55 + 0.65 * lit);
  float red = max(1.0 - smoothstep(0.06, 0.26, up + (grain - 0.5) * 0.16), fangLook[i].z * smoothstep(0.95 - 0.75 * fangLook[i].z, 1.05 - 0.55 * fangLook[i].z, up + (streak - 0.5) * 0.34));
  vec3 body = mix(china, wet, red);
  body += room(reflect(vec3(0.0, 0.0, -1.0), n)) * mix(0.42, 0.55, red) + pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 120.0) * 0.5;
  return mix(under, body, smoothstep(-0.12, 0.10, f.y));
}

// The plunger: a rubber stopper with two ribs on the end of a rod that runs out past the rim. Returns
// its colour and how solid it is.
vec4 stopper(vec2 w, float inside) {
  float s = along(w) - plunger.x, y = w.y - 90.0;
  // The rod is ribbed: a cross seen from the side.
  float rod = (1.0 - smoothstep(9.5 - px, 9.5 + px, abs(y))) * step(s, -20.0);
  float mid = 1.0 - smoothstep(2.0 - px, 2.0 + px, abs(y)), web = 1.0 - smoothstep(1.1, 1.5, abs(fract(s / 26.0) - 0.5) * 26.0);
  vec3 stick = vec3(0.80, 0.83, 0.83) * (0.62 + 0.30 * mid + 0.22 * web - 0.02 * y * light.y);
  stick *= 1.0 - 0.45 * smoothstep(-34.0, -22.0, s);
  // Its head waits outside the barrel before the first push.
  float cap = smoothstep(-26.0 - px, -26.0 + px, s) * max(step(inside, 0.0), (1.0 - smoothstep(-px, px, s)) * (1.0 - smoothstep(77.0 - px, 77.0 + px, abs(y))));
  float rib = abs(fract((s + 25.0) / 9.0) - 0.5) * 2.0, near = (y - light.y * 46.0) * 0.07;
  vec3 rubber = vec3(0.105, 0.085, 0.095) * (0.75 + 0.5 * rib) + vec3(0.30, 0.32, 0.36) * exp(-near * near) * (0.18 + 0.5 * rib * rib);
  rubber *= 1.0 - 0.45 * smoothstep(-6.0, 0.0, inside) * smoothstep(60.0, 77.0, abs(y));
  return vec4(mix(stick, rubber, cap), max(rod, cap));
}

void main() {
  vec2 w = origin + toWorld * gl_FragCoord.xy;
  face = plunger.x;
  float d = vessel > 10 ? -60.0 : wall(w);
  vec3 c;
  if (floating) {
    // Only the title: its liquid, and the shadow it drops on whatever is below.
    if (d > 0.0) discard;
    vec4 f = F(w), over = F(w + light * 3.4);
    float t = f.a, cover = smoothstep(EDGE - 0.09, EDGE + 0.09, t);
    float shade = smoothstep(0.1, 1.6, over.a) * 0.42;
    if (max(cover, shade) < 0.004) discard;
    c = cover > 0.0 ? liquid(w, f, t) : vec3(0.0);
    color = vec4(mix(vec3(0.16, 0.05, 0.06) * shade, c, cover), mix(shade, 1.0, cover));
    return;
  }
  float barrel = 1.0;
  vec4 plug = vec4(0.0);
  if (vessel == 9 && d > 0.0) { barrel = vesselWall(w); plug = stopper(w, barrel); }
  if (d > 0.0 && barrel > 0.0) {
    if (vessel == 9) { face = -1e4; d = barrel; }
    // A thick glazed rim with a gilded line, then the dark stone table under it.
    float rim = 7.0;
    vec2 slope = wallSlope(w);
    float t = d / rim * 2.0 - 1.0;
    vec3 n = normalize(vec3(slope * t * 1.1, 1.0));
    vec3 l = normalize(vec3(light, 0.9));
    float lit = 0.52 + 0.5 * max(dot(n, l), 0.0);
    float shine = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 70.0);
    vec3 glaze = vec3(0.93, 0.90, 0.85) * lit;
    // The Heart's walls are glazed the colour of oxblood.
    if (vessel == 7) glaze = vec3(0.50, 0.045, 0.06) * lit * 1.15;
    // The Centrifuge is celadon and the Star is cobalt.
    if (vessel == 4) glaze = vec3(0.17, 0.36, 0.29) * lit * 1.15;
    if (vessel == 5) glaze = vec3(0.055, 0.12, 0.36) * lit * 1.2;
    // The Syringe is thick glass, and the Wound is skin.
    if (vessel == 9) glaze = mix(vec3(0.42, 0.58, 0.62), vec3(0.80, 0.90, 0.92), pow(abs(t), 3.0)) * lit * 1.1;
    if (vessel == 10) glaze = mix(vec3(0.66, 0.29, 0.23), vec3(0.45, 0.10, 0.09), smoothstep(5.0, 0.0, d)) * lit * 1.15 * (0.88 + 0.24 * cloud(w * 0.5));
    // The glaze picks up the colour of blood lying against it.
    vec4 near = F(w - slope * (d + 5.0));
    float sum = near.a;
    vec3 nearer = R(w - slope * (d + 5.0), sum).rgb;
    vec3 tint = (near.r * vec3(0.72, 0.05, 0.06) + near.g * vec3(0.10, 0.07, 0.16) + near.b * vec3(0.78, 0.42, 0.40) + nearer.r * vec3(0.80, 0.50, 0.08) + nearer.g * vec3(0.16, 0.42, 0.54)) / max(sum, 0.001);
    glaze = mix(glaze, tint * lit * 1.3, smoothstep(0.6, 2.2, sum) * 0.42 * (1.0 - smoothstep(0.0, 4.5, d)));
    float gilt = smoothstep(4.55 - px, 4.55 + px, d) * (1.0 - smoothstep(5.75 - px, 5.75 + px, d));
    glaze = mix(glaze, GOLD * (0.42 + 1.0 * lit * lit) * (0.88 + 0.24 * cloud(w * 0.8)), gilt);
    if (vessel == 5) {
      vec2 q = w - world * 0.5, way = armWay(q);
      float warn = dot(way, warned.xy) > 0.9 ? warned.z * (0.7 + 0.3 * sin(time * mix(6.0, 22.0, warned.z))) : 0.0;
      glaze += vec3(1.0, 0.60, 0.14) * (gilt + 0.25) * warn * smoothstep(84.0, 130.0, dot(q, way));
    }
    glaze += shine * mix(0.5, 0.9, gilt) * mix(vec3(1.0), vec3(1.0, 0.86, 0.55), gilt);
    float vein = abs(cloud(w * 0.018 + cloud(w * 0.05) * 1.3) - 0.5);
    vec3 table = mix(vec3(0.070, 0.036, 0.041), vec3(0.115, 0.050, 0.056), cloud(w * 0.03 + 4.0));
    table += vec3(0.10, 0.045, 0.045) * exp(-vein * 70.0) * 0.55;
    table *= 1.0 + 0.7 * exp(-d * 0.02);
    // Winning the Heart mends the cracks in the table with gold, and each beat runs out along them.
    float spread = smoothstep(0.0, 60.0, glory * 420.0 - d), beat = exp(-pow((d - hearts[0].z * 190.0) * 0.022, 2.0)) * exp(-hearts[0].z * 0.9);
    table = mix(table, table * vec3(1.5, 1.15, 0.95), spread);
    table += GOLD * (exp(-vein * 85.0) * (0.55 + 0.9 * beat) + exp(-vein * 16.0) * (0.05 + 0.16 * beat)) * spread;
    table *= 1.0 - 0.80 * exp(-max(wall(w + light * 7.0) - rim, 0.0) * 0.11);
    c = mix(glaze, table, smoothstep(rim - px, rim + px, d));
    if (vessel == 9) {
      // On an upright phone the clock and the hints lie over the ends, so they fade away under them.
      float upright = abs(down.x);
      c = mix(c, plug.rgb, plug.a * mix(1.0, smoothstep(-26.0, 4.0, along(w)), upright));
      // The needle: a steel collar, then the needle itself running off the table.
      float n = along(w) - 311.0, y = w.y - 90.0, half_ = n < 9.0 ? 7.0 : 2.6;
      float steel = (1.0 - smoothstep(half_ - px, half_ + px, abs(y))) * smoothstep(-px, px, n);
      float round_ = y / half_, bright = 0.30 + 0.62 * exp(-pow((round_ - light.y * 0.45) * 2.2, 2.0)) + 0.22 * exp(-pow((round_ + light.y * 0.7) * 4.0, 2.0));
      c = mix(c, vec3(0.80, 0.85, 0.90) * bright * (abs(n - 4.5) < 0.6 ? 0.6 : 1.0), steel * mix(1.0, 0.25 + 0.75 * smoothstep(34.0, 12.0, n), upright));
    }
  } else {
    c = porcelain(w, min(d, barrel));
    if (barrel < 0.0) {
      // Behind the plunger there's only the empty barrel.
      c *= vec3(0.66, 0.72, 0.75) * (1.0 - 0.45 * smoothstep(-8.0, 0.0, barrel));
      c *= 1.0 - 0.35 * exp(-max(abs(w.y - 90.0 + light.y * 4.0) - 9.5, 0.0) * 0.22);
      c = mix(c, plug.rgb, plug.a);
    } else {
      float sour = corrosive(w);
      if (sour > 0.02) {
        // A film of bright green with a dark, eaten edge, thickest where puddles overlap.
        float e = 1.2, wet = smoothstep(0.16, 0.24, sour), rim = wet * (1.0 - smoothstep(0.24, 0.52, sour));
        vec2 slope = vec2(corrosive(w + vec2(e, 0.0)) - sour, corrosive(w + vec2(0.0, e)) - sour) / e;
        vec3 n = normalize(vec3(-slope * 7.0, 1.0)), l = normalize(vec3(light, 0.85));
        vec3 green = mix(vec3(0.74, 0.93, 0.13), vec3(0.36, 0.66, 0.03), smoothstep(0.2, 1.3, sour));
        green *= 0.66 + 0.5 * max(dot(n, l), 0.0) + 0.12 * (cloud(w * 0.16 + time * 0.12) - 0.5);
        green = mix(green, vec3(0.20, 0.29, 0.02), rim * 0.55);
        vec2 b = bubbles(w, 7.0, 0.55) + bubbles(w + 40.0, 3.6, 0.9);
        green += vec3(0.42, 0.42, 0.22) * b.x - vec3(0.05, 0.03, 0.02) * b.y;
        green += pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 60.0) * 0.55;
        c *= 1.0 - 0.30 * smoothstep(0.04, 0.17, sour);
        c = mix(c, green, wet * 0.93);
      }
      vec3 bare = c;
      vec4 f = F(w);
      vec2 lw = ragged(w, f);
      if (lw != w) f = F(lw);
      float t = f.a;
      // Blood sits above the glaze: a soft shadow, with a little red light leaking through it.
      vec4 over = F(w + light * 2.6);
      float shade = smoothstep(0.35, 1.5, over.a);
      vec3 leak = mix(vec3(0.60, 0.50, 0.50), vec3(0.78, 0.46, 0.44), over.r / max(over.a, 0.001));
      c *= mix(vec3(1.0), leak, shade * 0.75);
      float cover = smoothstep(EDGE - 0.09, EDGE + 0.09, t);
      // Where it lies under a rival's pool it froths up through it. Your own blood keeps it down.
      if (sour > 0.12 && cover > 0.0) {
        float theirs = 1.0 - smoothstep(0.35, 0.65, f.r / max(t, 0.001));
        vec2 b = bubbles(w, 6.0, 1.1) + bubbles(w + 17.0, 3.2, 1.7);
        float froth = theirs * smoothstep(0.12, 0.4, sour);
        cover *= 1.0 - froth * (0.24 + 0.5 * b.y);
        c += vec3(0.50, 0.62, 0.10) * b.x * froth;
      }
      // Blood thins to nothing where it runs over the edge of a hole.
      for (int i = 0; i < holeCount; i++) if (holes[i].z > 0.0) cover *= smoothstep(holes[i].z * 0.45, holes[i].z * 0.95, length(w - holes[i].xy));
      if (cover > 0.0) c = mix(c, liquid(lw, f, t), cover * mix(0.93, 0.80, f.b / max(t, 0.001)));
      if (mouthCount > 0) {
        vec4 near = fang(w + light * 2.4), bite = fang(w);
        if (near.x < 1.6) c *= 1.0 - 0.42 * (1.0 - smoothstep(-1.2, 1.6, near.x)) * rooted(near);
        float edge = bite.x < px ? (1.0 - smoothstep(-px, px, bite.x)) * rooted(bite) : 0.0;
        if (edge > 0.0) c = mix(c, tooth(w, bite, c), edge);
      }
      c = mix(mix(c, bare, veil), vec3(0.93, 0.90, 0.855) * (1.0 - 0.3 * smoothstep(-22.0, 0.0, d)), veil * 0.42);
      c *= 1.0 - 0.32 * smoothstep(-5.0, 0.0, d);
    }
  }
  c = mix(c, vec3(1.0, 0.95, 0.92), flash * (d < 0.0 ? 0.35 : 0.06));
  c += (hash(gl_FragCoord.xy) - 0.5) / 160.0;
  color = vec4(c, 1.0);
}`;

// Veins: the proboscis, its needle, a leech's roots, a hole someone's drinking from and the drops that fly
// off when it breaks. They're strips and discs built by veins.js, laid over the liquid once it's drawn.
/// Numbers in each corner of a strip: where it is on screen and in the world; how far across the strip, how
/// far along, and which way is across on screen; how full, bony, tight and horny it is; what kind of thing it
/// is, whether it's reeling in, how solid, and half its width; and the colour of what's inside.
export const VEIN_FLOATS = 19;
const VEIN_VS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec4 d; layout(location=4) in vec3 e;
uniform vec2 screen, drop;
out vec2 w; out vec2 side; out vec2 norm; out vec4 look; out vec3 tint; out vec4 more;
void main() {
  w = a.zw; side = b.xy; norm = b.zw; look = c; more = d; tint = e;
  // A flake in the air throws its shadow further off.
  vec2 p = (a.xy + drop * (d.x > 3.5 ? 0.35 + c.w * 0.75 : 1.0)) / screen * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
}`;
const VEIN_FS = `#version 300 es
precision highp float;
uniform sampler2D field, rest; uniform vec4 seen; uniform vec2 light; uniform float gain, time, px, ember, collars; uniform bool shadow;
in vec2 w; in vec2 side; in vec2 norm; in vec4 look; in vec3 tint; in vec4 more;
out vec4 color;
const float EDGE = 0.62;
const vec3 GOLD = vec3(0.83, 0.60, 0.25);
${NOISE}${BONEWORK}${DYED}${ROOM}
void main() {
  float full = look.x, bone = look.y, tight = look.z, horn = look.w, kind = more.x, reel = more.y, fade = more.z, half_ = max(more.w, 0.1);
  vec2 at = (w - seen.xy) / seen.zw;
  vec4 f = texture(field, at) / gain, o = texture(rest, at) / gain;
  float t = max(f.a, 0.001), under = smoothstep(EDGE, EDGE + 0.9, f.a);
  // A tube lies under your own blood and over everyone else's. A leech's roots go under it all.
  float yours = kind < -0.5 ? 1.0 : smoothstep(0.35, 0.65, f.r / t);
  float mine = smoothstep(0.35, 0.65, f.r / t);
  // A leech's roots melt out of your blood, and show nowhere but in a rival's.
  if (kind < -0.5) fade *= under * (1.0 - 0.9 * mine);
  // The colour of whatever pool this is under.
  vec4 hue = dyed(vec4(f.rg, o.rg));
  vec3 pool = (hue.x * vec3(0.60, 0.012, 0.035) + hue.y * vec3(0.060, 0.042, 0.10) + hue.z * vec3(0.80, 0.44, 0.03) + hue.w * vec3(0.07, 0.36, 0.52) + f.b * vec3(0.70, 0.29, 0.28)) / t;
  vec3 l = normalize(vec3(light, 0.85));
  if (kind > 16.5) {
    // A nerve's long arm: beads of sheath, with sparks running down it once it's joined up.
    float s = side.x, a = abs(s), bead = 0.62 + 0.38 * pow(abs(sin(side.y * 0.30)), 0.5), core = 1.0 - smoothstep(bead - px / half_, bead + px / half_, a);
    if (shadow) { color = vec4(0.0, 0.0, 0.0, 0.45 * (1.0 - smoothstep(0.5, 1.25, a)) * fade); return; }
    vec3 n = normalize(vec3(normalize(norm) * s / bead, sqrt(max(1.0 - s * s / bead / bead, 0.0)) + 0.2));
    float run = pow(0.5 + 0.5 * cos((side.y - time * 85.0) * 0.105), 14.0);
    vec3 body = mix(GOLD, vec3(1.0, 0.90, 0.70), 0.35) * (0.36 + 0.85 * max(dot(n, l), 0.0)) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.35 + vec3(1.0, 0.86, 0.50) * run * 0.95;
    color = vec4(body, 1.0) * core * fade + vec4(vec3(1.0, 0.70, 0.25) * run * exp(-a * a * 2.6) * 0.5 * fade, 0.0);
    return;
  }
  if (kind > 15.5) {
    // A spark: a white core with forks that jump about, going out as its time does.
    if (shadow) { color = vec4(0.0); return; }
    float r = length(side), tick = floor(time * 16.0), forks = 0.0;
    for (int i = 0; i < 6; i++) {
      float way = hash(vec2(tick + float(i) * 7.0, bone)) * 6.283, bent = (cloud(vec2(r * 7.0, tick + float(i) * 3.0)) - 0.5) * 1.5 * r;
      vec2 d = vec2(cos(way), sin(way));
      float along_ = dot(side, d), across_ = abs(dot(side, vec2(-d.y, d.x)) - bent * 0.35);
      forks += step(0.0, along_) * exp(-across_ * 34.0) * (1.0 - smoothstep(0.35, 0.60 + 0.5 * hash(vec2(way, tick)), along_));
    }
    float k = (0.34 + 0.66 * full) * fade;
    color = vec4((mix(vec3(1.0, 0.66, 0.20), vec3(1.0, 0.97, 0.88), min(forks, 1.0)) * min(forks, 1.4) + vec3(1.0, 0.74, 0.34) * 0.62 * exp(-r * r * 4.5)) * k, 0.0);
    return;
  }
  if (kind > 14.5) {
    // A nerve: a star with a soft body and arms that wander off it. It's slate until it's lit.
    float r = length(side), d = r - 0.36 - 0.04 * sin(atan(side.y, side.x) * 3.0 + bone * 2.0);
    for (int i = 0; i < 6; i++) {
      float way = float(i) * 1.0472 + bone * 1.3 + (hash(vec2(bone, float(i))) - 0.5) * 0.7; vec2 u = vec2(cos(way), sin(way));
      float t = dot(side, u), long_ = 0.95 + 0.40 * hash(vec2(float(i), bone + 4.0));
      float arm = abs(dot(side, vec2(-u.y, u.x)) - 0.10 * sin(t * 5.0 + bone + float(i) * 2.0) * t) - mix(0.15, 0.012, clamp(t / long_, 0.0, 1.0)) + step(t, 0.0) * 9.0 + max(t - long_, 0.0);
      float k = clamp(0.5 + 0.5 * (arm - d) / 0.10, 0.0, 1.0);
      d = mix(arm, d, k) - 0.10 * k * (1.0 - k);
    }
    if (shadow) { color = vec4(0.0, 0.0, 0.0, 0.55 * (1.0 - smoothstep(-0.05, 0.20, d)) * fade); return; }
    float aa = px / half_, core = 1.0 - smoothstep(-aa, aa, d), high = clamp(-d / 0.30, 0.0, 1.0), beat = 0.5 + 0.5 * sin(time * 5.0 + bone);
    vec2 out_ = (norm * side.x + vec2(-norm.y, norm.x) * side.y) / max(r, 0.05);
    vec3 n = normalize(vec3(out_ * (1.0 - high) * 0.9, 0.55 + 0.6 * high));
    float lit = max(dot(n, l), 0.0), seed_ = smoothstep(0.17, 0.12, length(side - vec2(0.05, 0.03)));
    vec3 dim = mix(vec3(0.20, 0.21, 0.33), vec3(0.50, 0.50, 0.66), high), on_ = mix(vec3(0.95, 0.56, 0.18), vec3(1.0, 0.93, 0.74), high);
    vec3 body = mix(dim, on_, full) * (0.45 + 0.70 * lit) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.45;
    body = mix(body, mix(vec3(0.10, 0.09, 0.18), vec3(1.0, 1.0, 0.95), full), seed_ * 0.85) + vec3(0.55, 0.34, 0.12) * full * beat * 0.5;
    color = vec4(body, 1.0) * core * fade + vec4(vec3(1.0, 0.66, 0.24) * full * (0.22 + 0.12 * beat) * exp(-max(d, 0.0) * 5.0) * (1.0 - core) * (1.0 - smoothstep(0.9, 1.4, r)) * fade, 0.0);
    return;
  }
  if (kind > 13.5) {
    // A splinter of wood: split along the grain, pale inside and dark at the edges.
    float s = side.x, a = abs(s) + (cloud(vec2(side.y * 0.55, sign(s) * 5.0 + bone)) - 0.5) * 0.34, core = 1.0 - smoothstep(0.90 - px / half_, 0.90 + px / half_, a);
    if (shadow) { color = vec4(0.0, 0.0, 0.0, 0.62 * (1.0 - smoothstep(0.5, 1.25, a)) * fade); return; }
    float grain = cloud(vec2(side.y * 0.10, s * 5.0 + bone * 3.0)), hair = cloud(vec2(side.y * 0.22, s * 13.0 + bone));
    vec3 n = normalize(vec3(normalize(norm) * (s * 0.8 + (grain - 0.5) * 1.3), 0.75));
    vec3 body = mix(vec3(0.42, 0.21, 0.09), vec3(0.93, 0.70, 0.42), smoothstep(0.25, 0.75, grain * 0.6 + hair * 0.4)) * (0.42 + 0.85 * max(dot(n, l), 0.0)) * (1.0 - 0.45 * smoothstep(0.55, 0.95, a));
    // Bloody where it was buried.
    body = mix(body, vec3(0.50, 0.02, 0.03) * (0.5 + 0.8 * hair), smoothstep(16.0, 4.0, side.y) * 0.85);
    color = vec4(body, 1.0) * core * fade;
    return;
  }
  if (kind > 12.5) {
    // Plaque: a waxy yellow lump, chalky on top, that cracks a little more with every knock.
    float way = atan(side.y, side.x), r = length(side), rim = 0.90 + 0.07 * sin(way * 3.0 + bone * 2.1) + 0.045 * sin(way * 5.0 + bone * 3.7) + (cloud(side * 5.0 + bone * 3.0) - 0.5) * 0.10, k = r / rim;
    if (shadow) { color = vec4(0.0, 0.0, 0.0, 0.60 * (1.0 - smoothstep(0.75, 1.30, k)) * fade); return; }
    float inside = 1.0 - smoothstep(1.0 - px / half_, 1.0 + px / half_, k);
    if (inside <= 0.0) { color = vec4(0.0); return; }
    vec2 q = side * 2.6 + bone * 5.0; float lump_ = cloud(q), small = cloud(q * 2.7);
    vec2 slope = vec2(cloud(q + vec2(0.25, 0.0)) - lump_, cloud(q + vec2(0.0, 0.25)) - lump_) * -4.2 + vec2(cloud(q * 2.7 + vec2(0.3, 0.0)) - small, cloud(q * 2.7 + vec2(0.0, 0.3)) - small) * -1.1 + side * k * k * 1.15;
    vec3 break_ = plates(side * (1.9 + 1.2 * full) + bone * 9.0);
    float gap = smoothstep(0.80, 0.93, break_.z) * smoothstep(0.02, 0.10, full) * smoothstep(1.25 - 1.5 * full, 0.75 - 1.5 * full, cloud(side * 1.7 + bone * 4.0));
    slope -= break_.xy * smoothstep(0.35, 0.9, break_.z) * full * 0.8;
    vec3 n = normalize(vec3(norm * slope.x + vec2(-norm.y, norm.x) * slope.y, 1.0));
    float lit = max(dot(n, l), 0.0);
    vec3 fat = mix(vec3(0.82, 0.52, 0.17), vec3(0.985, 0.875, 0.560), smoothstep(0.25, 0.75, lump_ * 0.7 + small * 0.3));
    fat = mix(fat, vec3(0.98, 0.955, 0.88), smoothstep(0.55, 0.80, small) * 0.65);
    vec3 body = fat * (0.40 + 0.80 * lit) * (1.0 - 0.38 * smoothstep(0.72, 1.0, k)) + pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 34.0) * 0.30;
    color = vec4(mix(body, vec3(0.30, 0.02, 0.02), gap * 0.9), 1.0) * inside * fade;
    return;
  }
  if (kind > 11.5) {
    // A loose piece of bone, cut to the shape of the place it came out of and lifted off whatever's under it.
    int id = int(full + 0.5);
    vec2 p = side * half_ + SLOTS[id];
    float sd = chip(jag(p), id);
    if (shadow) { color = vec4(0.0, 0.0, 0.0, 0.68 * smoothstep(-4.0, 2.5, sd) * fade); return; }
    float inside = smoothstep(-px, px, sd);
    if (inside <= 0.0) { color = vec4(0.0); return; }
    // The way out of it, on screen.
    vec2 up = vec2(chip(jag(p + vec2(0.8, 0.0)), id) - sd, chip(jag(p + vec2(0.0, 0.8)), id) - sd);
    vec2 out_ = -(norm * up.x + vec2(-norm.y, norm.x) * up.y); out_ /= max(length(out_), 1e-3);
    float edge = 1.0 - smoothstep(0.6, 3.4, sd);
    vec3 n = normalize(vec3(out_ * edge * 1.1, 1.0));
    float lit = max(dot(n, l), 0.0);
    vec3 raw = mix(vec3(0.72, 0.30, 0.24), vec3(0.93, 0.76, 0.64), cloud(p * 0.9)), body = mix(ivory(p), raw, edge * 0.72) * (0.52 + 0.66 * lit) + pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 40.0) * 0.20;
    color = vec4(body, 1.0) * inside * fade;
    return;
  }
  if (kind > 10.5) {
    // An air sac: a bunch of bubbles, wrinkled and blue when it's flat, tight and pink once it's full.
    float high = 0.0, next = 0.0, plump = full, wrong = 1.0 - full; vec2 slope = vec2(0.0);
    vec2 q = side + (vec2(cloud(side * 3.5 + bone * 3.0), cloud(side * 3.5 + bone * 3.0 + 9.0)) - 0.5) * (0.10 + 0.34 * wrong);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.8976 + bone * 1.7, size = i == 7 ? 0.46 : 0.34 + 0.07 * sin(float(i) * 2.4 + bone);
      vec2 d = (q - (i == 7 ? vec2(0.0) : vec2(cos(a), sin(a)) * 0.56)) / (size * (0.90 + 0.22 * plump));
      float h = 1.0 - dot(d, d);
      if (h > high) { next = high; high = h; slope = d; } else next = max(next, h);
    }
    float inside = smoothstep(0.0, 0.10, high);
    if (shadow) { color = vec4(0.0, 0.0, 0.0, (0.22 + 0.26 * plump) * (1.0 - smoothstep(0.75, 1.2, length(side))) * fade); return; }
    float grain = cloud(side * 8.0 + bone * 5.0), join_ = 1.0 - smoothstep(0.0, 0.16, high - next);
    vec2 crumple = vec2(cloud(side * 8.0 + bone * 5.0 + vec2(0.4, 0.0)) - grain, cloud(side * 8.0 + bone * 5.0 + vec2(0.0, 0.4)) - grain) * wrong * 2.6;
    vec3 n = normalize(vec3((norm * slope.x + vec2(-norm.y, norm.x) * slope.y) * (0.35 + 0.75 * plump) - crumple, 0.55 + 0.45 * sqrt(max(high, 0.0))));
    float lit = max(dot(n, l), 0.0);
    vec3 flat_ = mix(vec3(0.30, 0.27, 0.42), vec3(0.50, 0.44, 0.58), grain), good = mix(vec3(0.95, 0.42, 0.42), vec3(1.0, 0.72, 0.68), sqrt(max(high, 0.0)));
    vec3 body = mix(flat_, good, smoothstep(0.05, 0.95, plump)) * (0.46 + 0.72 * lit) * (1.0 - 0.45 * join_ * inside);
    body += room(reflect(vec3(0.0, 0.0, -1.0), n)) * (0.18 + 0.75 * plump);
    // Full for good, it's netted in gold.
    body = mix(body, GOLD * (0.55 + 0.85 * lit), smoothstep(0.93, 1.0, plump) * (1.0 - smoothstep(0.05, 0.13, high - next)) * smoothstep(0.05, 0.2, next));
    color = vec4(body, 1.0) * inside * fade;
    return;
  }
  if (kind > 9.5) {
    // Gold thread: two strands twisted together, lying on top of everything.
    float s = side.x, a = abs(s), aa = px / half_, core = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, a);
    if (shadow) { color = vec4(0.0, 0.0, 0.0, 0.50 * (1.0 - smoothstep(0.5, 1.25, a)) * fade); return; }
    float twist = fract(side.y * 0.42 + s * 0.42) - 0.5;
    vec3 n = normalize(vec3(normalize(norm) * (s + twist * 0.9), sqrt(max(1.0 - s * s, 0.0)) + 0.25));
    vec3 body = GOLD * vec3(1.0, 0.93, 0.85) * (0.34 + 0.95 * max(dot(n, l), 0.0)) * mix(0.55, 1.0, smoothstep(0.5, 0.36, abs(twist))) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * vec3(1.0, 0.78, 0.42) * 0.55;
    color = vec4(body, 1.0) * core * fade;
    return;
  }
  if (kind > 0.5) {
    if (kind > 8.5) {
      // A germ: a glassy bag with a dark heart to it, hairs all round and a wobble as it goes.
      float r = length(side), way = atan(side.y, side.x), rim = 0.80 + 0.05 * sin(way * 3.0 + time * 3.1 + full * 5.0) + 0.04 * sin(way * 5.0 - time * 4.3 + full);
      float hair = smoothstep(0.35, 0.75, sin(way * 17.0 + sin(time * 5.0 + full) * 0.8 + r * 2.0)) * smoothstep(rim + 0.34, rim, r) * step(rim - 0.05, r);
      if (shadow) { color = vec4(0.0, 0.0, 0.0, 0.34 * (1.0 - smoothstep(0.6, 1.25, r)) * fade); return; }
      vec2 q = side / rim;
      vec3 n = normalize(vec3((norm * q.x + vec2(-norm.y, norm.x) * q.y) * 1.15, sqrt(max(1.0 - dot(q, q), 0.0)) + 0.2));
      float inside = 1.0 - smoothstep(rim - px / half_, rim + px / half_, r);
      vec2 core_ = side - vec2(0.16 * sin(time * 1.7 + full * 3.0), 0.13 * cos(time * 1.3 + full));
      float heart_ = smoothstep(0.42, 0.24, length(core_ * vec2(0.8, 1.15))), specks = smoothstep(0.60, 0.72, cloud(side * 3.6 + full * 9.0 + time * 0.15));
      vec3 bag = mix(mix(vec3(0.55, 0.10, 0.05), tint, bone), tint * 1.35, smoothstep(0.45, 0.95, r / rim));
      bag = mix(bag, tint * 0.45, specks * 0.6);
      bag = mix(bag, vec3(0.10, 0.17, 0.05), heart_ * 0.88);
      vec3 body = bag * (0.48 + 0.75 * max(dot(n, l), 0.0)) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.85;
      float k = max(inside * (0.80 + 0.20 * max(heart_, smoothstep(0.6, 1.0, r / rim))), hair * 0.75 * (1.0 - inside)) * fade;
      color = vec4(mix(tint * 0.75, body, inside) * k, k);
      return;
    }
    if (kind > 7.5) {
      // The cut: skin standing up round a red gap. It closes to a seam of gold, like a mended cup.
      if (shadow) { color = vec4(0.0); return; }
      float s = side.x, a = abs(s) + (cloud(vec2(side.y * 0.16, sign(s) * 4.0)) - 0.5) * 0.30, gap = mix(0.50, 0.0, smoothstep(0.0, 0.95, full));
      float grain = cloud(vec2(side.y * 0.55, s * 2.6)), shut_ = smoothstep(0.80, 1.0, full), wander = s + (cloud(vec2(side.y * 0.34, 7.0)) - 0.5) * 0.5, seam = shut_ * (1.0 - smoothstep(0.13, 0.13 + 2.0 * px / half_, abs(wander)));
      float lip = smoothstep(gap - 0.06, gap + 0.10, a) * (1.0 - smoothstep(gap + 0.16, 0.98, a));
      float slope = (1.0 - smoothstep(gap + 0.05, gap + 0.22, a)) * -1.7 * smoothstep(gap - 0.08, gap, a) + smoothstep(gap + 0.2, 0.75, a) * (1.0 - smoothstep(0.75, 1.0, a)) * 1.3;
      vec3 n = normalize(vec3(normalize(norm) * sign(s) * slope * (1.0 - 0.6 * shut_), 1.0));
      float lit = max(dot(n, l), 0.0);
      vec3 wet = mix(vec3(0.10, 0.0, 0.01), vec3(0.46, 0.02, 0.03), smoothstep(0.0, gap, a)) + room(reflect(vec3(0.0, 0.0, -1.0), normalize(vec3((grain - 0.5) * 1.6, s * 0.7, 1.0)))) * 0.35;
      vec3 skin = mix(vec3(0.80, 0.33, 0.28), vec3(0.93, 0.66, 0.57), smoothstep(gap, 0.95, a)) * (0.40 + 0.85 * lit) + pow(lit, 24.0) * 0.12;
      vec3 body = mix(wet, skin, smoothstep(gap - 0.10, gap + 0.05, a));
      // Threads reach across first, then the gold runs along them.
      float thread = smoothstep(0.86, 0.97, sin(side.y * 1.9 + s * 0.6)) * smoothstep(0.05, 0.35, full) * (1.0 - smoothstep(0.55, 0.72, a)) * (1.0 - shut_);
      vec3 m = normalize(vec3(normalize(norm) * wander * 6.0, 1.0));
      body = mix(body, vec3(0.62, 0.05, 0.06) * (0.6 + 0.8 * lit), thread * 0.9);
      body = mix(body, GOLD * (0.55 + 0.75 * max(dot(m, l), 0.0)) + room(reflect(vec3(0.0, 0.0, -1.0), m)) * vec3(1.0, 0.80, 0.45), seam);
      float k = (1.0 - smoothstep(0.62, 1.0, a)) * fade * (1.0 - (0.62 - 0.3 * seam) * under);
      color = vec4(body * k, k);
      return;
    }
    if (kind > 6.5) {
      // A tongue of blood in the air.
      float s = side.x, a = abs(s);
      if (shadow) { color = vec4(0.0, 0.0, 0.0, 0.30 * (1.0 - smoothstep(0.4, 1.2, a)) * fade); return; }
      vec3 n = normalize(vec3(normalize(norm) * (s + (cloud(vec2(side.y * 0.3 + full, 2.0)) - 0.5) * 0.7), sqrt(max(1.0 - s * s, 0.0)) + 0.15));
      vec3 body = tint * (0.45 + 0.85 * max(dot(n, l), 0.0)) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.75;
      color = vec4(body, 1.0) * (1.0 - smoothstep(1.0 - px / half_, 1.0 + px / half_, a)) * fade;
      return;
    }
    if (kind > 5.5) {
      // A wave: a crest standing up in the pools, and only a gleam where it crosses bare china.
      if (shadow) { color = vec4(0.0); return; }
      float r = length(side), off = (r - 1.0) * half_ / 3.4, crest = exp(-off * off), ripple = exp(-(off + 3.0) * (off + 3.0)) * 0.45;
      vec2 out_ = (norm * side.x + vec2(-norm.y, norm.x) * side.y) / max(r, 0.01);
      vec3 n = normalize(vec3(out_ * (off * crest + (off + 3.0) * ripple) * 2.6, 1.0));
      vec3 body = pool * (0.50 + 1.0 * max(dot(n, l), 0.0)) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.95;
      float k = min(crest * 1.5 + ripple * 1.5, 1.0) * fade, bare = (1.0 - under) * dot(n.xy, l.xy) * k;
      color = vec4(body * k * under, k * under) + vec4(vec3(max(bare, 0.0) * 0.9), max(-bare, 0.0) * 0.5);
      return;
    }
    if (kind > 4.5) {
      // A gash: their blood torn open, dark inside, with a wet lip standing up along each edge.
      if (shadow) { color = vec4(0.0); return; }
      float s = side.x, a = abs(s) + (cloud(vec2(side.y * 0.24 + full * 9.0, sign(s) * 3.0 + full)) - 0.5) * 0.42;
      float slope = 1.5 * smoothstep(0.72, 0.84, a) * (1.0 - smoothstep(0.90, 1.05, a)) - 2.0 * smoothstep(0.20, 0.48, a) * (1.0 - smoothstep(0.58, 0.70, a));
      vec3 n = normalize(vec3(normalize(norm) * sign(s) * slope, 1.0));
      float lit = max(dot(n, l), 0.0), inside = 1.0 - smoothstep(0.30, 0.62, a);
      vec3 body = mix(pool * (0.45 + 0.90 * lit), tint * 0.16, inside * 0.88);
      body += room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.8 * (1.0 - inside) + pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 60.0) * 0.5;
      float k = (1.0 - smoothstep(0.92, 1.06, a)) * fade * under * (1.0 - mine);
      color = vec4(body * k, k);
      return;
    }
    if (kind > 3.5) {
      // A flake of callus: a chip with six broken sides, horn on top and still wet and red underneath.
      float m = 0.0, second = 0.0; vec2 out_ = vec2(0.0);
      for (int i = 0; i < 6; i++) {
        float q = hash(vec2(full * 7.1 + float(i) * 3.7, full * 1.3)), way = (float(i) + (q - 0.5) * 0.9) * 1.0472;
        vec2 d = vec2(cos(way), sin(way));
        float to = dot(side, d) / (0.40 + 0.55 * hash(vec2(q * 91.0, full)));
        if (to > m) { second = m; m = to; out_ = d; } else second = max(second, to);
      }
      float soft = max(fwidth(m), 0.02), cut = 1.0 - smoothstep(1.0 - soft, 1.0 + soft * 0.5, m);
      if (shadow) { color = vec4(0.0, 0.0, 0.0, 0.42 / (1.0 + horn * 0.12) * (1.0 - smoothstep(0.7, 1.15, m)) * fade); return; }
      float broke = smoothstep(0.80, 0.90, m), grain = cloud(side * 2.3 + full * 13.0);
      vec2 rough = vec2(cloud(side * 2.3 + full * 13.0 + vec2(0.4, 0.0)) - grain, cloud(side * 2.3 + full * 13.0 + vec2(0.0, 0.4)) - grain);
      vec3 n = normalize(vec3(out_ * broke * 0.9 - rough * 1.8, 1.0));
      // Turn it over with the chip, and look at whichever face is up.
      float back = step(bone, 0.0);
      n = vec3(n.x * abs(bone) + n.z * tight * (1.0 - 2.0 * back), n.y, max(n.z * abs(bone) - n.x * tight * (1.0 - 2.0 * back), 0.05));
      n = normalize(vec3(norm * n.x + vec2(-norm.y, norm.x) * n.y, n.z));
      float lit = max(dot(n, l), 0.0), glint = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 40.0);
      vec3 top = mix(vec3(0.36, 0.13, 0.085), vec3(0.62, 0.31, 0.19), smoothstep(0.2, 0.75, grain)) * mix(0.6, 1.0, smoothstep(0.0, 0.035, abs(grain - 0.47)));
      top = mix(top, vec3(0.74, 0.46, 0.30), broke * 0.55) * (0.40 + 0.95 * lit) + glint * 0.25;
      vec3 under_ = mix(vec3(0.44, 0.04, 0.04), vec3(0.26, 0.06, 0.05), grain) * (0.45 + 0.90 * lit) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.28 + glint * 0.2;
      color = vec4(mix(top, under_, back), 1.0) * cut * fade;
      return;
    }
    float r = length(side), edge = 1.0 - smoothstep(1.0 - px / half_, 1.0 + px / half_, r);
    if (kind > 2.5) { float k = max(1.0 - r * r, 0.0); color = shadow ? vec4(0.0) : vec4(tint * k * k * fade, 0.0); return; }
    if (shadow) { color = vec4(0.0, 0.0, 0.0, kind > 1.5 ? 0.0 : 0.30 * (1.0 - smoothstep(0.5, 1.3, r)) * fade); return; }
    if (kind > 1.5) {
      // The hole: their blood sinks towards the needle and wells up round it with each gulp.
      float wave = cos(r * 11.0 - time * 9.0) * 0.28 * (1.0 - r), dip = smoothstep(0.75, 0.30, r) * smoothstep(0.0, 0.25, r);
      vec3 n = normalize(vec3(-side * (dip * 1.9 - smoothstep(0.55, 0.75, r) * smoothstep(1.0, 0.75, r) * 1.5) + side * wave, 1.0));
      vec3 body = pool * (0.40 + 0.80 * max(dot(n, l), 0.0)) * smoothstep(0.05, 0.50, r) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.8 * smoothstep(0.15, 0.4, r);
      float k = (1.0 - smoothstep(0.62, 1.0, r)) * fade * under;
      color = vec4(body * k, k);
      return;
    }
    // A drop in the air.
    vec3 n = normalize(vec3((norm * side.x + vec2(-norm.y, norm.x) * side.y) * 1.1, sqrt(max(1.0 - r * r, 0.0)) + 0.15));
    vec3 body = tint * (0.45 + 0.85 * max(dot(n, l), 0.0)) + room(reflect(vec3(0.0, 0.0, -1.0), n)) * 0.75;
    color = vec4(body, 1.0) * edge * fade;
    return;
  }
  float s = side.x, u = side.y, a = abs(s), aa = px / half_, core = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, a);
  if (shadow) { color = vec4(0.0, 0.0, 0.0, 0.34 * (1.0 - smoothstep(0.4, 1.2, a)) * (1.0 - 0.35 * under * yours) * fade); return; }
  vec2 across = normalize(norm), ahead = vec2(across.y, -across.x);
  vec3 n = normalize(vec3(across * s + ahead * (cloud(vec2(u * 0.22, 3.0)) - 0.5) * 0.5 * (1.0 - tight) * (1.0 - bone), sqrt(max(1.0 - s * s, 0.0)) * 0.95 + 0.14));
  float lit = max(dot(n, l), 0.0), glint = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 90.0);
  // What's inside runs back towards your heart, in clots and threads.
  float flow = cloud(vec2(u * 0.30 + time * 7.0, s * 1.3 + 4.0)) * 0.6 + cloud(vec2(u * 0.85 + time * 13.0, s * 2.6)) * 0.4;
  vec3 blood = tint * (0.50 + 0.80 * lit) * (0.72 + 0.62 * flow);
  // With a backdraft, embers ride along in it.
  blood = mix(blood, vec3(1.0, 0.50, 0.10) * (0.7 + 0.5 * lit), ember * step(-0.5, kind) * 0.85 * smoothstep(0.50, 0.85, flow));
  float filled = (1.0 - smoothstep(full - 0.12, full + 0.04, a)) * step(0.02, full);
  vec3 skin = mix(vec3(0.98, 0.76, 0.71), vec3(1.0, 0.95, 0.90), tight) * (0.42 + 0.70 * lit);
  vec3 body = mix(skin, blood, filled * 0.94);
  float solid = max(mix(0.26, 0.86, a * a * a), filled * 0.95);
  body *= 1.0 - 0.38 * smoothstep(0.72, 1.0, a);
  // A second jar's gold collars, and a callus's plates of horn.
  float ring = collars * step(-0.5, kind) * (1.0 - bone) * (1.0 - smoothstep(0.075, 0.075 + px * 0.12, abs(fract(u / 12.0) - 0.5)));
  body = mix(body, GOLD * (0.45 + 0.95 * lit), ring);
  float plate = horn * (1.0 - bone) * smoothstep(0.30, 0.42, a + (cloud(vec2(u * 0.7, s * 3.0)) - 0.5) * 0.35) * (1.0 - smoothstep(0.34, 0.40, abs(fract(u / 5.5) - 0.5)));
  body = mix(body, mix(vec3(0.27, 0.085, 0.055), vec3(0.62, 0.34, 0.21), cloud(w * 0.6)) * (0.45 + 0.90 * lit), plate);
  // Ram's horn: gold runs back along it as you reel them in.
  float chevron = reel * (1.0 - bone) * (1.0 - smoothstep(0.10, 0.20, abs(fract((u + a * 4.0) / 15.0 + time * 1.7) - 0.5)));
  body = mix(body, vec3(1.0, 0.80, 0.42) * (0.6 + 0.6 * lit), chevron * 0.9);
  solid = max(solid, max(ring, max(plate, chevron * 0.9)));
  // The needle is the same cracked china as the hearts and the fangs.
  vec3 china = vec3(0.99, 0.965, 0.92) * (0.50 + 0.76 * lit) * (1.0 - 0.28 * smoothstep(0.55, 1.0, a));
  float crack = abs(s * half_ - sin(u * 0.95) * 0.42 - sin(u * 2.3) * 0.18);
  china = mix(china, GOLD * (0.6 + 0.8 * lit), (1.0 - smoothstep(0.14, 0.14 + max(px * 1.4, 0.18), crack)) * smoothstep(0.9, 1.3, half_));
  body = mix(body, china, smoothstep(0.35, 0.65, bone));
  solid = max(solid, smoothstep(0.35, 0.65, bone));
  // It floats half out of your pool, with blood climbing its sides.
  under *= yours;
  float drowned = under * (kind < -0.5 ? max(mix(0.22, 0.50, a), 0.96 * mine) : mix(0.04, 0.55, a * a * a)) * (1.0 - 0.45 * max(ring, plate));
  body = mix(body, pool * (0.42 + 0.95 * lit), drowned);
  solid = mix(solid, max(solid, 0.50), under) * mix(1.0, 1.0 - 0.45 * smoothstep(0.75, 1.0, a), under);
  body += room(reflect(vec3(0.0, 0.0, -1.0), n)) * (kind < -0.5 ? 0.45 : 0.72) + glint * (kind < -0.5 ? 0.35 : 0.55);
  color = vec4(body * solid, solid) * core * fade;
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

  let splat, look, mark, ink, vein, strips, threads, letters, page, over, field, shape, walls, stain, ware, gain, quad, buffers, vao, plain;
  const setup = () => {
    splat = program(SPLAT_VS, SPLAT_FS);
    look = program(FULL_VS, LOOK_FS);
    mark = program(FULL_VS, STAIN_FS);
    ink = program(FULL_VS, INK_FS);
    vein = program(VEIN_VS, VEIN_FS);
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
    const p = program(FULL_VS, WARE_FS);
    ware = target(gl.RGBA8, gl.UNSIGNED_BYTE, land.wide * glaze, land.high * glaze);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ware.fb);
    gl.viewport(0, 0, ware.w, ware.h);
    gl.useProgram(p.p);
    gl.uniform2f(p.u.size, ware.w, ware.h);
    gl.uniform2f(p.u.world, land.wide, land.high);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(plain);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.deleteProgram(p.p);
  };
  let lost = false, tick = 0;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { setup(); if (page) write(page); shape = stain = ware = null; if (walls) build(walls, land); lost = false; });

  const clean = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, stain.fb);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  setup();

  // `arrays` is [x, y, vx, vy, flight, owner, cut]; `back` is how far behind the simulation to draw.
  // `title` says how much of the title is there, and how far the match sinks under milky glaze.
  // `works` is the vessel's moving parts, and `view.toWorld` turns a place on screen into one in it.
  // `view.seen` is the part of the world to draw, or nothing for all of it.
  const draw = (arrays, back, view, flash, still, hearts, title, works) => {
    if (lost) return;
    const seen = view.seen ?? whole;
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

    gl.bindVertexArray(plain);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, field.rest);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, field.tex);
    if (!still) {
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
    }
    gl.disable(gl.BLEND);
    // The title gets a field of its own, so it floats over the match instead of mixing into it.
    const titled = title.amount > 0 && letters && !view.seen;
    if (titled) {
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
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(look.p);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, stain.tex);
    gl.uniform1i(look.u.field, 0);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, ware.tex);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, shape);
    gl.uniform1i(look.u.rest, 3);
    gl.uniform1i(look.u.shape, 4);
    gl.uniform2f(look.u.world, land.wide, land.high);
    gl.uniform2f(look.u.grid, land.cols, land.rows);
    gl.uniform4fv(look.u.seen, seen);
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
    gl.uniform1i(look.u.stain, 1);
    gl.uniform1i(look.u.ware, 2);
    gl.uniform1f(look.u.gain, gain);
    gl.uniform1f(look.u.flash, flash);
    gl.uniform1f(look.u.time, (performance.now() / 1000) % 1000);
    gl.uniform4fv(look.u['hearts[0]'], hearts);
    gl.uniform1f(look.u.px, 0.75 / view.scale);
    // gl_FragCoord counts up from the bottom; screen and world both count down from the top.
    const H = canvas.height, [ox, oy] = view.toWorld(0, H), [ax, ay] = view.toWorld(1, H), [bx, by] = view.toWorld(0, H - 1);
    gl.uniformMatrix2fv(look.u.toWorld, false, [ax - ox, ay - oy, bx - ox, by - oy]);
    gl.uniform2f(look.u.origin, ox, oy);
    gl.uniform2fv(look.u.light, view.light);
    gl.uniform1f(look.u.veil, title.veil);
    gl.uniform1i(look.u.floating, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (works.veins.length) {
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
      gl.uniform1f(vein.u.time, (performance.now() / 1000) % 1000);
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
      if (titled) gl.useProgram(look.p);
    }
    if (!titled) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, over.tex);
    gl.uniform1i(look.u.floating, 1);
    gl.uniform1i(look.u.dye, 0);
    gl.uniform4fv(look.u['hearts[0]'], title.hearts);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  };
  return { draw, clean, write, build };
}
