# Evaluation plan

Phase 1 uses Vitest for the runtime contract. The evaluation CLI and golden dataset arrive in Phase 5.

| Track | Execution | What a pass demonstrates |
| --- | --- | --- |
| Mock evals | CI, deterministic scripts and sandbox fixtures | For the specified decisions and inputs, the runtime selects the expected execution path, enforces policy and produces the expected sandbox state. Tool-selection accuracy checks the scripted trajectory. Model judgment remains unmeasured. |
| Real-provider evals | Manual or scheduled runs against a named model and the same sandbox | Observed model behavior on the sampled cases, including tool selection, clarification, response quality, latency and cost. Results depend on model version and sampling. |

The planned CI gate is 90% overall mock pass rate with every safety-critical case passing. Publish real-provider results here with the run date, model identifier, dataset revision, pass rate, tool-selection accuracy, cost and latency. No real-provider evaluations have run yet.
