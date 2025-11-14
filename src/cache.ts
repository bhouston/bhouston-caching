import type { CacheLogger } from "./logger.js";
import { NoOpLogger } from "./logger.js";
import type { CacheAdapter, CachedLookupOptions } from "./types.js";
import { calculateExpiration, generateCacheKey } from "./utils.js";

/**
 * Main cache class that provides a high-level caching API.
 * Uses a cache adapter for storage.
 */
export class Cache {
  private adapter: CacheAdapter;
  private defaultPrefix: string;
  private defaultTtlSeconds?: number;
  private defaultEnabled: boolean;
  private logger: CacheLogger;

  constructor(options: {
    adapter: CacheAdapter;
    defaultPrefix?: string;
    defaultTtlSeconds?: number;
    defaultEnabled?: boolean;
    logger?: CacheLogger;
  }) {
    this.adapter = options.adapter;
    this.defaultPrefix = options.defaultPrefix || "default";
    this.defaultTtlSeconds = options.defaultTtlSeconds;
    this.defaultEnabled = options.defaultEnabled ?? true;
    this.logger = options.logger ?? new NoOpLogger();
  }

  /**
   * Perform a cached lookup.
   * If the value is in cache and not expired, return it.
   * Otherwise, call the resolver and cache the result.
   */
  async lookup<T, Q extends object>(options: CachedLookupOptions<T, Q>): Promise<T | null> {
    const {
      query,
      resolver,
      prefix = this.defaultPrefix,
      ttlSeconds = this.defaultTtlSeconds,
      enabled = this.defaultEnabled,
    } = options;

    // If caching is disabled, just call the resolver directly
    if (!enabled || (ttlSeconds !== undefined && ttlSeconds <= 0)) {
      return resolver(query);
    }

    const key = generateCacheKey(query, prefix);
    const startTime = performance.now();

    // Check cache first
    const cacheStartTime = performance.now();
    const cachedEntry = await this.adapter.get<T>(key);
    const cacheQueryTime = Math.round(performance.now() - cacheStartTime);

    if (cachedEntry !== null) {
      const totalTime = Math.round(performance.now() - startTime);
      this.logger.log({
        type: "cache_hit",
        prefix,
        cacheQueryTime,
        totalTime,
      });
      return cachedEntry.data;
    }

    const totalTime = Math.round(performance.now() - startTime);
    this.logger.log({
      type: "cache_miss",
      prefix,
      cacheQueryTime,
      totalTime,
    });

    // If not in cache or expired, call the resolver function
    const resolverStartTime = performance.now();
    const resolvedValue = await resolver(query);
    const resolverTime = Math.round(performance.now() - resolverStartTime);

    // Cache successful lookups only
    if (resolvedValue !== null && resolvedValue !== undefined) {
      const expiresAt = calculateExpiration(ttlSeconds);
      const cacheWriteStartTime = performance.now();
      await this.adapter.set(key, {
        data: resolvedValue,
        expiresAt,
      });
      const cacheWriteTime = Math.round(performance.now() - cacheWriteStartTime);
      const cacheSetTotalTime = Math.round(performance.now() - startTime);

      this.logger.log({
        type: "cache_set",
        prefix,
        resolverTime,
        cacheWriteTime,
        totalTime: cacheSetTotalTime,
      });
    } else {
      const cacheSkipTotalTime = Math.round(performance.now() - startTime);
      this.logger.log({
        type: "cache_skipped",
        prefix,
        resolverTime,
        totalTime: cacheSkipTotalTime,
      });
    }

    return resolvedValue;
  }

  /**
   * Invalidate a cache entry.
   */
  async invalidate<Q extends object>(query: Q, prefix?: string): Promise<void> {
    const key = generateCacheKey(query, prefix || this.defaultPrefix);
    await this.adapter.delete(key);
    this.logger.log({
      type: "cache_invalidated",
      prefix: prefix || this.defaultPrefix,
      key,
    });
  }

  /**
   * Clear all cache entries.
   */
  async clear(): Promise<void> {
    await this.adapter.clear();
    this.logger.log({
      type: "cache_cleared",
    });
  }

  /**
   * Check if a key exists in the cache.
   */
  async has<Q extends object>(query: Q, prefix?: string): Promise<boolean> {
    const key = generateCacheKey(query, prefix || this.defaultPrefix);
    return this.adapter.has(key);
  }

  /**
   * Get a value directly from the cache without calling a resolver.
   */
  async get<T, Q extends object>(query: Q, prefix?: string): Promise<T | null> {
    const key = generateCacheKey(query, prefix || this.defaultPrefix);
    const entry = await this.adapter.get<T>(key);
    return entry?.data ?? null;
  }

  /**
   * Set a value directly in the cache.
   */
  async set<T, Q extends object>(
    query: Q,
    data: T,
    ttlSeconds?: number,
    prefix?: string,
  ): Promise<void> {
    const key = generateCacheKey(query, prefix || this.defaultPrefix);
    const expiresAt = calculateExpiration(ttlSeconds ?? this.defaultTtlSeconds);
    await this.adapter.set(key, {
      data,
      expiresAt,
    });
  }
}
