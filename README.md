# Circle of Parity

[![CI](https://github.com/mkeegan27/sports-parity/actions/workflows/ci.yml/badge.svg)](https://github.com/mkeegan27/sports-parity/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)

An animated tracker for a sports league's **circle of parity**: a single loop through every team in which each team beat the next one. In graph terms, it's a Hamiltonian cycle in the directed graph of wins.

**[See it live](https://parity.mikekeegan.com)** · [How I built it](https://mikekeegan.com/work/sports-parity)

[![The 2025 NFL season's circle: all 32 teams in a ring, each linked to a team it beat](docs/screenshot.png)](https://parity.mikekeegan.com)

- **Every NFL season since 1999**, week by week, plus MLB since 1998, the NBA and WNBA since 2002, the NHL since 2009, the Premier Lacrosse League since 2019 and the Women’s Lacrosse League since 2025.
- **How far away the circle is:** the fewest results still needed, which games they are, and a preview of the circle they would form.
- **[Prove it](https://parity.mikekeegan.com/nfl/2025/prove):** pick two teams and get the chain of wins that shows one is better than the other.
- **Live scores** during games.

## How it works

```mermaid
flowchart LR
  nflverse[nflverse, SportsDataverse, Retrosheet and curated results] -->|validated at build time| files[Season files]
  ESPN[ESPN scoreboard] -->|cron, every 5 minutes per league| worker[Cloudflare Worker]
  worker <--> KV[(Workers KV)]
  files --> worker
  worker -->|season with live results| page[React page]
  page --> search[Path search in a Web Worker]
  page --> ring[WebGL ring and HTML overlay]
```

**Finding the circle.** Finding a Hamiltonian cycle is NP-complete in general, but 32 teams fit in a 32-bit integer, so sets of teams are bitmasks and set operations are single instructions. The search drops a branch as soon as some remaining team can't be reached or can't be matched with a team that beat it, and it remembers dead ends. On every NFL week since 1999, the slowest search took a few milliseconds. See [`hamiltonian.ts`](packages/core/src/graph/hamiltonian.ts).

**Finding the fastest way to close it.** The harder question is which future results would close the circle soonest. The search proves the smallest number of results needed by trying zero, then one, then two, picking only games that fix a spot the played wins can't. Most weeks are quick, but the slowest took 2.4 seconds, so it runs in a Web Worker. See [`fastestPath.ts`](packages/core/src/graph/fastestPath.ts).

**Live scores.** Past results are static files. A Worker lays live results over the current season, and it only calls ESPN during games or for a check every few hours. If ESPN sends something unreadable, the last good results stay. See [`ingest.ts`](apps/ingest/src/ingest.ts).

**Drawing it.** Pixi.js draws the ring and loads after the page's text. The same teams and wins are in the HTML, so keyboards and screen readers get them too.

**Checking it.** The algorithms are tested against real NFL, NBA, NHL and MLB seasons, with property-based tests alongside. Playwright runs the production build in Chromium, Firefox and WebKit with accessibility checks, and CI fails if the JavaScript or CSS outgrows its size budget. Every hour, a [site check](.github/workflows/site-check.yml) confirms the live site is up and its scores are current.

## Repository layout

| Path                | What it is                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `packages/core`     | League-agnostic data model and graph algorithms. Pure TypeScript that runs in browser or Node. |
| `packages/adapters` | Data-source adapters that emit normalized games, plus a reconciler.                            |
| `apps/web`          | The site: React UI, WebGL ring renderer and an accessible overlay.                             |
| `apps/ingest`       | The site's Cloudflare Worker: serves live season data and runs the score ingest on a cron.     |
| `scripts`           | Season data downloads, the size budget and the live-site check.                                |

## Development

Requires Node 24+ and pnpm.

```sh
pnpm install
pnpm data       # fetch and validate every season
pnpm dev        # web app, also served on your LAN for phone testing
pnpm test
pnpm lint
pnpm typecheck
```

To run the site with its Worker (live data routes and the cron) as it runs on Cloudflare:

```sh
pnpm build
pnpm exec wrangler dev --test-scheduled   # then GET /cdn-cgi/handler/scheduled to run the ingest
```

## Data

NFL schedules, results and team colors come from [nflverse](https://github.com/nflverse) (CC BY 4.0). Generated data files are not committed; run `pnpm data` to build them. The PLL's 2019 to 2021 results are [curated by hand](data/pll/README.md); later PLL seasons come from ESPN. The WLL's results are [curated by hand](data/wll/README.md) too.

NBA and WNBA schedules and results come from [SportsDataverse](https://sportsdataverse.org/) (CC BY 4.0), which compiles them from ESPN. Its WNBA files are missing two games from 2003 and three from 2004.

NHL schedules and results come from SportsDataverse as well, which gets them from the league. Its 2009-10 and 2010-11 files are each missing one game.

MLB results come from [Retrosheet](https://www.retrosheet.org/), through the [Chadwick Bureau](https://github.com/chadwickbureau/retrosheet)'s copy. A season is added once it's over. The information used here was obtained free of charge from and is copyrighted by Retrosheet. Interested parties may contact Retrosheet at "www.retrosheet.org".

Each fetch also writes the league's `history.json`, the file behind its all-time stats page (`/nfl/stats`). The coin-flip seasons that page compares against are simulated ahead of time by `pnpm data:coin-flips` and committed in `data/coin-flips.json`.

The NFL also gets `odds.json`: how likely the circle was to close in each week, going into it. Each week's games are played out 1,000 times, with winners drawn by Elo ratings built only from earlier scores, and the share of tries that closes the circle is the chance. Over the 244 weeks from Week 5 on since 1999, those chances add up to 28 closings, and 25 happened. Past weeks are worked out ahead of time by `pnpm data:odds` and committed in `data/closing-odds.json`; the season being played is worked out in the browser from its latest results.

Current-season results come from ESPN's public scoreboard, except for MLB and the WLL. Every five minutes during games (every few hours otherwise), the Worker checks it, matches games by the ESPN ID that the season file records (by day and teams for the NHL), validates what changed, and keeps the result in Workers KV. Open pages poll a small `latest.json` and refetch the season when something changes.

## License

[MIT](LICENSE)
