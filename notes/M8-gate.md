# M8 Gate

- Passed (4/4; Q2 picked "once at start" but argued for checking before every node, which is the right answer and what `runExecution` does): snapshot keeps a run on the version it started with; status re-read from the DB at the top of each loop pass; a node mid-call finishes and logs, the next never starts; Kahn returning fewer nodes means a cycle
- Deferred: restart recovery for runs stuck in RUNNING (M12 queue), double runner on a fast resume (M12), RETRYING path (M9 recovery agent), real condition evaluation (needs a sandbox), a server logger
