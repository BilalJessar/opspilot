# Working on OpsPilot

Read [the phase plan](docs/PLAN.md) before changing code. It records the current review boundary, the scope of each phase and its acceptance checks.

## Build and verification

- Verify builds, typechecks, lint, tests, demos and evals through Docker Compose. Invoke project commands through `docker compose`. Never run npm on the host.
- Preserve the one-command quickstart. After `git clone`, a learner must be able to enter the repository and run `docker compose up --build` without local Node.js setup or API keys. See the [handoff status](docs/PLAN.md#handoff-status) for the current Compose gap.
- Use strict TypeScript. Prefer simple, readable code that learners can follow. Explain non-obvious choices in a nearby comment or [design decision](docs/DECISIONS.md).
- Keep `packages/agent-core` independent of `packages/tools`. Define the executor contract in core and inject its implementation at the application boundary.
- Default to `MockProvider`. Never commit secrets. Use placeholders in examples and inject credentials at runtime for explicitly selected real providers.
- Keep **mock evals (CI)** and **real-provider evals (manual)** separately labeled in commands, reports and documentation. Explain what each measures in [EVALS.md](docs/EVALS.md).

## Phase closeout

1. Run the phase acceptance checks through Compose. Report the actual outcomes and any blockers.
2. Make small, meaningful conventional commits, such as `feat:`, `fix:`, `test:` and `docs:`. Update the plan's handoff status.
3. Summarize what was built, give the interview recap, and list the exact Docker Compose commands a reviewer can run from the repository root.
4. Stop for the maintainer's review at the end of **every phase**. Phases **3a and 3b have separate review stops**. Wait for approval before starting the following phase.
