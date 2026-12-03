import { afterEach, describe, expect, it, vi } from "vitest";
import { MockProvider, RetryableError, runAgent } from "../src/index.js";
import type { Decision, ToolExecutor } from "../src/index.js";

const lookup: Decision = { kind: "tool", call: { name: "lookup", args: { id: 42 } } };
const done: Decision = { kind: "final", answer: "Finished" };
const tools: ToolExecutor = { async execute() { return "declined"; } };

afterEach(() => { vi.useRealTimers(); });

describe("runAgent", () => {
  it("feeds each run's observation back to a shared mock script", async () => {
    const provider = new MockProvider([lookup, ctx => ({
      kind: "final", answer: `${ctx.request}: ${ctx.observations[0]?.output}`,
    })]);
    const results = await Promise.all(["A", "B"].map(id => runAgent(id, provider, tools)));
    for (const [i, answer] of ["A: declined", "B: declined"].entries()) {
      expect(results[i]).toEqual({ status: "completed", answer, steps: 2,
        observations: [{ call: lookup.call, output: "declined" }] });
    }
  });

  it("stops a provider that keeps asking for another tool", async () => {
    const result = await runAgent("loop", new MockProvider([lookup, lookup]), tools, { maxSteps: 2 });
    expect(result).toMatchObject({ status: "failed", reason: "step_limit", steps: 2 });
    expect(result.observations).toHaveLength(2);
  });

  it("retries a transient provider failure after 10 and then 20 milliseconds", async () => {
    vi.useFakeTimers();
    const decide = vi.fn().mockRejectedValueOnce(new RetryableError())
      .mockRejectedValueOnce(new RetryableError()).mockResolvedValue(done);
    const run = runAgent("retry", { decide }, tools, { backoffMs: 10 });
    await vi.advanceTimersByTimeAsync(9);
    expect(decide).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(20);
    expect(decide).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(await run).toMatchObject({ status: "completed", steps: 1 });
    expect(decide).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    { error: new Error(), attempts: 1 },
    { error: new RetryableError(), attempts: 2 },
  ])("limits tool retries to safe errors and the retry allowance", async ({ error, attempts }) => {
    vi.useFakeTimers();
    const execute = vi.fn().mockRejectedValue(error);
    const run = runAgent("lookup", new MockProvider([lookup]), { execute }, { maxRetries: 1 });
    await vi.runAllTimersAsync();
    expect(await run).toMatchObject({ status: "failed", reason: "tool_error", steps: 1 });
    expect(execute).toHaveBeenCalledTimes(attempts);
  });

  it("aborts a hanging tool and returns even if it ignores cancellation", async () => {
    vi.useFakeTimers();
    const execute = vi.fn((_call, _signal: AbortSignal) => new Promise<never>(() => {}));
    const run = runAgent("hang", new MockProvider([lookup]), { execute }, { timeoutMs: 25 });
    await vi.advanceTimersByTimeAsync(25);
    expect(await run).toMatchObject({ status: "failed", reason: "deadline", observations: [] });
    expect(execute.mock.calls[0]?.[1].aborted).toBe(true);
  });

  it("shares one deadline across provider and tool calls", async () => {
    vi.useFakeTimers();
    const decide = async () => {
      await new Promise(resolve => setTimeout(resolve, 15));
      return lookup;
    };
    const execute = () => new Promise<never>(() => {});
    const run = runAgent("slow", { decide }, { execute }, { timeoutMs: 20 });
    await vi.advanceTimersByTimeAsync(20);
    expect(await run).toMatchObject({ reason: "deadline" });
  });

  it("skips retries whose backoff would exhaust the run deadline", async () => {
    const decide = vi.fn().mockRejectedValue(new RetryableError());
    const result = await runAgent("slow", { decide }, tools, { timeoutMs: 50, backoffMs: 60 });
    expect(result).toMatchObject({ reason: "deadline" });
    expect(decide).toHaveBeenCalledTimes(1);
  });

  it("preserves completed observations on provider failure", async () => {
    const result = await runAgent("short script", new MockProvider([lookup]), tools);
    expect(result).toMatchObject({ reason: "provider_error", observations: [{ output: "declined" }] });
  });

  it("rejects invalid limits before invoking the provider", async () => {
    const decide = vi.fn();
    await expect(runAgent("bad", { decide }, tools, { timeoutMs: Infinity })).rejects.toThrow(RangeError);
    expect(decide).not.toHaveBeenCalled();
  });
});
