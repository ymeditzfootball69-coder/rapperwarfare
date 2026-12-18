# RAPPER WARFARE

A dark, low-poly **3D third-person underground fighting/shooting game** that runs in the browser. Pick an original fighter, then brawl and shoot your way through a gritty warehouse against a CPU. First to 3 rounds wins. Earn money, unlock fighters, and land cinematic signature finishers.

No build step and no install: plain HTML + JavaScript + [three.js](https://threejs.org) (bundled in `lib/`).

## Play it

Browsers block 3D models from loading off `file://`, so serve the folder:

- **GitHub Pages (easiest):** repo **Settings → Pages → Deploy from branch → `main` / root**. It'll be live at `https://<your-username>.github.io/rapperwarfare/`.
- **Locally:** run `python3 -m http.server` in this folder, then open `http://localhost:8000`.

## Controls

| Action | Key |
|---|---|
| Move / look | WASD + mouse (click the game to lock the mouse) |
| Sprint / jump | Shift / Space |
| Shoot (or punch with bare hands) | Left click |
| Punch combo (jab → cross → hook) | F ×3 |
| Aim down sights | Right click (hold) |
| Pick up / swap gun | E |
| Drop gun / reload | B / R |
| Signature move (meter full + get close) | Q |
| First person | V |
| Pause | Esc |

## What's in it

- **12 original fighters**, 6 free and 6 unlockable in the shop. Each has their own outfit, tattoos, hair and accessories, stats, and a **signature finisher** (BLOOD MOON, MOSH PIT, SIGNAL LOST, BASS DROP, …) with its own cinematic and effects.
- **Warehouse map:** main hall with a busted car, shelves, crates, pillars and barriers, a pipe-lined hallway, and a back office.
- **Guns on the floor:** COMPACT 9, VECTOR SMG, DRUM AK, PUMP SHOTTY. Headshots do double damage.
- **CPU opponent** that pathfinds, grabs guns, strafes, shoots, punches, and uses its finisher. Three difficulty levels are in Settings.
- **Money:** K.O.s, first kill, headshot kills, signatures, streaks and match wins all pay out. Spend it in the **shop**, which also has daily login rewards and daily missions.
- **Stats** page (K/D, accuracy, headshots, per-fighter records) and a **gun range** with pop-up targets.
- Synthesized rage-beat soundtrack and sound effects (WebAudio, no audio files).
- Saves (money, unlocks, stats) are kept in your browser's local storage.

The original 2D version is still in [`classic/`](classic/).

## Code map

```
index.html            screens (menu, select, HUD, shop, stats…) + import map
css/style.css         UI styling
src/main.js           boot, renderer, portrait renders, main loop
src/game.js           match/rounds, player controls + camera, shooting, pickups, finishers, gun range
src/fighter.js        fighter: movement, layered animation, punches, guns, hitboxes  (gun stats: GUNS)
src/bot.js            CPU AI (difficulty table: DIFF)
src/world.js          the warehouse map, collisions, CPU pathfinding grid
src/assets.js         model loading, outfit painter, accessories, gun models
src/roster.js         the fighters: looks, stats, prices, finishers
src/save.js           money, unlocks, stats, daily rewards, missions
src/audio.js          synthesized sound + music
assets/models/        fighter.glb (character + hair + animations), bodymask.png (outfit painting regions)
```

To add a fighter, add an entry to `ROSTER` in `src/roster.js`. Their look is painted onto the shared body automatically.

## Credits

- Characters, hairstyles and animations: **Quaternius** — Universal Base Characters and Universal Animation Library 1 & 2 (CC0). Support them at <https://quaternius.com>.
- 3D engine: three.js (MIT). Fonts: Oswald and Anton (SIL Open Font License).
