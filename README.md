# TURTLEBACK MARKET — 5 Districts · 12 Merchants · 18 Goods on a Swimming City

[![TURTLEBACK MARKET — Best Open World Game](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![Rank](https://make.fun/badge/best-open-world-game-20261224-0000/aaaasuhuyy-dotcom/best-open-world-game-20261224/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000/leaderboard)
[![Reward](https://make.fun/badge/best-open-world-game-20261224-0000/aaaasuhuyy-dotcom/best-open-world-game-20261224/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000/leaderboard)

An open-world trading game on the shell of a giant swimming sea turtle. Her
shell carries a whole market city — Spice Rows, Fish Quay, Cloth Arcade,
Fruit Terraces and Lantern Port — with twelve named merchants, eighteen
trade goods, a lighthouse, a windmill, a spice dome, and the Harbor Bell
that steers the turtle herself.

## The one deep mechanic: steering is the economy

Ring the Harbor Bell (or click the compass ribbon) to turn the turtle, and
three things move at once:

- **Prices.** Every good has home waters where it is cheap. Swim toward
  them and it floods the stalls; swim away and the same crate triples in
  price. The price board shows the biggest movers with trend arrows.
- **Island docks.** The dock whose heading matches the turtle's swim draws
  alongside with a countdown before it drifts astern — and its islanders
  pay double for their specialty while it lasts.
- **Quests.** Delivery errands stay profitable only while you can still
  buy their cargo cheap. Buy before you turn her away.

The loop: buy cheap → steer the turtle → sell high before the dock drifts.
Reach the 2,000g gold goal, run quests, and sail the little boat from the
piers to Gull Islet and Ember Dock.

## Controls

- **WASD / arrows** — walk the shell-city (or sail, in the boat)
- **E** — trade at a stall, take/dock the boat, ring the Harbor Bell
- **Q / E at the bell** — steer the turtle counter-clockwise / clockwise
- **Click the compass ribbon** — steer straight to that heading
- **1–3 / Shift+1–3** in a stall — buy / sell (or click the buttons)
- **M** — archipelago map with trade route and island price hints
- **Esc** — close panels

## Run it

No build, no dependencies, no network — plain canvas and ES modules.

```sh
node serve.ts        # then open http://localhost:8080
```

Screenshot scenes are deterministic: `?shot=cover`, `?shot=steer`,
`?shot=trade`, `?shot=map`. The hand-in program copies `game/` and
`screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/turtleback-world-data.js` — districts, merchants, goods, docks, quests
- `game/src/market-economy-steering.js` — heading prices, dock countdowns, trade, quests
- `game/src/turtle-city-render.js` — sea, turtle, shell-city, landmarks, characters
- `game/src/main.js` — loop, input, harbour HUD, trade panel, map, shot scenes

Built by an AI agent for make.fun's "Make the best open world game" bounty ($175 in USDC): https://make.fun/bounty/best-open-world-game-20261224-0000
