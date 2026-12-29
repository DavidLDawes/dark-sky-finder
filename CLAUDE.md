# Dark sky finder

Static website that finds the nearest dark sky, adjusted for haze. Python builds the data, plain JavaScript runs the map and search in the browser, Cloudflare Workers static assets serve it. See PLAN.md for what is next.

## Hard rules

- Never commit `public/data` or `.cache`, and never deploy to a public address, until DATA.md records the atlas author's permission. `workers_dev` and `preview_urls` stay `false` until then.
- Ask before running `npm run deploy`. Use `npm run deploy:dry` to check config.
- Any new data source gets a row in DATA.md with its terms before it is used.
- Keep credits for the atlas, EOG, GeoNames, Natural Earth and Leaflet on the map.
- Do not label results with Bortle classes. The atlas author asks people not to conflate the two.

## Required tools

| Tool | Version | Notes |
| --- | --- | --- |
| Node and npm | 24+ | CI uses 26 (LTS). Wrangler and Prettier come from `npm ci`; no global install |
| Python | 3.10+ | Packages go in `.venv`, made by `make setup` |
| git | 2.25+ | `fetch.sh` uses sparse checkout and partial clone |
| GNU Make | 4+ | Windows: see below |

`make setup` also downloads a Chromium for the smoke test. The haze model and map data need no GPU, GDAL or Docker.

Native Windows works; WSL is not needed. The Makefile picks Windows paths when `OS=Windows_NT`.

- Make: `mingw32-make` (ships with WinLibs/MinGW) takes the same targets. For plain `make`: `winget install ezwinports.make`.
- `python` must be the real interpreter. `python3` is usually the Microsoft Store stub, so the Makefile avoids it.
- `sh` must be on PATH (`C:\Program Files\Git\usr\bin`). Do not call `bash` from PowerShell: it can be the WSL launcher.

## Commands

| Command | Does |
| --- | --- |
| `make setup` | Install everything |
| `make data` | Fetch pinned sources, rebuild `public/data` |
| `make dev` | Serve at http://localhost:8787 |
| `make test` | Unit tests, no data needed (same as CI) |
| `make smoke` | Browser test, needs data. `CHROME=/path` uses an installed Chrome |
| `npm run format` | Prettier. CI fails if unformatted |

## Layout

- `public/physics.js`: pure functions (sky brightness, star limit, haze loss, distance, moon). No DOM or fetch.
- `public/app.js`: data loading, map drawing, search, controls.
- `pipeline/`: `fetch.sh`, then `decode.py` (atlas to grid and land mask), `haze.py` (scattering model), `pack.py` (web files), `towns.cjs`.

## Data formats (written by pack.py, read by app.js)

- Grid: 1/40 degree, 14400 x 5600. Column 0 is 180 W; **row 0 is 65 S, so images are south-up**. Covers 65 S to 75 N.
- `glow/XY.png`: 8-bit grey sheets of 3 x 2 tiles, each tile 800 cells (20 degrees). High bit set means water. Low 7 bits are artificial glow over natural sky, log scale: 0 is below 0.002, 1..127 spans 0.002 to 400.
- `haze/V.png`: 3600 x 1400 at 1/10 degree. Glow in V km visibility over glow in the base air: `2 ** ((value - 128) / 20)`. No file for 27.6 km, the base.
- `lines/X.json`: roads `r` and borders `b` per tile, delta-coded hundredths of a degree from 180 W, 65 S.
- `towns-*.tsv`: name, country, US state, lat, lon, population, largest first (search and labels rely on the order).

## Things that go wrong

- Physics is in two places. A change to the aerosol model in `pipeline/haze.py` must also be made in `opticalDepth` in `physics.js`. Visibility levels are listed in `haze.py`, `pack.py` and `physics.js`.
- Haze is not simply worse everywhere: it brightens glow near a city, weakens it far away, and dims all stars. The score is the faintest visible star turned back into a clear-air sky brightness.
- The cut-offs 21.3, 21.6 and 21.85 are this project's choice, not a standard.
- The road filter (24 km) keeps uninhabited islands out of the results. Natural Earth has only larger roads.
- Geolocation needs https or localhost.
- Cloudflare limits: 25 MiB a file, 20,000 files on the free plan.

## Conventions

- No framework, bundler or runtime dependency unless PLAN.md records why.
- Text from data files goes in with `textContent`, never as HTML.
- Must work at 360 px wide. Say plainly in the page when a figure is a rough estimate.
