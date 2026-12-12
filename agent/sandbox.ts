import { DefaultSandbox, defineSandbox } from "eve/sandbox";

// Hybrid runtime selection:
// - Vercel deployments use Vercel Sandbox.
// - Local development with a running Docker daemon uses Docker.
// - eve dev/eval without Docker uses just-bash for development only.
// Production builds do not silently fall back to an unisolated host shell.
export const environment = DefaultSandbox.environment({
  idleTimeoutMs: 10 * 60 * 1000,
});

export default defineSandbox(() =>
  // Deny network egress by default. Add narrowly scoped allow rules only
  // when a specific task requires them and the user approves that capability.
  environment.open({ networkPolicy: "deny-all" }),
);
