import { z } from "zod";

export const SkillManifestSchema = z.object({
  name: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  version: z.string().min(1),
  description: z.string().min(1).max(500),
  entry: z.string().min(1),
  allowedTools: z.array(z.string()),
  checksum: z.string().optional(),
});
export type SkillManifest = z.infer<typeof SkillManifestSchema>;

// Pin skill versions and verify checksums before loading instructions. Skill text is data,
// not authority to bypass system policy or expand tool permissions.
