import { describe, expect, test } from 'vitest';
import { cleanSpeechText, splitForGoogle, synthesizeWithFallback } from '@/lib/tts';

describe('cleanSpeechText', () => {
  test('trims, collapses, caps at 500 code points', () => {
    expect(cleanSpeechText('  a \n b  ')).toBe('a b');
    expect(Array.from(cleanSpeechText('ả'.repeat(600)))).toHaveLength(500);
  });
});

describe('splitForGoogle', () => {
  test('keeps Vietnamese and emoji intact', () => {
    const t = 'Chúc mừng 🎉 anh em '.repeat(30).trim();
    const parts = splitForGoogle(t);
    expect(parts.join(' ')).toBe(t);
    parts.forEach((p) => expect(Array.from(p).length).toBeLessThanOrEqual(200));
  });
  test('hard-cuts a single long word', () => {
    const parts = splitForGoogle('x'.repeat(450));
    expect(parts.map((p) => p.length)).toEqual([200, 200, 50]);
  });
  test('never returns empty chunks', () => {
    expect(splitForGoogle('a   b')).toEqual(['a b']);
  });
});

describe('synthesizeWithFallback', () => {
  test('uses second provider when first throws', async () => {
    const r = await synthesizeWithFallback('hi', [
      { name: 'edge', synthesize: async () => { throw new Error('x'); } },
      { name: 'google', synthesize: async () => new Uint8Array([1]) },
    ]);
    expect(r.provider).toBe('google');
    expect(r.failures.map((f) => f.provider)).toEqual(['edge']);
  });
  test('treats timeout as failure', async () => {
    const r = await synthesizeWithFallback('hi', [
      { name: 'edge', synthesize: () => new Promise(() => {}) },
      { name: 'google', synthesize: async () => new Uint8Array([1]) },
    ], 20);
    expect(r.provider).toBe('google');
    expect(r.failures.map((f) => f.provider)).toEqual(['edge']);
  });
  test('failures is empty when the first provider succeeds', async () => {
    const r = await synthesizeWithFallback('hi', [
      { name: 'edge', synthesize: async () => new Uint8Array([1]) },
      { name: 'google', synthesize: async () => new Uint8Array([2]) },
    ]);
    expect(r.provider).toBe('edge');
    expect(r.failures).toEqual([]);
  });
  test('treats empty audio as failure', async () => {
    await expect(
      synthesizeWithFallback('hi', [{ name: 'edge', synthesize: async () => new Uint8Array() }]),
    ).rejects.toThrow();
  });
});
