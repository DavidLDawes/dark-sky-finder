import {
  RAD,
  lnGlow as lnR,
  sky,
  limitingMag,
  equivalentSky,
  hazeMix,
  hazeLoss,
  stars,
  dist,
  dir,
  moon,
} from './physics.js';
const HAVE = await (await fetch('data/index.json')).json();
const [LT, VT] = HAVE.map((a) => new Set(a)),
  $ = (i) => document.getElementById(i);
let st = {
  lat: 34.052,
  lon: -118.244,
  name: 'Los Angeles, CA',
  v: 27.6,
  goal: 21.6,
  road: 1,
  u: /-(US|GB)$/.test(navigator.language) || navigator.language === 'en' ? 'mi' : 'km',
  ex: 1,
};
try {
  Object.assign(st, JSON.parse(localStorage.darksky || '{}'));
} catch {}
const save = () => {
  try {
    localStorage.darksky = JSON.stringify(st);
  } catch {}
};
// ---- data
const cache = {};
async function png(url) {
  const b = await (await fetch(url)).blob(),
    im = await createImageBitmap(b, { colorSpaceConversion: 'none' });
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data,
    o = new Uint8Array(d.length / 4);
  for (let i = 0; i < o.length; i++) o[i] = d[i * 4];
  return o;
}
const once = (k, f) =>
  (cache[k] ??= f().catch((e) => {
    delete cache[k];
    throw e;
  }));
const LD = {},
  HZ = {};
const light = (k) =>
  LT.has(k)
    ? once('t' + k, async () => {
        const [x, y] = k.split('_'),
          p = ((x / 3) | 0) + '' + (y >> 1),
          im = await once('s' + p, () => png(`data/glow/${p}.png`)),
          o = new Uint8Array(640000);
        for (let i = 0; i < 800; i++) {
          const f = ((y % 2) * 800 + i) * 2400 + (x % 3) * 800;
          o.set(im.subarray(f, f + 800), i * 800);
        }
        return (LD[k] = o);
      })
    : null;
const layer = (v) =>
  v === 27.6 ? null : once('r' + v, async () => (HZ[v] = await png(`data/haze/${v}.png`)));
const vec = (k) =>
  VT.has(k)
    ? once('v' + k, async () => {
        const j = (
          await once('w' + ((k.split('_')[0] / 3) | 0), async () =>
            (await fetch(`data/lines/${(k.split('_')[0] / 3) | 0}.json`)).json(),
          )
        ).find((o) => o.k === k);
        for (const t of ['r', 'b'])
          j[t] = j[t].map((s) => {
            const o = new Float32Array(s.length);
            let x = 0,
              y = 0;
            for (let i = 0; i < s.length; i += 2) {
              x += s[i];
              y += s[i + 1];
              o[i] = x / 100 - 180;
              o[i + 1] = y / 100 - 65;
            }
            return o;
          });
        return j;
      })
    : null;
const cell = (ix, iy) => {
  ix = ((ix % 14400) + 14400) % 14400;
  if (iy < 0 || iy >= 5600) return 128;
  const a = (ix / 800) | 0,
    b = (iy / 800) | 0,
    t = LD[a + '_' + b];
  return t ? t[(iy - b * 800) * 800 + ix - a * 800] : 128;
};
const keys = (w, s, e, n) => {
  const o = new Set();
  for (let y = Math.max(0, Math.floor((s + 65) / 20)); y <= Math.min(6, Math.floor((n + 65) / 20)); y++)
    for (let x = Math.floor((w + 180) / 20); x <= Math.floor((e + 180) / 20); x++)
      o.add((((x % 18) + 18) % 18) + '_' + y);
  return [...o];
};
// ---- physics
let mix, loss;
function setAir() {
  mix = hazeMix(st.v);
  loss = hazeLoss(st.v);
}
const ready = () => Promise.all(mix.map((m) => layer(m[0])));
const hzCell = (x, y) => {
  let s = 0;
  x = ((x % 3600) + 3600) % 3600;
  y = Math.min(1399, Math.max(0, y));
  for (const [v, w] of mix) if (HZ[v]) s += ((w * (HZ[v][y * 3600 + x] - 128)) / 20) * Math.LN2;
  return s;
};
const bil = (f, x, y) => {
  const a = Math.floor(x),
    b = Math.floor(y),
    p = x - a,
    q = y - b;
  return (f(a, b) * (1 - p) + f(a + 1, b) * p) * (1 - q) + (f(a, b + 1) * (1 - p) + f(a + 1, b + 1) * p) * q;
};
const star = (l) => limitingMag(sky(l)) - loss,
  eff = (l) => equivalentSky(star(l));
