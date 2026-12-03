# OpsPilot implementation plan

## Handoff status

**Phases 1 and 2 are implemented. Phase 2 awaits maintainer review before Phase 3a begins.** The Docker baseline passed the original ten runtime tests, strict typecheck and two-step payment demo. The key-free quickstart creates a missing .env in the checkout and installs dependencies inside the image.

Phase 2 passed strict typechecking and all 14 tests through Compose after `docker compose down -v` and `docker compose up --build`. The [demo](../apps/demo/investigate.ts) completed in three decisions, linking ticket `ticket-17` to order `demo-42` and reporting its declined payment. The [registry tests](../packages/tools/test/sandbox.test.ts) cover provider-visible schemas, fixture lookups, invalid calls, isolated drafts and reproducible failures. Phase 3a adds permissions, budgets and approval state in memory.

## Approved architecture

The reference request is “Customer X reports a failed payment. Investigate and draft a reply.” The runtime should look up the ticket and payment, show a reviewer the proposed draft, and store the authorized text in the sandbox. The tool catalog ends at drafting. The following diagram describes the target system.

```mermaid
flowchart TD
    UI[Next.js dashboard] -->|Submit, review, poll and replay| API[Fastify API]
    API -->|Commit state and outbox entry together| PG[(PostgreSQL)]
    PG -->|Pending work| D[Outbox dispatcher]
    D --> Q[Redis and BullMQ]
    Q --> W[Agent worker]
    W -->|Load state and checkpoint steps| PG
    W --> L[Agent loop and policy engine]
    L --> P[MockProvider, Anthropic or OpenAI]
    L -->|Authorized action| T[Tool registry]
    T --> S[(Run-scoped sandbox records)]
    W -->|Redacted trace events and usage| PG
    W --> O[OpenTelemetry-compatible spans]
```

Fastify returns a run ID. PostgreSQL owns the run state and the outbox bridges the transaction to BullMQ. A paused run releases its worker. A resumed worker checks the run version and action ID because queue delivery can repeat. Provider adapters propose actions through one contract. Business tools operate only on isolated mock systems, including when inference uses a real provider.

| Runtime stage | Behavior |
| --- | --- |
| Plan | Check the deadline, step allowance and token/cost budget. Bound the provider request by the remaining allowance. Supply the request, permitted tools and observations. Accept a structured tool proposal or final answer, including a request for clarification. |
| Validate | Resolve the tool name, enforce permission and per-run call limits, and validate arguments with Zod. Derive the provider-facing JSON Schema from that definition. |
| Review | Allow authorized reads. Persist the exact arguments for each write or destructive action and pause. The local reviewer can approve, reject, or edit and approve. Revalidate edits and bind approval to the reviewed revision. |
| Execute | Apply timeouts and bounded backoff within the run deadline. Retry only operations known to be safe. Use a stable action ID to recover a sandbox mutation after redelivery. |
| Observe | Feed bounded, labeled tool output back as untrusted data. Instructions embedded in a ticket or lookup have no authority to grant permissions, change budgets or approve a write. |
| Finish | Persist the final answer or a specific stop reason, such as step limit, deadline, budget exhaustion or rejection. Expose it in the dashboard and eval results. Replay reads the saved trace without executing actions. |

## Data model

These are the target persistence records. Phase 1 keeps progress in memory. Phase 3a tests policy transitions in memory before Phase 3b introduces durable storage.

| Record | Fields and invariant |
| --- | --- |
| `runs` | Request, status, version, provider/model, policy snapshot, deadline, step count, usage totals, final answer and stop reason. Version checks guard transitions. |
| `run_steps` | Run ID, sequence, provider decision, observation reference, timestamps, token usage and estimated cost. Checkpoint completed work for resumption. |
| `tool_actions` | Stable action ID, step ID, tool name, risk, proposed and authorized arguments, execution status and result reference. A unique action ID guards against repeated mutation. |
| `approvals` | Action ID, revision, original and edited arguments, reviewer identity, decision and timestamps. Conditionally accept one decision for the pending revision. |
| `trace_events` | Run ID, ordered sequence, trace/span and parent IDs, event type, redacted summary, latency, tokens and cost. The sequence supports polling and replay. |
| `outbox` | Work ID, run ID, expected run version, dispatch status and timestamps. Commit with the state transition so a Redis outage cannot lose an accepted decision. |
| Sandbox records | Customers, tickets, orders, inventory, payments and email drafts, seeded in a separate scope for each run. |

Keep the operational details needed for review separate from telemetry. Allowlist log fields, redact PII, and exclude raw prompts, payloads and credentials from exported spans. Report deterministic usage and zero provider cost for mock runs. Distinguish measured tokens from estimated monetary cost for real inference.

## Target repository structure

