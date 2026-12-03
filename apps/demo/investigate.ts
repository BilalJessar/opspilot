import { MockProvider, runAgent } from "@opspilot/agent-core";
import type { Observation } from "@opspilot/agent-core";
import { createSandbox } from "@opspilot/tools";

function readField(observation: Observation | undefined, key: string): string {
  const output = observation?.output;
  if (output && typeof output === "object" && !Array.isArray(output)) {
    const value = output[key];
    if (typeof value === "string") return value;
  }
  throw new Error(`Expected a string field: ${key}`);
}

const provider = new MockProvider([
  { kind: "tool", call: { name: "support.lookup", args: { ticket: "ticket-17" } } },
  ({ observations }) => ({
    kind: "tool",
    call: { name: "payment.lookup", args: { order: readField(observations[0], "order") } },
  }),
  ({ observations }) => ({
    kind: "final",
    answer: `Payment for ${readField(observations[0], "order")} was ${readField(observations[1], "status")}.`,
  }),
]);

const result = await runAgent("Investigate the payment in ticket-17", provider, createSandbox());
console.log(JSON.stringify(result, null, 2));
if (result.status === "failed") process.exitCode = 1;
