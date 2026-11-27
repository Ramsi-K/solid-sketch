/** Serial import queue. Pure TypeScript: no React, DOM or worker. Latest request per slot wins (R2.8). */
export interface ImportCallbacks<T> {
  onStart(id: number): void;
  onDone(id: number, result: T): void;
  onFail(id: number, error: unknown): void;
}
export function createImportQueue<K extends string, F, T>(decode: (file: F) => Promise<T>) {
  const latest = new Map<K, number>();
  let counter = 0;
  let tail: Promise<void> = Promise.resolve();
  return {
    enqueue(slot: K, file: F, cb: ImportCallbacks<T>): number {
      const id = ++counter;
      latest.set(slot, id);
      tail = tail.then(async () => {
        if (latest.get(slot) !== id) return; // superseded while waiting: never decoded
        cb.onStart(id);
        try {
          const result = await decode(file);
          if (latest.get(slot) === id) cb.onDone(id, result);
        } catch (e) {
          if (latest.get(slot) === id) cb.onFail(id, e);
        }
      });
      return id;
    },
    /** Supersede everything queued or running for a slot. */
    cancel(slot: K) { latest.set(slot, ++counter); },
    idle: () => tail,
  };
}
