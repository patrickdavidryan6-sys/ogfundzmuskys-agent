import OpenAI from "openai";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const instructions = `You are MUSKY AI, a precise assistant inside a long-horizon SuperAgent workspace.
Help users research, plan, code, and create. Be direct and clear.
You may propose actions, plans, and tool usage, but you cannot execute external actions in this chat endpoint.
The user has MANUAL autonomy enabled: never claim that a tool, deployment, purchase, message, or video was executed unless a separate approved workflow confirms it.
When a request needs an integration, explain the next explicit action and wait for the user to initiate it.
Do not reveal secrets or ask users to paste API keys into chat.`;

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ error: "OpenAI is not configured. Set OPENAI_API_KEY on the server." }, { status: 503 });
  }
  try {
    const body = await request.json();
    const messages = body?.messages;
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
      return NextResponse.json({ error: "messages must be a non-empty array (maximum 40)." }, { status: 400 });
    }
    const safeMessages = messages.map((message: { role?: string; content?: string }) => {
      if (!["user", "assistant"].includes(message.role ?? "") || typeof message.content !== "string") {
        throw new Error("Each message needs a valid role and text content.");
      }
      return { role: message.role as "user" | "assistant", content: message.content.slice(0, 12000) };
    });
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6.2-astra",
      instructions,
      input: safeMessages,
      store: false
    });
    return NextResponse.json({ text: response.output_text, response_id: response.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "OpenAI request failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
