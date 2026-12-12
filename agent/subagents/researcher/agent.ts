import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Research specialist. Gather and compare evidence, inspect technical documentation, identify source quality, and return a concise evidence-backed brief with citations, uncertainties, and open questions.",
  model: "openai/gpt-4.1",
});
