# M15 Gate

- Passed (3/4 first try, Q2 on the retry): migrations use Neon's direct (unpooled) URL because the pooler can't hold the session a migration needs; `migrate deploy` only applies committed migrations, while `migrate dev` can reset the database, so production runs deploy inside the build; a rejected origin now returns a 403 that names it, not a generic 500; the vercel.app site can't set a cookie for onrender.com (both are public suffixes, and cross-site cookies are blocked), so the direct socket connection gets a 60-second socket token
- Missed at first: Q2 suggested adding the Render host to the cookie domain. Follow-up: access and refresh cookies still carry every REST call, because the browser calls `/api/v1/*` on the Vercel host and Next's rewrite forwards it, cookies included, to Render. Only the socket skips that proxy.
- Shipped: client on Vercel, server on Render (Singapore), Postgres on Neon, Redis on Upstash. Live test passed: register, generate, save, run with the live canvas, notifications, settings, Discord connect plus Send test
- Hardening: OAuth `code`/`state` removed from logs; coverage at 94% statements / 82% branches; one Playwright E2E for register → generate → save → run → complete
- Deferred: README GIF, a Discord token refresh, Render free-tier sleep (first request after 15 idle minutes is slow)
