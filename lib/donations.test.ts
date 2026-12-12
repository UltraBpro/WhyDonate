import { expect, test } from 'vitest';
import {
  createDonationStore,
  createRateLimiter,
  formatAmount,
  validateDonation,
} from './donations';

test('rejects empty name', () => expect(validateDonation({ name: '  ', message: '', amount: 5 })).toEqual({ ok: false, errors: ['Name cannot be empty'] }));
test('rejects name over 50', () => expect(validateDonation({ name: 'a'.repeat(51), message: '', amount: 5 }).ok).toBe(false));
test('rejects message over 500', () => expect(validateDonation({ name: 'A', message: 'm'.repeat(501), amount: 5 }).ok).toBe(false));
test.each([0, -1, 1_000_001, NaN, '5'])('rejects amount %s', (amount) => expect(validateDonation({ name: 'A', message: '', amount }).ok).toBe(false));
test('accepts and trims, message optional', () => expect(validateDonation({ name: ' An ', message: undefined, amount: 1 })).toEqual({ ok: true, value: { name: 'An', message: '', amount: 1 } }));
test('store keeps newest 100, oldest first', () => { const s = createDonationStore(); for (let i = 0; i < 101; i++) s.add({ name: `n${i}`, message: '', amount: 1 }); expect(s.list()).toHaveLength(100); expect(s.list()[0].name).toBe('n1'); expect(s.list()[99].name).toBe('n100'); });
test('ids are unique within the same millisecond', () => { const s = createDonationStore(() => 1000); const a = s.add({ name: 'a', message: '', amount: 1 }); const b = s.add({ name: 'b', message: '', amount: 1 }); expect(a.id).not.toBe(b.id); });
test('rate limit: 5 per minute per key', () => { let t = 0; const r = createRateLimiter(() => t); for (let i = 0; i < 5; i++) expect(r.allow('ip')).toBe(true); expect(r.allow('ip')).toBe(false); t = 60_001; expect(r.allow('ip')).toBe(true); });
test('rate limit prunes expired keys', () => { let t = 0; const r = createRateLimiter(() => t); r.allow('a'); r.allow('b'); t = 60_001; r.allow('c'); expect(r.size()).toBe(1); });
test('formatAmount', () => expect(formatAmount(1234567)).toBe('$1,234,567'));