const at = (lat, lon) => {
  const x = (lon + 180) * 40,
    y = (lat + 65) * 40,
    c = cell(Math.floor(x), Math.floor(y));
  return { l: lnR(c & 127) + bil(hzCell, x / 4 - 0.5, y / 4 - 0.5), land: c < 128 };
};
// ---- colour lookup, indexed by ln(glow)
const RAMP = [
    [17, 255, 246, 227],
    [18, 255, 201, 166],
    [19.1, 240, 128, 138],
    [20.3, 168, 66, 124],
    [21.4, 90, 37, 96],
    [22, 59, 26, 71],
  ],
  LUT = new Uint8Array(2400);
function lut() {
  for (let i = 0; i < 800; i++) {
    const e = eff(-8 + i * 0.02);
    let c;
    if (e >= st.goal) c = [31, 143, 134];
    else {
      let j = 0;
      while (j < 4 && e > RAMP[j + 1][0]) j++;
      const a = RAMP[j],
        b = RAMP[j + 1],
        f = Math.min(1, Math.max(0, (e - a[0]) / (b[0] - a[0])));
      c = [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * f);
    }
    LUT.set(c, i * 3);
  }
}
// ---- map
const L = window.L,
  map = L.map('map', {
    minZoom: 5,
    maxZoom: 11,
    zoomControl: false,
    maxBounds: [
      [-65, -540],
      [75, 540],
    ],
    worldCopyJump: true,
  }).setView([st.lat, st.lon], 7);
L.control.zoom({ position: 'topright' }).addTo(map);
map.attributionControl
  .setPrefix('<a href="https://leafletjs.com">Leaflet</a>')
  .addAttribution(
    'Glow: <a href="https://djlorenz.github.io/astronomy/lp/">D. Lorenz atlas 2025</a>, from VIIRS by EOG. Towns: <a href="https://www.geonames.org">GeoNames</a> CC BY. Lines: Natural Earth',
  );
