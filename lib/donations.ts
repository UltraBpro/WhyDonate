export type Donation = {
  id: string;
  name: string;
  message: string;
  amount: number;
  timestamp: number;
};

export const LIMITS = {
  nameMax: 50,
  messageMax: 500,
  amountMin: 1,
  amountMax: 1_000_000,
  keep: 100,
  ratePerWindow: 5,
  rateWindowMs: 60_000,
};

type DonationInput = { name: string; message: string; amount: number };

export function validateDonation(input: {
  name: unknown;
  message: unknown;
  amount: unknown;
}):
  | { ok: true; value: DonationInput }
  | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const message = typeof input.message === 'string' ? input.message.trim() : '';
  const { amount } = input;

  if (name.length === 0) {
    errors.push('Name cannot be empty');
  } else if (name.length > LIMITS.nameMax) {
    errors.push(`Name must not exceed ${LIMITS.nameMax} characters`);
  }

  if (message.length > LIMITS.messageMax) {
    errors.push(`Message must not exceed ${LIMITS.messageMax} characters`);
  }

  if (
    typeof amount !== 'number' ||
    !Number.isFinite(amount) ||
    amount < LIMITS.amountMin ||
    amount > LIMITS.amountMax
  ) {
    errors.push('Amount must be between 1 and 1,000,000');
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { name, message, amount: amount as number } };
}

export function createDonationStore(now: () => number = Date.now) {
  const donations: Donation[] = [];
  return {
    add(v: DonationInput): Donation {
      const donation: Donation = {
        id: crypto.randomUUID(),
        name: v.name,
        message: v.message,
        amount: v.amount,
        timestamp: now(),
      };
      donations.push(donation);
      if (donations.length > LIMITS.keep) {
        donations.splice(0, donations.length - LIMITS.keep);
      }
      return donation;
    },
    list(): Donation[] {
      return [...donations];
    },
  };
}

export function createRateLimiter(now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  return {
    allow(key: string): boolean {
      const t = now();
      for (const [k, times] of hits) {
        if (times.every((x) => t - x >= LIMITS.rateWindowMs)) hits.delete(k);
      }
      const recent = (hits.get(key) ?? []).filter(
        (x) => t - x < LIMITS.rateWindowMs,
      );
      if (recent.length >= LIMITS.ratePerWindow) {
        hits.set(key, recent);
        return false;
      }
      recent.push(t);
      hits.set(key, recent);
      return true;
    },
    size(): number {
      return hits.size;
    },
  };
}

export function formatAmount(amount: number): string {
  return '$' + amount.toLocaleString('en-US');
}
