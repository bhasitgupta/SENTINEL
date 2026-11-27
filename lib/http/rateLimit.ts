/**
 * Sliding-window rate limiter kept in memory. Good enough for a single Vercel region / one
 * container; the key space is capped so it can't be used to exhaust memory.
 */
export interface RateLimiter {
  /** Returns true if the request is allowed (and records it). */
  hit(key: string, now?: number): boolean;
  reset(): void;
}

export function createRateLimiter(opts: { limit: number; windowMs?: number; maxKeys?: number }): RateLimiter {
  const windowMs = opts.windowMs ?? 60_000;
  const maxKeys = opts.maxKeys ?? 10_000;
  const buckets = new Map<string, number[]>();

  return {
    hit(key: string, now: number = Date.now()): boolean {
      const cutoff = now - windowMs;
      const arr = (buckets.get(key) ?? []).filter((t) => t > cutoff);
      if (arr.length >= opts.limit) {
        buckets.set(key, arr);
        return false;
      }
      arr.push(now);
      // Re-insert to keep Map order roughly LRU, then evict the oldest keys if over capacity.
      buckets.delete(key);
      buckets.set(key, arr);
      while (buckets.size > maxKeys) {
        const oldest = buckets.keys().next().value;
        if (oldest === undefined) break;
        buckets.delete(oldest);
      }
      return true;
    },
    reset(): void {
      buckets.clear();
    },
  };
}
