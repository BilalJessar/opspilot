import { MockProvider, runAgent } from "../src/index.js";
import type { ToolExecutor } from "../src/index.js";

const provider = new MockProvider([
  { kind: "tool", call: { name: "payment.lookup", args: { order: "demo-42" } } },
  ({ observations }) => ({
    kind: "final",
    answer: `Payment lookup for demo-42 returned ${observations[0]?.output}.`,
  }),
]);

// A single read-only fixture exercises the loop before the Phase 2 registry.
const tools: ToolExecutor = {
  async execute({ name, args }) {
    if (name !== "payment.lookup" || args.order !== "demo-42") {
      throw new Error("Unknown demo lookup");
    }
    return "declined";
  },
};

const result = await runAgent("Investigate payment for demo-42", provider, tools);
console.log(JSON.stringify(result, null, 2));
if (result.status === "failed") process.exitCode = 1;
