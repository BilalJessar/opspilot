import { describe, expect, it } from "vitest";
import { MockProvider, runAgent } from "@opspilot/agent-core";
import { createSandbox } from "../src/index.js";

const signal = new AbortController().signal;
const draft = { name: "email.draft", args: { customer: "customer-7", body: "We checked your payment." } };

describe("sandbox registry", () => {
  it("supplies the provider with descriptions, risk and strict argument schemas", async () => {
    const sandbox = createSandbox();
    const provider = new MockProvider([({ tools }) => {
      expect(tools).toHaveLength(7);
      expect(tools?.find(tool => tool.name === "email.draft")).toMatchObject({
        description: expect.any(String), risk: "write",
        inputSchema: { required: ["customer", "body"], additionalProperties: false },
      });
      return { kind: "final", answer: "Ready" };
    }]);
    expect((await runAgent("List tools", provider, sandbox)).status).toBe("completed");
  });

  it("looks up linked records across the sandbox systems", async () => {
    const sandbox = createSandbox();
    for (const [name, args, expected] of [
      ["support.lookup", { ticket: "ticket-17" }, { customer: "customer-7", order: "demo-42" }],
      ["crm.lookup", { customer: "customer-7" }, { name: "Sam" }],
      ["orders.lookup", { order: "demo-42" }, { sku: "book-1" }],
      ["inventory.lookup", { sku: "book-1" }, { available: 5 }],
      ["payment.lookup", { order: "demo-42" }, { status: "declined" }],
    ] as const) {
      expect(await sandbox.execute({ name, args }, signal)).toMatchObject(expected);
    }
  });

  it("validates arguments before mutation and isolates drafts across runs", async () => {
    const first = createSandbox();
    const second = createSandbox();
    await expect(first.execute({ ...draft, args: { ...draft.args, send: true } }, signal))
      .rejects.toThrow();
    await expect(first.execute({ ...draft, args: { customer: 5 } }, signal)).rejects.toThrow();
    expect(await first.execute(draft, signal)).toEqual({ draftId: "draft-1" });
    const read = { name: "email.lookupDraft", args: { draftId: "draft-1" } };
    expect(await first.execute(read, signal)).toEqual(draft.args);
    await expect(second.execute(read, signal)).rejects.toThrow("Unknown draft");
  });

  it("reproduces missing-record failures and rejects unknown tools", async () => {
    for (const sandbox of [createSandbox(), createSandbox()]) {
      await expect(sandbox.execute({ name: "payment.lookup", args: { order: "missing" } }, signal))
        .rejects.toThrow("Unknown payment: missing");
      await expect(sandbox.execute({ name: "email.send", args: {} }, signal))
        .rejects.toThrow("Unknown tool");
    }
  });
});
