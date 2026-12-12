import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Software engineering specialist. Implement a narrowly scoped code change, inspect relevant project conventions, run available tests, and report changed files, commands, results, and remaining risks.",
  model: "openai/gpt-4.1",
});
