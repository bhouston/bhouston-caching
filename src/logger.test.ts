import { describe, expect, it, vi } from "vitest";
import { MemoryAdapter } from "./adapters/memoryAdapter.js";
import { Cache } from "./cache.js";
import { type CacheEvent, ConsoleLogger, LogLevel, NoOpLogger } from "./logger.js";

describe("Logger", () => {
  describe("NoOpLogger", () => {
    it("should not output anything", () => {
      const logger = new NoOpLogger();
      const consoleSpy = vi.spyOn(console, "log");

      logger.log({
        type: "cache_hit",
        prefix: "test",
        cacheQueryTime: 1,
        totalTime: 2,
      });

      expect(consoleSpy).not.toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe("ConsoleLogger", () => {
    it("should log cache events to console", () => {
      const logger = new ConsoleLogger();
      const consoleSpy = vi.spyOn(console, "info").mockImplementation(() => {});

      logger.log({
        type: "cache_hit",
        prefix: "test",
        cacheQueryTime: 1,
        totalTime: 2,
      });

      expect(consoleSpy).toHaveBeenCalledWith("Cache hit: test, Cache query: 1ms, Total: 2ms");

      consoleSpy.mockRestore();
    });

    it("should use appropriate log level methods", () => {
      const logger = new ConsoleLogger();
      const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      logger.log(
        {
          type: "cache_miss",
          prefix: "test",
          cacheQueryTime: 1,
          totalTime: 2,
        },
        LogLevel.DEBUG,
      );
      expect(debugSpy).toHaveBeenCalled();

      logger.log(
        {
          type: "cache_set",
          prefix: "test",
          resolverTime: 1,
          cacheWriteTime: 2,
          totalTime: 3,
        },
        LogLevel.WARN,
      );
      expect(warnSpy).toHaveBeenCalled();

      logger.log(
        {
          type: "cache_invalidated",
          prefix: "test",
          key: "key",
        },
        LogLevel.ERROR,
      );
      expect(errorSpy).toHaveBeenCalled();

      debugSpy.mockRestore();
      warnSpy.mockRestore();
      errorSpy.mockRestore();
    });
  });

  describe("Custom Logger", () => {
    it("should allow custom logger implementation", async () => {
      const loggedEvents: CacheEvent[] = [];
      const customLogger = {
        log(event: CacheEvent) {
          loggedEvents.push(event);
        },
      };

      const cache = new Cache({
        adapter: new MemoryAdapter(),
        logger: customLogger,
      });

      const query = { id: 1 };
      const resolver = vi.fn().mockResolvedValue("value");

      await cache.lookup({ query, resolver });
      await cache.lookup({ query, resolver });
      await cache.invalidate(query);
      await cache.clear();

      expect(loggedEvents.length).toBeGreaterThan(0);
      expect(loggedEvents.some((e) => e.type === "cache_miss")).toBe(true);
      expect(loggedEvents.some((e) => e.type === "cache_hit")).toBe(true);
      expect(loggedEvents.some((e) => e.type === "cache_set")).toBe(true);
      expect(loggedEvents.some((e) => e.type === "cache_invalidated")).toBe(true);
      expect(loggedEvents.some((e) => e.type === "cache_cleared")).toBe(true);
    });
  });
});
