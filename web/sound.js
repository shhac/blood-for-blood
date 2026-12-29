// Every sound is synthesised, so there's nothing to download.
export function makeSound() {
  let ctx, out, world, muffle, hiss, charge, falls, glow, muted = false, lastSplat = 0, lastCrack = 0;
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
    const beat = ctx.createOscillator(), depth = ctx.createGain(), strain = ctx.createOscillator(), hum = ctx.createGain();
    rush.buffer = hiss;
    rush.loop = true;
    pipe.type = 'bandpass';
    pipe.Q.value = 1.6;
    pipe.frequency.value = 220;
    pulse.gain.value = 0.55;
    depth.gain.value = 0.45;
    beat.frequency.value = 3;
    strain.frequency.value = 62;
    hum.gain.value = 0.22;
    level.gain.value = 0;
    beat.connect(depth).connect(pulse.gain);
    rush.connect(pipe).connect(pulse).connect(level).connect(world);
    strain.connect(hum).connect(pulse);
    for (const n of [rush, beat, strain]) n.start();
    charge = { pipe, beat, strain, level, bubble: 0 };
    // A thin wash under the slurping, so the gulps don't sound cut out of silence.
    falls = { level: ctx.createGain(), sip: 0, glug: 0 };
    falls.level.gain.value = 0;
    const wash = ctx.createBufferSource(), low = ctx.createBiquadFilter();
    wash.buffer = hiss;
    wash.loop = true;
    low.type = 'bandpass';
    low.frequency.value = 330;
    low.Q.value = 0.8;
    wash.connect(low).connect(falls.level).connect(world);
    wash.start();
    // The chord that takes over from the heartbeat when you win it all: a low fifth, each note doubled
    // slightly out of tune so it shimmers.
    glow = ctx.createGain();
    glow.gain.value = 0;
    glow.connect(out);
    for (const [f, k] of [[98, 0.5], [146.8, 0.34], [196, 0.26], [293.7, 0.13]]) for (const off of [-0.35, 0.4]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = f > 150 ? 'sine' : 'triangle';
      o.frequency.value = f + off;
      g.gain.value = k / 2;
      o.connect(g).connect(glow);
      o.start();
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
  // One suck through a wet gap: it swells, slides up like a mouth closing, flutters and cuts off.
  const sip = (from, to, long, loud, flutter) => {
    const at = ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain(), chop = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    s.buffer = hiss;
    s.loop = true;
    chop.gain.value = 0.6;
    depth.gain.value = 0.4;
    lfo.frequency.setValueAtTime(flutter, at);
    lfo.frequency.linearRampToValueAtTime(flutter * 1.5, at + long);
    lfo.connect(depth).connect(chop.gain);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + long * 0.6);
    g.gain.setTargetAtTime(0, at + long * 0.82, 0.014);
    // Two resonances, as a throat has, make it a slurp and not a hiss.
    for (const [k, q, share] of [[1, 5, 1], [2.7, 7, 0.4]]) {
      const f = ctx.createBiquadFilter(), part = ctx.createGain();
      f.type = 'bandpass';
      f.Q.value = q;
      f.frequency.setValueAtTime(from * k, at);
      f.frequency.exponentialRampToValueAtTime(to * k, at + long);
      part.gain.value = share;
      s.connect(f).connect(part).connect(chop);
    }
    chop.connect(g).connect(world);
    for (const n of [s, lfo]) { n.start(at, n === s ? Math.random() * 0.5 : undefined); n.stop(at + long + 0.1); }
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
    // After the last win the lub-dub turns into this: one deep, easy beat, with a broken chord rung over
    // it and a glow that swells and sinks. `n` counts the beats, and the chords go round every four. The
    // glow dies away by itself once the beats stop.
    triumph(n) {
      if (!ready()) return;
      const at = ctx.currentTime, full = Math.min(1, 0.45 + n * 0.14);
      thump(at, 74, 37, 0.42, 0.5);
      thump(at + 0.3, 62, 33, 0.36, 0.28);
      glow.gain.cancelScheduledValues(at);
      glow.gain.setTargetAtTime(0.30 * full, at, 0.5);
      glow.gain.setTargetAtTime(0.17 * full, at + 0.9, 0.5);
      glow.gain.setTargetAtTime(0, at + 2.4, 0.7);
      const chord = [[392, 493.9, 587.3, 784], [329.6, 392, 523.3, 659.3], [329.6, 392, 493.9, 659.3], [293.7, 440, 587.3, 740]][n % 4];
      chord.forEach((f, i) => {
        const t = at + i * 0.2, loud = 0.12 * full * (1 - i * 0.12);
        thump(t, f, f * 0.998, 1.7, loud);
        thump(t, f * 3.01, f * 3, 0.35, loud * 0.16);
      });
    },
    // A new run starts, so the glow goes out.
    hush() { if (ctx) { glow.gain.cancelScheduledValues(ctx.currentTime); glow.gain.setTargetAtTime(0, ctx.currentTime, 0.2); } },
    // Lets go of anything held: a shot being charged, and the muffling close to death.
    calm() {
      if (!ctx) return;
      charge.level.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      muffle.frequency.setTargetAtTime(18000, ctx.currentTime, 0.25);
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
    // Blood going down a pipe. `flow` runs from 0 to 1 with how much is moving, and `last` is the
    // final suck as it runs dry.
    pour(flow, last) {
      if (!ready()) return;
      const at = ctx.currentTime, any = Math.random;
      falls.level.gain.setTargetAtTime(flow * 0.07, at, 0.08);
      if (last) { sip(300, 900, 0.42, 0.4, 17); falls.sip = at + 0.5; return; }
      if (flow < 0.08) return;
      if (at > falls.sip) {
        const from = 260 + any() * 160;
        sip(from, from * (1.5 + any() * 0.8), 0.12 + any() * 0.12, 0.27 + flow * 0.33, 11 + any() * 9);
        falls.sip = at + 0.13 + any() * 0.14;
      }
      if (at > falls.glug) {
        const f = 105 + any() * 60;
        thump(at, f, f * 1.8, 0.09 + any() * 0.05, 0.10 + flow * 0.10);
        bubble(0.03 + flow * 0.05);
        falls.glug = at + 0.16 + any() * 0.22;
      }
    },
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
    // A smash rips on top of the clash, then gulps.
    smash(pan) {
      if (!ready()) return;
      wet(3200, 420, 0.24, 0.6, 1.6, pan);
      thump(ctx.currentTime, 95, 26, 0.55, 0.9);
      sip(240, 620, 0.26, 0.42, 15);
    },
    // A knock on a jar, higher the closer it is to breaking.
    clink(hurt) { if (ready()) for (const [f, k, long] of [[900, 0.22, 0.14], [1720, 0.14, 0.10], [2900, 0.07, 0.06]]) thump(ctx.currentTime, f * (1 + hurt * 0.25), f, long, k, 'triangle'); },
    // A jar going: a crack, a gulp, then pieces skittering away.
    shatter() {
      if (!ready()) return;
      const at = ctx.currentTime;
      thump(at, 210, 40, 0.3, 0.8);
      wet(5200, 1800, 0.16, 0.6, 0.7);
      wet(700, 160, 0.4, 0.5, 1.2);
      for (let i = 0; i < 14; i++) { const f = 1500 + Math.random() * 3600; thump(at + 0.02 + Math.random() ** 2 * 0.55, f, f * 0.96, 0.05 + Math.random() * 0.12, 0.05 + Math.random() * 0.08, 'triangle'); }
    },
    // A power-up settling in your heart.
    gift() { if (ready()) { const t = ctx.currentTime; [294, 440, 587, 880].forEach((f, i) => thump(t + i * 0.07, f, f * 0.99, 0.9 - i * 0.1, 0.22)); thump(t, 78, 40, 0.25, 0.6); } },
    parry(pan) { if (ready()) { for (const f of [620, 1240, 2010]) thump(ctx.currentTime, f, f * 0.98, 0.3, 0.16, 'triangle'); wet(2400, 900, 0.2, 0.4, 2, pan); } },
    // A callus setting: a dry creak that tightens. Then one cracking: a dull knock and a few flakes.
    harden() { if (ready()) { for (let i = 0; i < 7; i++) thump(ctx.currentTime + 0.05 + i * (0.05 - i * 0.004), 190 + i * 42, 170 + i * 42, 0.035, 0.14, 'triangle'); wet(420, 1300, 0.22, 0.10, 2.4); } },
    chip() { if (ready()) { const at = ctx.currentTime; thump(at, 240, 90, 0.10, 0.6, 'triangle'); for (let i = 0; i < 5; i++) thump(at + 0.02 + Math.random() * 0.12, 900 + Math.random() * 1100, 620, 0.03, 0.09, 'triangle'); } },
    // The proboscis: a wet whip going out, a thud as it takes hold, gulps, a creak when it's close to breaking, and the break.
    lunge(hard) { if (ready()) { wet(420, 1900, 0.13, 0.22 + hard * 0.16, 2.2); thump(ctx.currentTime, 190, 70, 0.09, 0.3 + hard * 0.2); } },
    latch(deep) { if (ready()) { const at = ctx.currentTime; thump(at, 170, 48, 0.17, 0.75); wet(620, 170, 0.19, 0.45, 1.4); if (deep) thump(at + 0.05, 420, 150, 0.16, 0.35, 'triangle'); } },
    gulp() { if (ready()) sip(190 + Math.random() * 70, 420 + Math.random() * 120, 0.15, 0.20, 12); },
    creak(k) { if (ready()) thump(ctx.currentTime, 210 + k * 170, 250 + k * 190, 0.05, 0.05 + k * 0.09, 'triangle'); },
    snap() { if (ready()) { const at = ctx.currentTime; thump(at, 1500, 180, 0.07, 0.55, 'triangle'); thump(at + 0.01, 140, 50, 0.16, 0.5); wet(2600, 500, 0.24, 0.4, 1.2); } },
    // Teeth: jaws swung open through the air, then the clack and tear of a bite. Acid: a short hiss.
    swipe() { if (ready()) { wet(900, 2600, 0.10, 0.22, 1.4); thump(ctx.currentTime, 150, 80, 0.08, 0.35); } },
    chomp(hard, pan) {
      if (!ready()) return;
      const at = ctx.currentTime, k = hard ? 1 : 0.5;
      for (const [after, f] of [[0, 1500], [0.012, 980], [0.024, 1260]]) thump(at + after, f, f * 0.55, 0.035, 0.22 * k, 'triangle');
      thump(at, 160, 52, 0.13, 0.75 * k);
      wet(1700, 260, hard ? 0.26 : 0.13, 0.5 * k, 1.5, pan);
      if (hard) sip(200, 480, 0.2, 0.26, 13);
    },
    sizzle() { if (ready()) wet(4200 + Math.random() * 1800, 2600, 0.16, 0.07, 0.8); },
    // One heart tears into two, and they beat one after the other.
    split() { if (ready()) { const at = ctx.currentTime; wet(260, 1500, 0.34, 0.15, 1.6); for (const [after, pitch] of [[0.10, 92], [0.27, 118], [0.62, 92], [0.79, 118]]) thump(at + after, pitch, pitch * 0.55, 0.13, 0.6); } },
    // A sip through a vein, quiet because it goes on and on.
    leech() { if (ready()) sip(300 + Math.random() * 160, 760 + Math.random() * 240, 0.13, 0.13, 17); },
    // Your second heart: two huge beats out of nothing.
    revive() { if (ready()) for (const t of [0, 0.26]) { thump(ctx.currentTime + t, 110, 32, 0.45, 1); thump(ctx.currentTime + t, 330, 110, 0.14, 0.5, 'triangle'); } },
    // An arm of the Star filling up, then letting go.
    warn(near) { if (ready()) for (let i = 0; i < 6; i++) thump(ctx.currentTime + 2.3 * (1 - (1 - i / 6) ** 1.6), 150 + i * 26, 120 + i * 26, 0.14, 0.32 * near, 'triangle'); },
    flush(near) { if (ready()) { wet(260, 1100, 0.9, 0.8 * near, 0.8); wet(140, 420, 1.1, 0.6 * near, 1.5); thump(ctx.currentTime, 88, 30, 0.6, 0.8 * near); sip(220, 700, 0.5, 0.35 * near, 13); } },
    // The Wound's scabs giving way: dry little snaps, more of them the more there are.
    crack(much) {
      if (!ready() || ctx.currentTime - lastCrack < 0.05) return;
      const at = lastCrack = ctx.currentTime;
      for (let i = 0; i < 1 + much * 4; i++) { const f = 480 + Math.random() * 900; thump(at + Math.random() * 0.06, f, f * 0.5, 0.03 + Math.random() * 0.03, 0.10 + much * 0.12, 'triangle'); }
      wet(1900, 700, 0.05 + much * 0.05, 0.10 + much * 0.2, 1.4);
    },
    // The Wound opening along a line: a long rip over a thud.
    tear(near) { if (ready()) { wet(500, 3400, 0.5, 0.7 * near, 1.1); wet(180, 520, 0.8, 0.6 * near, 1.4); thump(ctx.currentTime, 96, 28, 0.6, 0.9 * near); for (let i = 0; i < 12; i++) thump(ctx.currentTime + i * 0.035, 700 + Math.random() * 700, 320, 0.04, 0.16 * near, 'triangle'); } },
    // The Syringe's plunger: a rubbery groan and a hiss as it starts in, and a suck as it draws back.
    plunge(pushing) { if (ready()) { thump(ctx.currentTime, pushing ? 118 : 64, pushing ? 58 : 104, 0.7, 0.42, 'triangle'); if (pushing) wet(320, 900, 0.9, 0.26, 2.2); else sip(220, 560, 0.5, 0.34, 9); } },
    // Blood setting: a small dry tick.
    clot() { if (ready()) { thump(ctx.currentTime, 620, 410, 0.05, 0.10, 'triangle'); thump(ctx.currentTime + 0.05, 900, 700, 0.04, 0.06, 'triangle'); } },
    bell(won) {
      if (!ready()) return;
      const t = ctx.currentTime;
      (won ? [196, 294, 392] : [185, 139, 92]).forEach((f, i) => thump(t + i * 0.13, f, f * 0.985, 1.3, 0.35));
    },
  };
}
