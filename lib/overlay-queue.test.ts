import { expect, test } from 'vitest';
import { createSeenTracker } from './overlay-queue';

const d = (id: string) => ({ id, name: id, message: '', amount: 1, timestamp: 0 });

test('seed announces nothing', () => {
  const t = createSeenTracker();
  t.seed([d('a'), d('b')]);
  expect(t.takeNew([d('a'), d('b')])).toEqual([]);
});

test('returns several new ones in order, once', () => {
  const t = createSeenTracker();
  t.seed([d('a')]);
  expect(t.takeNew([d('a'), d('b'), d('c')]).map((x) => x.id)).toEqual(['b', 'c']);
  expect(t.takeNew([d('a'), d('b'), d('c')])).toEqual([]);
});

test('server restart / other copy: unseen ids still announced once', () => {
  const t = createSeenTracker();
  t.seed([d('a'), d('b')]);
  expect(t.takeNew([d('x')]).map((x) => x.id)).toEqual(['x']);
  expect(t.takeNew([d('a'), d('b'), d('x')])).toEqual([]);
});

test('memory is bounded', () => {
  const t = createSeenTracker(3);
  t.seed([d('1'), d('2'), d('3'), d('4')]);
  expect(t.takeNew([d('1')]).map((x) => x.id)).toEqual(['1']);
});

const at = (id: string, timestamp: number) => ({ id, name: id, message: '', amount: 1, timestamp });

test('backlog from another instance (older than seed time - 5 s) is not announced', () => {
  const t = createSeenTracker(500, () => 100000);
  t.seed([at('a', 100000)]);
  expect(t.takeNew([at('old', 90000)])).toEqual([]);
  // marked as seen, so it stays quiet afterwards
  expect(t.takeNew([at('old', 90000)])).toEqual([]);
});

test('donation newer than seed time is announced', () => {
  const t = createSeenTracker(500, () => 100000);
  t.seed([at('a', 100000)]);
  expect(t.takeNew([at('old', 90000), at('new', 100500)]).map((x) => x.id)).toEqual(['new']);
});

test('empty seed uses the time of seeding', () => {
  const t = createSeenTracker(500, () => 200000);
  t.seed([]);
  expect(t.takeNew([at('old', 100000), at('new', 199000)]).map((x) => x.id)).toEqual(['new']);
});
