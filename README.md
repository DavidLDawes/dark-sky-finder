# Dark sky finder

A map that finds the nearest dark sky for stargazing. Pick a start, set tonight's visibility, and it lists the closest places dark enough, allowing for how haze changes the glow of nearby towns.

## Run it locally

You need Node 24+, Python 3.10+, git and GNU Make. Native Windows works: see "Required tools" in [CLAUDE.md](CLAUDE.md).

```sh
make setup   # Python environment, npm packages, test browser
make data    # download sources and build public/data (about 15 MB); a few minutes
make dev     # http://localhost:8787
```

`make test` runs the fast tests. `make smoke` checks the built site in a browser.

## How it works

1. `pipeline/` turns a satellite-derived light pollution atlas into compact map images, and works out how glow spreads in clearer or hazier air.
2. `public/` is a static site with no framework and no build step. The search runs in the visitor's browser.
3. Cloudflare serves `public/` as static assets.

## Limits

Results are modelled, not measured. Distances are straight lines. Clouds, hills, local lamps and land access are not covered. Figures are rough below about 10 km visibility.

## Licence

Code: MIT. Data has its own terms: read [DATA.md](DATA.md) before publishing or redistributing anything in `public/data`.
