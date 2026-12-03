# M9 Gate

- Passed (4/4): rate limits clear with time but missing fields never do, so only time-fixable errors retry; jitter spreads out runs that failed together so their retries don't hit the API at once; the orchestrator owns the loop, shared state and status moves, while each agent is a plain function; AUTH_EXPIRED escalates on the first failure and the run goes to FAILED
- Deferred: AgentMemory (M10), planner fixes (single-node score, missing-field penalty) and unit tests for `plan`/`classifyError`, pause during a retry wait (RETRYING to PAUSED not allowed)
