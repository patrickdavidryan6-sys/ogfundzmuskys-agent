import type { ApprovalStatus, RiskLevel, ToolCapability } from "./types.js";

const ALWAYS_APPROVAL = new Set(["deploy.production", "message.external", "data.delete", "account.change", "payment.create"]);

export function approvalForTool(tool: ToolCapability, principalScopes: string[]): ApprovalStatus {
  const authorized = tool.scopes.every((scope) => principalScopes.includes(scope));
  if (!authorized) throw new Error(`Principal lacks required scope for tool: ${tool.name}`);
  return tool.requiresApproval || ALWAYS_APPROVAL.has(tool.name) || tool.risk === "critical"
    ? "pending"
    : "not_required";
}

export function canTransition(from: string, to: string): boolean {
  const transitions: Record<string, string[]> = {
    queued: ["planning", "cancelled"],
    planning: ["running", "failed", "cancelled"],
    running: ["waiting_approval", "verifying", "failed", "cancelled"],
    waiting_approval: ["running", "failed", "cancelled"],
    verifying: ["completed", "running", "failed", "cancelled"],
    completed: [], failed: [], cancelled: [],
  };
  return transitions[from]?.includes(to) ?? false;
}

export function assertBudget(input: { elapsedMs: number; maxDurationMs: number; steps: number; maxSteps: number; }): void {
  if (input.elapsedMs > input.maxDurationMs) throw new Error("Task duration budget exceeded");
  if (input.steps > input.maxSteps) throw new Error("Task step budget exceeded");
}
