import { beforeEach, describe, expect, it } from "vitest";
import { MemoryAdapter } from "./memoryAdapter.js";

describe("MemoryAdapter", () => {
  let adapter: MemoryAdapter;

  beforeEach(() => {
    adapter = new MemoryAdapter();
  });

  it("should store and retrieve a value", async () => {
    const key = "test-key";
    const entry = {
      data: "test-value",
      expiresAt: null,
    };

    await adapter.set(key, entry);
    const result = await adapter.get<string>(key);

    expect(result).toEqual(entry);
  });

  it("should return null for non-existent key", async () => {
    const result = await adapter.get("non-existent");
    expect(result).toBeNull();
  });

  it("should delete a value", async () => {
    const key = "test-key";
    const entry = {
      data: "test-value",
      expiresAt: null,
    };

    await adapter.set(key, entry);
    await adapter.delete(key);
    const result = await adapter.get(key);

    expect(result).toBeNull();
  });

  it("should check if a key exists", async () => {
    const key = "test-key";
    const entry = {
      data: "test-value",
      expiresAt: null,
    };

    expect(await adapter.has(key)).toBe(false);
    await adapter.set(key, entry);
    expect(await adapter.has(key)).toBe(true);
  });

  it("should clear all entries", async () => {
    await adapter.set("key1", { data: "value1", expiresAt: null });
    await adapter.set("key2", { data: "value2", expiresAt: null });

    await adapter.clear();

    expect(await adapter.get("key1")).toBeNull();
    expect(await adapter.get("key2")).toBeNull();
  });

  it("should handle expired entries", async () => {
    const key = "test-key";
    const expiredEntry = {
      data: "test-value",
      expiresAt: Date.now() - 1000, // Expired 1 second ago
    };

    await adapter.set(key, expiredEntry);
    const result = await adapter.get(key);

    expect(result).toBeNull();
    expect(await adapter.has(key)).toBe(false);
  });

  it("should return size of cache", () => {
    expect(adapter.size()).toBe(0);
  });

  describe("edge cases and potential bugs", () => {
    it("should exclude expired entries from size() by default", async () => {
      // size() should not count expired entries
      const expiredEntry = {
        data: "expired",
        expiresAt: Date.now() - 1000,
      };
      await adapter.set("expired-key", expiredEntry);

      // size() should return 0 for expired entries
      expect(adapter.size()).toBe(0);

      // get() correctly returns null because it's expired
      expect(await adapter.get("expired-key")).toBeNull();
    });

    it("should handle null data values", async () => {
      // Can we store null as data?
      const entry = {
        data: null,
        expiresAt: null,
      };
      await adapter.set("null-key", entry);
      const result = await adapter.get<null>("null-key");

      // This might fail if null is treated as "not found"
      expect(result).not.toBeNull();
      expect(result?.data).toBeNull();
    });

    it("should handle undefined data values", async () => {
      // Can we store undefined as data?
      const entry = {
        data: undefined,
        expiresAt: null,
      };
      await adapter.set("undefined-key", entry);
      const result = await adapter.get<undefined>("undefined-key");

      // This might fail if undefined is treated as "not found"
      expect(result).not.toBeNull();
      expect(result?.data).toBeUndefined();
    });

    it("should handle empty string keys", async () => {
      const entry = { data: "value", expiresAt: null };
      await adapter.set("", entry);
      const result = await adapter.get("");

      expect(result).toEqual(entry);
    });

    it("should handle expiration exactly at current time", async () => {
      // Edge case: expiresAt exactly equals Date.now()
      const now = Date.now();
      const entry = {
        data: "test",
        expiresAt: now,
      };
      await adapter.set("now-key", entry);

      // Small delay to ensure we're past the expiration
      await new Promise((resolve) => setTimeout(resolve, 1));

      const result = await adapter.get("now-key");
      // Should be expired because Date.now() > expiresAt
      expect(result).toBeNull();
    });

    it("should handle negative expiration timestamps", async () => {
      // What if expiresAt is negative?
      const entry = {
        data: "test",
        expiresAt: -1,
      };
      await adapter.set("negative-key", entry);
      const result = await adapter.get("negative-key");

      // Should be expired (Date.now() > -1)
      expect(result).toBeNull();
    });

    it("should handle very large expiration timestamps", async () => {
      // Very large TTL - potential overflow?
      const largeExpiration = Date.now() + Number.MAX_SAFE_INTEGER;
      const entry = {
        data: "test",
        expiresAt: largeExpiration,
      };
      await adapter.set("large-key", entry);
      const result = await adapter.get("large-key");

      // Should still work
      expect(result).toEqual(entry);
    });

    it("should handle concurrent get and set operations", async () => {
      // Race condition: what if get and set happen simultaneously?
      const entry1 = { data: "value1", expiresAt: null };
      const entry2 = { data: "value2", expiresAt: null };

      // Set and get concurrently
      await Promise.all([
        adapter.set("race-key", entry1),
        adapter.set("race-key", entry2),
        adapter.get("race-key"),
      ]);

      const result = await adapter.get("race-key");
      // Should have one of the values, but which one?
      expect(result).not.toBeNull();
    });

    it("should filter expired entries from size()", async () => {
      // Set some expired entries
      await adapter.set("expired1", { data: "1", expiresAt: Date.now() - 1000 });
      await adapter.set("expired2", { data: "2", expiresAt: Date.now() - 1000 });
      await adapter.set("valid", { data: "3", expiresAt: null });

      // size() should only count valid entries
      expect(adapter.size()).toBe(1);

      // Can optionally include expired entries
      expect(adapter.size({ includeExpired: true })).toBe(3);

      // Access expired entries to trigger cleanup
      await adapter.get("expired1");
      await adapter.get("expired2");

      // After cleanup, size should still be 1 (expired entries removed from map)
      expect(adapter.size()).toBe(1);
    });

    it("should handle has() on expired entries consistently with size()", async () => {
      const expiredEntry = {
        data: "expired",
        expiresAt: Date.now() - 1000,
      };
      await adapter.set("expired-has", expiredEntry);

      // size() should not count expired entries by default
      expect(adapter.size()).toBe(0);

      // But we can check the raw size including expired (before cleanup)
      expect(adapter.size({ includeExpired: true })).toBe(1);

      // has() should also return false for expired entries
      expect(await adapter.has("expired-has")).toBe(false);

      // After has(), the expired entry is cleaned up, size should still be 0
      expect(adapter.size()).toBe(0);
      expect(adapter.size({ includeExpired: true })).toBe(0); // Cleaned up by has()
    });

    it("should handle overwriting entries with different types", async () => {
      // Type safety issue: can we overwrite with different type?
      await adapter.set("type-key", { data: "string", expiresAt: null });
      await adapter.set("type-key", { data: 123, expiresAt: null });

      const result = await adapter.get<number>("type-key");
      expect(result?.data).toBe(123);
    });

    it("should handle zero expiration timestamp", async () => {
      // expiresAt = 0 (epoch)
      const entry = {
        data: "test",
        expiresAt: 0,
      };
      await adapter.set("zero-key", entry);
      const result = await adapter.get("zero-key");

      // Should be expired (Date.now() > 0)
      expect(result).toBeNull();
    });

    it("should prevent mutation of returned entry from affecting stored value", async () => {
      // Mutating the returned entry should not affect the stored value
      const originalData = { count: 1 };
      const entry = { data: originalData, expiresAt: null };

      await adapter.set("mutable-key", entry);
      const result = await adapter.get<{ count: number }>("mutable-key");

      // Mutate the returned data
      if (result) {
        result.data.count = 999;
      }

      // Get again - should still have original value because data was cloned
      const result2 = await adapter.get<{ count: number }>("mutable-key");
      expect(result2?.data.count).toBe(1); // Original value preserved
    });

    it("BUG: prototype pollution via __proto__ key", async () => {
      // Try to pollute the prototype via a malicious key
      const maliciousKey = "__proto__";
      const entry = { data: "malicious", expiresAt: null };

      await adapter.set(maliciousKey, entry);

      // Check if prototype was polluted
      // @ts-expect-error - checking for prototype pollution
      expect(Object.prototype.polluted).toBeUndefined();

      // Should still be able to retrieve the entry
      const result = await adapter.get(maliciousKey);
      expect(result?.data).toBe("malicious");
    });

    it("BUG: prototype pollution via constructor key", async () => {
      // Another prototype pollution vector
      const maliciousKey = "constructor";
      const entry = { data: "malicious", expiresAt: null };

      await adapter.set(maliciousKey, entry);

      // Check if prototype was polluted
      // @ts-expect-error - checking for prototype pollution
      expect(Object.prototype.polluted).toBeUndefined();

      const result = await adapter.get(maliciousKey);
      expect(result?.data).toBe("malicious");
    });

    it("should be consistent between size() and has() for expired entries", async () => {
      // Set an expired entry
      await adapter.set("expired-size", {
        data: "test",
        expiresAt: Date.now() - 1000,
      });

      // has() correctly returns false
      expect(await adapter.has("expired-size")).toBe(false);

      // size() should also exclude it (consistent behavior)
      expect(adapter.size()).toBe(0);
    });

    it("BUG: race condition between get and delete", async () => {
      // Set a value
      await adapter.set("race-delete", { data: "value", expiresAt: null });

      // Concurrently get and delete
      const [getResult, _deleteResult] = await Promise.all([
        adapter.get("race-delete"),
        adapter.delete("race-delete"),
      ]);

      // One of these should succeed, but the behavior is undefined
      // This test expects consistent behavior
      // If get() happens first, it should return the value
      // If delete() happens first, get() should return null
      // Current implementation might have race conditions
      expect(getResult === null || getResult?.data === "value").toBe(true);
    });

    it("BUG: expiration check race condition", async () => {
      // Set an entry that expires very soon
      const soonExpiration = Date.now() + 10; // 10ms from now
      await adapter.set("soon-expire", {
        data: "value",
        expiresAt: soonExpiration,
      });

      // Wait for it to expire
      await new Promise((resolve) => setTimeout(resolve, 15));

      // Concurrently check has() and get()
      const [hasResult, getResult] = await Promise.all([
        adapter.has("soon-expire"),
        adapter.get("soon-expire"),
      ]);

      // Both should agree that it's expired
      expect(hasResult).toBe(false);
      expect(getResult).toBeNull();

      // Size should reflect that it's been cleaned up
      expect(adapter.size()).toBe(0);
    });
  });
});
