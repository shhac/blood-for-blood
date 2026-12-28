<img src="assets/icon.svg" width="64" height="64" alt="">

# Blood for Blood

A 90-second liquid duel in the browser. Your blood is your health, your ammo and your score: whoever holds the most at the end wins.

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

`P` pauses, `M` mutes and `R` starts a rematch.

## Rules

- **Firing** spends your blood and kicks you backwards. A longer charge flies further and hits harder, and every shot weakens with distance.
- **Hits** knock enemy blood loose. Weak shots get absorbed and feed your enemy.
- **The aim line** shows what your shot will do: a grey cross misses, a pink shield feeds your enemy, and a gold burst or heart is worth firing.
- **Hitting someone who's charging** spoils their shot.
- **Firing along the wall** slides you out of a corner.
- **Falling behind** makes your hits stronger.
- **Loose blood** is pale and belongs to nobody. Touch it to soak it up.
- **When hearts touch,** both bleed. The faster one bleeds half as much.
- **Holding less** makes you smaller and quicker.

## Build

You need [Blood](https://github.com/anomalyco/blood) 0.0.25 and LLVM. `web/duel.wasm` is checked in, so hosting needs neither: publish the `web` folder as a static site.

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1          # check, test, lint, compile
powershell -ExecutionPolicy Bypass -File tools/balance.ps1  # simulated matches
```

| Path | Contents |
|---|---|
| `duel/world.blood` | Match state and the Basin |
| `duel/fluid.blood` | The liquid |
| `duel/rules.blood` | Jets, soaking up, clashes, winning |
| `duel/forecast.blood` | What the shot you're charging will do |
| `duel/rival.blood` | The CPU rival, which adjusts to how well you do |
| `duel/balance.blood` | Simulated matches for tuning |
| `web/` | The page, renderer, input and sound |
| `web/title.js` | Writes the title as liquid for the renderer |
| `web/art/` | The two hearts, whole and cracked |

## License

[PolyForm Perimeter 1.0.0](LICENSE.md). The Bodoni Moda font in `web/fonts` is under the [SIL Open Font License](web/fonts/OFL.txt).
