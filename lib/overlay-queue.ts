import type { Donation } from '@/lib/donations';

export function createSeenTracker(max = 500) {
  const seen = new Set<string>();

  function mark(id: string) {
    seen.add(id);
    if (seen.size > max) {
      const oldest = seen.values().next().value;
      if (oldest !== undefined) seen.delete(oldest);
    }
  }

  return {
    seed(list: Donation[]): void {
      for (const d of list) mark(d.id);
    },
    takeNew(list: Donation[]): Donation[] {
      const fresh: Donation[] = [];
      for (const d of list) {
        if (seen.has(d.id)) continue;
        mark(d.id);
        fresh.push(d);
      }
      return fresh;
    },
  };
}
