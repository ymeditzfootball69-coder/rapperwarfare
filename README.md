# RAPPER WARFARE

A dark underground rage 2D fighting game that runs in the browser. No engine and no build step: plain HTML5 canvas and JavaScript, with art and sound generated in code.

## Play it

- **Locally:** open `index.html` in Chrome, Edge or Firefox.
- **Online:** turn on GitHub Pages (repo **Settings → Pages → Deploy from branch → `main` / root**). The game will be live at `https://<your-username>.github.io/rapperwarfare/`.

## Controls

| Action | Player 1 | Player 2 | Gamepad |
|---|---|---|---|
| Move | A / D | ← / → | Stick / D-pad |
| Jump (double jump in air) | W | ↑ | A |
| Fast fall / drop through catwalk | S | ↓ | Down |
| Light attack (press 3× = combo) / shoot | F | K or Num1 | X |
| Heavy attack | G | L or Num2 | Y |
| Block (hold) | H | ; or Num3 | LB / RB |
| Dash | Left Shift / E | Right Shift / Num0 / O | B |
| Pause | Esc | Esc | Start |

Press **M** to mute. In **VS CPU** mode, Player 1 can use either set of keys.

## The roster

| Fighter | Style | Special | Finisher |
|---|---|---|---|
| **NOCTURNE** | Fast, fragile goth vampire punk (85 HP) | Triple jump; hold UP while dashing to fly diagonally | **BLOOD MOON** |
| **RIOT** | Slow, tanky punk rager (120 HP) | Heavy is an armored shoulder charge; takes less knockback | **MOSH PIT** |
| **STATIC** | Tricky glitch phantom (90 HP) | Dash is a teleport through enemies; every 3rd hit flips the enemy's controls | **SIGNAL LOST** |
| **808** | All-rounder with a boombox (100 HP) | Heavy fires a bass wave that knocks back and destroys bullets | **BASS DROP** |

## Rules

- Best of 3 rounds, with a 99-second timer. If time runs out, the fighter with the higher % of HP left wins the round.
- Every 15 seconds a weapon crate drops. Walk into it for a **pistol**, **shotgun** or **SMG**. When you're out of ammo, you go back to fists.
- Winning the match with a hit triggers the winner's cinematic finisher.

## Code map

```
index.html        page + canvas
src/audio.js      synthesized sound effects and the rage-beat soundtrack (WebAudio)
src/fighters.js   roster stats, poses, and the procedural character drawing
src/game.js       input, physics, combat, guns, crates, rounds, finishers, CPU AI, rendering, menus
assets/           Anton display font (SIL Open Font License)
```

Most tuning numbers live at the top of their files: `ROSTER` in `fighters.js` and `MOVES` / `GUNS` in `game.js`.
