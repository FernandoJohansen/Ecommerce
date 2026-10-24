---
phase: 10-production-deploy
plan: 10
subsystem: infra
tags: [github-actions, workflow_run, render, cloudflare-workers, smoke]
requires: [10-06, 10-08, 10-09]
provides:
  - "Deploy Frontend runs automatically after CI succeeds on pushes to main (workflow_run), never for PRs; manual dispatch kept"
  - "Proven automatic path: push 3bd8e4a -> CI green -> Workers deploy + Render deploy"
affects: [14]
key-files:
  modified:
    - .github/workflows/deploy-frontend.yml
    - docs/DEPLOY.md
    - .planning/phases/CV-10-production-deploy/10-VALIDATION.md
decisions:
  - "Auto-deploy enabled although the 10-08 UI pass is deferred (Fernando's call): the manual deploy worked and the site is offline, so auto-deploys reach no visitors"
  - "Final smoke is backend-only; the site check runs with the custom domain in Phase 14"
metrics:
  completed: 2026-10-24
---

# Phase 10 Plan 10: CI-gated automatic deploys Summary

**A push to `main` now deploys the backend (Render) and the frontend (Workers) only after CI passes, proven on commit `3bd8e4a`.**

## Tasks

1. **Workflow + runbook** (`3bd8e4a`). `deploy-frontend.yml`: `workflow_run` on `CI` (completed, branch main) plus `workflow_dispatch`; job `if` requires `conclusion == 'success'` and `event == 'push'`; checkout of `workflow_run.head_sha || github.sha`; workflow-level `concurrency: deploy-frontend` without cancel; no `push:` trigger. VITE_API_URL fail-fast and `bunx wrangler deploy` unchanged. YAML assertion: ok. DEPLOY.md Fase 2 step 6 says the trigger is active.
2. **Push approval.** 11 commits; none touch `.env`, `backups/` or `supabase/.temp/`; `frontend/bun.lock` left out. Fernando: "push". The first push was rejected (gh OAuth token lacked `workflow` scope); Fernando ran `gh auth refresh -s workflow` and the push went through (`6f3d18d..3bd8e4a`).
3. **Automatic runs + smoke.**
   - CI: https://github.com/FernandoJohansen/Ecommerce/actions/runs/40141291699, success (23:05:33Z–23:05:56Z)
   - Deploy Frontend: https://github.com/FernandoJohansen/Ecommerce/actions/runs/40141321402, event `workflow_run`, headSha `3bd8e4a`, success (started 23:05:58Z)
   - Render Events (Fernando's screenshot): "Deploy started for 3bd8e4a … New commit via Auto-Deploy", then "Deploy live for 3bd8e4a"
   - `scripts/smoke.sh https://ecommerce-vdmm.onrender.com`:
     ```
     OK: GET / responde status ok
     OK: GET /health/db responde status ok
     OK: GET /api/produtos retorna lista não vazia
     OK: API envia x-content-type-options
     OK: API envia strict-transport-security
     OK: CORS nega origem desconhecida
     smoke OK
     ```
   - 10-VALIDATION.md map filled (all rows have a status).

## Deviations

- Precondition "10-08 UI pass" waived by Fernando (see decisions).
- Site argument omitted from smoke.sh: workers.dev is disabled.

## Self-Check: PASSED

- CI latest on main = success; Deploy Frontend latest = `workflow_run success` for origin/main
- Render deploy for the same commit confirmed
- smoke OK
