// Every sound is synthesised, so there's nothing to download.
export function makeSound() {
  let ctx, out, world, front, back, muffle, hiss, charge, falls, glow, muted = false, volume = 1, nextSplat = 0, nextDrip = 0, lastSplat = -9, owed = 0, lastCrack = 0, nextPuff = 0;
  // Ears hear loudness by ratio, so halfway along the slider is a quarter of the gain.
  const loudness = () => muted ? 0 : 0.8 * volume ** 2;
  const relevel = () => { if (ctx) out.gain.setTargetAtTime(loudness(), ctx.currentTime, 0.02); };
  const start = () => {
    if (ctx) { ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    out = ctx.createGain();
    out.gain.value = loudness();
    const squash = ctx.createDynamicsCompressor();
    out.connect(squash).connect(ctx.destination);
    muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 18000;
    world = ctx.createGain();
    world.connect(muffle).connect(out);
    // What you're winding up and the small splashes, which duck out of the way of a big blow.
    back = ctx.createGain();
    back.connect(world);
    // Blows that matter. They stay clear when the rest goes muffled, and the basin gives a little of them back.
    front = ctx.createGain();
    front.connect(out);
    const thin = ctx.createBiquadFilter(), dull = ctx.createBiquadFilter();
    thin.type = 'highpass';
    thin.frequency.value = 450;
    dull.type = 'lowpass';
    dull.frequency.value = 3800;
    for (const [after, loud] of [[0.023, 0.095], [0.041, 0.055]]) {
      const d = ctx.createDelay(0.1), g = ctx.createGain();
      d.delayTime.value = after;
      g.gain.value = loud;
      front.connect(d).connect(g).connect(thin);
    }
    thin.connect(dull).connect(out);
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
    pulse.gain.value = 0.74;
    depth.gain.value = 0.24;
    beat.frequency.value = 3;
    strain.frequency.value = 62;
    hum.gain.value = 0.22;
    level.gain.value = 0;
    beat.connect(depth).connect(pulse.gain);
    rush.connect(pipe).connect(pulse).connect(level).connect(back);
    strain.connect(hum).connect(pulse);
    for (const n of [rush, beat, strain]) n.start();
    charge = { pipe, beat, strain, level, bubble: 0, rate: 1, on: false };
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
  const thump = (at, from, to, long, loud, shape = 'sine', into = out) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = shape;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(into);
    o.start(at);
    o.stop(at + long + 0.02);
  };
  // Noise through a gap. With `body` it has a shoulder and a tail, so it lands like something heavy and
  // wet; without, it's gone almost as soon as it starts.
  const wet = (from, to, long, loud, q = 1.2, pan = 0, { at = ctx.currentTime, body = false, into = world } = {}) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = hiss;
    s.loop = true;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0.0001, at);
    if (body) {
      g.gain.linearRampToValueAtTime(loud, at + Math.min(0.006, long * 0.1));
      g.gain.exponentialRampToValueAtTime(loud * 0.48, at + long * 0.30);
      g.gain.exponentialRampToValueAtTime(loud * 0.09, at + long * 0.72);
    } else g.gain.exponentialRampToValueAtTime(loud, at + Math.min(0.012, long * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) p.pan.value = pan;
    s.connect(f).connect(g).connect(p).connect(into);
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
  // Something ceramic being struck: a note and the odd-sized ones above it, which die away first.
  const ring = (at, f, k) => { for (const [up, loud, long] of [[1, 0.17, 1.35], [2.71, 0.095, 0.82], [4.16, 0.052, 0.47], [6.38, 0.024, 0.23]]) thump(at, f * up, f * up * 0.998, long, loud * k, 'sine', front); };
  // Everything in the background drops back for a moment.
  const duck = (to = 0.42) => { const t = ctx.currentTime, g = back.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.008); g.setTargetAtTime(1, t + 0.085, 0.065); };
  const any = (a, b) => a + Math.random() * (b - a);
  // A blow to a heart needs a moment to itself, so the splashes round it stay light.
  const clear = (at) => { nextSplat = Math.max(nextSplat, at + 0.24); lastSplat = at; owed *= 0.4; };
  const ready = () => ctx && ctx.state === 'running';
  return {
    start,
    mute(on) { muted = on; relevel(); },
    volume(to) { volume = to; relevel(); },
    // The lub-dub under everything. `fear` runs from 0, calm, to 1, nearly dead. Phone speakers can't
    // play the low thump, so each beat also has a knock high enough for them.
    beat(fear) {
      if (!ready()) return;
      const at = ctx.currentTime, loud = 0.23 + fear * 0.34, gap = 0.24 - fear * 0.09;
      for (const [t, f, k] of [[at, 1, 1], [at + gap, 0.84, 0.68]]) {
        thump(t, 78 * f, 40 * f, 0.20, 0.75 * loud * k);
        thump(t, 205 * f, 82 * f, 0.085, 0.32 * loud * k, 'triangle');
        thump(t + 0.006, 485 * f, 315 * f, 0.065, (0.046 + fear * 0.05) * k, 'triangle');
      }
      // Close to death, the rest of the world goes muffled.
      muffle.frequency.setTargetAtTime(fear > 0.75 ? 1800 : 18000, at, 0.25);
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
    good() { if (ready()) { for (const [f, k, long] of [[1310, 0.14, 0.28], [2170, 0.075, 0.17], [3540, 0.035, 0.09]]) thump(ctx.currentTime, f, f * 0.995, long, k, 'sine', front); wet(3100, 1800, 0.035, 0.11, 1.4); } },
    spoil(pan) { if (ready()) { wet(2600, 700, 0.10, 0.4, 3, pan); thump(ctx.currentTime, 210, 120, 0.11, 0.22, 'triangle'); sip(540, 250, 0.17, 0.48, 19); } },
    charging(level) {
      if (!ready()) return;
      const at = ctx.currentTime;
      charge.level.gain.setTargetAtTime(level > 0 ? 0.12 + level * 0.23 : 0, at, 0.025);
      // No two wind-ups throb at quite the same rate.
      if (level > 0 && !charge.on) charge.rate = any(0.94, 1.06);
      charge.on = level > 0;
      if (level <= 0) return;
      charge.pipe.frequency.setTargetAtTime(220 + level * level * 620, at, 0.04);
      charge.beat.frequency.setTargetAtTime((3 + level * 8) * charge.rate, at, 0.04);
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
      const at = ctx.currentTime, some = Math.random;
      falls.level.gain.setTargetAtTime(flow * 0.07, at, 0.08);
      if (last) { sip(300, 900, 0.42, 0.4, 17); falls.sip = at + 0.5; return; }
      if (flow < 0.08) return;
      if (at > falls.sip) {
        const from = 260 + some() * 160;
        sip(from, from * (1.5 + some() * 0.8), 0.12 + some() * 0.12, 0.27 + flow * 0.33, 11 + some() * 9);
        falls.sip = at + 0.13 + some() * 0.14;
      }
      if (at > falls.glug) {
        const f = 105 + some() * 60;
        thump(at, f, f * 1.8, 0.09 + some() * 0.05, 0.10 + flow * 0.10);
        bubble(0.03 + flow * 0.05);
        falls.glug = at + 0.16 + some() * 0.22;
      }
    },
    // The Heart's own beat: its valves knock open, louder as time runs out.
    valve(loud) {
      if (!ready()) return;
      const at = ctx.currentTime;
      thump(at, 92, 34, 0.32, 0.95 * loud);
      thump(at, 230, 90, 0.10, 0.45 * loud, 'triangle');
      // China on china, then a little let through.
      thump(at + 0.018, 810, 730, 0.095, 0.27 * loud, 'sine', front);
      thump(at + 0.026, 1760, 1730, 0.075, 0.12 * loud, 'sine', front);
      wet(1250, 350, 0.18, 0.30 * loud, 1.3, 0, { body: true });
    },
    jet(power, pan) { if (ready()) { wet(700 + power * 500, 240, 0.22 + power * 0.2, 0.35 + power * 0.4, 0.9, pan); thump(ctx.currentTime, 120, 50, 0.14, 0.25 + power * 0.35); } },
    // Blood landing. The first splash out of a lull has the weight. If more keep coming they run on
    // underneath, unevenly, so a barrage doesn't rattle. What's skipped is owed to the next one.
    splat(size, pan) {
      if (!ready()) return;
      const at = ctx.currentTime, r = any(0.88, 1.12);
      owed = Math.min(1, owed + size);
      if (at < nextDrip) return;
      if (at < nextSplat || owed < 0.25) {
        wet(any(600, 1400), 300, any(0.05, 0.11), 0.10 + owed * 0.10, 1.8, pan, { body: true, into: back });
        nextDrip = at + any(0.05, 0.12);
        return;
      }
      if (at - lastSplat > 0.45) {
        wet(850 * r, 235, 0.105 + owed * 0.10, 0.22 + owed * 0.42, 1.25, pan, { body: true, into: front });
        if (owed > 0.55) {
          wet(2100 * r, 680, 0.075, 0.26, 1.4, pan, { body: true, into: front });
          thump(at, 285 * r, 135, 0.085, 0.13);
          if (Math.random() < 0.25) bubble(0.035);
        }
      } else wet(any(620, 1150), 230, any(0.16, 0.26), 0.18 + owed * 0.31, 1.4, pan, { body: true, into: back });
      lastSplat = at;
      nextSplat = at + any(0.17, 0.26);
      nextDrip = at + any(0.05, 0.12);
      owed = 0;
    },
    // Your shot reaching a rival's heart: a wet blow, then the porcelain under it rings on past the next splash.
    strike(pan) {
      if (!ready()) return;
      const at = ctx.currentTime, r = any(0.96, 1.04);
      duck(0.5);
      clear(at);
      wet(1650 * r, 380, 0.15, 0.88, 1.0, pan, { body: true, into: front });
      thump(at, 235, 105, 0.15, 0.46, 'triangle');
      ring(at + 0.032, 1050 * r, 1.3);
    },
    // Theirs reaching yours: deeper, falling, and inside your head.
    wound() {
      if (!ready()) return;
      const at = ctx.currentTime;
      duck(0.35);
      clear(at);
      thump(at, 155, 48, 0.24, 0.72);
      wet(1150, 220, 0.24, 0.85, 0.9, 0, { body: true, into: front });
      // Then two knocks going down, from the inside.
      thump(at + 0.055, 520, 145, 0.23, 0.46, 'triangle', front);
      thump(at + 0.105, 185, 72, 0.18, 0.38);
      sip(210, 440, 0.16, 0.32, 12);
    },
    // Two hearts knocking together.
    clash(pan) {
      if (!ready()) return;
      const at = ctx.currentTime;
      duck();
      thump(at, 170, 38, 0.32, 0.62);
      wet(1100, 160, 0.30, 0.50, 0.9, pan, { body: true, into: front });
      for (const [f, k, long] of [[940, 0.17, 0.26], [2210, 0.08, 0.16], [3900, 0.03, 0.08]]) thump(at + 0.004, f, f * 0.99, long, k, 'sine', front);
    },
    // A smash rips on top of that, then gulps.
    smash(pan) {
      if (!ready()) return;
      const at = ctx.currentTime;
      duck(0.3);
      thump(at, 110, 35, 0.5, 0.68);
      thump(at + 0.004, 860, 845, 0.32, 0.16, 'sine', front);
      thump(at + 0.006, 2030, 2010, 0.18, 0.07, 'sine', front);
      wet(2300, 650, 0.22, 0.58, 1.3, pan, { body: true, into: front });
      wet(700, 170, 0.42, 0.42, 1.0, pan, { at: at + 0.05, body: true, into: front });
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
    gift() { if (ready()) { const t = ctx.currentTime; [294, 440, 587, 880].forEach((f, i) => { const at = t + [0, 0.055, 0.145, 0.27][i]; thump(at, f, f * 0.99, 0.9 - i * 0.1, 0.14, 'sine', front); thump(at, f * 2.71, f * 2.7, 0.22, 0.028, 'sine', front); }); thump(t, 78, 40, 0.25, 0.5); } },
    parry(pan) { if (ready()) { for (const f of [620, 1240, 2010]) thump(ctx.currentTime, f, f * 0.98, 0.3, 0.16, 'triangle'); wet(2400, 900, 0.2, 0.4, 2, pan); } },
    // A callus setting: a dry creak that tightens. Then one cracking: a dull knock and a few flakes.
    harden() {
      if (!ready()) return;
      let t = ctx.currentTime + 0.03;
      for (let i = 0; i < 5; i++) { const f = any(450, 1400), long = any(0.025, 0.055); wet(f, f * 0.8, long, 0.5, any(3, 5), 0, { at: t, into: front }); t += long + any(0.005, 0.045); }
      thump(t, 380, 270, 0.06, 0.09, 'triangle', front);
    },
    chip() { if (ready()) { const at = ctx.currentTime; thump(at, 240, 90, 0.10, 0.6, 'triangle'); for (let i = 0; i < 5; i++) thump(at + 0.02 + Math.random() * 0.12, 900 + Math.random() * 1100, 620, 0.03, 0.09, 'triangle'); } },
    // The proboscis: a wet whip going out, a thud as it takes hold, gulps, a creak when it's close to breaking, and the break.
    lunge(hard) { if (ready()) { wet(420, 1900, 0.13, 0.22 + hard * 0.16, 2.2); thump(ctx.currentTime, 190, 70, 0.09, 0.3 + hard * 0.2); } },
    latch(deep) { if (ready()) { const at = ctx.currentTime; thump(at, 170, 48, 0.17, 0.75); wet(620, 170, 0.19, 0.45, 1.4); if (deep) thump(at + 0.05, 420, 150, 0.16, 0.35, 'triangle'); } },
    gulp() { if (ready()) sip(190 + Math.random() * 70, 420 + Math.random() * 120, 0.15, 0.20, 12); },
    creak(k) { if (ready()) { const at = ctx.currentTime; wet(530 + k * 420, 480 + k * 420, 0.035, 0.45, 5, 0, { at, into: front }); wet(880 + k * 500, 800 + k * 500, 0.035, 0.26, 5, 0, { at: at + 0.017, into: front }); } },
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
    warn(near) { if (ready()) for (let i = 0; i < 6; i++) { const at = ctx.currentTime + 2.3 * (1 - (1 - i / 6) ** 1.6); thump(at, 390 + i * 13, 310, 0.075, 0.12 * near, 'triangle', front); wet(760, 330, 0.09, 0.32 * near, 1.4, 0, { at, body: true, into: front }); } },
    flush(near) { if (ready()) { const at = ctx.currentTime; wet(380, 1500, 0.65, 0.42 * near, 0.8, 0, { body: true }); wet(1150, 390, 0.42, 0.27 * near, 1, 0, { at: at + 0.13, body: true }); thump(at, 88, 30, 0.6, 0.48 * near); sip(220, 700, 0.5, 0.35 * near, 13); } },
    // The Wound's scabs giving way: dry little snaps, more of them the more there are.
    crack(much) {
      if (!ready() || ctx.currentTime - lastCrack < 0.05) return;
      const at = lastCrack = ctx.currentTime;
      for (let i = 0; i < 1 + much * 4; i++) { const f = 480 + Math.random() * 900; thump(at + Math.random() * 0.06, f, f * 0.5, 0.03 + Math.random() * 0.03, 0.10 + much * 0.12, 'triangle'); }
      wet(1900, 700, 0.05 + much * 0.05, 0.10 + much * 0.2, 1.4);
    },
    // The Wound opening along a line: a long rip over a thud.
    tear(near) {
      if (!ready()) return;
      const at = ctx.currentTime;
      wet(500, 3000, 0.5, 0.36 * near, 1.1, 0, { body: true, into: front });
      wet(180, 520, 0.8, 0.40 * near, 1.4, 0, { body: true });
      thump(at, 96, 28, 0.6, 0.6 * near);
      for (let i = 0; i < 9; i++) { const f = any(900, 3000); wet(f, f * 0.6, any(0.025, 0.06), any(0.15, 0.30) * near, 1.8, any(-0.3, 0.3), { at: at + 0.37 * Math.random() ** 0.8, body: true, into: front }); }
    },
    // The Syringe's plunger: a rubbery groan and a hiss as it starts in, and a suck as it draws back.
    plunge(pushing) {
      if (!ready()) return;
      const at = ctx.currentTime;
      if (!pushing) { thump(at, 64, 104, 0.7, 0.32, 'triangle'); sip(220, 560, 0.5, 0.34, 9); return; }
      // Rubber stuttering along glass.
      thump(at, 118, 58, 0.6, 0.30, 'triangle');
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), stick = ctx.createGain(), judder = ctx.createOscillator(), depth = ctx.createGain();
      s.buffer = hiss;
      s.loop = true;
      f.type = 'bandpass';
      f.Q.value = 3;
      f.frequency.setValueAtTime(440, at);
      f.frequency.exponentialRampToValueAtTime(1250, at + 0.7);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.28, at + 0.04);
      g.gain.linearRampToValueAtTime(0.17, at + 0.45);
      g.gain.linearRampToValueAtTime(0, at + 0.7);
      stick.gain.value = 0.8;
      depth.gain.value = 0.25;
      judder.frequency.value = 24;
      judder.connect(depth).connect(stick.gain);
      s.connect(f).connect(g).connect(stick).connect(front);
      for (const n of [s, judder]) { n.start(at); n.stop(at + 0.75); }
    },
    // A stitch drawing shut: a dry tug, and a note that climbs as the cut closes. A germ going: a wet pop.
    knit(n) { if (ready()) { const at = ctx.currentTime; wet(520, 980, 0.09, 0.3, 4, 0, { at, into: front }); ring(at + 0.05, 330 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 12, 14, 16, 19, 21, 24, 26, 28][(n - 1) % 16] / 12), 0.55); } },
    // Air going into a sac: a breath that rises as it fills. `n` counts the drops that have gone in.
    // A needle going in: a quick prick, then a small wet give.
    jab() { if (ready()) { const at = ctx.currentTime; thump(at, 2400, 900, 0.035, 0.22, 'triangle'); wet(1900, 380, 0.12, 0.5, 1.6, 0, { at: at + 0.02, into: front }); thump(at + 0.02, 150, 70, 0.10, 0.4); } },
    // Hard fat giving way: a thud, with more grit in it the harder it's hit.
    smashLump(k) { if (ready()) { const at = ctx.currentTime; thump(at, 170 + k * 60, 48, 0.17, 0.5 + k * 0.3); for (let i = 0; i < 3 + k * 4; i++) thump(at + 0.012 + i * 0.021, 1300 - i * 120, 320, 0.03, (0.16 + k * 0.14) / (1 + i * 0.3), 'triangle'); wet(1400, 420, 0.16, 0.22 + k * 0.25, 1.1, 0, { at, into: front }); } },
    // A nerve firing. `on` is 1 when a new one lights, and 0 for picking up a spark.
    zap(on) { if (ready()) { const at = ctx.currentTime; for (let i = 0; i < 4 + on * 3; i++) thump(at + i * 0.018, 2600 - i * 210, 700, 0.022, 0.13 / (1 + i * 0.25), 'sawtooth'); if (on) ring(at + 0.07, 1320, 0.16); } },
    puff(n) { if (ready() && ctx.currentTime > nextPuff) { nextPuff = ctx.currentTime + 0.07; const f = 380 + (n % 44) * 22; wet(f, f * 1.5, 0.11, 0.34, 2.2, 0, { into: front }); } },
    pop(pan) { if (ready()) { const at = ctx.currentTime; thump(at, 190, 620, 0.06, 0.4); wet(1500, 420, 0.16, 0.6, 1.4, pan, { body: true, into: front }); bubble(0.08); } },
    // Blood setting: a small dry tick.
    clot() { if (ready()) { thump(ctx.currentTime, 620, 410, 0.05, 0.10, 'triangle'); thump(ctx.currentTime + 0.05, 900, 700, 0.04, 0.06, 'triangle'); } },
    // The end of a duel, struck on the rim of the basin: up if you won, down if you lost.
    bell(won) {
      if (!ready()) return;
      const t = ctx.currentTime;
      wet(2400, 1100, 0.025, 0.15, 1.2, 0, { into: front });
      (won ? [196, 294, 392] : [185, 139, 92]).forEach((f, i) => ring(t + i * 0.165, f, won ? 1 : 1.15));
    },
  };
}
