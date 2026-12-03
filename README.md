# OpsPilot

OpsPilot is a teaching project for building an agent that investigates internal requests and takes reviewed actions. Phase 1 provides a runnable TypeScript agent loop with deterministic inference and a local payment fixture.

## Quickstart

Use Docker Desktop with Linux containers on Windows or macOS, or Docker Engine with Compose v2 on Linux. The first build needs internet access. The demo needs no free ports, local Node.js installation, or API key.

```sh
git clone https://github.com/BilalJessar/opspilot.git
cd opspilot
docker compose up --build
```

Startup creates a local `.env` if missing, runs strict typechecking and tests, then investigates order `demo-42` with MockProvider. Look for a completed run with a `declined` payment observation, followed by the next commands and an exit code of 0.

### Everyday commands

Run these from the repository root. Repeat the quickstart command after editing source to rebuild the image.

```sh
docker compose up --build                 # Build and run, or restart
docker compose run --rm app npm run demo
docker compose run --rm app npm test
docker compose run --rm app npm run typecheck
docker compose down                       # Stop and remove project containers
```

Use `docker compose down -v` to also reset Compose-managed volumes. The current demo keeps its sandbox data in memory and starts fresh each run. Your checkout's `.env` persists.

### Troubleshooting

- **Docker isn't running.** Start Docker Desktop or the Linux Docker daemon, wait for it to become ready, then repeat the quickstart.
- **Port in use.** The CLI demo publishes no ports. When the API (8080) and dashboard (3000) arrive, stop the process using the indicated host port or change its Compose port mapping.
- **Windows shell errors mentioning carriage returns.** Save `docker/start.sh` with LF line endings and rebuild. The repository enforces LF for shell scripts on checkout.

See the [phase plan](docs/PLAN.md) and [repository working rules](AGENTS.md) for milestones and review gates.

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
