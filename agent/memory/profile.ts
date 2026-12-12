import { defineMemory } from "eve/memory";
import { fileMemory } from "eve/memory/file";

// Memory is isolated by authenticated tenant + principal.
// Anonymous sessions receive no memory; identity is never inferred from model input.
export default defineMemory({
  description:
    "Remember only stable, non-sensitive user preferences and project context explicitly useful in future sessions. Never store credentials, payment data, secrets, or sensitive personal data.",
  provider: fileMemory(),
  scope(ctx) {
    const principal = ctx.session.auth.current;
    const tenantId = principal?.attributes.tenantId;

    if (
      principal?.principalType !== "user" ||
      typeof principal.principalId !== "string" ||
      typeof tenantId !== "string"
    ) {
      return null;
    }

    return [tenantId, principal.principalId];
  },
});
