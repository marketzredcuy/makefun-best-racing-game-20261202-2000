# makefun-best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/marketzredcuy/makefun-best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/marketzredcuy/makefun-best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**SOLMARINA — The Saltwind Grand Tour.** You are the rookie driver for Saltwind Garage, a family workshop on the edge of closing. Six contracts stand between the garage and the auction block: a shakedown time trial, a checkpoint rush through eight gates, a duel with MARA the red car, two laps on a wet track, three laps on one tank of fuel, and the Grand Tour itself — three laps against three rivals, winner takes the garage's future. The circuit is the whole island: a white lighthouse over the hairpin, a wooden pier, a tunnel through the cape, terracotta roofs in Saltwind Town, and the sea everywhere else.

The game runs on the **APEXLINE engine**: a seeded procedural coastal-track generator builds the Saltwind circuit, car physics model grip, slip, drafting and tyre wear, and an adaptive rival AI races the racing line with human mistakes — a late brake here, a wide line there. The HUD always shows speed in km/h and m/s, RPM and gear, lap and position, tyre wear and temperature, fuel in percent and litres, the gap to the car ahead and behind, sector times, best and last laps, a live standings tower, an event log, and a minimap of the whole circuit with every car on it. Lose three cars to the barriers — or run dry — and the game-over screen files a failure report: what broke, with the numbers, and what to change next lap.

No libraries, no network, no build step: plain static files with synthesized WebAudio sound and all art drawn in code on canvas.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## How to play

- **Arrows / WASD** — steer, gas, brake
- **Space** — handbrake / drift (fast through the hairpin, eats tyres)
- **Shift** — boost (2 charges per lap)
- **P** — pit stop in the pit lane (4.0 s, fuel + tyres to 100%)
- **Click** — steer toward a point on the track
- **Enter** — start, or take the next contract after one is complete
- **R** — restart after game over
- **M** — mute

## The six contracts

| # | Contract | Target | Purse |
|---|----------|--------|-------|
| 1 | Shakedown | 1 lap, beat 0:42.000 | $150 |
| 2 | Checkpoint Rush | 8 gates in 2:30 | $200 |
| 3 | Rival Duel | Beat MARA by 3.0 s over 2 laps | $250 |
| 4 | Rain Line | Win 2 laps on the wet track (grip −18%) | $300 |
| 5 | The Long Way | Finish 3 laps — manage fuel or pit | $350 |
| 6 | Saltwind Grand Tour | 3 laps vs 3 rivals, finish P1 | $500 |

## Scoring

- Win a contract and its purse is added to the garage's total; lose it and the failure report tells you exactly why — entry speed vs safe speed, fuel burn, tyre left.
- Draft behind a rival for +8 km/h on the main straight; brake at the 100 m board for the lighthouse hairpin, not the 50 m board.

---

<sub>Entered on [make.fun](https://make.fun/?ref=2bmdskf6&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
