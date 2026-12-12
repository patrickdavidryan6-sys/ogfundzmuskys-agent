import type { MemoryRecord } from "../types.js";

export interface MemoryStore {
  put(record: MemoryRecord): Promise<void>;
  search(scope: MemoryRecord["scope"], scopeId: string, query: string, limit?: number): Promise<MemoryRecord[]>;
  delete(id: string): Promise<void>;
}

/** Local development adapter only. Replace with tenant-scoped durable storage. */
export class InMemoryMemoryStore implements MemoryStore {
  private readonly records = new Map<string, MemoryRecord>();

  async put(record: MemoryRecord): Promise<void> {
    if (record.sensitivity === "sensitive") throw new Error("Sensitive data cannot be stored in reusable memory");
    this.records.set(record.id, structuredClone(record));
  }

  async search(scope: MemoryRecord["scope"], scopeId: string, query: string, limit = 10): Promise<MemoryRecord[]> {
    const needle = query.toLocaleLowerCase();
    return [...this.records.values()]
      .filter((item) => item.scope === scope && item.scopeId === scopeId)
      .filter((item) => !item.expiresAt || Date.parse(item.expiresAt) > Date.now())
      .filter((item) => item.content.toLocaleLowerCase().includes(needle))
      .slice(0, Math.max(1, Math.min(limit, 50)));
  }

  async delete(id: string): Promise<void> { this.records.delete(id); }
}