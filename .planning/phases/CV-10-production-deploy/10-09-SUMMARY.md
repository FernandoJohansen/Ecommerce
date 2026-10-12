---
phase: 10-production-deploy
plan: 09
subsystem: infra
tags: [rate-limit, render, x-forwarded-for, uptimerobot, monitoring]
requires: [10-07]
provides:
  - "RATE_LIMIT_TRUSTED_PROXY_HOPS=3 on Render, verified: per-client keys, spoofed XFF ignored"
  - "UptimeRobot HTTP monitor on /health/db, 5-min interval, email alerts to paradoxxnoob@gmail.com"
affects: [10-10]
key-files:
  modified:
    - docs/DEPLOY.md
decisions:
  - "HOPS=3, not the provisional 1: Render fronts services with Cloudflare plus its own load balancer, and both append to X-Forwarded-For"
  - "Plain HTTP monitor (not Keyword): /health/db already returns 503 when the DB query fails"
metrics:
  completed: 2026-10-11
---

# Phase 10 Plan 09: Rate-limit client IP and UptimeRobot Summary

**Rate limiting in production was silently off; with `RATE_LIMIT_TRUSTED_PROXY_HOPS=3` it now keys on the real client IP, and UptimeRobot keeps the backend awake and alerts on DB failure.**

## Tasks

1. **Spoofed-XFF test against Render.** 31 requests to `/health/db` (limit 30/minute) after a 61 s pause, after each HOPS change:

   | HOPS on Render | Spoofed XFF (`203.0.113.$i`) | No XFF | Fixed XFF |
   |----------------|------------------------------|--------|-----------|
   | unset (0) — see deviations | 31 × 200 | 32 × 200 | 32 × 200 |
   | 2 | 31 × 200 | 31 × 200 | — |
   | **3** | **30 × 200, then 429** | **30 × 200, then 429** | — |

   Control: the same burst against a local uvicorn gave 30 × 200 then 429, so the limiter itself works. Responses carry `server: cloudflare` and `cf-ray`: Render is behind Cloudflare.
2. **Second network.** With HOPS=3, the dev machine burst ended in 429 at 19:56:23; within seconds Fernando's phone on mobile data (Wi-Fi off) got `{"status":"ok"}`. Per-client buckets confirmed. `docs/DEPLOY.md` updated to HOPS=3 (`e96b06e`).
3. **UptimeRobot.** Monitor `https://ecommerce-vdmm.onrender.com/health/db`, HTTP(s), every 5 min, email alert to paradoxxnoob@gmail.com only, no monitor on the workers.dev site. Alert test: URL changed to `/health/db-teste-alerta`, then restored; Fernando received both the DOWN and UP emails. Keep-awake check: a request 21.5 min after the last manual one returned 200 in 0.94 s (no cold start; a cold start took 32 s earlier).

## Deviations

- **The variable was missing on Render.** 10-07 recorded `RATE_LIMIT_TRUSTED_PROXY_HOPS=1`, but Fernando could not find it in the Environment page. Unset means the key was the connection's peer IP (a Render proxy, different per request), so **every rate limit in production (login, orders, health) was ineffective** until now. Fernando added it (2, then 3).
- **HOPS=2 was also wrong.** The plan expected 1 or 2. Render's forum reports the same chain (Express `trust proxy` = 3). Our `ips[len - HOPS]` matches Express's semantics, so 3 is consistent.
- **The UptimeRobot monitor was created at sign-up** with the right URL; the dashboard showed a 15–20 min DOWN incident (502) caused by the two redeploys and the instance waking from sleep (first request took 32 s). It cleared after the URL was restored.

## Self-Check: PASSED

- Commit `e96b06e` exists; `docs/DEPLOY.md` row reads `3`
- 31st request returns 429 with spoofed and without XFF (HOPS=3)
- Keep-awake: 200 in 0.94 s after 21.5 min idle
