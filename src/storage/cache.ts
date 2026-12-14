interface Entry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Best-effort process cache. On serverless hosting it can reduce repeated
 * calls in a warm function, but it is not shared or durable across instances.
 */
export class MemoryCache {
  private readonly entries = new Map<string, Entry<unknown>>();
  private readonly pending = new Map<string, Promise<unknown>>();

  get<T>(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlSeconds: number): void {
    this.entries.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async remember<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== undefined) return cached;

    const inProgress = this.pending.get(key) as Promise<T> | undefined;
    if (inProgress) return inProgress;

    const request = load()
      .then((value) => {
        this.set(key, value, ttlSeconds);
        return value;
      })
      .finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }
}

export const cache = new MemoryCache();
