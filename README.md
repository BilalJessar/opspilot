# OpsPilot

OpsPilot is a teaching project for building an agent that investigates internal requests and takes reviewed actions. Phase 1 provides a runnable TypeScript agent loop with deterministic inference and a local payment fixture.

Start with the [approved plan and handoff status](docs/PLAN.md) for the architecture, completed work and next phase. Follow the [repository working rules](AGENTS.md) for verification, commits and phase reviews.

## Quickstart status

The required quickstart after cloning is `docker compose up --build` from the repository root. Phase 1 predates the Compose setup. The [handoff status](docs/PLAN.md#handoff-status) tracks this gap.

The demo asks about order `demo-42`. The first decision looks up its payment, the executor returns `declined`, and the second decision produces an answer using that observation. The terminal prints both steps' outcome and the recorded lookup. Everything runs locally without credentials.

## Follow a run

```mermaid
flowchart LR
    R[Request] --> L[Agent loop]
    L --> P[Provider decision]
    P -->|Tool proposal| T[Tool executor]
    T -->|Observation| L
    P -->|Final answer| F[Completed run]
    L -->|Limit or failure| S[Stopped run]
```

Start with [the demo](packages/agent-core/examples/investigate.ts), then read [the loop](packages/agent-core/src/run.ts) and [its tests](packages/agent-core/test/run.test.ts). A script entry is one decision. A function entry can inspect the request and previous observations.

## Milestones

| Phase | Scope |
| --- | --- |
| 1 | In-memory agent loop, deterministic provider, bounded execution and retries |
| 2 | Schema-based tool registry and sandbox internal systems |
| 3a | Policy, budgets, approvals and redaction with an in-memory store. Pause for review. |
| 3b | PostgreSQL checkpoints, outbox, BullMQ worker and restart recovery. Pause for review. |
| 4 | Tracing, replay and dashboard with a local single-tenant reviewer identity |
| 5 | Mock eval suite in CI and an independent real-provider evaluation track |
| 6 | Real provider adapters, deployment quickstart and five runnable tutorials |

The [design decisions](docs/DECISIONS.md) explain runtime limits and planned dashboard behavior. The [evaluation plan](docs/EVALS.md) defines the evidence each suite will provide.