const Glow = L.GridLayer.extend({
  createTile(co, done) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const n = 2 ** co.z * 256,
      lon = (x) => ((co.x * 256 + x) / n) * 360 - 180,
      lat = (y) => Math.atan(Math.sinh(Math.PI * (1 - (2 * (co.y * 256 + y)) / n))) / RAD;
    const w = lon(0),
      e = lon(256),
      N = lat(0),
      s = lat(256),
      ks = keys(w - 0.05, s - 0.05, e + 0.05, N + 0.05);
    Promise.all([ready(), ...ks.map(light)])
      .then(() => {
        const g = c.getContext('2d'),
          im = g.createImageData(256, 256),
          d = im.data,
          near = co.z < 7;
        const V = (a, b) => cell(a, b) & 127;
        for (let y = 0, p = 0; y < 256; y++) {
          const la = lat(y + 0.5),
            Y = (la + 65) * 40;
          for (let x = 0; x < 256; x++, p += 4) {
            const X = (lon(x + 0.5) + 180) * 40,
              raw = cell(Math.floor(X), Math.floor(Y)),
              v = near ? raw & 127 : bil(V, X - 0.5, Y - 0.5);
            const l =
              lnR(v < 1 && !near && v > 0 ? 1 : v) +
              (mix.length === 1 && mix[0][0] === 27.6 ? 0 : bil(hzCell, X / 4 - 0.5, Y / 4 - 0.5));
            if (raw > 127) {
              const t = Math.min(1, Math.max(0, (l + 3) / 8));
              d[p] = 18 + t * 80;
              d[p + 1] = 10 + t * 30;
              d[p + 2] = 30 + t * 50;
            } else {
              const i = Math.max(0, Math.min(799, Math.round((l + 8) * 50))) * 3;
              d[p] = LUT[i];
              d[p + 1] = LUT[i + 1];
              d[p + 2] = LUT[i + 2];
            }
            d[p + 3] = 255;
          }
        }
        g.putImageData(im, 0, 0);
        done(null, c);
        Promise.all(ks.map(vec))
          .then((js) => {
            const px = (o) => ((((((o + 180) / 360) * n - co.x * 256) % n) + n * 1.5) % n) - n / 2,
              py = (a) => ((1 - Math.asinh(Math.tan(a * RAD)) / Math.PI) / 2) * n - co.y * 256;
            for (const [t, col, lw] of [
              ['r', 'rgba(255,240,230,.3)', co.z > 8 ? 1.6 : 0.8],
              ['b', 'rgba(255,255,255,.65)', 1],
            ]) {
              if (t === 'r' && co.z < 7) continue;
              g.strokeStyle = col;
              g.lineWidth = lw;
              g.setLineDash(t === 'b' ? [5, 4] : []);
              g.beginPath();
              for (const j of js)
                if (j)
                  for (const s of j[t]) {
                    let was = 0;
                    for (let i = 0; i < s.length; i += 2) {
                      const x = px(s[i]),
                        y = py(s[i + 1]);
                      was ? g.lineTo(x, y) : g.moveTo(x, y);
                      was = 1;
                    }
                  }
              g.stroke();
            }
          })
          .catch(() => {});
      })
      .catch((er) => done(er, c));
    return c;
  },
});
let glow;
const redraw = () => {
  lut();
  glow ? glow.redraw() : (glow = new Glow({ noWrap: false }).addTo(map));
};
// ---- towns
let T = [];
const fold = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const parse = (t) =>
  t
    .trim()
    .split('\n')
    .map((r) => {
      const [n, c, a, la, lo, p] = r.split('\t');
      return { n, c, a, la: +la, lo: +lo, p: +p, f: fold(n) };
    });
