# M14 Gate

- Passed (2/4 first try, 2/2 on the follow-up): unfinished runs (PENDING, RUNNING, RETRYING) with no waiting, active or delayed queue job are marked FAILED on server start; Retry reruns the workflow's current version with the old input, so editor fixes apply; React Flow hides a node until it is measured and stores that size through onNodesChange, so rebuilding node objects without it kept nodes invisible; React Flow's light-dark() colors compile to OS media-query switches, so the canvas followed the OS until we set those switches from our .dark class
- Missed at first: Q1 needed context on where Retry lives (only on FAILED/CANCELLED runs: list rows, run page, editor last-run badge); Q4 blamed the inline theme script, which was fine
- Built by 3 parallel agents plus a browser pass that found 4 bugs: hidden canvas nodes, dark canvas in light mode, missing failure reason, raw-second durations
- Deferred: notification preferences and credential management on /settings, a shared pagination component, the dev server serving stale CSS until a code file changes
