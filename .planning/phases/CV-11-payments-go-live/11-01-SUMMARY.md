---
phase: 11-payments-go-live
plan: 01
subsystem: payments
tags: [pytest, webhook, mercadopago, expiracao]
requires: []
provides:
  - Unit tests locking webhook fail-closed (503/401), idempotency and D-07 expiry rules
affects: [11-03, 11-04, 11-05]
tech-stack:
  added: []
  patterns: [monkeypatch module globals on app.api.v1.payments, stacked unittest.mock.patch]
key-files:
  created:
    - backend/tests/test_webhook_failclosed.py
    - backend/tests/test_webhook_dedupe.py
    - backend/tests/test_expiracao_skip.py
  modified: []
key-decisions:
  - "No production code changed; MP re-fetch failure after event registration documented as current behavior"
requirements-completed: [PAY-02, PAY-03]
duration: 10min
completed: 2026-11-10
---

# Phase 11 Plan 01: Payment Wave 0 Tests Summary

Three new pytest files (22 tests) pin webhook fail-closed 503/401 paths, webhook event dedupe, and the D-07 rule that the 1h expiry sweep skips orders with a payable payment.

## Tasks

1. Webhook fail-closed and dedupe tests - commit e3c02ee
2. Expiry-skip tests - commit 9571d18

## Verification

Full backend suite: 113 passed, 14 skipped. ruff on app and new tests: clean. No changes under backend/app.

## Deviations from Plan

- Worktree HEAD was behind the expected base (3bd8e4a vs ab7a925); reset to ab7a925 per the startup branch check.
- `uv run` could not find pytest/ruff in the worktree (no venv); tests were run with the main checkout's `.venv/bin/python -m pytest/ruff` with cwd in the worktree backend (read-only use of the venv).

## Known Stubs

None.

## Self-Check: PASSED
