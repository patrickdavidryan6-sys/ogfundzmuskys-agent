import { z } from "zod";

export const InboundMessageSchema = z.object({
  provider: z.string().min(1).max(80),
  providerEventId: z.string().min(1).max(200),
  principalId: z.string().min(1).max(200),
  conversationId: z.string().max(200).optional(),
  text: z.string().min(1).max(20_000),
  receivedAt: z.string().datetime(),
});

export type InboundMessage = z.infer<typeof InboundMessageSchema>;

export interface GatewayAuthenticator {
  verify(headers: Headers, rawBody: string): Promise<boolean>;
}

export interface EventDeduplicator {
  seen(provider: string, eventId: string): Promise<boolean>;
  mark(provider: string, eventId: string): Promise<void>;
}

/** Authentication and durable deduplication must happen before enqueueing. */
export async function normalizeInboundMessage(
  request: Request,
  authenticator: GatewayAuthenticator,
): Promise<InboundMessage> {
  const raw = await request.text();
  if (!(await authenticator.verify(request.headers, raw))) throw new Error("Invalid gateway signature");
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error("Malformed JSON payload"); }
  return InboundMessageSchema.parse(parsed);
}
