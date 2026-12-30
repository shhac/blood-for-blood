// Shakes, freeze frames, sounds and numbers, all driven by the match's own counters.
import { ARTERY, BONE, BRAIN, EYE, HEART_VESSEL, isSite, SKIN, STAR, STOMACH, SYRINGE, THICK, TWIN, WOUND } from './run.js';
import { calm, sound, STEP } from './page.js';
import { blood, bloodNear, FINISHED, HEAD_ON, HEART, heart, HEART_SHOT, land, MATCH, match, PAYS, PLAYING, rivals, sides, tube, twinned, world, yours } from './match.js';
import { felt, game, live, run, site } from './state.js';
import { armWay, nearest } from './camera.js';
import { buzz } from './input.js';
import { practice } from './hints.js';
import { flakeOff, maul, spatter, splashes, tearUp } from './gore.js';
import { breakTube, gulps } from './tubes.js';

/// What the counters read last time, and how much each side held when its number was last shown.
export let seen, steady;
let chords = 0;
/// Starts counting again for a new duel.
export function freshFeel() {
  const each = (f) => sides.map((_, p) => f(p));
  seen = { knocks: 0, jets: 0, hits: 0, heartHits: 0, clashes: 0, smashes: 0, clotted: false, beats: 0, warned: false, parries: 0, revivals: 0, cracks: 0, drunk: 0, burst: 0, knitted: 0, gotIn: 0, snags: 0, puffs: 0, parted: 0, carriedOn: 0, lunges: 0, latches: 0, snaps: 0, sucked: 0, burnt: 0, snapped: 0, bites: 0, creaked: 0, jolt: 0, at: [0, 0], callus: 0, twinCallus: 0, hurt: 0, gone: match(MATCH.gone), charge: each(() => 0), spoiled: each(() => 0), struck: each((p) => heart(p, HEART.struck)), landed: 0, rung: {}, since: each(() => 0), active: each((p) => heart(p, HEART.active)), shot: null, pays: false };
  steady = each((p) => p === 0 ? run.carried * (run.thick ? THICK.worth : 1) : heart(p, HEART.held));
  felt.fear = each(() => 0);
  chords = 0;
}
/// Numbers and signs on their way up, and hearts on their way down.
export const floats = [], fallen = [];
/// Sends a number or sign up from a heart, above any that only just left it.
function floatUp(p, what) {
  const fresh = floats.filter((f) => f.p === p && f.age < 0.7).length;
  floats.push({ p, x: heart(p, HEART.x), y: heart(p, HEART.y), lift: 19 + fresh * 12, age: 0, ...what });
}
const ear = (x) => Math.max(-1, Math.min(1, (x / land.wide) * 2 - 1)) * 0.6;
/// Your heart tears in two.
function parting(loud) {
  if (match(MATCH.parted) <= seen.parted) return;
  seen.parted = seen.active[TWIN] = 1;
  for (const p of [0, TWIN]) { steady[p] = heart(p, HEART.held); splashes.push({ x: heart(p, HEART.x), y: heart(p, HEART.y), age: p ? -0.1 : 0 }); }
  felt.trauma = Math.max(felt.trauma, 0.35);
  if (loud) { sound.split(); buzz(40); }
}
/// Your heart is gone, so the other one is yours now.
function carryingOn(loud) {
  if (match(MATCH.carriedOn) <= seen.carriedOn) return;
  seen.carriedOn = match(MATCH.carriedOn);
  fallen.push({ p: 0, x: seen.at[0], y: seen.at[1], age: 0 });
  splashes.push({ x: heart(0, HEART.x), y: heart(0, HEART.y), age: 0 }, { x: heart(0, HEART.x), y: heart(0, HEART.y), age: -0.12 });
  seen.active[TWIN] = seen.charge[0] = seen.charge[TWIN] = 0;
  seen.callus = heart(0, HEART.callus); seen.twinCallus = 0;
  seen.shot = null;
  steady[0] = heart(0, HEART.held);
  felt.trauma = 1;
  felt.freeze = 0.14;
  felt.flash = 1;
  game.carriedUntil = game.clock + 3400;
  if (loud) { sound.revive(); buzz(140); }
}
/// Everyone's shots as they leave, and yours to be judged when it lands.
function firing(all, jets, loud) {
  for (const p of all) {
    const now = heart(p, HEART.charge), was = seen.charge[p];
    if (now === 0 && was > 0 && jets > seen.jets) {
      if (p === 0) {
        seen.fired = true;
        run.did.shots++;
        practice.fired();
        seen.shot = { age: 0, dealt: heart(0, HEART.dealt), fed: heart(0, HEART.fed), shared: match(MATCH.shared), held: rivals.map((q) => heart(q, HEART.held)) };
      }
      felt.trauma = Math.max(felt.trauma, 0.08 + was * 0.16);
      if (loud) sound.jet(was, ear(heart(p, HEART.x)));
    }
    seen.charge[p] = now;
  }
}
/// The shot you're winding up: how far, and a ping when it turns good.
function aiming(loud) {
  // A round can end with a shot still wound up.
  if (loud) sound.charging(match(MATCH.phase) === FINISHED ? 0 : heart(0, HEART.charge));
  // A soft ping and a tick when the shot you're charging turns good.
  const quality = match(MATCH.shot), pays = quality === PAYS || quality === HEART_SHOT;
  // It flickers as you sweep your aim, so it has to have gone for a moment before it counts as new.
  if (pays) {
    if (loud && !seen.pays && game.clock > (seen.pinged ?? 0) + 180) { seen.pinged = game.clock; sound.good(); buzz(12); }
    seen.pays = true;
    seen.paidAt = game.clock;
  } else if (game.clock > (seen.paidAt ?? 0) + 80) seen.pays = false;
}
/// How your shot turned out, once it has landed.
function landing() {
  if (!seen.shot || (seen.shot.age += STEP) <= 0.6) return;
  const dealt = heart(0, HEART.dealt) - seen.shot.dealt, fed = heart(0, HEART.fed) - seen.shot.fed;
  const [icon, text] = dealt + fed < 3 ? ['miss', ''] : dealt > fed * 1.2 ? ['burst', `${dealt - fed}`] : ['shield', `+${fed}`];
  // It belongs to whichever rival it cost the most, or gave the most to.
  const change = rivals.map((q, i) => (heart(q, HEART.held) - seen.shot.held[i]) * (icon === 'shield' ? 1 : -1));
  // A shot that fed your twin isn't a miss, and its blood says so by itself.
  if (icon !== 'miss' || match(MATCH.shared) - seen.shot.shared < 3) floatUp(icon === 'miss' ? nearest() : rivals[change.indexOf(Math.max(...change))], { text, icon });
  seen.shot = null;
}
/// Hearts that are out, and charges knocked out of them.
function losing(all, loud) {
  for (const p of all) {
    if (seen.active[p] && !heart(p, HEART.active)) fall(p);
    seen.active[p] = heart(p, HEART.active);
    const spoiled = heart(p, HEART.spoiled);
    if (spoiled > seen.spoiled[p]) {
      splashes.push({ x: heart(p, HEART.x), y: heart(p, HEART.y), age: 0, broken: true });
      if (loud) sound.spoil(ear(heart(p, HEART.x)));
      if (loud && p === 0) buzz(35);
    }
    seen.spoiled[p] = spoiled;
  }
}
/// One more part of a site is mended.
function mending(loud) {
  if (loud) sound.knit(Math.ceil((match(MATCH.knitted) * 16) / site.all()));
  const small_ = run.vessel === SKIN || run.vessel === STOMACH;
  buzz(small_ ? 12 : 35);
  if (!small_) { splashes.push({ x: match(MATCH.clashX), y: match(MATCH.clashY), age: 0 }); felt.trauma = Math.min(1, felt.trauma + (run.vessel === ARTERY ? 0.5 : 0.28)); }
  if (loud && run.vessel === BONE) sound.clink(1);
  if (loud && run.vessel === ARTERY) sound.smashLump(1);
  if (loud && run.vessel === EYE) sound.snap();
  if (loud && run.vessel === BRAIN) sound.zap(1);
  if (run.vessel === ARTERY) spatter(match(MATCH.clashX), match(MATCH.clashY), 0, 3.14, 14, [[0.93, 0.76, 0.40]], 150);
}
/// You've swum into something that has to be knocked, without finishing it.
function knocking(loud) {
  if (run.vessel === ARTERY || (run.vessel === BRAIN && match(MATCH.knockBy) > 0)) { felt.trauma = Math.min(1, felt.trauma + 0.35); felt.freeze = Math.max(felt.freeze, 0.05); buzz(30); splashes.push({ x: match(MATCH.clashX), y: match(MATCH.clashY), age: 0 }); if (loud) sound.smashLump(Math.min(1, match(MATCH.knockBy) / 160)); }
  else if (loud) { if (run.vessel === BRAIN) sound.zap(0); else sound.clink(0); buzz(12); }
}
/// Germs bursting or getting in, and the site being mended.
function siteNews(loud) {
  const burst = match(MATCH.burst), knitted = match(MATCH.knitted), gotIn = match(MATCH.gotIn), snags = match(MATCH.snags);
  if (burst > seen.burst) {
    const x = match(MATCH.clashX), y = match(MATCH.clashY);
    splashes.push({ x, y, age: 0 });
    spatter(x, y, 0, 3.14, 12, [[0.42, 0.62, 0.10]], 130);
    if (loud) sound.pop(ear(x));
    buzz(20);
    felt.trauma = Math.min(1, felt.trauma + 0.2);
  }
  if (knitted > seen.knitted) mending(loud);
  const knocks = match(MATCH.knocks);
  if (knocks > seen.knocks) knocking(loud);
  const puffs = match(MATCH.puffs);
  if (puffs > seen.puffs && loud) sound.puff(puffs);
  if (gotIn > seen.gotIn) { if (loud) sound.leech(); buzz(60); felt.trauma = Math.min(1, felt.trauma + 0.35); floats.push({ p: 0, x: match(MATCH.clashX), y: match(MATCH.clashY), lift: 8, age: 0, text: 'Got in', good: false }); }
  if (snags > seen.snags) { site.snag(); if (loud) sound.spoil(0); buzz(35); }
  Object.assign(seen, { knocks, burst, knitted, gotIn, snags, puffs });
}
/// Shots that reach a heart. They arrive as a stream of drops, so only the first of them rings out.
function ringing(all, loud) {
  const landed = [0, TWIN].reduce((n, p) => n + heart(p, HEART.strikes), 0);
  for (const p of all) {
    const now = heart(p, HEART.struck), new_ = now > seen.struck[p], mine = p === 0 || p === TWIN;
    if (new_ && loud && game.clock > (seen.rung[p] ?? 0) && (mine || landed > seen.landed)) {
      seen.rung[p] = game.clock + 300;
      if (mine) { sound.wound(); buzz(45); } else { sound.strike(ear(heart(p, HEART.x))); buzz(25); run.did.hearts++; }
    }
    seen.struck[p] = now;
  }
  seen.landed = landed;
}
/// Two hearts meeting, hard or at a run.
function clashing(loud) {
  const x = match(MATCH.clashX), y = match(MATCH.clashY);
  felt.trauma = 1;
  felt.freeze = 0.11;
  felt.flash = 1;
  splashes.push({ x, y, age: 0 });
  const smashed = match(MATCH.smashes) > seen.smashes;
  if (smashed && !game.demo && match(MATCH.smasher) === 0) run.did.smashes++;
  if (loud && !smashed) { sound.clash(ear(x)); buzz(70); }
  if (smashed) {
    const p = match(MATCH.smasher), torn = match(MATCH.torn);
    if (p === HEAD_ON) {
      // Both burst, so blood sprays every way.
      const q = bloodNear(x, y, rivals) ?? nearest(), way = Math.atan2(heart(q, HEART.y) - heart(0, HEART.y), heart(q, HEART.x) - heart(0, HEART.x));
      tearUp(x, y, way, 0);
      tearUp(x, y, way + Math.PI, q);
    } else {
      const mine = p === 0 || p === TWIN;
      tearUp(x, y, Math.atan2(heart(p, HEART.y) - y, heart(p, HEART.x) - x), bloodNear(x, y, mine ? rivals : [0, TWIN]) ?? (mine ? nearest() : 0));
      floatUp(p, { text: `+${torn}`, icon: 'burst' });
      steady[p] += torn;
    }
    felt.freeze = 0.16;
    if (loud) { sound.smash(ear(x)); buzz(110); }
  }
}
/// The Heart's beat, or whatever the vessel does in time with it.
function beating(loud) {
  seen.beats = match(MATCH.beats);
  if (run.vessel === STAR) {
    const near = nearArm(match(MATCH.flushing));
    felt.trauma = Math.max(felt.trauma, 0.2 + 0.6 * near);
    if (loud) sound.flush(0.35 + 0.65 * near);
  } else if (run.vessel === WOUND) {
    const near = nearTear(match(MATCH.flushing));
    felt.trauma = Math.max(felt.trauma, 0.25 + 0.55 * near);
    if (loud) { sound.tear(0.35 + 0.65 * near); if (near > 0.6) buzz(60); }
  } else if (run.vessel === SYRINGE) {
    if (loud) sound.plunge(match(MATCH.stroke) > 0);
  } else {
    felt.pulse = 1;
    felt.sinceBeat = 0;
    felt.trauma = Math.max(felt.trauma, 0.16);
    if (loud) sound.valve(0.4 + 0.6 * (1 - match(MATCH.time) / 120));
  }
}
/// Something is about to happen to the vessel.
function warning(loud) {
  const warned = match(MATCH.warn) > 0;
  if (warned && !seen.warned && loud) { const near = (run.vessel === WOUND ? nearTear : nearArm)(match(MATCH.arm)); sound.warn(0.3 + 0.7 * near); if (near > 0.6) buzz(40); }
  seen.warned = warned;
}
/// Your blood hardens after a shot hurts you, and cracks as it takes the next.
function hardening(loud) {
  for (const [p, was] of [[0, 'callus'], [TWIN, 'twinCallus']]) {
    const hard = p && !twinned() ? 0 : heart(p, HEART.callus);
    if (hard > seen[was] && loud) sound.harden();
    if (hard < seen[was] && heart(p, HEART.active)) { flakeOff(p, hard === 0); if (loud) sound.chip(); }
    seen[was] = hard;
  }
}
/// A full clot throws a shot back: the crust bursts outwards and takes the shot with it.
function parrying(loud) {
  const p = match(MATCH.parried);
  splashes.push({ x: heart(p, HEART.x), y: heart(p, HEART.y), age: 0 });
  flakeOff(p, true);
  felt.freeze = Math.max(felt.freeze, 0.05);
  if (loud) sound.parry(ear(heart(p, HEART.x)));
}
/// A second heart brings somebody back.
function reviving(loud) {
  const p = match(MATCH.revived), x = heart(p, HEART.x), y = heart(p, HEART.y);
  splashes.push({ x, y, age: 0 }, { x, y, age: -0.12 });
  felt.trauma = 1;
  felt.freeze = 0.18;
  felt.flash = 1;
  steady[p] = heart(p, HEART.held);
  floatUp(p, { text: '', icon: 'heart' });
  if (loud) { sound.revive(); buzz(140); }
}
/// Bigger swings float up as a number, once they've settled.
function counting(all) {
  for (const p of all) {
    if (!heart(p, HEART.active)) continue;
    const held = heart(p, HEART.held), change = held - steady[p];
    if (Math.abs(change) < 14) { seen.since[p] = 0; steady[p] += change * 0.02; continue; }
    seen.since[p] += STEP;
    if (seen.since[p] > 0.5) {
      // The rival's losses already show as the result of your shot.
      if (p === 0 || change > 0) floatUp(p, { text: `${change > 0 ? '+' : '−'}${Math.abs(Math.round(change))}`, good: change > 0 });
      steady[p] = held;
      seen.since[p] = 0;
    }
  }
}
/// Everything that has happened in this step. The order matters: each part reads what the ones before it left in
/// `seen`, and a hit has to ring out before the splash that came with it.
export function feel() {
  const loud = !game.demo;
  const jets = match(MATCH.jets), hits = match(MATCH.hits), heartHits = match(MATCH.heartHits), clashes = match(MATCH.clashes);
  parting(loud);
  carryingOn(loud);
  seen.at = [heart(0, HEART.x), heart(0, HEART.y)];
  const all = twinned() || seen.active[TWIN] ? [0, TWIN, ...rivals] : [0, ...rivals];
  firing(all, jets, loud);
  aiming(loud);
  landing();
  losing(all, loud);
  const struck = hits - seen.hits, wounds = heartHits - seen.heartHits;
  if (struck > 0) felt.trauma = Math.min(1, felt.trauma + struck * 0.012);
  if (wounds > 0) { felt.trauma = Math.min(1, felt.trauma + 0.1); felt.freeze = Math.max(felt.freeze, 0.02); }
  if (isSite(run.vessel)) siteNews(loud);
  ringing(all, loud);
  // After the hearts, so a splash never talks over the hit it came with.
  if (struck > 0 && loud) sound.splat(Math.min(struck / 10, 1), ear(heart(rivals.find((q) => heart(q, HEART.held) < steady[q]) ?? 0, HEART.x)));
  if (clashes > seen.clashes) clashing(loud);
  const clotted = heart(0, HEART.clot) >= 1;
  if (loud && clotted && !seen.clotted) sound.clot();
  Object.assign(seen, { jets, hits, heartHits, clashes, clotted, smashes: match(MATCH.smashes) });
  if (match(MATCH.beats) > seen.beats) beating(loud);
  warning(loud);
  const cracked = match(MATCH.cracks) - seen.cracks;
  if (cracked > 0 && loud) sound.crack(Math.min(1, cracked / 8));
  seen.cracks += cracked;
  // The leech: small wet sips, one for every couple of drops.
  if (match(MATCH.drunk) >= seen.drunk + 2) { seen.drunk = match(MATCH.drunk); if (loud) sound.leech(); }
  drinking(loud);
  biting(loud);
  hardening(loud);
  if (match(MATCH.parries) > seen.parries) parrying(loud);
  if (match(MATCH.revivals) > seen.revivals) reviving(loud);
  Object.assign(seen, { parries: match(MATCH.parries), revivals: match(MATCH.revivals) });
  counting(all);
}
/// Jaws snapping and closing on someone, and acid at work.
function biting(loud) {
  if (match(MATCH.snapped) > seen.snapped) { seen.snapped = match(MATCH.snapped); seen.fired = true; if (loud) { sound.swipe(); buzz(15); } }
  if (match(MATCH.bites) > seen.bites) {
    seen.bites = match(MATCH.bites);
    const much = match(MATCH.bitten), x = match(MATCH.biteX), y = match(MATCH.biteY), p = match(MATCH.biter), hard = much >= 12;
    maul(x, y, Math.atan2(blood.duel_jaw(world, p, 1), blood.duel_jaw(world, p, 0)), hard);
    felt.trauma = Math.max(felt.trauma, hard ? 0.55 : 0.16);
    if (hard) felt.freeze = Math.max(felt.freeze, 0.07);
    if (loud) { sound.chomp(hard, ear(x)); if (p === 0) buzz(hard ? 60 : 18); }
  }
  if (match(MATCH.burnt) > seen.burnt) { seen.burnt = match(MATCH.burnt); if (loud && game.clock > (seen.hissed ?? 0)) { seen.hissed = game.clock + 170; sound.sizzle(); } }
}
/// The proboscis going out, taking hold, drinking and breaking.
function drinking(loud) {
  if (match(MATCH.lunges) > seen.lunges) { seen.lunges = match(MATCH.lunges); seen.fired = true; if (loud) sound.lunge(0.5); }
  if (match(MATCH.latches) > seen.latches) {
    seen.latches = match(MATCH.latches);
    const p = [0, TWIN].filter((q) => tube(q, 0) === 2).sort((a, b) => tube(a, 3) - tube(b, 3))[0] ?? 0, deep = tube(p, 4) > 0;
    const x = tube(p, 1), y = tube(p, 2);
    spatter(x, y, Math.atan2(heart(p, HEART.y) - y, heart(p, HEART.x) - x), 3.4, deep ? 14 : 9, [sides[tube(p, 5)].inside], 110);
    felt.trauma = Math.max(felt.trauma, deep ? 0.45 : 0.28);
    felt.freeze = Math.max(felt.freeze, deep ? 0.07 : 0.04);
    if (loud) { sound.latch(deep); buzz(deep ? 45 : 25); }
  }
  if (match(MATCH.snaps) > seen.snaps) {
    seen.snaps = match(MATCH.snaps);
    breakTube(match(MATCH.snapper));
    felt.trauma = Math.max(felt.trauma, 0.5);
    felt.freeze = Math.max(felt.freeze, 0.05);
    if (loud) { sound.snap(); buzz(60); }
  }
  // Every drop is a swelling that runs back up the tube, and every third one a gulp you can hear.
  const drunk = match(MATCH.sucked);
  if (drunk > seen.sucked) {
    for (const p of [0, TWIN]) if (tube(p, 0) === 2 && drunk % 2) gulps[p].push(1);
    if (loud && Math.floor(drunk / 4) > Math.floor(seen.sucked / 4)) sound.gulp();
    seen.sucked = drunk;
  }
  // A shot that jolts it but doesn't break it.
  const jolt = tube(0, 0) === 2 ? tube(0, 6) : 0;
  if (jolt > 0.9 && seen.jolt < 0.5 && loud) sound.creak(0.8);
  seen.jolt = jolt;
  const strain = tube(0, 0) === 2 ? tube(0, 3) : 0;
  if (strain > 0.55 && game.clock > seen.creaked) { seen.creaked = game.clock + 230 - strain * 140; if (loud) sound.creak(strain); }
}
/// How close you are to an arm of the Star: 1 if you're in it.
function nearArm(k) {
  const [wx, wy] = armWay(k), dx = heart(0, HEART.x) - land.wide / 2, dy = heart(0, HEART.y) - land.high / 2;
  const along = dx * wx + dy * wy, across = Math.abs(dx * wy - dy * wx);
  return Math.max(0, Math.min(1, 1.3 - Math.max(0, 60 - along) / 120 - Math.max(0, across - 40) / 120));
}
/// How close you are to a line the Wound tears along, from 0 to 1.
function nearTear(k) {
  const [wx, wy] = armWay(k), off = Math.abs(wx * (heart(0, HEART.y) - land.high / 2) - wy * (heart(0, HEART.x) - land.wide / 2));
  return Math.max(0, Math.min(1, 1.25 - off / 90));
}
/// A heart that's out cracks and sinks where it was.
export function fall(p) { fallen.push({ p, x: heart(p, HEART.x), y: heart(p, HEART.y), age: 0 }); }
export function heartbeat(dt) {
  // It sets slowly and breaks at once.
  const hard = game.demo || match(MATCH.phase) !== PLAYING ? 0 : [0, 0.6, 1][heart(0, HEART.callus)];
  felt.shell += (hard - felt.shell) * Math.min(1, dt * (hard > felt.shell ? 6 : 22));
  const other = !twinned() || match(MATCH.phase) !== PLAYING ? 0 : [0, 0.6, 1][heart(TWIN, HEART.callus)];
  felt.twinShell += (other - felt.twinShell) * Math.min(1, dt * (other > felt.twinShell ? 6 : 22));
  // From 0, safe, to 1, about to lose: nearly drained, or behind with the clock running out.
  const all = [0, ...rivals], held = sides.map((_, p) => p ? heart(p, HEART.held) : yours()), left = match(MATCH.time);
  for (const p of all) {
    const behind = Math.max(...all.filter((q) => q !== p).map((q) => held[q])) - held[p];
    const low = Math.max((200 - held[p]) / 170, isSite(run.vessel) && !game.demo ? (site.infected() - 0.45) / 0.55 : 0), losing = (behind / 500) * 0.6, late = left < 20 && behind > 0 ? 0.55 + 0.45 * (1 - left / 20) : 0;
    const now = match(MATCH.phase) || (isSite(run.vessel) && game.intro > 0) ? 0 : Math.min(1, Math.max(0, low, losing, late));
    felt.fear[p] += (now - felt.fear[p]) * Math.min(1, dt * 5);
  }
  felt.pulse = Math.max(0, felt.pulse - dt * 3.2);
  felt.sinceBeat += dt;
  felt.beatAt -= dt;
  if (game.conquered >= 0) {
    // It's over, so your heart settles into a long easy beat, and that turns into music.
    felt.glory = calm.matches ? 1 : Math.min(1, felt.glory + dt / 4);
    if (felt.beatAt > 0) return;
    felt.beatAt = 1.75;
    felt.pulse = 1;
    felt.sinceBeat = 0;
    sound.triumph(chords++);
    return;
  }
  felt.glory = Math.max(0, felt.glory - dt * 2);
  // The Heart keeps its own time.
  if (felt.beatAt <= 0 && (run.vessel !== HEART_VESSEL || game.demo || !live() || match(MATCH.phase) !== PLAYING)) {
    felt.beatAt = 1.05 - felt.fear[0] * 0.62;
    felt.pulse = 1;
    felt.sinceBeat = 0;
    if (!game.demo && live()) sound.beat(felt.fear[0]);
  }
}
