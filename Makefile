ifeq ($(OS),Windows_NT)
# Native Windows: needs Git for Windows' usr/bin on PATH for sh. `bash` may be the WSL launcher, so use sh.
SYSPY := python
PY := .venv/Scripts/python.exe
FETCH := sh pipeline/fetch.sh
else
SYSPY := python3
PY := .venv/bin/python
FETCH := pipeline/fetch.sh
endif
.PHONY: setup data test smoke dev clean
setup:            ## install everything
	$(SYSPY) -m venv .venv
	$(PY) -m pip install -q -r requirements-dev.txt
	npm ci
	$(PY) -m playwright install chromium
data:             ## download sources and rebuild public/data
	$(FETCH)
	$(PY) pipeline/decode.py
	$(PY) pipeline/haze.py
	$(PY) pipeline/pack.py
	node pipeline/towns.cjs
test:             ## fast tests, no data needed
	npm test
	$(PY) -m pytest -q tests
smoke:            ## browser test, needs data
	$(PY) tests/smoke.py
dev:              ## serve at http://localhost:8787
	npm run dev
clean:
	rm -rf .cache public/data
