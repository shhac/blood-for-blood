<img src="assets/icon.svg" width="64" height="64" alt="">

# Blood for Blood

A liquid duel in the browser. Your blood is your health, your ammo and your score: whoever holds the most when time runs out wins. Win, and you pour into the next vessel with a power-up of your choice, until you reach the Heart.

The liquid, the rules and the CPU rival are written in [Blood](https://blood-lang.org/) and compiled to WebAssembly. JavaScript handles input, WebGL drawing and sound.

## Play

```powershell
python -m http.server 8137 -d web
```

Then open <http://localhost:8137>.

| | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Swim | WASD or arrow keys | Left thumb | Left stick |
| Aim | Mouse | Right thumb | Right stick |
| Fire | Hold to charge, release | Hold to charge, let go | Right trigger |

`P` pauses, `M` mutes and `R` fights again after a loss. The pause screen says what your jars do and has the volume, the screen shake and the way out of a run. The arrow keys or a gamepad work every menu.

## Three modes

- **Bad Blood** is the main game: five duels, from the Basin to the Heart.
- **New Blood** injects you into a body with seven places to heal: skin, bone, lungs, artery, stomach, eye and brain. Each is healed its own way, while germs dig into whatever's still open. Let ten in and it's infected. A syringe carries you from one to the next. Add `?body=eye` to the address to start at one of them. It keeps your best time for each of them, and you can go back to any one you've healed. A fast enough time turns it gold on the body.
- **First Blood** is practice, where nothing can hurt you. If you've never played, you get it before your first duel too.

## Bad Blood


You start in the Basin. After each win you pour into the dish, a quiet room with two jars in it. Break one and keep the power-up inside. Then the dish tips over two spouts, and you swim down to the vessel you want. Take your time: a spout only takes you once you've leaned into it for a moment, and you can turn back until then. You won't be offered the same vessel twice, and the last pour always leads to the Heart.

| Duel | Vessel | Rivals | What it does |
|---|---|---|---|
| 1 | Basin | Black bile | Nothing. Learn to fight |
| 2 | Drain | Yellow bile | Loose blood runs away down a hole. Win, and half of it comes back up to you |
| 2 | Hourglass | Phlegm | Blood runs from bulb to bulb, and the glass keeps turning |
| 2 | Sieve | Black bile | Pegs break up shots |
| 2 | Syringe | Yellow bile | A plunger pushes in and draws back, a little deeper each time. Pushing squirts loose blood out of the needle, and drawing back sucks it in again |
| 3, 4 | Centrifuge | Black and yellow bile | A ring that carries you round, with a turning drum in the middle. Ride the rim for speed, or cut through the drum's doorways. Shots bend |
| 3, 4 | Star | Yellow bile and phlegm | Blood gathers in five deep arms. An arm lights up, then flushes everything in it out into the middle |
| 3, 4 | Cradle | Black bile and phlegm | It rocks, and the blood sloshes |
| 3, 4 | Wound | Black and yellow bile | Loose blood left lying dries into scabs, which block hearts, blood and shots until something cracks them. Every so often the whole wound tears open along a line |
| 5 | Heart | All three | Four lopsided chambers, each as big as the screen. Every beat opens the valves and sweeps everyone round. The vessels round the outside, and the aorta over the top, never shut |

- **In the Wound you build your own cover.** Bleed on a spot and leave it, and it sets in a few seconds. A shot, a run-up or a tear turns it back into blood you can drink, and leaning on it wears through.
- **The Centrifuge, the Star, the Wound and the Heart are bigger than the screen,** so the view follows you, and those duels last two minutes. A blur at the edge of the screen shows where a rival is: it's in their colour, grows as they get closer and flares when they charge. Nobody shoots at you from off screen.
- **The Centrifuge, the Star and the Wound drain through a hole in the floor.** Just before the Heart there are two. One leads to the jars. The other skips the jar and thickens your blood for the Heart: every drop counts for 15% more without taking up more room, and is harder to knock loose.
- **You carry your blood** from duel to duel, between 300 and 620 drops of it.
- **What you don't bring, your rivals get.**
- **Lose, and you get one more try.** Each win gives you a new one.
- **Rivals have tempers.** Black bile is wary and goes for whoever leads. Yellow bile gets in close. Phlegm would rather gather. After the Basin each brings a power-up of its own: a Tithe, a Backdraft and a Thirst.

To start part of the way along, add `?vessel=4&carry=450` to the address. The vessels are 0 Basin, 1 Drain, 2 Hourglass, 3 Sieve, 4 Centrifuge, 5 Star, 6 Cradle, 7 Heart, 8 the dish, 9 Syringe and 10 Wound. `&gifts=00102000000000` hands out power-ups, with one digit for each in the order below, and `&thick=1` thickens your blood.

## Hearts

You start as blood. Every time you win a run, another humour opens to play as, up to all four. Whichever you pick, blood takes its place among the rivals, brings a Ram's horn and likes to ram. Each heart keeps its own wins and fastest time. There are five harder ways to win to tick off too, such as with no shots fired or no jars broken.

| Heart | Opens after | Plays |
|---|---|---|
| Blood | | Even in everything |
| Yellow bile | 1 win | Charges half as fast again and hits harder. Bleeds more when it's hit |
| Phlegm | 2 wins | Soaks up loose blood from nearly half as far away again. Weaker shots |
| Black bile | 3 wins | Harder to knock blood out of, and its smashes tear away half as much again. Swims a fifth slower |

The numbers are in [`duel/humour.blood`](duel/humour.blood). Add `&as=2` to the address to try one: 1 is black bile, 2 yellow bile and 3 phlegm.

## Power-ups

You can hold each of these twice, and you keep them until the run ends.

| | Once | Twice |
|---|---|---|
| Ram's horn | Run-ups are ready sooner, and smashes tear away half as much again | Sooner still, and double |
| Scab | You clot faster, and a full clot throws a shot back | Faster still, and it can throw back twice as often |
| Tithe | A share of the blood you knock loose swims to you | Twice as much |
| Splinter | Full shots burst where they hit, knocking more loose | Twice as hard |
| Backdraft | Shots hit harder and throw you back, hard enough to ram with | Harder still, both ways |
| Thirst | You soak up loose blood from a quarter further away | Half as far again |
| Second heart | Nearly drained, you come back once each duel | Twice |
| Callus | A shot that hurts you hardens your blood, so the next one knocks a third less loose | So do the next two |
| Leech | You drink from any rival's pool that yours is touching, a little faster along a longer front | Twice as fast |
| Twin | You split into two hearts that share a score. The other follows and defends you, shots at it feed it, and if yours drains you carry on as the other | It fights much better |
| Proboscis | You lunge instead of shooting. Stay stuck in to drink, and the two of you move as a pair | You drink faster, with a grip twice as hard to shake |
| Bloodhound | Your shots bend towards a rival's heart that's close to their line | They bend twice as hard |
| Acid | You leave a trail of acid. Any rival's blood that lies in it burns loose | It burns harder and lasts longer |
| Teeth | You bite instead of shooting. Fangs grow on the side you aim and chew on whoever they touch, and letting go of a charge snaps you forwards for a much bigger bite, thrown by a squirt of your own blood out of the back | A wider jaw, and bites a third as big again |

A proboscis breaks when a shot reaches your heart, when they pull on it for long enough or when a wall gets between you. A shot to your body usually only jolts it: a full one breaks it about one time in four. The other power-ups change what it does:

- **Ram's horn** reels them in when you swim at them.
- **Backdraft** gives you three quarters of the say over where you both go, not half. Two give you more.
- **Splinter** leaves the tip in when it breaks, and that keeps bleeding.
- **Tithe** makes the wound leak a little more blood, which swims to you.
- **Leech** drinks a quarter faster.
- **Thirst** reaches a quarter further.
- **Callus** keeps your grip through any body shot it's softening.
- **Second heart** takes its blood from whoever you're drinking from first.
- **Twin** gets a proboscis too.
- **Bloodhound** bends your lunge as well, and lets the tube go round corners. Get stuck in, then hide and keep drinking.

A Bloodhound with a Twin also bends shots towards your other heart when you aim at it, so feeding it is easier.

Teeth change with the others too:

- **Proboscis** goes on lunging, and bites a chunk out of whoever it sticks in. Your teeth chew on anyone who touches you meanwhile.
- **Ram's horn** bites as well if you smash into someone teeth first.
- **Backdraft** throws you further when you snap, and bites harder.
- **Splinter** breaks a fang off in them after a snap, and that keeps bleeding.
- **Leech** chews a quarter faster.
- **Bloodhound** turns your teeth towards the nearest heart to your aim.
- **Tithe** pays out on the blood that flies loose as you bite.
- **Acid** dribbles out of every bite.
- **Twin** gets teeth too.

And so does Acid. **Ram's horn** leaves a wider trail on a run-up, **Splinter** splashes acid where full shots land, **Tithe** pays out on what it burns, and **Twin** leaves a trail of its own. It also eats through the Wound's scabs, but clotted blood holds out against it.

## Rules

- **Firing** spends your blood and kicks you backwards. A longer charge flies further and hits harder, and every shot weakens with distance.
- **Hits** knock enemy blood loose. Weak shots get absorbed and feed your enemy.
- **The aim line** shows what your shot will do: a grey cross misses, a pink shield feeds your enemy, and a gold burst or heart is worth firing.
- **Hitting someone who's charging** spoils their shot.
- **Holding still** lets your blood clot, so hits knock less of it loose. Swimming breaks the clot up, firing bursts it, and each hit wears it away.
- **Firing along the wall** slides you out of a corner.
- **Falling behind** makes your hits stronger.
- **Loose blood** is pale and belongs to nobody. Touch it to soak it up.
- **Blood that gets cut off** from your pool, by a closing valve or a turning drum, goes pale. If it can't rejoin you within two seconds, it turns loose for anyone to take. In the Heart it gets four and a half, long enough for the valve to open again.
- **When hearts touch,** both bleed, more the faster they meet.
- **Smashing** into a heart after a run-up tears blood straight from it, shatters its clot and spoils its shot. You have to swim at it yourself: being swept along doesn't count. Then you're deep in its blood, right in front of it. A hit on the way in breaks your run-up.
- **Head on,** when both have a run-up, nobody wins: both burst, and the faster you meet the more you lose.
- **Holding less** makes you smaller and quicker.

## Build

You need [Blood](https://github.com/anomalyco/blood) 0.0.25 and LLVM. `web/duel.wasm` is checked in, so hosting needs neither: publish the `web` folder as a static site.

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1          # check, test, lint, compile
powershell -ExecutionPolicy Bypass -File tools/balance.ps1  # simulated matches
```

`tools/tests.html` checks your record, the order of a run and the numbers the page shares with the Blood files. Serve the repository's root with any static server and open it in a browser.

| Path | Contents |
|---|---|
| `duel/world.blood` | Match state, and who starts where |
| `duel/vessel.blood` | The shapes of the vessels, their pipes and valves |
| `duel/currents.blood` | What each vessel does to the blood in it |
| `duel/syringe.blood` | The Syringe's barrel, plunger and needle |
| `duel/wound.blood` | Scabs: how blood sets, what cracks it, and the tears |
| `duel/pour.blood` | Tipping or draining one vessel into the next |
| `duel/dish.blood` | The room with the jars |
| `duel/gifts.blood` | The power-ups. The bigger ones have files of their own: `twin`, `leech`, `proboscis`, `hound`, `acid` and `teeth` |
| `duel/paths.blood` | Finding a way round walls |
| `duel/fluid.blood` | The liquid |
| `duel/rules.blood` | Jets, soaking up, clashes, winning |
| `duel/forecast.blood` | What the shot you're charging will do |
| `duel/rival.blood` | The CPU rivals |
| `duel/balance.blood` | Simulated matches for tuning |
| `web/main.js` | The loop: input in, 60 steps a second through the Blood module, pictures and sound out |
| `web/page.js`, `web/match.js`, `web/state.js` | What the rest of the page shares: the canvases, the duel as the Blood module tells it, and the run and round you're on |
| `web/flow.js`, `web/rounds.js`, `web/between.js`, `web/trip.js`, `web/results.js` | The way through the game: starting a mode, a duel, the way between vessels, the syringe's trips in New Blood, and the end of a run |
| `web/input.js`, `web/menus.js`, `web/settings.js`, `web/memory.js` | Steering, getting about the menus, your settings, and what's kept between visits |
| `web/camera.js`, `web/layout.js` | Where everything is on the screen |
| `web/feel.js`, `web/sound.js` | Shakes, freeze frames and numbers, and every sound |
| `web/hud.js`, `web/signs.js`, `web/hints.js`, `web/practice.js` | The scores, the signs over the ways out, what's said to you, and the practice round |
| `web/render.js`, `web/shaders.js`, `web/programs.js` | Draws the liquid, with a shader for each vessel that's compiled in the background before you get there |
| `web/works.js`, `web/gore.js`, `web/tubes.js`, `web/veins.js` | What the renderer lays over the liquid: moving parts, splashes and gashes, the proboscis, and the strips they're made of |
| `web/marks.js`, `web/hearts.js`, `web/jars.js`, `web/art.js` | What's drawn on top: hearts and their aim, the jars, and the pictures |
| `web/run.js` | The order of the vessels, their difficulty, their portraits and your record |
| `web/site.js`, `web/body.js` | What's drawn at each place in New Blood, and the body and syringe between them |
| `web/title.js` | Writes the title as liquid for the renderer |
| `web/art/` | The four hearts, whole and cracked, the jar and the power-ups |

## License

[PolyForm Perimeter 1.0.0](LICENSE.md). The Bodoni Moda font in `web/fonts` is under the [SIL Open Font License](web/fonts/OFL.txt).
