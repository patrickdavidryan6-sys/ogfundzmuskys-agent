export interface SandboxLimits {
  cpuMillis: number;
  memoryMb: number;
  wallTimeMs: number;
  diskMb: number;
  network: "disabled" | "allowlist";
  allowedHosts?: string[];
}

export interface SandboxCommand {
  argv: string[];
  cwd: string;
  env?: Record<string, string>;
  stdin?: string;
}

export interface SandboxResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  artifactIds: string[];
}

export interface SandboxAdapter {
  create(taskId: string, limits: SandboxLimits): Promise<{ id: string }>;
  execute(sandboxId: string, command: SandboxCommand): Promise<SandboxResult>;
  snapshot(sandboxId: string): Promise<{ artifactId: string }>;
  destroy(sandboxId: string): Promise<void>;
}

// Never implement this contract by spawning commands directly on the app host.
