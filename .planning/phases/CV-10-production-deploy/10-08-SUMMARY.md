---
phase: 10-production-deploy
plan: 08
subsystem: infra
tags: [cloudflare-workers, github-actions, deploy]
requires: [10-07]
provides:
  - "CLOUDFLARE_API_TOKEN secret and VITE_API_URL variable in GitHub"
  - "Frontend deployed to Cloudflare Workers via the Deploy Frontend workflow (manual run 38155779104)"
affects: [10-10, 14]
key-files:
  modified:
    - frontend/wrangler.jsonc
decisions:
  - "account_id pinned in wrangler.jsonc (6f3d18d)"
  - "Fernando declined adding a card for Zero Trust Free, so no Cloudflare Access; the workers.dev URL (Production + Preview) is disabled instead until the custom domain (Phase 14)"
metrics:
  completed: 2026-10-24
status: partial
---

# Phase 10 Plan 08: First frontend deploy to Cloudflare Workers Summary

**The frontend builds and deploys to Workers through GitHub Actions; the site is kept offline instead of behind Cloudflare Access, so the UI pass waits for Phase 14.**

## Tasks

1. **Cloudflare token + secret. DONE.** `CLOUDFLARE_API_TOKEN` set as a repo secret. Zero Trust onboarding not done (needs a payment method).
2. **Manual deploy. DONE.** `VITE_API_URL` set; https://github.com/FernandoJohansen/Ecommerce/actions/runs/38155779104 succeeded after pinning `account_id` (`6f3d18d`).
3. **Access gate + Supabase Auth URLs + UI pass. DEFERRED to Phase 14.** workers.dev disabled (curl → 404 / error 1042) so nothing is publicly reachable without the gate.

## Deviations

- Access replaced by "no public URL" (Fernando's decision). Do not re-enable workers.dev before Access or the custom domain.

## Self-Check: PARTIAL

- Deploy workflow green (manual and, from 10-10, automatic)
- Site smoke + UI pass: not run (site offline)
