import test from 'node:test';
import assert from 'node:assert/strict';
import * as p from '../public/physics.js';

const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);

test('natural sky is 22 and shows about magnitude 6.6', () => {
  near(p.sky(-20), 22, 1e-6);
  near(p.limitingMag(22), 6.6, 0.1);
});
test('equivalentSky inverts limitingMag', () => {
  for (const b of [17, 19, 21, 21.9]) near(p.equivalentSky(p.limitingMag(b)), b, 1e-9);
});
test('haze costs stars and very clear air gains some', () => {
  near(p.hazeLoss(p.BASE_VIS), 0, 1e-12);
  assert.ok(p.hazeLoss(10) > 0.2 && p.hazeLoss(100) < 0);
});
test('haze layers blend with weights that sum to 1', () => {
  for (const v of [3, 5, 27.6, 40, 100])
    near(
      p.hazeMix(v).reduce((s, m) => s + m[1], 0),
      1,
      0.002,
    );
  assert.deepEqual(p.hazeMix(100), [[100, 1]]);
});
test('distance and direction', () => {
  near(p.dist(34.05, -118.24, 40.71, -74.0), 3936, 25);
  assert.equal(p.dir(34, -118, 35, -118), 'north');
  assert.equal(p.dir(0, 179.5, 0, -179.5), 'east');
});
test('moon: full on 2025-01-13, new on 2025-01-29', () => {
  assert.ok(p.moon(new Date('2025-01-13T22:00Z')).il >= 97);
  assert.ok(p.moon(new Date('2025-01-29T12:00Z')).il <= 3);
});
