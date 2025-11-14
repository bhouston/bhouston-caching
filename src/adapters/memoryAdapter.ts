import type { CacheAdapter, CacheEntry } from "../types.js";
import { isExpired } from "../utils.js";

/**
 * In-memory cache adapter.
 * Stores cache entries in a simple JavaScript object.
 */
export class MemoryAdapter implements CacheAdapter {
  private cache: Map<string, CacheEntry<unknown>> = new Map();

  async get<T>(key: string): Promise<CacheEntry<T> | null> {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    if (isExpired(entry.expiresAt)) {
      this.cache.delete(key);
      return null;
    }

    // Return a frozen copy with deep-cloned data to prevent mutation
    // Uses structuredClone (available in Node 17+)
    const clonedData = structuredClone(entry.data);

    return Object.freeze({
      data: clonedData,
      expiresAt: entry.expiresAt,
    }) as CacheEntry<T>;
  }

  async set<T>(key: string, entry: CacheEntry<T>): Promise<void> {
    this.cache.set(key, entry as CacheEntry<unknown>);
  }

  async delete(key: string): Promise<void> {
    this.cache.delete(key);
  }

  async has(key: string): Promise<boolean> {
    const entry = this.cache.get(key);
    if (!entry) {
      return false;
    }

    if (isExpired(entry.expiresAt)) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  async clear(): Promise<void> {
    this.cache.clear();
  }

  /**
   * Get the current size of the cache.
   * @param options - Options for size calculation
   * @param options.includeExpired - If true, include expired entries in the count. Defaults to false.
   */
  size(options?: { includeExpired?: boolean }): number {
    const includeExpired = options?.includeExpired ?? false;
    if (includeExpired) {
      return this.cache.size;
    }

    // Count only non-expired entries
    let count = 0;
    for (const entry of this.cache.values()) {
      if (!isExpired(entry.expiresAt)) {
        count++;
      }
    }
    return count;
  }
}
