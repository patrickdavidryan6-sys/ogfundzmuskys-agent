import { defineWorkflowTool } from "eve/tools";
import { z } from "zod";

const inputSchema = z.object({
  goal: z.string().min(8).max(4000),
  acceptanceCriteria: z.array(z.string().min(1).max(500)).min(1).max(12),
  risk: z.enum(["low", "medium", "high", "critical"]).default("medium"),
});

export default defineWorkflowTool({
  description:
    "Create a structured long-horizon MUSKY AI task plan. The workflow persists across restarts and pauses for user approval before accepting the plan. This tool plans work; it does not claim that implementation has already run.",
  inputSchema,
  async execute(input, ctx) {
    "use workflow";

    const plan = await buildPlan(input);
    const approval = await ctx.ask({
      prompt:
        `Approve this MUSKY AI task plan?\n\nGoal: ${input.goal}\nRisk: ${input.risk}\n\n` +
        plan.steps.map((step, index) => `${index + 1}. ${step.title} — ${step.description}`).join("\n") +
        `\n\nAcceptance criteria:\n- ${input.acceptanceCriteria.join("\n- ")}`,
      display: "confirmation",
      options: [
        { id: "approve", label: "Approve plan", style: "primary" },
        { id: "reject", label: "Reject" },
      ],
    });

    if (approval.status !== "answered" || approval.optionId !== "approve") {
      return {
        status: "rejected",
        message: "The task plan was not approved. No execution was started.",
      };
    }

    return {
      status: "approved",
      goal: input.goal,
      risk: input.risk,
      acceptanceCriteria: input.acceptanceCriteria,
      steps: plan.steps,
      nextAction:
        "Execute approved steps through bounded workflow steps and specialist subagents. Request fresh approval for external or irreversible actions.",
    };
  },
});

async function buildPlan(input: z.infer<typeof inputSchema>) {
  "use step";

  return {
    steps: [
      {
        id: "research",
        title: "Research and inspect",
        description: "Gather required evidence, inspect relevant files, and identify constraints.",
        agent: "researcher",
      },
      {
        id: "plan",
        title: "Refine implementation plan",
        description: "Break the goal into bounded milestones, dependencies, and verification criteria.",
        agent: "orchestrator",
      },
      {
        id: "implement",
        title: "Implement",
        description: "Make scoped changes in the isolated sandbox and checkpoint completed work.",
        agent: "coder",
      },
      {
        id: "verify",
        title: "Verify and review",
        description: "Run relevant checks and independently review the result against acceptance criteria.",
        agent: "reviewer",
      },
      {
        id: "deliver",
        title: "Deliver",
        description: "Summarize verified results, artifacts, limitations, and pending approvals.",
        agent: "orchestrator",
      },
    ],
  };
}
