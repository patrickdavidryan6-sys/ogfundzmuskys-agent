# Task and Message Gateway Contract

This document defines the application-level contract for the MUSKY AI harness. It is intentionally provider-neutral; it does not claim that a production database, channel provider, or external sandbox has been configured.

## Task record

```ts
export type TaskStatus =
  | "queued"
  | "planning"
  | "running"
  | "waiting_approval"
  | "verifying"
  | "completed"
  | "failed"
  | "cancelled";

export type TaskRisk = "low" | "medium" | "high" | "critical";

export interface TaskStep {
  id: string;
  title: string;
  description: string;
  dependsOn: string[];
  assignedAgent?: "researcher" | "coder" | "creative" | "reviewer";
  status: "pending" | "running" | "completed" | "failed" | "skipped";
  attempt: number;
  resultRef?: string;
}

export interface TaskCheckpoint {
  completedStepIds: string[];
  summary: string;
  artifactRefs: string[];
  resumeFromStepId?: string;
  updatedAt: string;
}

export interface SuperAgentTask {
  id: string;
  tenantId: string;
  sessionId: string;
  parentTaskId?: string;
  goal: string;
  acceptanceCriteria: string[];
  risk: TaskRisk;
  status: TaskStatus;
  steps: TaskStep[];
  checkpoint?: TaskCheckpoint;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}
```

A persistence adapter must enforce tenant scoping, unique task IDs, monotonic versioning or optimistic concurrency, and idempotent checkpoint writes.

## Gateway message

```ts
export interface GatewayAttachment {
  id: string;
  mediaType: string;
  name?: string;
  storageRef: string;
}

export interface InboundGatewayMessage {
  channel: string;
  tenantId: string;
  conversationId: string;
  actorId: string;
  messageId: string;
  text: string;
  attachments: GatewayAttachment[];
  receivedAt: string;
}

export type GatewayCommand =
  | { type: "message"; payload: InboundGatewayMessage }
  | { type: "cancel"; tenantId: string; conversationId: string; actorId: string }
  | { type: "approve"; tenantId: string; taskId: string; actorId: string; approvalId: string }
  | { type: "reject"; tenantId: string; taskId: string; actorId: string; approvalId: string; reason?: string };
```

## Security requirements

1. Verify provider signatures and timestamps before accepting webhooks.
2. Enforce tenant, conversation, and actor authorization on every operation.
3. Deduplicate inbound messages using `(channel, messageId)`.
4. Map a conversation to one durable Eve session; never accept a client-supplied session ID without authorization.
5. Treat attachments as untrusted; scan and constrain size/type before processing.
6. Apply per-tenant rate limits and task budgets.
7. Record an audit event for approvals, external tool writes, cancellation, and delivery.
8. Redact bearer tokens, API keys, cookies, and sensitive data from logs.
9. Reconnect streams using the Eve session event cursor, not by creating a new session.
10. Require fresh approval for consequential side effects; bind approvals to a specific action payload and expiry.

## Delivery semantics

Inbound webhook handling should acknowledge accepted work quickly (HTTP 202), then process asynchronously using the durable session/workflow runtime. Outbound adapters must use upstream idempotency support or a durable outbox to prevent duplicate sends after retries. A delivery timeout is an unknown result, not proof that delivery failed.
