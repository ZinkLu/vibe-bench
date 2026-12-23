# rank-your-benchmark

Live: **https://vibe-bench.lh-love.top**

Rank models in a TierMaker-style tier list by vibe, and see which benchmarks agree with you. Both the order you give models and how far apart you put them count. Your "good" can mean smart, fast, cheap or easy to work with: the boards include speed, cost and behaviour boards, not only capability ones.

## How it works

- **Tier board**: positions are continuous, and S/A/B/C/D only guide the eye.
  - Dropped within ±2 points of a tier's middle, a model snaps to that middle ("plain A"). Lines never snap: a model can sit across two tiers or right on a line, and within 3 points of a line it reads as "S/A".
  - To place a model, drag it, or click it and then click the board. Enter on a pool card puts it in the middle. Arrow keys fine-tune a selected model (Shift moves faster). To remove one, drag it out, click its ×, or press Delete.
  - Results appear once 6 models are placed.
- **Model pool**: shows popular new models by default. These are models from the last 120 days that at least 60 boards cover, plus releases from the last 30 days that already have 30 (marked NEW). You can switch to all models, filter by lab, or search.
- **One scale for every board**: each board is mapped to 0–100. Percent boards are used as published. Boards with a published scale (e.g. Artificial Analysis Elo 500–2500) are scaled linearly. Other Elo boards become a win rate against the board's median model. Anything else is min–max scaled over current models, on a log scale first if the values are very lopsided. Boards where lower is better (price, latency) are flipped.
- **Match (一致度)**: the Pearson correlation between your placements and a board's 0–100 scores, so gaps count as well as order. It is multiplied by (n−2)/(n−1) for the n models you share with the board, and shown relative to a board that covers all of your models.
  - A board is compared once it shares 4 models with you, but it is **ranked only if it shares at least 6**. With 4 shared models an unrelated board still scores r > 0.9 about 5% of the time, and with ~440 boards that is a lot of false winners. Boards sharing 4–5 models are listed in a "重合太少，仅供参考" fold.
- **Dimensions**: every board belongs to one of 能力 (capability), 速度 (speed), 成本 (cost), 行为 (behaviour: instruction following, EQ, refusals) and 可靠性 (reliability). The headline names the dimension of the board most like you, and the card also shows each dimension's best board.
  - Capability boards also carry an area: 前端·设计, 后端·Agent 编程, 写作, 数学, 知识 or 其他. Rules are in `classifyBoard` in `scripts/lib/catalog.mjs`.
  - The area is **not** read from your placements: boards from different areas agree too much for a handful of models to tell them apart (see Validation). Instead you can pick a **main use**. It only chooses which capability boards are recommended and filters the list; it never changes a match.
- **Your version**: a predicted tier list from the boards that agree with you. Each agreeing board is mapped onto your scale, keeping its own spread. The boards are then averaged with weight r² × (n−2)/(n−1), and a family of sub-boards (Arena Text has 29) shares one weight. Speed, cost and reliability boards only take part when your headline is that dimension.
- **Sharing**: a link (`#p=<placements>&u=<main use>` in the URL hash) or a PNG.

## Validation

Both scripts run simulated users against the real catalog. Each user's taste is one real board, held out of the pool together with its whole family (or, in the "related" case, only the board itself is held out). The user places 6 or 8 popular models with noise σ of 6 or 15 points on the 0–100 scale.

`scripts/validate-scoring.mjs`, predictions for the models the user did not place (400 users per setting):

| Method | Spearman |
|---|---|
| Plain average of all boards | 0.60–0.62 |
| Previous version (rank-only match % × percentiles) | 0.68–0.69 |
| Current | 0.74–0.77 |

- The predicted tier matches the one the user would have picked 52–55% of the time. The average error is 13–14.5 points.
- The board shown as "most like you" correlates 0.62–0.74 with the user's real taste.
- Ranking only boards that share ≥ 6 models changes that by −0.02 to +0.02 compared with allowing 4–5. Its purpose is to stop tiny overlaps from producing false winners among ~440 boards.

`scripts/validate-dimensions.mjs`, 8 models, σ = 15. How often the headline names the user's real dimension:

| | capability | cost | speed | reliability | behaviour |
|---|---|---|---|---|---|
| a board measuring exactly your taste exists | 97% | 77% | 74% | 48% | 36% |
| only related boards (yours removed) | 95% | 50% | 28% | 3% | 7% |

And how often the best capability board is in the user's own area (chance in brackets):

| | frontend | backend | knowledge | math | writing |
|---|---|---|---|---|---|
| exact board exists | 42% (9%) | 43% (23%) | 40% (14%) | 20% (6%) | 63% (3%) |
| only related boards | 21% (8%) | 34% (22%) | 17% (12%) | 10% (5%) | 0% (2%) |

The area is right well under half the time, which is why the headline stops at the dimension and the area comes from your main use. Speed and cost are only recognisable when a board for them exists; behaviour and reliability rarely are.

## Data

