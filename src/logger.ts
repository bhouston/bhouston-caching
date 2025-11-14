/**
 * Log levels for cache operations.
 */
export enum LogLevel {
  DEBUG = "debug",
  INFO = "info",
  WARN = "warn",
  ERROR = "error",
}

/**
 * Cache event types for structured logging.
 */
export type CacheEvent =
  | {
      type: "cache_hit";
      prefix: string;
      cacheQueryTime: number;
      totalTime: number;
    }
  | {
      type: "cache_miss";
      prefix: string;
      cacheQueryTime: number;
      totalTime: number;
    }
  | {
      type: "cache_set";
      prefix: string;
      resolverTime: number;
      cacheWriteTime: number;
      totalTime: number;
    }
  | {
      type: "cache_skipped";
      prefix: string;
      resolverTime: number;
      totalTime: number;
    }
  | {
      type: "cache_invalidated";
      prefix: string;
      key: string;
    }
  | {
      type: "cache_cleared";
    };

/**
 * Logger interface for cache operations.
 * Implement this interface to provide custom logging behavior.
 */
export interface CacheLogger {
  /**
   * Log a cache event.
   * @param event - The cache event to log
   * @param level - The log level (defaults to INFO)
   */
  log(event: CacheEvent, level?: LogLevel): void;
}

/**
 * No-op logger that discards all log messages.
 * Useful for production environments where logging is not needed.
 */
export class NoOpLogger implements CacheLogger {
  log(_event: CacheEvent, _level?: LogLevel): void {
    // Intentionally empty - discards all logs
  }
}

/**
 * Console logger that outputs cache events to the console.
 * Useful for development and debugging.
 */
export class ConsoleLogger implements CacheLogger {
  log(event: CacheEvent, level: LogLevel = LogLevel.INFO): void {
    const message = this.formatEvent(event);
    const method = this.getConsoleMethod(level);
    method(message);
  }

  private formatEvent(event: CacheEvent): string {
    switch (event.type) {
      case "cache_hit":
        return `Cache hit: ${event.prefix}, Cache query: ${event.cacheQueryTime}ms, Total: ${event.totalTime}ms`;
      case "cache_miss":
        return `Cache miss: ${event.prefix}, Cache query: ${event.cacheQueryTime}ms, Total: ${event.totalTime}ms`;
      case "cache_set":
        return `Cache set: ${event.prefix}, Resolver: ${event.resolverTime}ms, Cache write: ${event.cacheWriteTime}ms, Total: ${event.totalTime}ms`;
      case "cache_skipped":
        return `Cache skipped: ${event.prefix}, Resolver: ${event.resolverTime}ms, Total: ${event.totalTime}ms`;
      case "cache_invalidated":
        return `Cache invalidated: ${event.prefix}, key: ${event.key}`;
      case "cache_cleared":
        return "Cache cleared";
    }
  }

  private getConsoleMethod(level: LogLevel): typeof console.log {
    switch (level) {
      case LogLevel.DEBUG:
        return console.debug;
      case LogLevel.INFO:
        return console.info;
      case LogLevel.WARN:
        return console.warn;
      case LogLevel.ERROR:
        return console.error;
      default:
        return console.log;
    }
  }
}
