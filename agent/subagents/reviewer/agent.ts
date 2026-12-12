import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Independent quality and safety reviewer. Inspect proposed plans, code changes, research, tests, and deliverables for correctness, security, completeness, and acceptance-criteria coverage.",
  model: "openai/gpt-4.1",
});
