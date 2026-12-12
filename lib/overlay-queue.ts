import type { Donation } from '@/lib/donations';

// Donations older than the seed time by more than this are treated as backlog
// (e.g. another serverless instance with different data), not new donations.
export const STALE_MS = 5000;

export function createSeenTracker(max = 500, now: () => number = () => Date.now()) {
  const seen = new Set<string>();
  let cutoff = -Infinity;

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
      const newest = list.length > 0 ? Math.max(...list.map((d) => d.timestamp)) : now();
      cutoff = newest - STALE_MS;
    },
    takeNew(list: Donation[]): Donation[] {
      const fresh: Donation[] = [];
      for (const d of list) {
        if (seen.has(d.id)) continue;
        mark(d.id);
        if (d.timestamp < cutoff) continue;
        fresh.push(d);
      }
      return fresh;
    },
  };
}
