import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { environment } from "../sandbox";

export default defineTool({
  description:
    "Run one bounded shell command inside the current MUSKY AI isolated sandbox. Every invocation requires explicit user approval. Network egress is denied by default. Use this for repository inspection, tests, builds, and code execution; never use host shell execution.",
  inputSchema: z.object({
    command: z.string().min(1).max(2000),
    purpose: z.string().min(1).max(300),
  }),
  approval: {
    request: always(),
    prompt: ({ input }) =>
      `Approve sandbox command for: ${input.purpose}\n\n${input.command}`,
  },
  async execute({ command, purpose }, ctx) {
    const sandbox = await ctx.getSandbox(environment);
    const result = await sandbox.run({ command });

    return {
      purpose,
      exitCode: result.exitCode,
      stdout: result.stdout.slice(0, 12000),
      stderr: result.stderr.slice(0, 12000),
      succeeded: result.exitCode === 0,
    };
  },
});
