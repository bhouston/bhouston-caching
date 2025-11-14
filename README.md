# bhouston-caching

A flexible caching library with pluggable storage adapters. Supports multiple storage backends and adapter chaining.

## Features

- **Pluggable Adapters**: Use different storage backends (Memory, Firestore, GCS, etc.)
- **Adapter Chaining**: Chain multiple adapters together (e.g., memory cache first, then Firestore)
- **TypeScript Support**: Fully typed with TypeScript
- **Testable**: Easy to test with mock adapters
- **TTL Support**: Time-to-live expiration for cache entries
- **Automatic Expiration**: Expired entries are automatically cleaned up

## Installation

```bash
pnpm install bhouston-caching
```

## Usage

### Basic Usage with Memory Adapter

```typescript
import { Cache, MemoryAdapter } from "bhouston-caching";

const cache = new Cache({
  adapter: new MemoryAdapter(),
  defaultPrefix: "my-app",
  defaultTtlSeconds: 3600, // 1 hour
});

// Perform a cached lookup
const result = await cache.lookup({
  query: { userId: 123 },
  resolver: async (query) => {
    // Your expensive operation here
    return await fetchUserData(query.userId);
  },
  ttlSeconds: 1800, // 30 minutes for this specific query
});
```

### Using Firestore Adapter

```typescript
import { Cache, FirestoreAdapter } from "bhouston-caching";

const cache = new Cache({
  adapter: new FirestoreAdapter({
    projectId: "my-project-id",
    collectionName: "cache", // optional, defaults to "cache"
  }),
});
```

### Using GCS Adapter

```typescript
import { Cache, GCSAdapter } from "bhouston-caching";

const cache = new Cache({
  adapter: new GCSAdapter({
    projectId: "my-project-id",
    bucketName: "my-cache-bucket",
    keyPrefix: "cache", // optional prefix for all keys
  }),
});
```

### Chaining Adapters

Chain multiple adapters together for a multi-tier cache:

```typescript
import { Cache, MemoryAdapter, FirestoreAdapter, ChainedAdapter } from "bhouston-caching";

// Create a chained adapter: memory first, then Firestore
const chainedAdapter = new ChainedAdapter({
  adapters: [
    new MemoryAdapter(), // Fast, in-memory cache
    new FirestoreAdapter({ projectId: "my-project" }), // Persistent cache
  ],
});

const cache = new Cache({
  adapter: chainedAdapter,
});

// When you lookup a value:
// 1. It checks memory cache first
// 2. If not found, checks Firestore
// 3. If found in Firestore, it populates the memory cache for next time
// 4. If not found anywhere, calls the resolver and caches in both
```

### Direct Cache Operations

```typescript
// Check if a key exists
const exists = await cache.has({ userId: 123 });

// Get a value directly (without resolver)
const value = await cache.get({ userId: 123 });

// Set a value directly
await cache.set({ userId: 123 }, userData, 3600); // TTL in seconds

// Invalidate a cache entry
await cache.invalidate({ userId: 123 });

// Clear all cache entries
await cache.clear();
```

### Logging

The cache library supports pluggable logging. By default, no logging is performed (uses `NoOpLogger`). You can provide a custom logger or use the built-in `ConsoleLogger`:

```typescript
import { Cache, MemoryAdapter, ConsoleLogger, NoOpLogger } from "bhouston-caching";

// Use console logger for development
const cache = new Cache({
  adapter: new MemoryAdapter(),
  logger: new ConsoleLogger(),
});

// Or disable logging entirely (default)
const cache = new Cache({
  adapter: new MemoryAdapter(),
  logger: new NoOpLogger(), // or omit logger option
});

// Custom logger implementation
const customLogger = {
  log(event) {
    // Send to your logging service (e.g., Datadog, CloudWatch, etc.)
    myLoggingService.log({
      type: event.type,
      prefix: event.prefix,
      // ... other event properties
    });
  },
};

const cache = new Cache({
  adapter: new MemoryAdapter(),
  logger: customLogger,
});
```

The logger receives structured `CacheEvent` objects with the following types:
- `cache_hit` - Cache entry found
- `cache_miss` - Cache entry not found
- `cache_set` - Cache entry written
- `cache_skipped` - Cache write skipped (null/undefined value)
- `cache_invalidated` - Cache entry invalidated
- `cache_cleared` - All cache entries cleared

## API Reference

### `Cache`

Main cache class that provides high-level caching operations.

#### Constructor

```typescript
new Cache(options: {
  adapter: CacheAdapter;
  defaultPrefix?: string;
  defaultTtlSeconds?: number;
  defaultEnabled?: boolean;
  logger?: CacheLogger; // Optional logger (defaults to NoOpLogger)
})
```

#### Methods

- `lookup<T, Q>(options: CachedLookupOptions<T, Q>): Promise<T | null>`
- `get<T, Q>(query: Q, prefix?: string): Promise<T | null>`
- `set<T, Q>(query: Q, data: T, ttlSeconds?: number, prefix?: string): Promise<void>`
- `has<Q>(query: Q, prefix?: string): Promise<boolean>`
- `invalidate<Q>(query: Q, prefix?: string): Promise<void>`
- `clear(): Promise<void>`

### Adapters

#### `MemoryAdapter`

In-memory cache adapter. Fast but not persistent.

```typescript
new MemoryAdapter()
```

#### `FirestoreAdapter`

Google Cloud Firestore adapter.

```typescript
new FirestoreAdapter(options: {
  firestore?: Firestore; // Optional Firestore instance
  projectId?: string; // Required if firestore not provided
  collectionName?: string; // Optional, defaults to "cache"
})
```

#### `GCSAdapter`

Google Cloud Storage adapter. Stores cache entries as JSON files.

```typescript
new GCSAdapter(options: {
  storage?: Storage; // Optional Storage instance
  projectId?: string; // Required if storage not provided
  bucketName: string; // Required
  keyPrefix?: string; // Optional prefix for all keys
})
```

#### `ChainedAdapter`

Chains multiple adapters together.

```typescript
new ChainedAdapter(options: {
  adapters: CacheAdapter[]; // Array of adapters in priority order
})
```

### Creating Custom Adapters

You can create custom adapters by implementing the `CacheAdapter` interface:

```typescript
import type { CacheAdapter, CacheEntry } from "bhouston-caching";

class MyCustomAdapter implements CacheAdapter {
  async get<T>(key: string): Promise<CacheEntry<T> | null> {
    // Your implementation
  }

  async set<T>(key: string, entry: CacheEntry<T>): Promise<void> {
    // Your implementation
  }

  async delete(key: string): Promise<void> {
    // Your implementation
  }

  async has(key: string): Promise<boolean> {
    // Your implementation
  }

  async clear(): Promise<void> {
    // Your implementation
  }
}
```

### Creating Custom Loggers

You can create custom loggers by implementing the `CacheLogger` interface:

```typescript
import type { CacheLogger, CacheEvent, LogLevel } from "bhouston-caching";

class MyCustomLogger implements CacheLogger {
  log(event: CacheEvent, level: LogLevel = LogLevel.INFO): void {
    // Send to your logging service
    switch (event.type) {
      case "cache_hit":
        // Handle cache hit
        break;
      case "cache_miss":
        // Handle cache miss
        break;
      // ... handle other event types
    }
  }
}
```

Built-in loggers:
- `NoOpLogger` - Discards all logs (default)
- `ConsoleLogger` - Outputs logs to console with configurable log levels

## Development

```bash
# Install dependencies
pnpm install

# Run tests
pnpm test

# Build
pnpm build

# Type check and lint
pnpm check

# Format code
pnpm format
```

## License

ISC

