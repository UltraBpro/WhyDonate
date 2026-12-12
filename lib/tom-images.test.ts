import { expect, test } from 'vitest';
import { filterTomImages, listTomImages } from './tom-images';

test('keeps allowed formats, case-insensitive', () =>
  expect(
    filterTomImages(['a.PNG', 'b.jpg', 'c.jfif', 'd.svg', 'e.txt', 'f.webp']).map((i) => i.label)
  ).toEqual(['a.PNG', 'b.jpg', 'f.webp']));

test('encodes awkward names', () =>
  expect(filterTomImages(['Tom #1 ảnh.JPG'])[0].src).toBe('/tom/Tom%20%231%20%E1%BA%A3nh.JPG'));

test('sorted by label', () =>
  expect(filterTomImages(['b.png', 'a.png']).map((i) => i.label)).toEqual(['a.png', 'b.png']));

test('missing folder gives empty list', async () =>
  expect(await listTomImages('/definitely/not/here')).toEqual([]));