let cn;
try {
  cn = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {}
const full = (t) => `${t.n}, ${t.a || (cn ? cn.of(t.c) : t.c)}`;
const D = (k) => {
  const v = st.u === 'mi' ? k / 1.609 : k;
  return (v < 10 ? Math.max(1, Math.round(v)) : Math.round(v)).toLocaleString() + ' ' + st.u;
};
const nearTown = (la, lo) => {
  let b,
    m = 1e9;
  const c = Math.cos(la * RAD);
  for (const t of T) {
    let x = Math.abs(t.lo - lo);
    if (x > 180) x = 360 - x;
    const q = (t.la - la) ** 2 + (x * c) ** 2;
    if (q < m) {
      m = q;
      b = t;
    }
  }
  return b && { t: b, d: dist(la, lo, b.la, b.lo) };
};
const whereIs = (la, lo) => {
  const n = nearTown(la, lo);
  return n
    ? n.d < 4
      ? full(n.t)
      : `${D(n.d)} ${dir(n.t.la, n.t.lo, la, lo)} of ${full(n.t)}`
    : `${la.toFixed(2)}, ${lo.toFixed(2)}`;
};
const names = L.layerGroup().addTo(map);
function labels() {
  names.clearLayers();
  const b = map.getBounds().pad(-0.03),
    used = [],
    lim = [0, 0, 0, 0, 0, 150000, 60000, 25000, 8000, 2000, 1000, 1000][map.getZoom()];
  let n = 0;
  for (const t of T) {
    if (t.p < lim || n > 38) break;
    if (!b.contains([t.la, t.lo])) continue;
    const p = map.latLngToContainerPoint([t.la, t.lo]),
      w = t.n.length * 7 + 12;
    if (used.some((u) => Math.abs(u[1] - p.y) < 20 && p.x < u[0] + u[2] && u[0] < p.x + w)) continue;
    used.push([p.x, p.y, w]);
    n++;
    const s = document.createElement('span');
    s.textContent = '· ' + t.n;
    L.marker([t.la, t.lo], {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: 'town', html: s, iconSize: null, iconAnchor: [3, 11] }),
    }).addTo(names);
  }
}
map.on('moveend', labels);
// ---- search outward
async function roadNear(la, lo) {
  const js = await Promise.all(keys(lo - 0.6, la - 0.5, lo + 0.6, la + 0.5).map(vec));
  let m = 1e9;
  const c = Math.cos(la * RAD);
  for (const j of js)
    if (j)
      for (const s of j.r)
        for (let i = 2; i < s.length; i += 2) {
          const ax = (s[i - 2] - lo) * c,
            ay = s[i - 1] - la,
            bx = (s[i] - lo) * c,
            by = s[i + 1] - la,
            dx = bx - ax,
            dy = by - ay,
            t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))),
            q = Math.hypot(ax + t * dx, ay + t * dy);
          if (q < m) m = q;
        }
  return m * 111.2;
}
async function search() {
  await ready();
  const { lat, lon } = st,
    out = [];
  if (eff(-9) < st.goal) return out;
  for (const r of [80, 250, 700, 1500]) {
    const dy = r / 111.2,
      dx = Math.min(180, dy / Math.max(0.05, Math.cos(Math.min(85, Math.abs(lat) + dy) * RAD)));
    await Promise.all(keys(lon - dx, lat - dy, lon + dx, lat + dy).map(light));
    const c = [],
      st1 = r > 700 ? 2 : 1;
    for (
      let y = Math.max(0, Math.floor((lat - dy + 65) * 40));
      y <= Math.min(5599, (lat + dy + 65) * 40);
      y += st1
    ) {
      const la = (y + 0.5) / 40 - 65;
      for (let x = Math.floor((lon - dx + 180) * 40); x <= (lon + dx + 180) * 40; x += st1) {
        const v = cell(x, y);
        if (v > 127) continue;
        const l = lnR(v) + hzCell(x >> 2, y >> 2);
        if (l > limit) continue;
        const lo = (x + 0.5) / 40 - 180,
          d = dist(lat, lon, la, lo);
        if (d <= r) c.push([d, la, lo, l]);
      }
    }
    c.sort((a, b) => a[0] - b[0]);
    out.length = 0;
    const no = [];
    for (const s of c) {
      if (no.some((o) => dist(o[1], o[2], s[1], s[2]) < 4)) continue;
      const gap = Math.max(20, out[0] ? out[0][0] * 0.4 : 0);
      if (out.every((o) => dist(o[1], o[2], s[1], s[2]) > gap)) {
        if (st.road && (await roadNear(s[1], s[2])) > 24) {
          no.push(s);
          if (no.length > 1500) break;
          continue;
        }
        out.push(s);
        if (out.length === 4) break;
      }
    }
    if (out.length === 4 || (out.length && r >= 250)) break;
  }
  return out;
}
let limit,
  run = 0;
