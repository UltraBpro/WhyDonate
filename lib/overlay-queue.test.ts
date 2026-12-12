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
