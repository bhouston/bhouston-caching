import { Firestore, Timestamp } from "@google-cloud/firestore";
import type { CacheAdapter, CacheEntry } from "../types.js";
import { isExpired } from "../utils.js";

export interface FirestoreAdapterOptions {
  /** Firestore instance. If not provided, a new instance will be created. */
  firestore?: Firestore;
  /** Project ID for Firestore. Required if firestore is not provided. */
  projectId?: string;
  /** Collection name for cache entries. Defaults to 'cache'. */
  collectionName?: string;
}

/**
 * Firestore cache adapter.
 * Stores cache entries in Google Cloud Firestore.
 */
export class FirestoreAdapter implements CacheAdapter {
  private firestore: Firestore;
  private collectionName: string;

  constructor(options: FirestoreAdapterOptions = {}) {
    if (options.firestore) {
      this.firestore = options.firestore;
    } else if (options.projectId) {
      this.firestore = new Firestore({
        projectId: options.projectId,
      });
    } else {
      throw new Error("FirestoreAdapter requires either firestore instance or projectId");
    }
    this.collectionName = options.collectionName || "cache";
  }

  async get<T>(key: string): Promise<CacheEntry<T> | null> {
    const docRef = this.firestore.collection(this.collectionName).doc(key);
    const docSnapshot = await docRef.get();

    if (!docSnapshot.exists) {
      return null;
    }

    const data = docSnapshot.data();
    if (!data) {
      return null;
    }

    // Convert Firestore Timestamp to milliseconds
    const expiresAt =
      data.expiresAt instanceof Timestamp
        ? data.expiresAt.toMillis()
        : data.expiresAt === null
          ? null
          : typeof data.expiresAt === "number"
            ? data.expiresAt
            : null;

    const entry: CacheEntry<T> = {
      data: data.data as T,
      expiresAt,
    };

    if (isExpired(entry.expiresAt)) {
      await this.delete(key);
      return null;
    }

    return entry;
  }

  async set<T>(key: string, entry: CacheEntry<T>): Promise<void> {
    const docRef = this.firestore.collection(this.collectionName).doc(key);

    // Convert milliseconds to Firestore Timestamp
    const expiresAt = entry.expiresAt === null ? null : Timestamp.fromMillis(entry.expiresAt);

    await docRef.set({
      data: entry.data,
      expiresAt,
    });
  }

  async delete(key: string): Promise<void> {
    const docRef = this.firestore.collection(this.collectionName).doc(key);
    await docRef.delete();
  }

  async has(key: string): Promise<boolean> {
    const entry = await this.get(key);
    return entry !== null;
  }

  async clear(): Promise<void> {
    const collectionRef = this.firestore.collection(this.collectionName);
    const snapshot = await collectionRef.get();

    const batch = this.firestore.batch();
    for (const doc of snapshot.docs) {
      batch.delete(doc.ref);
    }

    await batch.commit();
  }
}
