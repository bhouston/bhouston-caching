import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryAdapter } from "./adapters/memoryAdapter.js";
import { Cache } from "./cache.js";
import type { CacheAdapter } from "./types.js";

describe("Cache", () => {
  let adapter: MemoryAdapter;
  let cache: Cache;

  beforeEach(() => {
    adapter = new MemoryAdapter();
    cache = new Cache({
      adapter,
      defaultPrefix: "test",
      defaultTtlSeconds: 60,
    });
  });

  it("should lookup and cache a value", async () => {
    const query = { id: 1 };
    const resolver = vi.fn().mockResolvedValue("resolved-value");

    const result1 = await cache.lookup({ query, resolver });
    const result2 = await cache.lookup({ query, resolver });

    expect(result1).toBe("resolved-value");
    expect(result2).toBe("resolved-value");
    expect(resolver).toHaveBeenCalledTimes(1); // Should only be called once
  });

  it("should call resolver on cache miss", async () => {
    const query = { id: 1 };
    const resolver = vi.fn().mockResolvedValue("resolved-value");

    await cache.lookup({ query, resolver });

    expect(resolver).toHaveBeenCalledWith(query);
  });

  it("should not cache null or undefined values", async () => {
    const query = { id: 1 };
    const resolver = vi.fn().mockResolvedValue(null);

    await cache.lookup({ query, resolver });
    await cache.lookup({ query, resolver });

    expect(resolver).toHaveBeenCalledTimes(2); // Should be called twice since null wasn't cached
  });

  it("should respect enabled flag", async () => {
    const query = { id: 1 };
    const resolver = vi.fn().mockResolvedValue("resolved-value");

    await cache.lookup({ query, resolver, enabled: false });
    await cache.lookup({ query, resolver, enabled: false });

    expect(resolver).toHaveBeenCalledTimes(2); // Should be called twice when disabled
  });

  it("should respect ttlSeconds", async () => {
    const query = { id: 1 };
    const resolver = vi.fn().mockResolvedValue("resolved-value");

    await cache.lookup({ query, resolver, ttlSeconds: 0.001 }); // 1ms TTL

    // Wait for expiration
    await new Promise((resolve) => setTimeout(resolve, 10));

    await cache.lookup({ query, resolver });

    expect(resolver).toHaveBeenCalledTimes(2); // Should be called again after expiration
  });

  it("should invalidate a cache entry", async () => {
    const query = { id: 1 };
    const resolver = vi.fn().mockResolvedValue("resolved-value");

    await cache.lookup({ query, resolver });
    await cache.invalidate(query);
    await cache.lookup({ query, resolver });

    expect(resolver).toHaveBeenCalledTimes(2); // Should be called again after invalidation
  });

  it("should check if a key exists", async () => {
    const query = { id: 1 };
    const resolver = vi.fn().mockResolvedValue("resolved-value");

    expect(await cache.has(query)).toBe(false);
    await cache.lookup({ query, resolver });
    expect(await cache.has(query)).toBe(true);
  });

  it("should get a value directly", async () => {
    const query = { id: 1 };
    const resolver = vi.fn().mockResolvedValue("resolved-value");

    expect(await cache.get(query)).toBeNull();
    await cache.lookup({ query, resolver });
    expect(await cache.get(query)).toBe("resolved-value");
  });

  it("should set a value directly", async () => {
    const query = { id: 1 };

    await cache.set(query, "direct-value", 60);
    const result = await cache.get(query);

    expect(result).toBe("direct-value");
  });

  it("should clear all cache entries", async () => {
    const query1 = { id: 1 };
    const query2 = { id: 2 };
    const resolver = vi.fn().mockResolvedValue("resolved-value");

    await cache.lookup({ query: query1, resolver });
    await cache.lookup({ query: query2, resolver });

    await cache.clear();

    expect(await cache.has(query1)).toBe(false);
    expect(await cache.has(query2)).toBe(false);
  });

  it("should use custom prefix", async () => {
    const query = { id: 1 };
    const resolver = vi.fn().mockResolvedValue("resolved-value");

    await cache.lookup({ query, resolver, prefix: "custom" });
    await cache.lookup({ query, resolver, prefix: "custom" });

    expect(resolver).toHaveBeenCalledTimes(1);
  });
});
