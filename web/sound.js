// Every sound is synthesised, so there's nothing to download.
export function makeSound() {
  let ctx, out, world, muffle, hiss, charge, falls, muted = false, lastSplat = 0;
  const start = () => {
    if (ctx) { ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.8;
    const squash = ctx.createDynamicsCompressor();
    out.connect(squash).connect(ctx.destination);
    muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 18000;
    world = ctx.createGain();
    world.connect(muffle).connect(out);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Winding up: blood rushing through a vessel in pulses, over a low strain.
    const rush = ctx.createBufferSource(), pipe = ctx.createBiquadFilter(), pulse = ctx.createGain(), level = ctx.createGain();
    const beat = ctx.createOscillator(), depth = ctx.createGain(), strain = ctx.createOscillator(), low = ctx.createGain();
    rush.buffer = hiss;
    rush.loop = true;
    pipe.type = 'bandpass';
    pipe.Q.value = 1.6;
    pipe.frequency.value = 220;
    pulse.gain.value = 0.55;
    depth.gain.value = 0.45;
    beat.frequency.value = 3;
    strain.frequency.value = 62;
    low.gain.value = 0.22;
    level.gain.value = 0;
    beat.connect(depth).connect(pulse.gain);
    rush.connect(pipe).connect(pulse).connect(level).connect(world);
    strain.connect(low).connect(pulse);
    for (const n of [rush, beat, strain]) n.start();
    charge = { pipe, beat, strain, level, bubble: 0 };
    // Liquid falling down a pipe: a low rush and a brighter splash on top.
    falls = ctx.createGain();
    falls.gain.value = 0;
    falls.connect(world);
    for (const [f, q, k] of [[260, 0.7, 1], [1500, 0.9, 0.28]]) {
      const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
      n.buffer = hiss;
      n.loop = true;
      b.type = 'bandpass';
      b.frequency.value = f;
      b.Q.value = q;
      g.gain.value = k;
      n.connect(b).connect(g).connect(falls);
      n.start(0, Math.random());
    }
  };
  const thump = (at, from, to, long, loud, shape = 'sine') => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = shape;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + long + 0.02);
  };
  const wet = (from, to, long, loud, q = 1.2, pan = 0) => {
    const at = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = hiss;
    s.loop = true;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) p.pan.value = pan;
    s.connect(f).connect(g).connect(p).connect(world);
    s.start(at, Math.random() * 0.5);
    s.stop(at + long + 0.02);
  };
  // A bubble rises in pitch as it shrinks.
  const bubble = (loud) => {
    const at = ctx.currentTime, long = 0.045 + Math.random() * 0.05, f = 260 + Math.random() * 420, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f, at);
    o.frequency.exponentialRampToValueAtTime(f * 1.9, at + long);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(world);
    o.start(at);
    o.stop(at + long + 0.02);
  };
  const ready = () => ctx && ctx.state === 'running';
  return {
    start,
    mute(on) { muted = on; if (ctx) out.gain.setTargetAtTime(on ? 0 : 0.8, ctx.currentTime, 0.02); },
    // The lub-dub under everything. `fear` runs from 0, calm, to 1, nearly dead. Phone speakers can't
    // play the low thump, so each beat also has a higher knock they can.
    beat(fear) {
      if (!ready()) return;
      const at = ctx.currentTime, loud = 0.30 + fear * 0.70, gap = 0.24 - fear * 0.09;
      for (const [t, f, k] of [[at, 1, 1], [at + gap, 0.84, 0.68]]) {
        thump(t, 78 * f, 40 * f, 0.20, 0.75 * loud * k);
        thump(t, 205 * f, 82 * f, 0.085, 0.42 * loud * k, 'triangle');
      }
      // Close to death, the rest of the world goes muffled.
      muffle.frequency.setTargetAtTime(fear > 0.75 ? 1100 : 18000, at, 0.25);
    },
    // A fingernail on porcelain.
    good() { if (ready()) for (const [f, k, long] of [[1310, 0.12, 0.16], [2170, 0.07, 0.11], [3540, 0.04, 0.07]]) thump(ctx.currentTime, f, f * 0.995, long, k); },
    spoil(pan) { if (ready()) { wet(2600, 700, 0.16, 0.5, 3, pan); thump(ctx.currentTime, 330, 95, 0.2, 0.4, 'triangle'); } },
    charging(level) {
      if (!ready()) return;
      const at = ctx.currentTime;
      charge.level.gain.setTargetAtTime(level > 0 ? 0.16 + level * 0.34 : 0, at, 0.025);
      if (level <= 0) return;
      charge.pipe.frequency.setTargetAtTime(220 + level * level * 620, at, 0.04);
      charge.beat.frequency.setTargetAtTime(3 + level * 8, at, 0.04);
      charge.strain.frequency.setTargetAtTime(62 + level * 44, at, 0.04);
      if (at > charge.bubble) {
        bubble(0.05 + level * 0.09);
        charge.bubble = at + (0.17 - level * 0.11) * (0.6 + Math.random() * 0.8);
      }
    },
    pour(level) { if (ready()) falls.gain.setTargetAtTime(level * 0.55, ctx.currentTime, level ? 0.12 : 0.2); },
    // The Heart's own beat: its valves knock open, louder as time runs out.
    valve(loud) {
      if (!ready()) return;
      const at = ctx.currentTime;
      thump(at, 92, 34, 0.32, 0.95 * loud);
      thump(at, 230, 90, 0.10, 0.45 * loud, 'triangle');
      thump(at + 0.02, 760, 420, 0.05, 0.10 * loud);
    },
    jet(power, pan) { if (ready()) { wet(700 + power * 500, 240, 0.22 + power * 0.2, 0.35 + power * 0.4, 0.9, pan); thump(ctx.currentTime, 120, 50, 0.14, 0.25 + power * 0.35); } },
    splat(size, pan) {
      if (!ready() || ctx.currentTime - lastSplat < 0.045) return;
      lastSplat = ctx.currentTime;
      wet(420 + Math.random() * 500, 130, 0.09 + size * 0.1, 0.18 + size * 0.45, 2.6, pan);
    },
    clash(pan) { if (ready()) { thump(ctx.currentTime, 170, 30, 0.42, 1.0); wet(900, 110, 0.4, 0.9, 0.8, pan); } },
    bell(won) {
      if (!ready()) return;
      const t = ctx.currentTime;
      (won ? [196, 294, 392] : [185, 139, 92]).forEach((f, i) => thump(t + i * 0.13, f, f * 0.985, 1.3, 0.35));
    },
  };
}
