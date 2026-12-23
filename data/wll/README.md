# Women's Lacrosse League

Every WLL result so far, in the same columns as the [PLL's early seasons](../pll/README.md). `pnpm data:wll` builds them into season files. New seasons are added here by hand.

- **Source:** the Wikipedia season pages ([2025](https://en.wikipedia.org/wiki/2025_Women%27s_Lacrosse_League_season), [2026](https://en.wikipedia.org/wiki/2026_Women%27s_Lacrosse_League_season)), CC BY-SA 4.0, with dates and missing scores from ESPN's schedules and the league's box scores.
- **Worked out, not read:** two 2026 scores, Charm 18–12 Charging and Guard 26–19 Charm. They are the only ones that fit the published standings once the other four round-robin games are known.
- **Checked:** the results reproduce every published standing. A test (`scripts/wll-history.test.ts`) keeps it that way.
- **Game types:**
  - the Championship Series, a short six-a-side tournament each winter, is `tournament`. It was all there was in 2025;
  - the 2026 summer season is `regular`, and its final `postseason`;
  - the All-Star Games are left out.
- **`overtime`** is blank where no source says.