```text
opspilot/
├── apps/
│   ├── api/                 Fastify routes, worker, dispatcher and migrations
│   └── dashboard/           Next.js, Tailwind, shadcn/ui and TanStack Query
├── packages/
│   ├── agent-core/          Provider and executor contracts, loop, policy and trace types
│   ├── tools/               Tool schemas, sandbox handlers and fixtures
│   └── evals/               Golden dataset, scoring and CLI
├── docs/
│   ├── PLAN.md              Milestones and handoff status
│   ├── ARCHITECTURE.md      Implemented design and request lifecycle
│   ├── DECISIONS.md         Architecture decision records
│   ├── SECURITY.md          Threat model and local identity limits
│   ├── EVALS.md             Evaluation methods and real-provider results
│   ├── PRODUCTION.md        Changes needed for deployment at scale
│   ├── GOOD_FIRST_ISSUES.md
│   └── learn/               Five tutorials with runnable examples
├── .github/
│   ├── workflows/ci.yml
│   └── ISSUE_TEMPLATE/
├── AGENTS.md
├── README.md
├── compose.yaml
├── package.json             npm workspaces
├── tsconfig.json            Shared strict TypeScript settings
├── .env.example
├── CONTRIBUTING.md
└── LICENSE                  MIT
```

## Milestones and review gates

Each row ends with passing checks, a conventional commit and a maintainer review. The [phase closeout rules](../AGENTS.md#phase-closeout) apply to each row independently.

| Phase and status | Scope | Acceptance checks | Interview recap topics |
| --- | --- | --- | --- |
| **1 · Done** | In-memory agent loop, provider and executor contracts, deterministic MockProvider, read-only payment fixture and Vitest. | Ask about order `demo-42` and answer from the observed payment status. Exercise step exhaustion, a hung call, exponential backoff, retry exhaustion and preserved observations. | Walk through a decision cycle. Explain how step limits, a shared deadline and per-operation retries bound different failure modes. |
| **2 · Implemented, in review** | Registry with a description, Zod/JSON schema and read/write/destructive risk per tool. Provide sandbox CRM, support, inventory/orders, payment lookup and email draft tools. | Demonstrate a read-only investigation. Reject invalid arguments, isolate fixtures across runs and reproduce tool failures. Keep core independent of concrete tools. | Trace a provider-visible schema through validation to a sandbox handler. Explain why fixture isolation matters. |
| **3a · Pending, next** | Per-tool permissions, rate/token/cost budgets, redaction, untrusted observations and approval state in memory. | Enforce budgets before work. Exercise approve, reject, invalid edits and duplicate decisions. Verify that injected ticket text cannot authorize a write and that PII stays out of logs. | Locate the authority boundary. Explain how approval binds to arguments and how budgets constrain a run. |
| **3b · Pending** | Fastify run/review API, PostgreSQL checkpoints, transactional outbox, Redis/BullMQ worker and restart recovery. | Restart while awaiting review, interrupt dispatch after commit, and redeliver an approved job. Verify that work resumes, one reviewer wins a concurrent decision, and the sandbox mutation happens once. | Explain the outbox transaction, at-least-once delivery, run versions and idempotent actions. |
| **4 · Pending** | Structured logs, LLM/tool traces, OpenTelemetry-compatible spans, polling dashboard, approval editor and ordered replay. Use the local single-tenant reviewer identity. | Complete the payment workflow in the UI. Edit and approve a draft, refresh and replay it. Inspect call latency, tokens, cost, parent spans and redaction. | Diagnose a slow or rejected run. Explain polling versus SSE and the prototype identity boundary. |
| **5 · Pending** | Golden dataset of 25+ happy, ambiguous, injection, failure and over-budget cases. GitHub Actions runs lint, typecheck, tests and mock evals through Compose. Define an independent manual real-provider track. | The containerized `npm run eval` reports mock pass rate, tool-selection accuracy, cost and latency. Fail CI below 90% pass rate or on any safety-critical case. Allow equivalent read orders where valid. Label each evaluation track and document what it proves. | Explain what scripted trajectories establish about policy, how to score tool selection and why model judgment needs separate measurement. |
| **6 · Pending** | Anthropic and OpenAI adapters, teaching and release materials. Keep MockProvider as default. Document the path from mock systems to real integrations. | Run adapter contract tests with fixtures and verify the key-free Compose quickstart. Publish any manual real-provider results in EVALS.md with model, date and dataset revision. Execute five tutorials on the loop, tool calling, guardrails, observability and evals. Complete architecture, ADR, security and production docs, README pitch/features/diagram/CI badge/demo GIF placeholder, MIT license, contributor guide, issue templates, starter issues and example environment. | Explain provider differences, prompt injection, excessive agency and leakage. Describe production changes for queues, tenant isolation, reviewer authentication, secrets and rate limits. |
