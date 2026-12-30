import assert from 'node:assert/strict';
import test from 'node:test';
import { createPreheat } from '../preheat.js';

const tick = () => new Promise((r) => setImmediate(r));

test('duplicate ids are refused while queued, running, or ready', async () => {
  const p = createPreheat({ zones: [{ id: 'a' }], doc: null });
  let release;
  const gate = new Promise((r) => { release = r; });
  assert.equal(p.enqueue('a', () => gate), true);
  assert.equal(p.enqueue('a', async () => {}), false);
  release();
  await tick(); await tick();
  assert.equal(p.enqueue('a', async () => {}), false);
  assert.deepEqual(p.progress, { done: 1, failed: 0, total: 1 });
});

test('concurrency cap and priority order', async () => {
  const p = createPreheat({ doc: null, maxConcurrent: 1 });
  const order = [];
  let release;
  const gate = new Promise((r) => { release = r; });
  p.enqueue('first', async () => { await gate; order.push('first'); });
  p.enqueue('low', async () => { order.push('low'); }, 5);
  p.enqueue('high', async () => { order.push('high'); }, 1);
  release();
  await tick(); await tick(); await tick(); await tick();
  assert.deepEqual(order, ['first', 'high', 'low']);
});

test('progress denominator follows the want set', async () => {
  const p = createPreheat({
    zones: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], doc: null,
  });
  p.setWant(['a', 'b']);
  p.markReady('a');
  assert.deepEqual(p.progress, { done: 1, failed: 0, total: 2 });
});

test('failed task retries with backoff, then succeeds', async () => {
  let clock = 0;
  const timers = [];
  const p = createPreheat({
    zones: [{ id: 'a' }], doc: null,
    now: () => clock,
    setTimer: (fn, ms) => { timers.push({ fn, at: clock + ms }); return timers.length; },
    clearTimer: () => {},
  });
  let tries = 0;
  p.enqueue('a', async () => { if (++tries < 2) throw new Error('no'); });
  await tick(); await tick();
  assert.equal(tries, 1);
  clock += 1000; // first backoff is 500 * 2^1 = 1000ms
  for (const t of timers.splice(0)) if (t.at <= clock) t.fn();
  await tick(); await tick();
  assert.equal(tries, 2);
  assert.deepEqual(p.progress, { done: 1, failed: 0, total: 1 });
});

test('exhausted task counts as failed and reports onError', async () => {
  const errors = [];
  const p = createPreheat({
    zones: [{ id: 'a' }], doc: null, maxAttempts: 1,
    onError: (id) => errors.push(id),
  });
  p.enqueue('a', async () => { throw new Error('no'); });
  await tick(); await tick();
  assert.deepEqual(errors, ['a']);
  assert.deepEqual(p.progress, { done: 0, failed: 1, total: 1 });
});

test('skip and destroy are safe without a document', () => {
  const p = createPreheat({ zones: [{ id: 'a' }], doc: null });
  p.start();
  p.skip();
  assert.equal(p.done, true);
  p.destroy();
  assert.equal(p.enqueue('a', async () => {}), false);
});
