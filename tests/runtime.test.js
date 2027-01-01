import test from 'node:test';
import assert from 'node:assert/strict';
import {
  frameLoop,
  rendererLoader,
  zoom,
  closestMarker,
  cameraPosition,
} from '../beyond-the-image/src/runtime.js';

function harness() {
  let id = 0,
    total = 0;
  const pending = new Map();
  const loop = frameLoop(
    (dt) => (total += dt),
    (callback) => {
      pending.set(++id, callback);
      return id;
    },
    (handle) => pending.delete(handle),
  );
  const tick = (now) => {
    const callbacks = [...pending.values()];
    pending.clear();
    callbacks.forEach((fn) => fn(now));
  };
  return { loop, pending, tick, time: () => total };
}
test('one hundred input events coalesce into one pending draw and idle work stops', () => {
  const { loop, pending, tick } = harness();
  for (let i = 0; i < 100; i++) loop.schedule();
  assert.equal(pending.size, 1);
  tick(16);
  assert.equal(pending.size, 0);
});
test('rotation covers equal time at 60 and 120 Hz', () => {
  for (const hz of [60, 120]) {
    const { loop, tick, time } = harness();
    loop.rotate(true);
    for (let i = 0; i <= hz; i++) tick((i * 1000) / hz);
    assert.ok(Math.abs(time() - 1) < 1e-8);
  }
});
test('backgrounding cancels pending work and resumes without a jump', () => {
  const { loop, tick, pending, time } = harness();
  loop.rotate(true);
  tick(0);
  tick(16);
  loop.visible(false);
  loop.schedule();
  assert.equal(pending.size, 0);
  loop.visible(true);
  tick(80000);
  assert.equal(time(), 0.016);
  loop.rotate(false);
  tick(80010);
  assert.equal(pending.size, 0);
});
test('rapid view switches share one asynchronous renderer initialization', async () => {
  let calls = 0;
  const ensure = rendererLoader({
    load: async () => calls++,
    mount: () => ({}),
    fallback: assert.fail,
  });
  const [a, b] = await Promise.all([ensure(), ensure()]);
  assert.equal(a, b);
  assert.equal(calls, 1);
});
test('lite mode skips the engine and both network and renderer failures use Canvas', async () => {
  for (const failure of ['lite', 'load', 'mount']) {
    const calls = [];
    const step = (key) => () => {
      calls.push(key);
      if (failure === key) throw new Error(key);
    };
    const ensure = rendererLoader({
      lite: failure === 'lite',
      load: step('load'),
      mount: step('mount'),
      fallback: (err) => err?.message ?? 'lite',
    });
    assert.equal(await ensure(), failure);
    assert.equal(calls.length, ['lite', 'load', 'mount'].indexOf(failure));
  }
});
test('closest marker wins in overlapping touch targets and empty space selects nothing', () => {
  const hits = [
    [5, 10],
    [13, 9],
  ];
  assert.equal(closestMarker(hits, 12, 10), 1);
  assert.equal(closestMarker(hits, 99, 99), -1);
});
test('camera zoom limits and hidden viewport are safe', () => {
  const orbit = { angle: 1, elevation: 0.5, distance: 10 };
  assert.equal(zoom(10, 999), 19);
  assert.equal(zoom(10, -999), 5);
  assert.equal(cameraPosition(orbit, 0, 100), null);
  for (const width of [320, 960])
    assert.ok(cameraPosition(orbit, width, 450).every(Number.isFinite));
});
