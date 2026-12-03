import { RetryableError } from "./types.js";
import type { Observation, Provider, RunResult, StopReason, ToolExecutor } from "./types.js";

export interface Limits {
  maxSteps: number;
  timeoutMs: number;
  maxRetries: number;
  backoffMs: number;
}

const defaults: Limits = { maxSteps: 8, timeoutMs: 30_000, maxRetries: 2, backoffMs: 100 };

class DeadlineExceeded extends Error {}

async function withRetries<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  limits: Limits,
  deadline: number,
): Promise<T> {
  for (let retry = 0; ; retry++) {
    const remaining = Math.ceil(deadline - performance.now());
    if (remaining <= 0) throw new DeadlineExceeded();
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The race bounds waiting even when an adapter ignores cancellation.
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new DeadlineExceeded());
        controller.abort();
      }, remaining);
    });
    try {
      const result = await Promise.race([timeout, operation(controller.signal)]);
      if (performance.now() >= deadline) throw new DeadlineExceeded();
      return result;
    } catch (error) {
      if (performance.now() >= deadline) throw new DeadlineExceeded();
      if (!(error instanceof RetryableError) || retry >= limits.maxRetries) throw error;
    } finally {
      clearTimeout(timer);
    }
    const delay = limits.backoffMs * 2 ** retry;
    if (delay >= deadline - performance.now()) throw new DeadlineExceeded();
    await new Promise<void>(resolve => setTimeout(resolve, delay));
  }
}

export async function runAgent(
  request: string,
  provider: Provider,
  tools: ToolExecutor,
  options: Partial<Limits> = {},
): Promise<RunResult> {
  const limits = { ...defaults, ...options };
  for (const [name, value] of Object.entries(limits)) {
    const minimum = name === "maxRetries" ? 0 : 1;
    // Node timers accept positive signed 32-bit delays.
    if (!Number.isSafeInteger(value) || value < minimum || value > 2_147_483_647) {
      throw new RangeError(`Invalid ${name}`);
    }
  }

  const observations: Observation[] = [];
  const catalog = tools.catalog ? { tools: tools.catalog } : {};
  const deadline = performance.now() + limits.timeoutMs;
  let steps = 0;
  let failure: StopReason = "provider_error";
  try {
    while (steps < limits.maxSteps) {
      steps++;
      failure = "provider_error";
      const decision = await withRetries(
        signal => provider.decide({ request, observations, ...catalog }, signal), limits, deadline,
      );
      if (decision.kind === "final") {
        return { status: "completed", answer: decision.answer, steps, observations };
      }
      failure = "tool_error";
      const output = await withRetries(
        signal => tools.execute(decision.call, signal), limits, deadline,
      );
      observations.push({ call: decision.call, output });
    }
    return { status: "failed", reason: "step_limit", steps, observations };
  } catch (error) {
    const reason = error instanceof DeadlineExceeded ? "deadline" : failure;
    return { status: "failed", reason, steps, observations };
  }
}
