import type { Context, Decision, Provider } from "./types.js";

type ScriptStep = Decision | ((context: Context) => Decision);

export class MockProvider implements Provider {
  constructor(private readonly script: readonly ScriptStep[]) {}

  async decide(context: Context, signal: AbortSignal): Promise<Decision> {
    signal.throwIfAborted();
    // Index by completed observations so concurrent runs can share one script.
    const step = this.script[context.observations.length];
    if (!step) throw new Error("Mock script has no decision for this step");
    return structuredClone(typeof step === "function" ? step(context) : step);
  }
}
