---
phase: 11-payments-go-live
plan: 02
subsystem: payments-docs-ci
tags: [mercadopago, webhook, docs, ci]
requires: []
provides:
  - "DEPLOY.md Fase 3 runbook (D-01..D-11)"
  - "CI guard for VITE_MERCADO_PAGO_PUBLIC_KEY"
  - "scripts/verify_webhook.sh"
affects: [11-03, 11-04, 11-05, 11-06]
key-files:
  created: [scripts/verify_webhook.sh]
  modified: [.planning/ROADMAP.md, docs/DEPLOY.md, .github/workflows/deploy-frontend.yml]
requirements-completed: [PAY-01, PAY-02]
duration: ~10min
completed: 2026-11-10
---

# Phase 11 Plan 02: Docs, CI guard and webhook verifier Summary

ROADMAP criterion 4 now says 1h expiry, DEPLOY.md Fase 3 is a full runbook with exact Render values and local-build test purchases, Deploy Frontend fails without the MP public key, and `scripts/verify_webhook.sh` checks unsigned/bad/stale/replay webhooks without exposing the secret.

## Commits
- 37538b4: docs(11-02) ROADMAP criterion 4 + DEPLOY.md rewrite
- Task 2 commit: ci(11-02) guard step + verify_webhook.sh (see git log)

## Notes
- Probe confirmed the local build writes `frontend/dist/server/wrangler.json`; DEPLOY.md uses `bunx wrangler dev -c dist/server/wrangler.json --port 8787`.
- The new guard makes every push to main fail the frontend deploy until the `VITE_MERCADO_PAGO_PUBLIC_KEY` variable exists, so plan 11-04 must set the variable BEFORE pushing.
- Verified: `--help` and `--replay` without secret exit 2; workflow parses as YAML; no `echo $MP_WEBHOOK_SECRET`/`-hmac` use. shellcheck and `bash -n` not run (shellcheck not installed; `bash -n` blocked by the sandbox, but the script executed fine). The script was not run against a live API.
- `bun install` in the worktree did not change bun.lock; dist/ is gitignored.

## Deviations from Plan
- Worktree was reset to base ab7a925 at start (merge-base mismatch), as the startup check instructs.
- DEPLOY.md still mentions "24h" only for PIX validity, intentionally.

## Self-Check: PASSED