const pins = L.layerGroup().addTo(map);
async function go(fit) {
  const me = ++run;
  save();
  setAir();
  let a = -9,
    b = 8;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    eff(m) >= st.goal ? (a = m) : (b = m);
  }
  limit = a;
  $('rt').textContent = `Only within ${D(24)} of a main road`;
  $('hz').textContent = D(st.v);
  $('hsay').textContent =
    st.v >= 60
      ? 'Very clear air. Stars are bright, but glow from distant cities carries further.'
      : st.v >= 22
        ? 'Clear air, the condition the light map was made for.'
        : st.v >= 11
          ? 'Light haze. Stars dim a little and town glow thickens.'
          : 'Haze or mist. Stars are washed out even where there are no lamps. Rough estimate.';
  redraw();
  let s;
  try {
    s = await search();
  } catch {
    if (me === run) {
      $('lead').textContent = 'The light map did not load. Reload the page to try again.';
    }
    return;
  }
  if (me !== run) return;
  const h = at(st.lat, st.lon),
    goal = $('goal').selectedOptions[0].text.toLowerCase(),
    here = (st.ex ? 'Example start: ' : 'From ') + st.name;
  $('lead').textContent = s.length ? `${here}. Nearest place with “${goal}”:` : here + '.';
  $('dist').textContent = s.length
    ? s[0][0] < 2.5
      ? 'Right here'
      : D(s[0][0]) + ' ' + dir(st.lat, st.lon, s[0][1], s[0][2])
    : 'None tonight';
  $('say').textContent = s.length
    ? `At the start you could see about ${stars(star(h.l))} stars. There, about ${stars(star(s[0][3]))}.`
    : eff(-9) < st.goal
      ? `In this air no place reaches “${goal}”, even with no lamps. Pick a lower goal or a clearer night.`
      : `No land within ${D(1500)} reaches “${goal}”${st.road ? ' near a mapped main road. Try unticking the road filter' : ''}.`;
  pins.clearLayers();
  L.marker([st.lat, st.lon], {
    keyboard: false,
    interactive: false,
    icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [18, 18] }),
  }).addTo(pins);
  $('spots').replaceChildren(
    ...s.map((p, i) => {
      const [d, la, lo, l] = p,
        li = document.createElement('li'),
        bt = document.createElement('button'),
        b = document.createElement('b'),
        sm = document.createElement('small'),
        nav = document.createElement('a');
      b.textContent = `${i + 1}. ${whereIs(la, lo)}`;
      const base = `${D(d)} away · sky ${sky(l).toFixed(1)} of 22`;
      sm.textContent = base;
      bt.append(b, document.createElement('br'), sm);
      bt.onclick = () => {
        map.setView([la, lo], 10);
        if (innerWidth < 641) $('map').scrollIntoView();
      };
      nav.textContent = 'Directions';
      nav.target = '_blank';
      nav.rel = 'noopener';
      nav.href = `https://www.google.com/maps/dir/?api=1&origin=${st.lat},${st.lon}&destination=${la.toFixed(4)},${lo.toFixed(4)}`;
      li.append(bt, nav);
      if (/, [A-Z]{2}$/.test(whereIs(la, lo))) {
        const w = document.createElement('a');
        w.textContent = 'Forecast';
        w.target = '_blank';
        w.rel = 'noopener';
        w.href = `https://forecast.weather.gov/MapClick.php?lat=${la.toFixed(3)}&lon=${lo.toFixed(3)}`;
        li.append(w);
      }
      roadNear(la, lo)
        .then((r) => {
          sm.textContent =
            base +
            (r < 55 ? ` · main road ${r < 1.6 ? 'close by' : 'about ' + D(r)}` : ' · no main road nearby');
        })
        .catch(() => {});
      L.marker([la, lo], {
        title: b.textContent,
        icon: L.divIcon({ className: '', html: `<div class="pin">${i + 1}</div>`, iconSize: [28, 28] }),
      })
        .on('click', bt.onclick)
        .addTo(pins);
      return li;
    }),
  );
  if (fit) {
    const pts = [[st.lat, st.lon], ...s.map((p) => [p[1], p[2]])];
    s.length ? map.fitBounds(pts, { padding: [40, 40], maxZoom: 9, animate: false }) : map.setView(pts[0], 7);
  }
}
const start = (la, lo, name) => {
  Object.assign(st, { lat: +la.toFixed(4), lon: +(((lo + 540) % 360) - 180).toFixed(4), name, ex: 0 });
  $('q').value = '';
  $('sug').replaceChildren();
  map.closePopup();
  go(1);
};
map.on('click', async (e) => {
  const { lat, lng } = e.latlng.wrap();
  if (Math.abs(lat - 5) >= 70) return;
  await Promise.all([ready(), ...keys(lng, lat, lng, lat).map(light)]);
  const h = at(lat, lng),
    d = document.createElement('div'),
    b = document.createElement('button'),
    t = document.createElement('div');
  t.textContent = `${whereIs(lat, lng)}. Sky brightness ${sky(h.l).toFixed(1)} of a natural 22.0; about ${stars(star(h.l))} stars visible.`;
  b.textContent = 'Search from here';
  b.onclick = () => start(lat, lng, whereIs(lat, lng));
  d.append(t, b);
  L.popup({ maxWidth: 230 }).setLatLng(e.latlng).setContent(d).openOn(map);
});
const hits = () => {
  const q = $('q').value.trim(),
    m = q.match(/^(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)$/);
  if (m && +m[1] > -65 && +m[1] < 75 && Math.abs(m[2]) <= 180)
    return [{ la: +m[1], lo: +m[2], lab: `${m[1]}, ${m[2]}` }];
  if (q.length < 2) return [];
  const [f, g] = fold(q).split(/\s*,\s*/),
    o = [];
  for (const t of T)
    if (t.f.startsWith(f) && (!g || fold(full(t)).split(', ').pop().startsWith(g))) {
      o.push({ la: t.la, lo: t.lo, lab: full(t) });
      if (o.length === 6) break;
    }
  return o;
};
$('q').oninput = () => {
  const h = hits();
  $('sug').replaceChildren(
    ...h.map((x) => {
      const l = document.createElement('li'),
        b = document.createElement('button');
      b.textContent = x.lab;
      b.onclick = () => start(x.la, x.lo, x.lab);
      l.append(b);
      return l;
    }),
  );
  if (!h.length && $('q').value.trim().length > 2) {
    const l = document.createElement('li');
    l.textContent = 'No town found. Try a larger one nearby, or tap the map.';
    l.style.padding = '10px';
    $('sug').append(l);
  }
};
$('q').onkeydown = (e) => {
  if (e.key === 'Enter') {
    const h = hits()[0];
    if (h) start(h.la, h.lo, h.lab);
  }
  if (e.key === 'Escape') $('sug').replaceChildren();
};
// Works once hosted as its own https site; framed pages can't ask for location.
if (self === top && isSecureContext && navigator.geolocation) {
  $('gps').hidden = false;
  $('gps').onclick = () =>
    navigator.geolocation.getCurrentPosition(
      (p) => start(p.coords.latitude, p.coords.longitude, 'your location'),
      () => {
        $('gps').textContent = 'Location unavailable. Type a town instead';
      },
    );
}
$('road').checked = !!st.road;
$('road').onchange = (e) => {
  st.road = e.target.checked ? 1 : 0;
  go(1);
};
$('goal').value = st.goal;
$('u').value = st.u;
$('haze').value = (Math.log(st.v / 3) / Math.log(100 / 3)) * 100;
$('goal').onchange = (e) => {
  st.goal = +e.target.value;
  go(1);
};
$('u').onchange = (e) => {
  st.u = e.target.value;
  go();
};
$('haze').oninput = (e) => {
  st.v = +(3 * (100 / 3) ** (e.target.value / 100)).toPrecision(3);
  $('hz').textContent = D(st.v);
};
$('haze').onchange = () => go(1);
{
  const t = new Date();
  t.setHours(22, 0, 0, 0);
  const { ph, il } = moon(t);
  $('moon').textContent =
    `Moon tonight: about ${il}% lit, ${ph < 0.5 ? 'growing' : 'shrinking'}. ${il > 50 ? 'While it is up, it will outshine the Milky Way anywhere. Check when it sets or rises.' : il > 15 ? 'Best while it is below the horizon.' : 'Little trouble from moonlight.'}`;
}
go(1);
fetch('data/towns-large.tsv')
  .then((r) => r.text())
  .then((t) => {
    T = parse(t);
    labels();
    go();
    return fetch('data/towns-small.tsv');
  })
  .then((r) => r.text())
  .then((t) => {
    T = T.concat(parse(t));
    labels();
    go();
  })
  .catch(() => {});
