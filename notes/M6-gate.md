# M6 Gate

- Passed (4/4 first try): catalog = one source of truth for palette, panel and defaults; duplicate node ids make edges and config edits hit the wrong node; `screenToFlowPosition` converts screen pixels into the panned and zoomed canvas space; `useEffectEvent` gives the once-run autosave effect fresh values without re-subscribing
- Deferred: animated edges (M8, when edges show a running workflow), flush on tab close (edits in the last 1.5s are lost), merge or prompt on save conflict (local graph wins today), `next build` duplicate generated types (M15)
