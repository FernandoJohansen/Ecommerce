---
phase: 12-legal-trust-pages
plan: 02
subsystem: backend-api, database
tags: [lgpd, consent, pydantic, supabase]
requirements: [LEGAL-05]
key-files:
  created:
    - backend/app/core/politicas.py
    - backend/tests/test_consentimento.py
    - supabase/migrations/20261217000000_consentimento_politicas.sql
  modified:
    - backend/app/schemas/order.py
    - backend/app/schemas/auth.py
decisions:
  - "aceite_politicas is StrictBool with no default; version checked against POLITICAS_VERSOES_ACEITAS"
  - "New pedidos columns are not in CAMPOS_ANONIMIZAR_PEDIDOS (no PII)"
metrics:
  completed: 2026-12-17
---

# Phase 12 Plan 02: Server-validated policy consent Summary

Signup, POST /pedidos and the cart checkout now return 422 without a strict-true consent flag and an allowed policy version. The migration adds the storage schema, applied to the local stack only.

## Commits
- 127832a: feat(12-02) consent schemas, core/politicas.py, tests
- Migration commit: feat(12-02) consent columns and consentimentos table

## Verification
- test_consentimento.py: 28 passed; full backend suite 141 passed, 14 skipped; ruff clean.
- Local `supabase db reset` succeeded. psql checks printed 2 / t / f / t.

## Deviations from Plan
- Worktree base was behind; fast-forwarded to the expected commit (non-destructive).
- backend/tests/integration/test_orders.py was not changed. It inserts directly into the DB and posts no API payloads, so there was nothing to update. Grep found no other signup or order payloads.
- Tests ran with the main checkout's venv (`/home/jon/projeto/Ecommerce/backend/.venv/bin/python -m pytest`) because the worktree has no venv.
- `supabase start` was needed; the local stack was not running.

## Notes for later plans
- Plan 12-03 must write politicas_aceitas_em/politicas_versao on pedidos and a consentimentos row at signup. The services do not persist consent yet.
- Frontend must send aceite_politicas and politicas_versao (plan 12-06); until then existing clients get 422.
- Production migration push is plan 12-09.

## Self-Check: PASSED
