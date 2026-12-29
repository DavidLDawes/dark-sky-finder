# Plan

## Decisions

| Choice | Why |
| --- | --- |
| Plain JavaScript modules, no build step | One small page. Move to Vite and TypeScript if `app.js` outgrows one file |
| Python data pipeline, run locally | Heavy maths, runs about once a year when the atlas updates |
| Search in the browser | No server to run, and the start location is not sent to this site |
| Cloudflare Workers static assets, not Pages | Cloudflare's current direction for new sites; can add server code later |
| Wrangler with `wrangler.jsonc` | Cloudflare now promotes a newer `cf` CLI. Wrangler still works for this setup; revisit with `npx cf migrate --dry-run` |
| Generated data outside git | Licence not settled, and binaries bloat history |
| Android as a wrapped website | One codebase. Go native only if it needs offline maps or alerts |

## Phase 0: bootstrap

- [x] Split the prototype into source, pipeline and tests
- [x] Pin source data to exact commits
- [x] CI for formatting and unit tests
- [ ] Create the public GitHub repo and push
- [ ] `make setup && make data && make smoke` on your machine

## Phase 1: make it trustworthy

- [ ] Compare the model with real sky meter readings (for example Globe at Night); publish the typical error
- [ ] Check haze behaviour against measurements, or label it experimental
- [ ] Live visibility and cloud cover from Open-Meteo for each result. Free tier is for non-commercial use and needs credit. Compare forecast visibility with aerosol optical depth as the haze input
- [ ] Moonrise and moonset, not only percent lit
- [ ] Shareable links

## Phase 2: go public (blocked)

- [ ] Atlas author's permission recorded in DATA.md
- [ ] Confirm EOG terms
- [ ] Turn on `workers_dev` or add a custom domain, then deploy
- [ ] Decide where production data lives: deployed from a laptop, or a GitHub release or R2 that CI pulls from

**If permission is refused or no reply comes:** replace `decode.py` with our own glow grid. Take VIIRS night lights directly (EOG or NASA Black Marble, after checking terms) and run them through the scattering function already in `haze.py`, calibrated against sky meter readings. Nothing in `public/` needs to change.

## Phase 3: places people can use

- [ ] Parks, campsites and pull-offs from OpenStreetMap (ODbL: share-alike applies to the database)
- [ ] Driving time in place of straight-line distance
- [ ] Terrain: hills that hide a town's glow, high ground above haze

## Phase 4: Android

- [ ] Web app manifest, icons, offline cache
- [ ] Wrap as a Trusted Web Activity with Bubblewrap; needs a custom domain and a Play developer account
