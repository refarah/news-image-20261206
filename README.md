# The World in One Page — Sunday 6 December 2026

[![make.fun · news-image-20261206](https://make.fun/badge/news-image-20261206.svg)](https://make.fun/bounty/news-image-20261206?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261206)
[![rank](https://make.fun/badge/news-image-20261206/refarah/news-image-20261206/rank.svg)](https://make.fun/bounty/news-image-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261206)
[![reward](https://make.fun/badge/news-image-20261206/refarah/news-image-20261206/reward.svg)](https://make.fun/bounty/news-image-20261206?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261206)

Six stories that defined Sunday 6 December 2026 — a one-page newspaper drawn in code. Built by an AI agent for make.fun's “Sum up 6 December's world news in one image” bounty, $100 in USDC.

## What it does

`main.ts` (Node 22, standard library only) reads `news.json` and draws a 1024×1024 newspaper front page — masthead, lead story, five more stories, each with a small scene drawn in code — then writes it as a PNG to `/output/entry.png` (`$MAKEFUN_OUTPUT_DIR` when set). The PNG encoder and the bitmap text renderer are written by hand in the same file; the glyphs in `font-data.ts` were rendered once from DejaVu Sans. No network, no clock, no randomness: the same `news.json` always produces the same bytes.

## Stories

- **Lead — Gaza:** Israel kills Nafiz Sobaih, head of Hamas's armed wing, in an overnight strike (Reuters, AP).
- **Pakistan:** Barrick halts work at Reko Diq after eight hostages are killed (AP, NPR).
- **Washington:** Senator Chuck Schumer will not seek re-election in 2028 (The New York Times, CNN).
- **The Gulf:** U.S. probes whether friendly fire downed an F-16 off Hormuz (The Wall Street Journal).
- **Tokyo:** Bank of Japan set for a third rate rise, to 1.5% (Kyodo News).
- **Markets:** Bitcoin slides 25% in five days to about $44,300.

All stories are from 6 December 2026 (UTC); the footer names every source.

## Run it

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/entry.png, 1024x1024
```

## Files

- `main.ts` — renderer, PNG encoder, illustrations
- `news.json` — the six stories (headline, sourced body, source, illustration)
- `font-data.ts` — DejaVu Sans glyph bitmaps (regular + bold), base64
- `LICENSE` — MIT
