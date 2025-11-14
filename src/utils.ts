import objectHash from "object-hash";

/**
 * Generate a cache key from a query object and optional prefix.
 */
export function generateCacheKey<Q extends object>(query: Q, prefix?: string): string {
  const hash = objectHash(query);
  return prefix ? `${prefix}-${hash}` : hash;
}

/**
 * Check if a cache entry is expired.
 */
export function isExpired(expiresAt: number | null): boolean {
  if (expiresAt === null) {
    return false;
  }
  return Date.now() > expiresAt;
}

/**
 * Calculate expiration timestamp from TTL.
 */
export function calculateExpiration(ttlSeconds?: number): number | null {
  if (ttlSeconds === undefined || ttlSeconds <= 0) {
    return null;
  }
  return Date.now() + ttlSeconds * 1000;
}