`npm run data` fetches the [Priors open data](https://mypriors.com/tools) snapshot and writes `public/data/catalog.json` (about 1 MB, 250 KB gzipped). The snapshot aggregates 100+ sources: Artificial Analysis, Arena, Epoch, Vals, and niche boards for design, writing, games and more. Pass `--input <file>` to build from a saved snapshot instead.

- Each benchmark, and each split of one (such as an Arena split), is its own board.
- **Freshness**: a board with no Claude Opus 5 or GPT-6 family model is excluded (`DEFAULT_RULES` in `scripts/lib/catalog.mjs`).
- **Speed, cost and reliability boards** are kept, but they don't count toward a model's board coverage, so they don't change the model pool.
- **Duplicates**: an aggregator's copy of a board, or two adjacent versions of one benchmark, are dropped. They are detected as r ≥ 0.995 on ≥ 8 shared models. The original source wins, then the board with more models, then the newer version.
- **Flat boards**: boards whose scores barely differ (std < 1.5 on 0–100) are dropped, as are boards that have stopped publishing or cover too few current models.
- **Reasoning effort**: when a model has results at several efforts, its best result is used (for speed and price, the fastest and cheapest).

`catalog.excluded` lists every excluded board and its reason. The current catalog is from the 2026-12-23 snapshot: 463 boards, 297 models.

## Run and deploy

Needs Node ≥ 22.19 (wrangler's minimum; the app itself builds on Node 20.19+).

```bash
npm install
npm run dev        # Vite dev server, http://localhost:5173
npm test           # scoring and catalog unit tests
npm run validate   # the two simulation scripts, a few minutes
npm run data       # refresh public/data/catalog.json from Priors
npm run build      # static site in dist/
npm run preview    # build, then serve dist/ with wrangler the way Cloudflare Pages will
npm run deploy     # build, then upload dist/ to Cloudflare Pages
```

The site is fully static, so Cloudflare Pages needs no Functions.

### Automatic CI/CD (GitHub Actions)

`.github/workflows/ci.yml` runs on every pull request, every push to `main`, and on manual runs (`workflow_dispatch`):

- **CI** (every trigger): `npm ci`, `node --test`, `npm run build`. Pull requests stop here — they only test and build, never deploy.
- **Deploy** (pushes to `main` and manual runs on `main` only): after CI succeeds, the exact `dist/` that CI built is uploaded to the Cloudflare Pages project `rank-your-benchmark` on branch `main`, using the project's own wrangler. Manual runs on any other ref run CI but do not deploy.

Deployment authenticates with two repository Actions secrets (Settings → Secrets and variables → Actions):

| Secret | Purpose |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token with Cloudflare Pages edit permission |
| `CLOUDFLARE_ACCOUNT_ID` | ID of the Cloudflare account that owns the Pages project |

The workflow keeps only `contents: read` permission and never prints secret values. Production is served at https://rank-your-benchmark.pages.dev (and the custom domain at the top of this README).

### Preview and manual local deploy

- **Preview**: `npm run preview` builds, then serves `dist/` locally with wrangler the way Cloudflare Pages will. Nothing is uploaded.
- **Manual deploy from this machine**: run `npx wrangler login` once, then `npm run deploy` to build and upload `dist/`. This uses your own Cloudflare login, not the repository secrets, and is independent of CI. The Pages project name `rank-your-benchmark` is set in `wrangler.toml`; `.node-version` pins Node 22.
- `public/_headers` makes browsers revalidate the catalog on every visit, so a data refresh shows up straight away, and caches logos for a day.

## Code layout

- `scripts/lib/catalog.mjs`: snapshot → catalog (freshness, 0–100 scaling, duplicates, dimensions and areas, model pool, logos)
- `src/lib/scoring.js`: pure functions for snapping, board match, the 6-model gate, the headline dimension, predictions and share links. Used by the app, the tests and the validation scripts.
- `src/store.js`: app state (zustand), saved to localStorage and the share link
- `src/useResults.js`: every board's match, your headline and your predicted tier list, from the current placements
- `src/components/`:
  - `TierBoard.jsx`: the board, drag (dnd-kit), click-to-place and keys
  - `Pool.jsx`: the model pool
  - `Results.jsx`: headline, board list with per-board chart and table, your version
  - `ShareCard.jsx`: the PNG, rendered off-screen and saved with html-to-image
  - `Tile.jsx`: model card and tooltips (Radix)
  - `Footer.jsx`: how it's calculated, and data credits
- `public/logos/`: from [LobeHub Icons](https://github.com/lobehub/lobe-icons) (MIT); see `NOTICE.txt`

## Next

- **Private boards**: users' own boards, such as an organisation's internal bench, can join the comparison pool directly. The interface is the catalog's board format: `{id, name, unit, higherIsBetter, scores: {modelId: [raw, value0to100]}}`. This is where matching is most useful: compare an internal bench against public boards before extending it.
- **Import Arena votes (MyLMArena)**: the [MyLMArena](https://chromewebstore.google.com/detail/mylmarena/dcmbcmdhllblkndablelimnifmbpimae) extension records a user's own LMArena votes. Those votes are pairwise, but this app works on tier placements. Bridge them by fitting Bradley–Terry scores from the votes, rescaling them to 0–100, and pre-filling the tier board; the user can still drag. Models with few votes get wide uncertainty. Check the extension's export format first.
- **Per-use tier lists**: let a user keep one board per main use (e.g. frontend and writing), since one vibe can't separate areas.
- **Before going public**: check the terms of Priors and of each original source, and the trademark use of logos.
