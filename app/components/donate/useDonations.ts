'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Donation } from '@/lib/donations';

export function useDonations(pollMs = 2000) {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/donations', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data: unknown = await response.json();
      setDonations(Array.isArray(data) ? (data as Donation[]) : []);
      setError('');
    } catch {
      setError('Connection error');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    const interval = setInterval(() => void refresh(), pollMs);
    return () => clearInterval(interval);
  }, [refresh, pollMs]);

  return { donations, error, refresh };
}
