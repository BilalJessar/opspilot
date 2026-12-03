import { z } from "zod";
import type { Json, ToolDescription, ToolExecutor } from "@opspilot/agent-core";

function tool<S extends z.ZodObject>(
  name: string,
  description: string,
  risk: ToolDescription["risk"],
  schema: S,
  handle: (args: z.output<S>) => Json,
) {
  return {
    metadata: { name, description, risk, inputSchema: z.toJSONSchema(schema) },
    invoke: (args: unknown) => handle(schema.parse(args)),
  };
}

function lookup<T>(records: Map<string, T>, id: string, kind: string): T {
  const record = records.get(id);
  if (record === undefined) throw new Error(`Unknown ${kind}: ${id}`);
  return structuredClone(record);
}

// Construct one executor per run. Drafts and all fixture records belong to it.
export function createSandbox(): ToolExecutor & { catalog: ToolDescription[] } {
  const customers = new Map([["customer-7", { name: "Sam", email: "sam@example.test" }]]);
  const tickets = new Map([["ticket-17", {
    customer: "customer-7", order: "demo-42", message: "My payment failed.",
  }]]);
  const orders = new Map([["demo-42", { customer: "customer-7", sku: "book-1", quantity: 1 }]]);
  const inventory = new Map([["book-1", { available: 5 }]]);
  const payments = new Map([["demo-42", { status: "declined" }]]);
  const drafts = new Map<string, { customer: string; body: string }>();
  const id = z.string().trim().min(1);

  const entries = [
    tool("crm.lookup", "Look up a sandbox customer.", "read", z.strictObject({ customer: id }),
      ({ customer }) => lookup(customers, customer, "customer")),
    tool("support.lookup", "Read a support ticket and its linked order.", "read",
      z.strictObject({ ticket: id }), ({ ticket }) => lookup(tickets, ticket, "ticket")),
    tool("orders.lookup", "Read an order and its SKU.", "read", z.strictObject({ order: id }),
      ({ order }) => lookup(orders, order, "order")),
    tool("inventory.lookup", "Read available units for a SKU.", "read", z.strictObject({ sku: id }),
      ({ sku }) => lookup(inventory, sku, "SKU")),
    tool("payment.lookup", "Read the payment status for an order.", "read", z.strictObject({ order: id }),
      ({ order }) => lookup(payments, order, "payment")),
    tool("email.draft", "Store a reply draft for a customer.", "write",
      z.strictObject({ customer: id, body: z.string().min(1).max(4000) }), draft => {
        lookup(customers, draft.customer, "customer");
        const draftId = `draft-${drafts.size + 1}`;
        drafts.set(draftId, draft);
        return { draftId };
      }),
    tool("email.lookupDraft", "Read a saved reply draft.", "read", z.strictObject({ draftId: id }),
      ({ draftId }) => lookup(drafts, draftId, "draft")),
  ];
  const byName = new Map(entries.map(entry => [entry.metadata.name, entry]));
  return {
    catalog: entries.map(entry => entry.metadata),
    async execute(call, signal) {
      signal.throwIfAborted();
      const entry = byName.get(call.name);
      if (!entry) throw new Error(`Unknown tool: ${call.name}`);
      return entry.invoke(call.args);
    },
  };
}
