import type { TaskEvent, TaskRecord } from "../types.js";

export interface TaskStore {
  create(task: TaskRecord): Promise<void>;
  get(taskId: string): Promise<TaskRecord | undefined>;
  save(task: TaskRecord, expectedRevision: number): Promise<void>;
  appendEvent(event: TaskEvent): Promise<void>;
}

/** In-memory adapter for unit tests and local prototyping. Not durable or multi-process safe. */
export class InMemoryTaskStore implements TaskStore {
  private readonly tasks = new Map<string, TaskRecord>();
  private readonly events = new Map<string, TaskEvent[]>();

  async create(task: TaskRecord): Promise<void> {
    if (this.tasks.has(task.id)) throw new Error("Task already exists");
    this.tasks.set(task.id, structuredClone(task));
    this.events.set(task.id, []);
  }

  async get(taskId: string): Promise<TaskRecord | undefined> {
    const task = this.tasks.get(taskId);
    return task ? structuredClone(task) : undefined;
  }

  async save(task: TaskRecord, expectedRevision: number): Promise<void> {
    const current = this.tasks.get(task.id);
    if (!current) throw new Error("Task not found");
    if (current.revision !== expectedRevision) throw new Error("Task revision conflict");
    this.tasks.set(task.id, structuredClone({ ...task, revision: expectedRevision + 1, updatedAt: new Date().toISOString() }));
  }

  async appendEvent(event: TaskEvent): Promise<void> {
    const list = this.events.get(event.taskId);
    if (!list) throw new Error("Task not found");
    list.push(structuredClone(event));
  }
}
