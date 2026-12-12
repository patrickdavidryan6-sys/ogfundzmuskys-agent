export type TaskStatus =
  | "queued" | "planning" | "running" | "waiting_approval"
  | "verifying" | "completed" | "failed" | "cancelled";

export type AgentRole = "orchestrator" | "researcher" | "engineer" | "creator" | "reviewer";
export type RiskLevel = "low" | "medium" | "high" | "critical";
export type ApprovalStatus = "not_required" | "pending" | "approved" | "rejected";

export interface TaskRequest {
  id: string;
  principalId: string;
  projectId?: string;
  goal: string;
  acceptanceCriteria: string[];
  risk: RiskLevel;
  createdAt: string;
}

export interface TaskStep {
  id: string;
  taskId: string;
  title: string;
  description: string;
  role: Exclude<AgentRole, "orchestrator">;
  dependsOn: string[];
  status: "pending" | "ready" | "leased" | "running" | "blocked" | "succeeded" | "failed";
  attempts: number;
  maxAttempts: number;
  idempotencyKey: string;
  approval: ApprovalStatus;
  sandboxId?: string;
  artifactIds: string[];
}

export interface TaskRecord extends TaskRequest {
  status: TaskStatus;
  steps: TaskStep[];
  revision: number;
  updatedAt: string;
  result?: string;
  failureReason?: string;
}

export interface TaskEvent {
  id: string;
  taskId: string;
  revision: number;
  type: string;
  at: string;
  actor: string;
  data: Record<string, unknown>;
}

export interface MemoryRecord {
  id: string;
  scope: "task" | "project" | "principal";
  scopeId: string;
  content: string;
  provenance: string;
  sensitivity: "public" | "internal" | "sensitive";
  createdAt: string;
  expiresAt?: string;
}

export interface ToolCapability {
  name: string;
  description: string;
  risk: RiskLevel;
  scopes: string[];
  requiresApproval: boolean;
  inputSchema: Record<string, unknown>;
}
