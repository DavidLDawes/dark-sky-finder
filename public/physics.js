// Pure functions only: no DOM, no fetch. Tested by tests/physics.test.js.
// The aerosol model here must match pipeline/haze.py.

export const RAD = Math.PI / 180;
/** Visibility levels (km) with a precomputed haze layer. BASE_VIS is the air the atlas assumes. */
export const LEVELS = [100, 55, 27.6, 16, 10, 6, 3];
export const BASE_VIS = 27.6;

/** Glow cells are stored as 0..127 on a log scale from 0.002 to 400 times natural sky. */
const CODE_SCALE = 126 / Math.log(400 / 0.002);
export const lnGlow = (code) => (code <= 0 ? Math.log(0.0005) : Math.log(0.002) + (code - 1) / CODE_SCALE);

/** Vertical optical depth for a horizontal visibility in km. */
export const opticalDepth = (vis) => {
  const aerosol = Math.max(3.912 / vis - 0.0117, 0.004);
  return 0.0117 / 0.104 + aerosol / (0.657 + (0.059 * aerosol) / 0.13);
};
/** Magnitudes a star overhead loses compared with BASE_VIS air. */
export const hazeLoss = (vis) => 1.086 * (opticalDepth(vis) - opticalDepth(BASE_VIS));

/** The one or two haze layers to blend, as [level, weight]. */
export function hazeMix(vis) {
  let i = 0;
  while (i < LEVELS.length - 2 && vis < LEVELS[i + 1]) i++;
  const f = Math.log(LEVELS[i] / vis) / Math.log(LEVELS[i] / LEVELS[i + 1]);
  const w = Math.min(1, Math.max(0, f));
  return [
    [LEVELS[i], 1 - w],
    [LEVELS[i + 1], w],
  ].filter((m) => m[1] > 0.001);
}

/** Sky brightness, mag/arcsec², from ln(artificial / natural). 22.0 is a natural sky. */
export const sky = (ln) => 22 - 2.5 * Math.log10(1 + Math.exp(ln));
/** Faintest star visible overhead under a sky of brightness b, in BASE_VIS air. */
export const limitingMag = (b) => 7.93 - 5 * Math.log10(10 ** (4.316 - b / 5) + 1);
/** Inverse of limitingMag: the clear-air sky that shows stars down to mag m. */
export const equivalentSky = (m) => Math.min(22, 5 * (4.316 - Math.log10(10 ** ((7.93 - m) / 5) - 1)));

// Rough count of stars above the horizon, by limiting magnitude.
const COUNTS = [
  [0, 2],
  [1, 8],
  [2, 25],
  [3, 90],
  [4, 255],
  [5, 800],
  [6, 2500],
  [6.5, 4500],
  [7, 7000],
];
export function stars(m) {
  if (m <= 0) return '2';
  let i = 0;
  while (i < COUNTS.length - 2 && m > COUNTS[i + 1][0]) i++;
  const [a, b] = [COUNTS[i], COUNTS[i + 1]];
  const n = Math.exp(Math.log(a[1]) + ((m - a[0]) / (b[0] - a[0])) * Math.log(b[1] / a[1]));
  return (+n.toPrecision(n < 100 ? 1 : 2)).toLocaleString();
}

/** Great-circle distance in km. */
export const dist = (la1, lo1, la2, lo2) => {
  const h =
    Math.sin(((la2 - la1) * RAD) / 2) ** 2 +
    Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin(((lo2 - lo1) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
const POINTS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const dir = (la1, lo1, la2, lo2) => {
  const d = (lo2 - lo1) * RAD;
  const y = Math.sin(d) * Math.cos(la2 * RAD);
  const x =
    Math.cos(la1 * RAD) * Math.sin(la2 * RAD) - Math.sin(la1 * RAD) * Math.cos(la2 * RAD) * Math.cos(d);
  return POINTS[Math.round((Math.atan2(y, x) / RAD + 360) / 45) % 8];
};

/** Mean-cycle moon phase: ph 0..1 from new moon, il percent lit. Good to a few percent. */
export function moon(date) {
  const ph = ((((date - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588) % 1) + 1) % 1;
  return { ph, il: Math.round((1 - Math.cos(ph * 2 * Math.PI)) * 50) };
}
