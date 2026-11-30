# M7 Gate

- Passed (4/4 first try): rules first = a last step that always works, fixes the output shape and gives tests a fixed answer; an unknown node kind fails validation, the reply is discarded and the chain moves to the next option; low temperature for consistent, correct JSON; `validateGraph` catches a second trigger after the schema check
- Deferred: Gemini SDK (plain `fetch` used for both providers), retry that feeds the validation error back to the model, branch-aware rule templates, a server logger (provider failures use `console.warn`)
