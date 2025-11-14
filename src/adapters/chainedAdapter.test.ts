import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CacheAdapter } from "../types.js";
import { ChainedAdapter } from "./chainedAdapter.js";
import { MemoryAdapter } from "./memoryAdapter.js";

describe("ChainedAdapter", () => {
  let adapter1: MemoryAdapter;
  let adapter2: MemoryAdapter;
  let chainedAdapter: ChainedAdapter;

  beforeEach(() => {
    adapter1 = new MemoryAdapter();
    adapter2 = new MemoryAdapter();
    chainedAdapter = new ChainedAdapter({
      adapters: [adapter1, adapter2],
    });
  });

  it("should throw error if no adapters provided", () => {
    expect(() => {
      new ChainedAdapter({ adapters: [] });
    }).toThrow("ChainedAdapter requires at least one adapter");
  });

  it("should get value from first adapter", async () => {
    const key = "test-key";
    const entry = {
      data: "test-value",
      expiresAt: null,
    };

    await adapter1.set(key, entry);
    const result = await chainedAdapter.get<string>(key);

    expect(result).toEqual(entry);
  });

  it("should get value from second adapter if not in first", async () => {
    const key = "test-key";
    const entry = {
      data: "test-value",
      expiresAt: null,
    };

    await adapter2.set(key, entry);
    const result = await chainedAdapter.get<string>(key);

    expect(result).toEqual(entry);
  });

  it("should populate earlier adapters when value found in later adapter", async () => {
    const key = "test-key";
    const entry = {
      data: "test-value",
      expiresAt: null,
    };

    await adapter2.set(key, entry);
    await chainedAdapter.get<string>(key);

    // Wait a bit for async population
    await new Promise((resolve) => setTimeout(resolve, 10));

    // First adapter should now have the value
    const result = await adapter1.get<string>(key);
    expect(result).toEqual(entry);
  });

  it("should return null if value not in any adapter", async () => {
    const result = await chainedAdapter.get("non-existent");
    expect(result).toBeNull();
  });

  it("should set value in all adapters", async () => {
    const key = "test-key";
    const entry = {
      data: "test-value",
      expiresAt: null,
    };

    await chainedAdapter.set(key, entry);

    expect(await adapter1.get(key)).toEqual(entry);
    expect(await adapter2.get(key)).toEqual(entry);
  });

  it("should delete value from all adapters", async () => {
    const key = "test-key";
    const entry = {
      data: "test-value",
      expiresAt: null,
    };

    await adapter1.set(key, entry);
    await adapter2.set(key, entry);
    await chainedAdapter.delete(key);

    expect(await adapter1.get(key)).toBeNull();
    expect(await adapter2.get(key)).toBeNull();
  });

  it("should check if value exists in any adapter", async () => {
    const key = "test-key";
    const entry = {
      data: "test-value",
      expiresAt: null,
    };

    expect(await chainedAdapter.has(key)).toBe(false);
    await adapter2.set(key, entry);
    expect(await chainedAdapter.has(key)).toBe(true);
  });

  it("should clear all adapters", async () => {
    await adapter1.set("key1", { data: "value1", expiresAt: null });
    await adapter2.set("key2", { data: "value2", expiresAt: null });

    await chainedAdapter.clear();

    expect(await adapter1.get("key1")).toBeNull();
    expect(await adapter2.get("key2")).toBeNull();
  });
});
