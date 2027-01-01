import test from 'node:test';
import assert from 'node:assert/strict';
import { sites } from '../beyond-the-image/src/records.js';
import {
  indexSites,
  lookup,
  initial,
  transition,
  parseRoute,
  routeFor,
} from '../beyond-the-image/src/catalog.js';
import { buildSite } from '../beyond-the-image/src/geometry.js';

test('every record references the same site, ordinal and metadata in the lookup index', () => {
  const ids = indexSites(sites);
  assert.equal(ids.size, 6);
  for (const [id, item] of ids) assert.equal(sites[item.site].records[item.index].id, id);
});
test('a record link recovers its site and view and retains the lightweight flag', () => {
  for (const id of indexSites(sites).keys())
    for (const view of ['notes', 'practice', 'model']) {
      const state = { id, view };
      const url = routeFor('https://example.org/lab/?lite#method', state);
      assert.deepEqual(parseRoute(url.search), state);
      assert.equal(url.searchParams.has('lite'), true);
      assert.equal(url.hash, '');
    }
});
test('unknown routes and invalid UI events cannot select arbitrary keys', () => {
  assert.deepEqual(parseRoute('?record=__proto__&view=constructor'), initial);
  for (const action of [
    { type: 'site', site: 'constructor' },
    { type: 'record', id: 'DH-99' },
    { type: 'view', view: 'x' },
    { type: 'x' },
  ])
    assert.equal(transition(initial, action), initial);
});
test('only changing sites resets the selected record', () => {
  const state = { id: 'YG-03', view: 'notes' };
  assert.equal(transition(state, { type: 'site', site: 'yarchen' }), state);
  assert.deepEqual(transition(state, { type: 'site', site: 'temple' }), {
    id: 'DH-01',
    view: 'notes',
  });
  assert.deepEqual(transition(state, { type: 'view', view: 'practice' }), {
    ...state,
    view: 'practice',
  });
  assert.deepEqual(transition(state, { type: 'record', id: 'YG-02' }), {
    id: 'YG-02',
    view: 'model',
  });
});
test('duplicate IDs, incomplete observations and invalid coordinates are rejected at load', () => {
  for (const [patch, pattern] of [
    [{ id: 'YG-01' }, /duplicate/],
    [{ limit: ' ' }, /missing limit/],
    [{ position: [2, NaN, 1] }, /geometry/],
    [{ framing: [1, 2, 3, -1] }, /geometry/],
  ]) {
    const bad = structuredClone(sites);
    Object.assign(bad.temple.records[1], patch);
    assert.throws(() => indexSites(bad), pattern);
  }
});
test('both procedural scenes emit finite geometry without photo textures', () => {
  for (const site of Object.keys(sites)) {
    const objects = [];
    buildSite(site, (tag, attrs) => objects.push(attrs));
    assert.ok(objects.length > 0);
    for (const shape of objects) {
      assert.ok(shape.position.every(Number.isFinite));
      assert.equal(shape.src, undefined);
      assert.ok(shape.radius > 0 || (shape.width > 0 && shape.depth > 0 && shape.height > 0));
    }
  }
});
