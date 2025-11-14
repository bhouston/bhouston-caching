import { Storage } from "@google-cloud/storage";
import type { CacheAdapter, CacheEntry } from "../types.js";
import { isExpired } from "../utils.js";

export interface GCSAdapterOptions {
  /** Storage instance. If not provided, a new instance will be created. */
  storage?: Storage;
  /** Project ID for GCS. Required if storage is not provided. */
  projectId?: string;
  /** Bucket name for cache entries. */
  bucketName: string;
  /** Optional prefix for all cache keys. */
  keyPrefix?: string;
}

/**
 * Google Cloud Storage cache adapter.
 * Stores cache entries as JSON files in GCS, using the cache key as the filename.
 */
export class GCSAdapter implements CacheAdapter {
  private storage: Storage;
  private bucketName: string;
  private keyPrefix: string;

  constructor(options: GCSAdapterOptions) {
    if (options.storage) {
      this.storage = options.storage;
    } else if (options.projectId) {
      this.storage = new Storage({
        projectId: options.projectId,
      });
    } else {
      throw new Error("GCSAdapter requires either storage instance or projectId");
    }

    if (!options.bucketName) {
      throw new Error("GCSAdapter requires bucketName");
    }

    this.bucketName = options.bucketName;
    this.keyPrefix = options.keyPrefix || "";
  }

  private getFileName(key: string): string {
    return this.keyPrefix ? `${this.keyPrefix}/${key}` : key;
  }

  async get<T>(key: string): Promise<CacheEntry<T> | null> {
    const bucket = this.storage.bucket(this.bucketName);
    const file = bucket.file(this.getFileName(key));

    try {
      const [exists] = await file.exists();
      if (!exists) {
        return null;
      }

      const [contents] = await file.download();
      const data = JSON.parse(contents.toString("utf-8")) as CacheEntry<T>;

      if (isExpired(data.expiresAt)) {
        await this.delete(key);
        return null;
      }

      return data;
    } catch (error) {
      // If file doesn't exist or other error, return null
      if ((error as { code?: number }).code === 404) {
        return null;
      }
      throw error;
    }
  }

  async set<T>(key: string, entry: CacheEntry<T>): Promise<void> {
    const bucket = this.storage.bucket(this.bucketName);
    const file = bucket.file(this.getFileName(key));

    const contents = JSON.stringify(entry);
    await file.save(contents, {
      contentType: "application/json",
      metadata: {
        cacheKey: key,
      },
    });
  }

  async delete(key: string): Promise<void> {
    const bucket = this.storage.bucket(this.bucketName);
    const file = bucket.file(this.getFileName(key));

    try {
      await file.delete();
    } catch (error) {
      // Ignore 404 errors (file doesn't exist)
      if ((error as { code?: number }).code !== 404) {
        throw error;
      }
    }
  }

  async has(key: string): Promise<boolean> {
    const entry = await this.get(key);
    return entry !== null;
  }

  async clear(): Promise<void> {
    const bucket = this.storage.bucket(this.bucketName);
    const prefix = this.keyPrefix ? `${this.keyPrefix}/` : "";

    const [files] = await bucket.getFiles({ prefix });

    await Promise.all(files.map((file) => file.delete()));
  }
}
