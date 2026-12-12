export type RunStatus =
  | "queued"
  | "planning"
  | "running"
  | "waiting_approval"
  | "waiting_input"
  | "completed"
  | "failed"
  | "cancelled";

export type TaskStatus =
  | "blocked"
  | "ready"
  | "leased"
  | "running"
  | "waiting_approval"
  | "completed"
  | "failed"
  | "cancelled";

export interface RunBudget {
  maxWallClockSeconds: number;
  maxModelTokens: number;
  maxToolCalls: number;
  maxConcurrentTasks: number;
  maxSpendUsd?: number;
}

export interface RunRequest {
  intent: string;
  projectId?: string;
  idempotencyKey: string;
  budget: RunBudget;
}

export interface RunSnapshot {
  id: string;
  ownerId: string;
  intent: string;
  status: RunStatus;
  checkpointVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskSpec {
  id: string;
  runId: string;
  title: string;
  role: "planner" | "researcher" | "coder" | "creative" | "reviewer";
  dependsOn: string[];
  acceptanceCriteria: string[];
  status: TaskStatus;
}

export type RunEventType =
  | "run.created"
  | "run.status_changed"
  | "task.created"
  | "task.started"
  | "task.completed"
  | "task.failed"
  | "tool.called"
  | "approval.requested"
  | "approval.resolved"
  | "checkpoint.saved"
  | "artifact.created";

export interface RunEvent {
  id: string;
  runId: string;
  taskId?: string;
  type: RunEventType;
  occurredAt: string;
  payload: Record<string, unknown>;
}
