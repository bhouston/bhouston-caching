import type { CacheAdapter, CacheEntry } from "../types.js";

export interface ChainedAdapterOptions {
  /** Array of adapters to chain, in order of priority (first checked first). */
  adapters: CacheAdapter[];
}

/**
 * Chained cache adapter.
 * Chains multiple cache adapters together, checking them in order.
 * On cache miss, it will check the next adapter in the chain.
 * On cache set, it will write to all adapters.
 */
export class ChainedAdapter implements CacheAdapter {
  private adapters: CacheAdapter[];

  constructor(options: ChainedAdapterOptions) {
    if (!options.adapters || options.adapters.length === 0) {
      throw new Error("ChainedAdapter requires at least one adapter");
    }
    this.adapters = options.adapters;
  }

  async get<T>(key: string): Promise<CacheEntry<T> | null> {
    // Try each adapter in order
    for (let i = 0; i < this.adapters.length; i++) {
      const adapter = this.adapters[i];
      const entry = await adapter.get<T>(key);
      if (entry !== null) {
        // Found in this adapter, populate earlier adapters in the chain
        // (but don't await to avoid blocking)
        if (i > 0) {
          const earlierAdapters = this.adapters.slice(0, i);
          Promise.all(earlierAdapters.map((a) => a.set(key, entry))).catch(() => {
            // Ignore errors when populating earlier adapters
          });
        }
        return entry;
      }
    }
    return null;
  }

  async set<T>(key: string, entry: CacheEntry<T>): Promise<void> {
    // Write to all adapters in parallel
    await Promise.all(this.adapters.map((adapter) => adapter.set(key, entry)));
  }

  async delete(key: string): Promise<void> {
    // Delete from all adapters in parallel
    await Promise.all(this.adapters.map((adapter) => adapter.delete(key)));
  }

  async has(key: string): Promise<boolean> {
    // Check each adapter in order
    for (const adapter of this.adapters) {
      if (await adapter.has(key)) {
        return true;
      }
    }
    return false;
  }

  async clear(): Promise<void> {
    // Clear all adapters in parallel
    await Promise.all(this.adapters.map((adapter) => adapter.clear()));
  }
}
