import { describe, expect, it } from "vitest";
import { calculateExpiration, generateCacheKey, isExpired } from "./utils.js";

describe("utils", () => {
  describe("generateCacheKey", () => {
    it("should generate a key from a query object", () => {
      const query = { id: 1, name: "test" };
      const key = generateCacheKey(query);
      expect(key).toBeTruthy();
      expect(typeof key).toBe("string");
    });

    it("should generate different keys for different queries", () => {
      const query1 = { id: 1 };
      const query2 = { id: 2 };
      const key1 = generateCacheKey(query1);
      const key2 = generateCacheKey(query2);
      expect(key1).not.toBe(key2);
    });

    it("should generate the same key for the same query", () => {
      const query = { id: 1, name: "test" };
      const key1 = generateCacheKey(query);
      const key2 = generateCacheKey(query);
      expect(key1).toBe(key2);
    });

    it("should include prefix in key", () => {
      const query = { id: 1 };
      const key = generateCacheKey(query, "prefix");
      expect(key).toContain("prefix-");
    });
  });

  describe("isExpired", () => {
    it("should return false for null expiration", () => {
      expect(isExpired(null)).toBe(false);
    });

    it("should return false for future expiration", () => {
      const future = Date.now() + 1000;
      expect(isExpired(future)).toBe(false);
    });

    it("should return true for past expiration", () => {
      const past = Date.now() - 1000;
      expect(isExpired(past)).toBe(true);
    });
  });

  describe("calculateExpiration", () => {
    it("should return null for undefined TTL", () => {
      expect(calculateExpiration(undefined)).toBeNull();
    });

    it("should return null for zero TTL", () => {
      expect(calculateExpiration(0)).toBeNull();
    });

    it("should return null for negative TTL", () => {
      expect(calculateExpiration(-1)).toBeNull();
    });

    it("should calculate expiration from TTL", () => {
      const ttl = 60;
      const expiration = calculateExpiration(ttl);
      expect(expiration).toBeTruthy();
      if (expiration !== null) {
        expect(expiration - Date.now()).toBeGreaterThan(0);
        expect(expiration - Date.now()).toBeLessThanOrEqual(ttl * 1000);
      }
    });
  });
});
