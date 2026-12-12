export type RiskLevel = "read" | "write" | "external_side_effect";

export interface ToolDefinition<Input = unknown, Output = unknown> {
  name: string;
  description: string;
  risk: RiskLevel;
  inputSchema: unknown;
  timeoutMs: number;
  execute(input: Input, context: ToolExecutionContext): Promise<Output>;
}

export interface ToolExecutionContext {
  runId: string;
  taskId: string;
  actorId: string;
  grantedTools: ReadonlySet<string>;
  approvedActionIds: ReadonlySet<string>;
  signal: AbortSignal;
}

export interface ApprovalRequest {
  id: string;
  runId: string;
  taskId: string;
  action: string;
  target: string;
  contentHash: string;
  expiresAt: string;
}

export function assertToolGranted(
  toolName: string,
  context: ToolExecutionContext,
): void {
  if (!context.grantedTools.has(toolName)) {
    throw new Error(`Tool is not granted to this run: ${toolName}`);
  }
}

export function assertApproved(
  approvalId: string,
  context: ToolExecutionContext,
): void {
  if (!context.approvedActionIds.has(approvalId)) {
    throw new Error("This action requires explicit human approval.");
  }
}
