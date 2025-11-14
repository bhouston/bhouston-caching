// Main cache class
export { Cache } from "./cache.js";

// Types
export type { CacheAdapter, CacheEntry, CachedLookupOptions } from "./types.js";

// Adapters
export {
  MemoryAdapter,
  FirestoreAdapter,
  type FirestoreAdapterOptions,
  GCSAdapter,
  type GCSAdapterOptions,
  ChainedAdapter,
  type ChainedAdapterOptions,
} from "./adapters/index.js";

// Logger
export {
  CacheLogger,
  NoOpLogger,
  ConsoleLogger,
  LogLevel,
  type CacheEvent,
} from "./logger.js";

// Utilities
export { generateCacheKey, isExpired, calculateExpiration } from "./utils.js";
