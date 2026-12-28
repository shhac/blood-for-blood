// Every sound is synthesised, so there's nothing to download.
export function makeSound() {
  let ctx, out, hiss, charge, muted = false, lastSplat = 0;
  const start = () => {
    if (ctx) { ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.8;
    const squash = ctx.createDynamicsCompressor();
    out.connect(squash).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const tone = ctx.createOscillator(), level = ctx.createGain();
    tone.type = 'triangle';
    level.gain.value = 0;
    tone.connect(level).connect(out);
    tone.start();
    charge = { tone, level };
  };
  const thump = (at, from, to, long, loud) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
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
    s.connect(f).connect(g).connect(p).connect(out);
    s.start(at, Math.random() * 0.5);
    s.stop(at + long + 0.02);
  };
  const ready = () => ctx && ctx.state === 'running';
  return {
    start,
    mute(on) { muted = on; if (ctx) out.gain.setTargetAtTime(on ? 0 : 0.8, ctx.currentTime, 0.02); },
    beat(loud) { if (ready()) { thump(ctx.currentTime, 62, 38, 0.16, 0.5 * loud); thump(ctx.currentTime + 0.17, 52, 34, 0.14, 0.32 * loud); } },
    charging(level) {
      if (!ready()) return;
      charge.level.gain.setTargetAtTime(level > 0 ? 0.02 + level * 0.05 : 0, ctx.currentTime, 0.02);
      charge.tone.frequency.setTargetAtTime(90 + level * level * 190, ctx.currentTime, 0.03);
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
