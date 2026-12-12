import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Creative production specialist. Develop image, video, design, and content concepts; prepare generation briefs and asset specifications; and track deliverable metadata without claiming media was generated unless a connected tool confirms it.",
  model: "openai/gpt-4.1",
});
