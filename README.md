# lantern-tide-fishing-20261213

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/musepromax/lantern-tide-fishing-20261213/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/musepromax/lantern-tide-fishing-20261213/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Lantern Tide Fishing** — one day on the water, dawn to lantern-light.
Earn 600 coins, or land a legendary fish, before 22:00.

Cast from three spots (Reed Shallows, Lantern Pier, Deep Channel), read the
bobber through nibbles to the real plunge, then fight the fish on line
tension: hold to reel, release when it runs, keep the needle in the white
band. Eighteen original species feed at different hours and weathers; the
log records every catch, the tackle shop sells better rods and bait, and
three seeded quests sweeten the day. The whole day is deterministic from
the `?seed=` in the URL.

Plain static files, no build step, no network requests, all art and sound
drawn/synthesized in code.

## Run it

```
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.
Add `?seed=7` for a fixed day.

## Controls

- **Hold SPACE / mouse** — charge a cast (white band = sweet spot), release to throw
- **Press on the plunge** — hook the fish; nibbles are a trap
- **Hold / release** — reel / ease off during the fight; watch tension and surges
- **1 / 2 / 3** — fishing spots · **B** shop · **L** log · **H** help
- **P** pause · **M** mute · **R** new day after dark
