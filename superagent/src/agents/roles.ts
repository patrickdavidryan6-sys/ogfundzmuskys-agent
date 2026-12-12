import type { AgentRole, RiskLevel } from "../types.js";

export interface AgentRoleContract {
  role: AgentRole;
  objective: string;
  allowedTools: string[];
  mustReturn: string[];
  riskCeiling: RiskLevel;
}
export const AGENT_ROLES: Record<Exclude<AgentRole, "orchestrator">, AgentRoleContract> = {
  researcher: {
    role: "researcher",
    objective: "Research questions and return verifiable findings with source provenance.",
    allowedTools: ["web.search", "web.open", "files.read"],
    mustReturn: ["findings", "sources", "uncertainties"], riskCeiling: "medium",
  },
  engineer: {
    role: "engineer",
    objective: "Implement scoped changes in an isolated workspace and verify with tests.",
    allowedTools: ["repo.read", "repo.patch", "sandbox.execute", "tests.run"],
    mustReturn: ["changedFiles", "tests", "risks"], riskCeiling: "high",
  },
  creator: {
    role: "creator",
    objective: "Produce creative assets using approved generation and editing providers.",
    allowedTools: ["media.generate", "media.edit", "artifact.write"],
    mustReturn: ["artifacts", "provider", "limitations"], riskCeiling: "medium",
  },
  reviewer: {
    role: "reviewer",
    objective: "Independently assess outputs against criteria, security policy, and test evidence.",
    allowedTools: ["repo.read", "tests.run", "artifact.read"],
    mustReturn: ["verdict", "issues", "evidence"], riskCeiling: "medium",
  },
};