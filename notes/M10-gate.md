# M10 Gate

- Passed (2/4 first try, 2/2 on the follow-ups): nodes do work and edges decide what runs next, so a routing function on a conditional edge is the `if`; a node catches its errors and returns them in the state because a throw ends the whole run; LangChain is overkill when no LLM is in the flow or one validated call already works; porting the engine solved no problem and was done for practice, while the generator's retry loop is where the graph fits
- Deferred: checkpointer (resume still reads `ExecutionLog`, runs are lost on restart until the M12 queue), parallel nodes (one LangGraph node per workflow node), LangChain chat models in `providers.ts`, a test that removes the package to exercise the fallback detection
