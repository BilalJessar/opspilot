export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export interface ToolCall {
  name: string;
  args: Record<string, Json>;
}

export type Decision =
  | { kind: "tool"; call: ToolCall }
  | { kind: "final"; answer: string };

export interface Observation {
  call: ToolCall;
  output: Json;
}

export interface Context {
  request: string;
  observations: readonly Observation[];
  tools?: readonly ToolDescription[];
}

export interface Provider {
  decide(context: Context, signal: AbortSignal): Promise<Decision>;
}

export interface ToolDescription {
  name: string;
  description: string;
  risk: "read" | "write" | "destructive";
  inputSchema: Readonly<Record<string, unknown>>;
}

export interface ToolExecutor {
  catalog?: readonly ToolDescription[];
  execute(call: ToolCall, signal: AbortSignal): Promise<Json>;
}

export type StopReason = "step_limit" | "deadline" | "provider_error" | "tool_error";

interface Progress {
  steps: number;
  observations: Observation[];
}

export type RunResult = Progress & (
  | { status: "completed"; answer: string }
  | { status: "failed"; reason: StopReason }
);

// An adapter may raise this only when retrying the operation is safe.
export class RetryableError extends Error {}
