# Architecture decisions

## ADR 001 — Script the mock provider (implemented)

**Context.** Learners need repeatable runs with no API key. **Decision.** Index the script by the number of completed tool observations. A function entry can inspect the latest observation to produce its response. **Consequence.** Runs can share a script without sharing a cursor. Script authors control the decisions and are responsible for keeping callbacks deterministic.

## ADR 002 — Bound the loop and retry explicitly (implemented)

**Context.** A repeated tool proposal, hung adapter or transient failure could otherwise occupy a worker indefinitely. **Decision.** Count one provider decision cycle per step, including the final answer. Count retries separately per operation. Use a monotonic deadline across the whole run and exponential backoff. Only a RetryableError opts an adapter into retry. **Consequence.** A timeout signals cancellation and releases the caller. An adapter must cooperate to stop underlying I/O. An ambiguous write outcome requires reconciliation before retrying. Phase 1 ships only a read fixture.

## ADR 003 — Poll run state in the dashboard (accepted for Phase 4)

**Context.** Reviewers need to see new events and resume reading after refresh. **Decision.** Use TanStack Query to poll active runs and fetch persisted events by sequence. Stop background polling when a run reaches a terminal state. **Consequence.** Polling adds read traffic and up to one polling interval of display delay. Server-sent events (SSE) could reduce delay but require long-lived connections and reconnect handling. Revisit SSE when measured latency or read load warrants it.

## ADR 004 — Use a local single-tenant reviewer (accepted for the prototype)

**Context.** The local demo needs an attributable approval record. **Decision.** Associate decisions with a local reviewer identity in a single tenant. **Consequence.** The identity is a prototype convention. A shared deployment requires authenticated sessions, verified reviewer identity, authorization and tenant isolation.
## ADR 005 — Docker-first, one-command setup

**Decision.** Compose builds a Node 22 image with `npm ci` from the committed lockfile. Its default command initializes the checkout's environment file, verifies the project and runs the current demo. Use this same entry point for future services.

**Alternatives considered.** Host npm would require a matching local Node installation. Installing packages into a bind-mounted checkout would mix host and Linux dependencies.

**Consequences.** Dependencies stay inside the image. The first build needs network access and source changes require a rebuild. One-off Compose commands reuse the built image.
