/**
 * Represents a cache entry with data and expiration information.
 */
export type CacheEntry<T> = {
  /** The actual cached data. */
  data: T;
  /** The timestamp when this cache entry should expire (milliseconds since epoch). */
  expiresAt: number | null;
};

/**
 * Options for cached lookup operations.
 */
export type CachedLookupOptions<T, Q extends object> = {
  /** The query object to use as the cache key. */
  query: Q;
  /** The resolver function to call if cache miss occurs. */
  resolver: (query: Q) => Promise<T | null>;
  /** Optional prefix for the cache key. */
  prefix?: string;
  /** Time to live in seconds. */
  ttlSeconds?: number;
  /** Whether caching is enabled. */
  enabled?: boolean;
};

/**
 * Abstract interface for cache storage adapters.
 * All cache adapters must implement this interface.
 */
export interface CacheAdapter {
  /**
   * Get a value from the cache.
   * @param key - The cache key
   * @returns The cache entry if found and not expired, null otherwise
   */
  get<T>(key: string): Promise<CacheEntry<T> | null>;

  /**
   * Set a value in the cache.
   * @param key - The cache key
   * @param entry - The cache entry to store
   */
  set<T>(key: string, entry: CacheEntry<T>): Promise<void>;

  /**
   * Delete a value from the cache.
   * @param key - The cache key to delete
   */
  delete(key: string): Promise<void>;

  /**
   * Check if a key exists in the cache and is not expired.
   * @param key - The cache key to check
   * @returns true if the key exists and is valid, false otherwise
   */
  has(key: string): Promise<boolean>;

  /**
   * Clear all entries from the cache.
   */
  clear(): Promise<void>;
}
