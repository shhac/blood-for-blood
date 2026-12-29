<img src="assets/icon.svg" width="64" height="64" alt="">

# Blood for Blood

A liquid duel in the browser. Your blood is your health, your ammo and your score: whoever holds the most after 90 seconds wins. Win, and the vessel tips and pours you into the next one, until you reach the Heart.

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

`P` pauses, `M` mutes and `R` fights again after a loss.

## The run

You start in the Basin. After each win the vessel tips over two spouts, and you swim down the one you want. The last pour always leads to the Heart.

| Duel | Vessel | Rivals | What it does |
|---|---|---|---|
| 1 | Basin | Black bile | Nothing. Learn to fight |
| 2 | Drain | Yellow bile | Loose blood runs away down a hole |
| 2 | Hourglass | Phlegm | Blood runs from bulb to bulb, and the glass keeps turning |
| 2 | Sieve | Black bile | Pegs break up shots |
| 3 | Centrifuge | Black and yellow bile | Everything flies to the rim, and shots bend |
| 3 | Star | Yellow bile and phlegm | Blood seeps into dead ends |
| 3 | Cradle | Black bile and phlegm | It rocks, and the blood sloshes |
| 4 | Heart | All three | Four chambers, each as big as the screen. Every beat opens the valves and sweeps everyone round. The side passages never shut |

- **In the Heart the view follows you.** A blur at the edge of the screen shows where a rival is: it's in their colour, grows as they get closer and flares when they charge. Nobody shoots at you from off screen.
- **You carry your blood** from duel to duel, between 300 and 620 drops of it.
- **What you don't bring, your rivals get.**
- **Lose, and you get one more try.** Each win gives you a new one.
- **Rivals have tempers.** Black bile is wary and goes for whoever leads. Yellow bile gets in close. Phlegm would rather gather.

To start part of the way along, add `?vessel=4&carry=450` to the address. Vessels are numbered from 0, in the order above.

## Rules

- **Firing** spends your blood and kicks you backwards. A longer charge flies further and hits harder, and every shot weakens with distance.
- **Hits** knock enemy blood loose. Weak shots get absorbed and feed your enemy.
- **The aim line** shows what your shot will do: a grey cross misses, a pink shield feeds your enemy, and a gold burst or heart is worth firing.
- **Hitting someone who's charging** spoils their shot.
- **Holding still** lets your blood clot, so hits knock less of it loose. Swimming breaks the clot up and firing bursts it.
- **Firing along the wall** slides you out of a corner.
- **Falling behind** makes your hits stronger.
- **Loose blood** is pale and belongs to nobody. Touch it to soak it up.
- **When hearts touch,** both bleed, more the faster they meet.
- **Smashing** into a heart after a run-up tears blood straight from it, shatters its clot and spoils its shot. Then you're deep in its blood, right in front of it. A hit on the way in breaks your run-up.
- **Head on,** when both have a run-up, nobody wins: both burst, and the faster you meet the more you lose.
- **Holding less** makes you smaller and quicker.

## Build

You need [Blood](https://github.com/anomalyco/blood) 0.0.25 and LLVM. `web/duel.wasm` is checked in, so hosting needs neither: publish the `web` folder as a static site.

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1          # check, test, lint, compile
powershell -ExecutionPolicy Bypass -File tools/balance.ps1  # simulated matches
```

| Path | Contents |
|---|---|
| `duel/world.blood` | Match state, and who starts where |
| `duel/vessel.blood` | The shapes of the vessels, their pipes and valves |
| `duel/currents.blood` | What each vessel does to the blood in it |
| `duel/pour.blood` | Tipping one vessel into the next |
| `duel/paths.blood` | Finding a way round walls |
| `duel/fluid.blood` | The liquid |
| `duel/rules.blood` | Jets, soaking up, clashes, winning |
| `duel/forecast.blood` | What the shot you're charging will do |
| `duel/rival.blood` | The CPU rivals |
| `duel/balance.blood` | Simulated matches for tuning |
| `web/` | The page, renderer, input and sound |
| `web/run.js` | The order of the vessels, their difficulty and their portraits |
| `web/title.js` | Writes the title as liquid for the renderer |
| `web/art/` | The four hearts, whole and cracked |

## License

[PolyForm Perimeter 1.0.0](LICENSE.md). The Bodoni Moda font in `web/fonts` is under the [SIL Open Font License](web/fonts/OFL.txt).
