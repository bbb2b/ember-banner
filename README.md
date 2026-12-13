# Ember Banner

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bbb2b/ember-banner/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bbb2b/ember-banner/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

An original turn-based tactics campaign built for the
[make.fun best turn-based tactics game bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
Five Wardens, three chapters, one banner to raise again.

![Ember Banner cover](screenshots/1-cover.jpg)

## Play

Open `game/index.html` in a desktop browser — it plays fully offline from
static files, no build step and no network. Or serve it:

```sh
node serve.ts   # http://localhost:8080
```

- Units act one at a time in **speed order** (the chips across the top).
  On a Warden's turn, click a **blue tile** to move, then click a
  **red-ringed foe** to attack — or press **Q** for their ability,
  **U** to undo the move, **E** to wait.
- The preview panel always shows **hit %, damage, and crit** before you
  commit, and names the reason: forest cover, high ground, flanking.
- **WASD / arrows + Enter** plays without a mouse. **Tab** inspects the
  next unit, **H** is help, **M** mutes, **R** restarts the chapter.
- Hover any enemy to see its **threat wash** — every tile it can strike
  next round.

## Depth

- **Five Wardens, five jobs** — Mira the Knight (Shield Wall), Rowan the
  Archer (Pinning Shot roots), Sera the Pyromancer (3×3 Fireball that
  burns friend and foe), Ansel the Cleric (Mend cleanses), Kit the Scout
  (Smoke Step moves twice). Abilities combo: pin a brute, flank it, burn it.
- **Terrain is the plan** — pines give +20 evade, high ground boosts ranged
  shots, forts heal, bridges choke, frozen lakes are fast but slippery
  (−10 evade), lava and rivers block. Flanking adds +15 hit and +2 damage.
- **Three chapters that end** — rout the raiders at the Broken Ford, kill
  Warlord Karn in the Frozen Ambush (his host scatters), then seize the
  Ember Gate or rout the Herald's host. Wounds and **boons** carry between
  chapters: choose vigor, keened edges, swift march, or iron ward.
- **An enemy that thinks** — raiders score every reachable tile and attack
  by expected damage, kills, terrain safety, and pressure on your back
  line; bosses guard the objective, skirmishers hit and run.
- **Feedback that explains itself** — damage previews with reasons, MISS
  callouts naming the cover that saved them, counterattacks, crits,
  status pips, a combat log, and synthesized sound for every blow.

## Layout

- `game/` — the playable static game (`index.html`, `styles.css`,
  `src/*.js`, one job per file: config, maps, state, pathfinding, combat,
  enemy AI, board and unit rendering, UI panel, input, effects, audio,
  painted-sprite loading, screenshot presets, and the turn engine in
  `main.js`; `assets/` holds the painted character sprites and terrain
  textures, generated for this game and sliced/keyed locally)
- `screenshots/` — four real browser renders of the game
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output and writes `dossier.json` with `vendor/makefun-game.ts`

## License

MIT — see [LICENSE](LICENSE).
