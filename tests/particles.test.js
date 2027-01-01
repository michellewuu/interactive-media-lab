import test from 'node:test';
import assert from 'node:assert/strict';
import { samplePixels, noiseSchedule, STEPS, LIMIT } from '../reverse-diffusion/particles.js';

test('5,000 particles span the full frame and fit the coordinate budget', () => {
  const points = samplePixels(new Uint8ClampedArray(640 * 480 * 4).fill(255), 640, 480);
  assert.equal(LIMIT, 5000);
  assert.equal(points.length, LIMIT);
  assert.equal(points[0].y, 0);
  assert.equal(points.at(-1).y, 475);
  const { xs, ys } = noiseSchedule(points, () => 0);
  assert.equal(xs.byteLength + ys.byteLength, 5_600_000);
});
test('an empty exposure creates no particles and needs no random numbers', () => {
  const points = samplePixels(new Uint8Array(400), 10, 10);
  assert.equal(points.length, 0);
  assert.equal(noiseSchedule(points, assert.fail).xs.length, 0);
});
test('luminance retains green pixels and excludes darker blue ones', () => {
  const pixels = new Uint8Array(24);
  pixels[1] = 255;
  pixels[22] = 255;
  assert.deepEqual(
    samplePixels(pixels, 6, 1).map((p) => p.color),
    ['rgb(0,255,0)'],
  );
});
test('the first frame is exact and noise accumulates independently for each point', () => {
  const { xs, ys } = noiseSchedule(
    [
      { x: 1, y: 3 },
      { x: 5, y: 9 },
    ],
    () => 1,
  );
  assert.equal(xs.length, STEPS * 2);
  assert.equal(ys.length, xs.length);
  assert.deepEqual([...xs.slice(0, 4)], [1, 5, 1.25, 5.25]);
  assert.deepEqual([...ys.slice(0, 4)], [3, 9, 3.25, 9.25]);
  assert.ok(Math.abs(xs.at(-1) - xs.at(-3) - 5) < 1e-4);
});
